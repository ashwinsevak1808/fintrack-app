import { Allocation, BankAccount, Tx } from '../types';
import { CATS } from '../data/seed';

// The money tree: a period's money split step by step.
//   Money in / Money out / Moved
//     └ bank account
//         └ allocation (or category when an entry has none)
//             └ category
//                 └ entries
export interface TreeNode { key: string; label: string; amount: number; count: number; kind: 'root' | 'bank' | 'alloc' | 'cat' | 'tx'; dir?: 'in' | 'out' | 'transfer'; children?: TreeNode[]; tx?: Tx }

function group<T>(list: T[], by: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of list) { const k = by(x); const a = m.get(k); if (a) a.push(x); else m.set(k, [x]); }
  return m;
}
const sum = (l: Tx[]) => l.reduce((x, t) => x + t.amount, 0);
const sorted = (n: TreeNode[]) => n.sort((a, b) => b.amount - a.amount);

export function buildTree(tx: Tx[], accounts: BankAccount[], allocs: Allocation[], maxEntries = 25): TreeNode[] {
  const accName = (id?: string) => accounts.find((a) => a.id === id)?.name ?? 'Other account';
  const allocName = (id?: string) => allocs.find((a) => a.id === id)?.name;
  const entries = (l: Tx[], p: string): TreeNode[] => [...l].sort((a, b) => b.amount - a.amount).slice(0, maxEntries)
    .map((t) => ({ key: `${p}/${t.id}`, label: t.title, amount: t.amount, count: 1, kind: 'tx', dir: t.dir, tx: t }));
  const cats = (l: Tx[], p: string): TreeNode[] => sorted([...group(l, (t) => t.cat)].map(([c, g]) => ({
    key: `${p}/c:${c}`, label: CATS[c as keyof typeof CATS]?.name ?? c, amount: sum(g), count: g.length, kind: 'cat' as const, children: entries(g, `${p}/c:${c}`),
  })));
  const level3 = (l: Tx[], p: string, dir: Tx['dir']): TreeNode[] => {
    if (dir !== 'out') return cats(l, p);
    return sorted([...group(l, (t) => allocName(t.alloc) ?? '')].map(([a, g]) => a
      ? { key: `${p}/a:${a}`, label: a, amount: sum(g), count: g.length, kind: 'alloc' as const, children: cats(g, `${p}/a:${a}`) }
      : { key: `${p}/a:-`, label: 'No allocation', amount: sum(g), count: g.length, kind: 'alloc' as const, children: cats(g, `${p}/a:-`) }));
  };
  const roots: [Tx['dir'], string][] = [['in', 'Money in'], ['out', 'Money out'], ['transfer', 'Moved between banks']];
  return roots.map(([dir, label]) => {
    const l = tx.filter((t) => t.dir === dir);
    const byBank = group(l, (t) => t.account);
    return {
      key: dir, label, amount: sum(l), count: l.length, kind: 'root' as const, dir,
      children: sorted([...byBank].map(([acc, g]) => ({
        key: `${dir}/${acc}`, label: dir === 'transfer' ? `From ${accName(acc)}` : accName(acc), amount: sum(g), count: g.length, kind: 'bank' as const,
        children: dir === 'transfer'
          ? sorted([...group(g, (t) => t.toAccount ?? '')].map(([to, h]) => ({ key: `${dir}/${acc}/${to}`, label: `To ${accName(to)}`, amount: sum(h), count: h.length, kind: 'cat' as const, children: entries(h, `${dir}/${acc}/${to}`) })))
          : level3(g, `${dir}/${acc}`, dir),
      }))),
    };
  }).filter((n) => n.count > 0);
}
