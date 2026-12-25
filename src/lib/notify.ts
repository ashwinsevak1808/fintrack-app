import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Allocation, BankCard, Bill, Investment, Loan, NotifSettings, Profile, Tx } from '../types';
import { CATS } from '../data/seed';
import { addDays } from './format';
import { addMonths, daysIn, firstName, inr, monthKey, monthName, todayISO } from './format';

// Everything here is a local notification scheduled on the phone. Nothing is sent to a server.
const CHANNEL = 'reminders';
const native = Platform.OS !== 'web';

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function ensurePermission(ask = true): Promise<boolean> {
  if (!native) return false;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH });
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!ask || !cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

const at = (iso: string, hour: number, minute = 0) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), hour, minute);
const dateTrigger = (d: Date) => ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: d, channelId: CHANNEL } as const);

export interface ScheduleInput { notif: NotifSettings; profile: Profile; loans: Loan[]; cards: BankCard[]; months: string[]; investments?: Investment[]; tx?: Tx[]; allocs?: Allocation[]; bills?: Bill[] }

// The schedule, in words, for the settings screen.
export const SCHEDULE_TEXT: Record<keyof Omit<NotifSettings, 'dailyAt'>, string> = {
  daily: 'Every evening, to log what you spent today',
  monthStart: '1st of every month at 9 AM, to start the new month and carry balances forward',
  monthEnd: 'Last day of the month at 8 PM, to close the month',
  salary: 'On your salary day at 10 AM, to add salary and split it',
  budget: 'Straight away when an allocation passes 80% or goes over',
  lending: 'Sundays at 11 AM while someone still owes you, or you owe someone',
  cards: '1st of the month a card expires',
  invest: 'Evening before each SIP day, and 3 days before a card bill is due',
  digest: 'Sundays at 8 PM: where your money went this week',
  bills: 'The evening before and the morning each bill or subscription is due',
};

// Clear and rebuild the whole schedule. Cheap, and it keeps everything in step with your data.
export async function syncSchedule({ notif, profile, loans, cards, months, investments = [], tx = [], allocs = [], bills = [] }: ScheduleInput) {
  if (!native) return;
  if (!(await ensurePermission(false))) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  const thisMonth = monthKey(todayISO());
  const jobs: Promise<unknown>[] = [];
  const add = (title: string, body: string, trigger: any) =>
    jobs.push(Notifications.scheduleNotificationAsync({ content: { title, body }, trigger }).catch(() => {}));
  const future = (d: Date) => d.getTime() > now.getTime();

  if (notif.daily) {
    const [h, m] = notif.dailyAt.split(':').map(Number);
    add('How did today go?', 'Takes 10 seconds to log what you spent.', { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: m, channelId: CHANNEL });
  }

  for (let i = 0; i < 3; i++) {
    const mk = addMonths(thisMonth, i);
    if (notif.monthStart) {
      const d = at(`${mk}-01`, 9);
      if (future(d) && !months.includes(mk)) add(`${monthName(mk)} starts today`, 'Start the month to carry your allocation and bank balances forward.', dateTrigger(d));
    }
    if (notif.monthEnd) {
      const d = at(`${mk}-${daysIn(mk)}`, 20);
      if (future(d)) add(`Last day of ${monthName(mk)}`, 'Close the month: move what is left into savings or investments.', dateTrigger(d));
    }
    if (notif.salary && profile.salaryDay > 0) {
      const day = Math.min(profile.salaryDay, daysIn(mk));
      const d = at(`${mk}-${String(day).padStart(2, '0')}`, 10);
      if (future(d)) add(`Salary day, ${firstName(profile.name)}`, 'Add your salary and split it across your allocations.', dateTrigger(d));
    }
  }

  if (notif.lending) {
    const owed = loans.filter((l) => l.dir === 'lent' && l.amount > l.returned);
    const owe = loans.filter((l) => l.dir === 'borrowed' && l.amount > l.returned);
    if (owed.length || owe.length) {
      const parts = [
        owed.length ? `₹${inr(owed.reduce((x, l) => x + l.amount - l.returned, 0))} to collect from ${owed.length === 1 ? owed[0].person : `${owed.length} people`}` : '',
        owe.length ? `₹${inr(owe.reduce((x, l) => x + l.amount - l.returned, 0))} to repay` : '',
      ].filter(Boolean);
      add('Money lent & borrowed', parts.join(' · '), { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 11, minute: 0, channelId: CHANNEL });
    }
  }

  if (notif.cards) {
    for (const c of cards) {
      const m = c.expiry.match(/^(\d{2})\/(\d{2})$/);
      if (!m) continue;
      const d = at(`20${m[2]}-${m[1]}-01`, 10);
      if (future(d)) add(`${c.bank} card expires this month`, `Card ending ${c.last4 || '••••'}. Update anything that charges it.`, dateTrigger(d));
    }
  }

  if (notif.invest !== false) {
    // SIP / contribution: the evening before, so the money is in the bank.
    for (const x of investments) {
      if (!x.sipDay || !x.monthly) continue;
      for (let i = 0; i < 3; i++) {
        const mk = addMonths(thisMonth, i);
        const day = `${mk}-${String(Math.min(x.sipDay, daysIn(mk))).padStart(2, '0')}`;
        const d = at(addDays(day, -1), 19);
        if (future(d)) add(`SIP tomorrow: ₹${inr(x.monthly)}`, `${x.name} goes out on the ${x.sipDay}. Keep the money in your bank today.`, dateTrigger(d));
      }
    }
    // Credit card bills: 3 days before and on the day.
    for (const c of cards) {
      const due = c.outstanding ?? 0;
      if (!c.dueDate || due <= 0) continue;
      const before = at(addDays(c.dueDate, -3), 10), on = at(c.dueDate, 9);
      if (future(before)) add(`${c.bank} card bill in 3 days`, `₹${inr(due)} due on ${c.dueDate.slice(8)}/${c.dueDate.slice(5, 7)}${c.minDue ? ` (minimum ₹${inr(c.minDue)})` : ''}.`, dateTrigger(before));
      if (future(on)) add(`${c.bank} card bill due today`, `Pay ₹${inr(due)} today to avoid interest.`, dateTrigger(on));
    }
  }

  if (notif.bills !== false) {
    // Bills and subscriptions: the day before and on the morning they're due.
    for (const b of bills) {
      if (b.paused) continue;
      const before = at(addDays(b.next, -1), 19), on = at(b.next, 9);
      const what = `${b.name} ₹${inr(b.amount)}`;
      if (future(before)) add(b.autopay ? `${what} goes out tomorrow` : `${what} is due tomorrow`, b.autopay ? 'Autopay: keep the money in the account.' : 'Pay it in FinTrack to record it.', dateTrigger(before));
      if (future(on)) add(b.autopay ? `${what} goes out today` : `Pay ${what} today`, b.kind === 'sub' ? 'Subscription renews today.' : 'Bill due today.', dateTrigger(on));
    }
  }

  if (notif.digest !== false) {
    // Where money went this week, sent Sunday 8 PM. Rebuilt on every change, so it is current when it fires.
    const sun = new Date(now); sun.setDate(now.getDate() + ((7 - now.getDay()) % 7)); sun.setHours(20, 0, 0, 0);
    if (!future(sun)) sun.setDate(sun.getDate() + 7);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const from = new Date(sun); from.setDate(sun.getDate() - 6);
    const week = tx.filter((t) => t.dir === 'out' && t.date >= iso(from) && t.date <= iso(sun));
    const total = week.reduce((x, t) => x + t.amount, 0);
    const by = new Map<string, number>();
    for (const t of week) { const k = allocs.find((a) => a.id === t.alloc)?.name ?? CATS[t.cat].name; by.set(k, (by.get(k) ?? 0) + t.amount); }
    const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ₹${inr(v)}`).join(', ');
    const big = [...week].sort((a, b) => b.amount - a.amount)[0];
    add('Where your money went this week',
      total ? `₹${inr(total)} spent: ${top}.${big ? ` Biggest: ${big.title} ₹${inr(big.amount)}.` : ''}` : 'No spending logged this week. Add anything you missed, or fetch it from bank SMS.',
      dateTrigger(sun));
  }

  await Promise.all(jobs);
}

// Sent straight away when an entry pushes an allocation past 80% or over its money.
export async function budgetAlert(name: string, beforePct: number, afterPct: number, left: number) {
  if (!native) return;
  if (!(await ensurePermission(false))) return;
  let title = '', body = '';
  if (beforePct <= 100 && afterPct > 100) { title = `${name} is over`; body = `You are ₹${inr(-left)} past what this allocation had.`; }
  else if (beforePct < 80 && afterPct >= 80) { title = `${name} is at ${Math.round(afterPct)}%`; body = `₹${inr(left)} left for the rest of the month.`; }
  if (!title) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: { channelId: CHANNEL } as any }).catch(() => {});
}

export async function sendTest() {
  if (!(await ensurePermission(true))) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'FinTrack reminders are on', body: 'This is how they will look.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL },
  });
  return true;
}
