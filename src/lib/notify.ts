import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { BankCard, Loan, NotifSettings, Profile } from '../types';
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

export interface ScheduleInput { notif: NotifSettings; profile: Profile; loans: Loan[]; cards: BankCard[]; months: string[] }

// The schedule, in words, for the settings screen.
export const SCHEDULE_TEXT: Record<keyof Omit<NotifSettings, 'dailyAt'>, string> = {
  daily: 'Every evening, to log what you spent today',
  monthStart: '1st of every month at 9 AM, to start the new month and carry balances forward',
  monthEnd: 'Last day of the month at 8 PM, to close the month',
  salary: 'On your salary day at 10 AM, to add salary and split it',
  budget: 'Straight away when an allocation passes 80% or goes over',
  lending: 'Sundays at 11 AM while someone still owes you, or you owe someone',
  cards: '1st of the month a card expires',
};

// Clear and rebuild the whole schedule. Cheap, and it keeps everything in step with your data.
export async function syncSchedule({ notif, profile, loans, cards, months }: ScheduleInput) {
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
      add('Lending check', parts.join(' · '), { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 11, minute: 0, channelId: CHANNEL });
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
