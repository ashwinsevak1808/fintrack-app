import { Allocation, Tx } from '../types';
import { CATS, INVEST_KINDS } from '../data/seed';
import { Book, accountMonth, cardOwed, investTotals, lendingTotals, monthPlan, txDelta } from './calc';
import { addDays, addMonths, fmtDay, fyLabel, fyStartYear, inr, monthKey, monthLabel, todayISO } from './format';
import { TreeNode, buildTree } from './tree';

// A printable statement of your money for a period, built as HTML and turned into a PDF on the phone.

export type ReportSpan = { kind: 'week' } | { kind: 'month'; month: string } | { kind: 'fy'; year: number } | { kind: 'all' };

export function spanInfo(b: Book, sp: ReportSpan) {
  const today = todayISO();
  if (sp.kind === 'week') return { from: addDays(today, -6), to: today, label: `${fmtDay(addDays(today, -6))} – ${fmtDay(today)} ${today.slice(0, 4)}`, short: 'Last 7 days' };
  if (sp.kind === 'month') {
    const last = new Date(+sp.month.slice(0, 4), +sp.month.slice(5, 7), 0).getDate();
    return { from: `${sp.month}-01`, to: `${sp.month}-${String(last).padStart(2, '0')}`, label: monthLabel(sp.month), short: monthLabel(sp.month) };
  }
  if (sp.kind === 'fy') return { from: `${sp.year}-04-01`, to: `${sp.year + 1}-03-31`, label: fyLabel(sp.year), short: fyLabel(sp.year) };
  const first = [...b.tx.map((t) => t.date)].sort()[0] ?? today;
  return { from: first, to: today, label: `All time (since ${fmtDay(first)} ${first.slice(0, 4)})`, short: 'All time' };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const rs = (n: number) => `₹${inr(Math.round(n))}`;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function bars(points: { label: string; v: number }[], w = 680, h = 140) {
  if (!points.length) return '';
  const max = Math.max(1, ...points.map((p) => p.v));
  const bw = Math.max(4, Math.min(28, (w / points.length) * 0.6));
  const step = w / points.length;
  const every = Math.ceil(points.length / 12);
  return `<svg width="100%" viewBox="0 0 ${w} ${h + 22}" xmlns="http://www.w3.org/2000/svg">
    <line x1="0" x2="${w}" y1="${h}" y2="${h}" stroke="#DDE2EC"/>
    ${points.map((p, i) => {
      const bh = Math.max(p.v ? 2 : 0, (p.v / max) * (h - 8));
      const x = i * step + (step - bw) / 2;
      return `<rect x="${x.toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#1F2D66"/>` +
        (i % every === 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${h + 15}" font-size="10" text-anchor="middle" fill="#7B8194">${esc(p.label)}</text>` : '');
    }).join('')}
  </svg>`;
}

function treeHtml(nodes: TreeNode[], depth = 0): string {
  if (!nodes.length || depth > 3) return '';
  return `<ul class="tree d${depth}">${nodes.map((n) => `<li><span class="tl">${esc(n.label)}</span><span class="ta">${rs(n.amount)}</span>${n.kind !== 'cat' ? treeHtml(n.children ?? [], depth + 1) : ''}</li>`).join('')}</ul>`;
}

export function buildReport(b: Book & { profile: { name: string }; allocs: Allocation[] }, sp: ReportSpan): string {
  const { from, to, label } = spanInfo(b, sp);
  const tx = b.tx.filter((t) => t.date >= from && t.date <= to).sort((a, c) => a.date.localeCompare(c.date));
  const tin = tx.filter((t) => t.dir === 'in').reduce((x, t) => x + t.amount, 0);
  const tout = tx.filter((t) => t.dir === 'out').reduce((x, t) => x + t.amount, 0);
  const endMonth = monthKey(to > todayISO() ? todayISO() : to);
  const accounts = b.accounts.filter((a) => !a.archived || tx.some((t) => t.account === a.id));
  const banks = accounts.map((a) => accountMonth(b, a, endMonth).closing);
  const bankSum = banks.reduce((x, v) => x + v, 0);
  const inv = investTotals(b.investments);
  const lend = lendingTotals(b.loans);
  const cards = (b.cards ?? []).reduce((x, c) => x + cardOwed(c, b.tx), 0);
  const nw = bankSum + inv.current + lend.owedToMe - lend.iOwe - cards;
  const allocName = (id?: string) => b.allocs.find((a) => a.id === id)?.name ?? '';

  // Spend over time: per day for a week or month, per month otherwise.
  const daily = sp.kind === 'week' || sp.kind === 'month';
  const series: { label: string; v: number }[] = [];
  if (daily) {
    for (let d = from; d <= to; d = addDays(d, 1)) series.push({ label: String(+d.slice(8)), v: tx.filter((t) => t.dir === 'out' && t.date === d).reduce((x, t) => x + t.amount, 0) });
  } else {
    for (let m = monthKey(from); m <= monthKey(to); m = addMonths(m, 1)) series.push({ label: `${monthLabel(m).slice(0, 3)} ${m.slice(2, 4)}`, v: tx.filter((t) => t.dir === 'out' && monthKey(t.date) === m).reduce((x, t) => x + t.amount, 0) });
  }

  const byCat = new Map<string, number>();
  tx.filter((t) => t.dir === 'out').forEach((t) => byCat.set(CATS[t.cat].name, (byCat.get(CATS[t.cat].name) ?? 0) + t.amount));
  const byAlloc = new Map<string, number>();
  tx.filter((t) => t.dir === 'out').forEach((t) => { const k = allocName(t.alloc) || 'No allocation'; byAlloc.set(k, (byAlloc.get(k) ?? 0) + t.amount); });
  const plan = sp.kind === 'month' ? monthPlan(b, sp.month) : null;

  const bankSections = accounts.map((a, i) => {
    const mine = tx.filter((t) => t.account === a.id || t.toAccount === a.id);
    const ain = mine.reduce((x, t) => x + Math.max(0, txDelta(t, a.id)), 0);
    const aout = mine.reduce((x, t) => x + Math.max(0, -txDelta(t, a.id)), 0);
    return `<div class="bank">
      <div class="bh"><div><b>${esc(a.name)}</b>${a.last4 ? ` <span class="mut">••${esc(a.last4)}</span>` : ''}</div><div class="mut">Balance ${rs(banks[i])}</div></div>
      <div class="chips"><span class="up">In ${rs(ain)}</span><span>Out ${rs(aout)}</span><span class="mut">${mine.length} entries</span></div>
      ${mine.length ? `<table><thead><tr><th>Date</th><th>Details</th><th>Allocation / category</th><th class="r">In</th><th class="r">Out</th></tr></thead><tbody>
        ${mine.map((t) => { const d = txDelta(t, a.id); return `<tr><td>${fmtDay(t.date)}</td><td>${esc(t.title)}${t.note ? `<div class="mut s">${esc(t.note.slice(0, 80))}</div>` : ''}</td><td>${esc(allocName(t.alloc) || CATS[t.cat].name)}</td><td class="r up">${d > 0 ? rs(d) : ''}</td><td class="r">${d < 0 ? rs(-d) : ''}</td></tr>`; }).join('')}
      </tbody></table>` : '<p class="mut">No entries in this period.</p>'}
    </div>`;
  }).join('');

  const rows = (m: Map<string, number>, total: number) => [...m.entries()].sort((a, c) => c[1] - a[1]).map(([k, v]) =>
    `<tr><td>${esc(k)}</td><td class="bar"><div style="width:${Math.max(2, pct(v, total))}%"></div></td><td class="r">${pct(v, total)}%</td><td class="r"><b>${rs(v)}</b></td></tr>`).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>FinTrack · ${esc(label)}</title><style>
    @page { margin: 22px 26px; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, Roboto, 'Segoe UI', sans-serif; color: #12162B; font-size: 11.5px; margin: 0; }
    h1 { font-size: 22px; margin: 0; letter-spacing: -0.4px; } h2 { font-size: 14px; margin: 22px 0 8px; padding-bottom: 6px; border-bottom: 2px solid #1F2D66; }
    .mut { color: #7B8194; } .s { font-size: 10px; } .up { color: #0E8A5F; } .down { color: #C9302C; } .r { text-align: right; white-space: nowrap; }
    .top { display: flex; justify-content: space-between; align-items: flex-end; background: #1F2D66; color: #fff; padding: 18px 20px; border-radius: 12px; }
    .top .mut { color: rgba(255,255,255,.7); }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; }
    .tile { background: #F3F5F9; border-radius: 10px; padding: 10px 12px; } .tile b { display: block; font-size: 15px; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; } th { text-align: left; font-size: 10px; color: #7B8194; font-weight: 600; padding: 5px 6px; border-bottom: 1px solid #DDE2EC; }
    td { padding: 5px 6px; border-bottom: 1px solid #EEF1F7; vertical-align: top; } tr { page-break-inside: avoid; }
    td.bar { width: 40%; } td.bar div { height: 7px; border-radius: 4px; background: #1F2D66; }
    .bank { margin-top: 12px; padding: 12px 14px; border-radius: 10px; background: #F8F9FC; page-break-inside: auto; }
    .bh { display: flex; justify-content: space-between; font-size: 13px; } .chips { display: flex; gap: 12px; margin-top: 4px; font-weight: 600; }
    .tree, .tree ul { list-style: none; margin: 0; padding-left: 16px; } .tree.d0 { padding-left: 0; }
    .tree li { position: relative; padding: 3px 0; } .tree ul li::before { content: ''; position: absolute; left: -11px; top: 0; bottom: 0; border-left: 1.5px solid #DDE2EC; }
    .tree ul li::after { content: ''; position: absolute; left: -11px; top: 11px; width: 8px; border-top: 1.5px solid #DDE2EC; }
    .tree li > .tl { font-weight: 600; } .tree.d0 > li > .tl { font-weight: 800; font-size: 12.5px; } .tree .ta { float: right; font-weight: 700; }
    .foot { margin-top: 24px; color: #9AA0B2; font-size: 9.5px; text-align: center; }
  </style></head><body>
    <div class="top"><div><div class="mut">FinTrack statement${b.profile.name ? ` · ${esc(b.profile.name)}` : ''}</div><h1>${esc(label)}</h1></div>
      <div style="text-align:right"><div class="mut">Net worth</div><div style="font-size:22px;font-weight:800">${rs(nw)}</div></div></div>
    <div class="grid">
      <div class="tile"><span class="mut">Money in</span><b class="up">${rs(tin)}</b></div>
      <div class="tile"><span class="mut">Money out</span><b>${rs(tout)}</b></div>
      <div class="tile"><span class="mut">Kept</span><b>${tin ? `${pct(tin - tout, tin)}%` : '—'}</b></div>
      <div class="tile"><span class="mut">Entries</span><b>${tx.length}</b></div>
    </div>

    <h2>Where it all stands</h2>
    <table><tbody>
      <tr><td>In banks (${accounts.length})</td><td class="r"><b>${rs(bankSum)}</b></td></tr>
      <tr><td>Investments (put in ${rs(inv.invested)})</td><td class="r"><b>${rs(inv.current)}</b> <span class="${inv.gain >= 0 ? 'up' : 'down'}">${inv.gain >= 0 ? '+' : '−'}${rs(Math.abs(inv.gain))}</span></td></tr>
      ${lend.owedToMe || lend.iOwe ? `<tr><td>Lending (to collect − to repay)</td><td class="r"><b>${rs(lend.owedToMe - lend.iOwe)}</b></td></tr>` : ''}
      ${cards ? `<tr><td>Credit card dues</td><td class="r down"><b>−${rs(cards)}</b></td></tr>` : ''}
      <tr><td><b>Net worth</b></td><td class="r"><b>${rs(nw)}</b></td></tr>
    </tbody></table>

    ${tout ? `<h2>Spending ${daily ? 'by day' : 'by month'}</h2>${bars(series)}` : ''}

    ${byAlloc.size ? `<h2>By allocation</h2><table><tbody>${rows(byAlloc, tout)}</tbody></table>` : ''}
    ${plan && plan.rows.length ? `<h2>Plan for ${monthLabel((sp as any).month)}</h2><table><thead><tr><th>Allocation</th><th class="r">Planned</th><th class="r">Spent</th><th class="r">Left</th></tr></thead><tbody>
      ${plan.rows.map((r) => `<tr><td>${esc(r.a.name)}</td><td class="r">${rs(r.planned)}</td><td class="r">${rs(r.spent)}</td><td class="r ${r.avail - r.spent < 0 ? 'down' : ''}">${rs(r.avail - r.spent)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${byCat.size ? `<h2>By category</h2><table><tbody>${rows(byCat, tout)}</tbody></table>` : ''}

    ${tx.length ? `<h2>Money tree</h2>${treeHtml(buildTree(tx, b.accounts, b.allocs))}` : ''}

    <h2>Banks and their entries</h2>
    ${bankSections || '<p class="mut">No bank accounts yet.</p>'}

    ${b.investments.length ? `<h2>Investments</h2><table><thead><tr><th>Name</th><th>Type</th><th class="r">Put in</th><th class="r">Worth now</th><th class="r">Gain</th></tr></thead><tbody>
      ${b.investments.map((x) => { const g = x.current - x.invested; return `<tr><td>${esc(x.name)}${x.monthly ? `<div class="mut s">SIP ${rs(x.monthly)}${x.sipDay ? ` on the ${x.sipDay}` : ''}</div>` : ''}</td><td>${INVEST_KINDS[x.kind]}</td><td class="r">${rs(x.invested)}</td><td class="r"><b>${rs(x.current)}</b></td><td class="r ${g >= 0 ? 'up' : 'down'}">${x.invested ? `${g >= 0 ? '+' : '−'}${Math.abs(Math.round((g / x.invested) * 1000) / 10)}%` : ''}</td></tr>`; }).join('')}</tbody></table>` : ''}

    ${(b.cards ?? []).some((c) => cardOwed(c, b.tx)) ? `<h2>Credit cards</h2><table><tbody>${(b.cards ?? []).filter((c) => cardOwed(c, b.tx)).map((c) => `<tr><td>${esc(c.bank)} ••${esc(c.last4)}</td><td class="r">Due <b>${rs(cardOwed(c, b.tx))}</b>${c.dueDate ? ` by ${fmtDay(c.dueDate)}` : ''}</td></tr>`).join('')}</tbody></table>` : ''}

    <div class="foot">Made on this phone by FinTrack on ${fmtDay(todayISO())} ${todayISO().slice(0, 4)}. Figures are from what you recorded.</div>
  </body></html>`;
}

export const fyNow = () => fyStartYear(todayISO());
