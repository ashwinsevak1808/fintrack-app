import React, { useState } from 'react';
import { LayoutAnimation, Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { C, F } from '../theme';
import { useStore } from '../store';
import { compact, fmtDay } from '../lib/format';
import { TreeNode } from '../lib/tree';
import { tap } from './kit';

const TONE: Record<string, string> = { in: C.up, out: C.navy, transfer: '#7C88AA' };

// Expandable tree with connector lines. Tap a branch to open it; tap an entry to see it.
export function MoneyTree({ nodes, onEntry }: { nodes: TreeNode[]; onEntry?: (id: string) => void }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(nodes.filter((n) => n.dir === 'out').map((n) => n.key)));
  const toggle = (k: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
    setOpen((cur) => { const n = new Set(cur); n.has(k) ? n.delete(k) : n.add(k); return n; });
  };
  return <View>{nodes.map((n, i) => <Branch key={n.key} node={n} depth={0} parent={n.amount} tone={TONE[n.dir ?? 'out']} open={open} toggle={toggle} last={i === nodes.length - 1} onEntry={onEntry} />)}</View>;
}

function Branch({ node, depth, parent, tone, open, toggle, last, onEntry }: { node: TreeNode; depth: number; parent: number; tone: string; open: Set<string>; toggle: (k: string) => void; last: boolean; onEntry?: (id: string) => void }) {
  const { hidden } = useStore();
  const isOpen = open.has(node.key);
  const kids = node.children ?? [];
  const pct = parent ? Math.round((node.amount / parent) * 100) : 0;
  const leaf = node.kind === 'tx';
  const root = depth === 0;
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        {depth > 0 && (
          <View style={{ width: 18 }}>
            <View style={{ position: 'absolute', left: 6, top: 0, bottom: last && !isOpen ? '50%' : 0, width: 1.5, backgroundColor: '#DDE2EC' }} />
            <View style={{ position: 'absolute', left: 6, top: '50%', width: 11, height: 1.5, backgroundColor: '#DDE2EC' }} />
          </View>
        )}
        <Pressable onPress={() => { tap(); leaf ? node.tx && onEntry?.(node.tx.id) : toggle(node.key); }} accessibilityRole="button" accessibilityState={leaf ? undefined : { expanded: isOpen }}
          accessibilityLabel={`${node.label}, ${compact(node.amount)}`}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: root ? 12 : 9, paddingRight: 2, opacity: pressed ? 0.6 : 1 })}>
          {!leaf
            ? <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: root ? tone : '#EEF1F7', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}>
                <ChevronRight size={14} color={root ? '#fff' : C.ink2} strokeWidth={2.6} />
              </View>
            : <View style={{ width: 8, height: 8, borderRadius: 2, marginHorizontal: 7, backgroundColor: tone, opacity: 0.5 }} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: root ? F.bold : leaf ? F.med : F.semi, fontSize: root ? 15 : leaf ? 13 : 14, color: C.ink }}>{node.label}</Text>
            {!root && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                {!leaf && <View style={{ flex: 1, maxWidth: 120, height: 4, borderRadius: 2, backgroundColor: '#EEF1F7' }}><View style={{ width: `${Math.max(3, pct)}%`, height: 4, borderRadius: 2, backgroundColor: tone }} /></View>}
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.ink3 }}>{leaf && node.tx ? fmtDay(node.tx.date) : `${pct}% · ${node.count} ${node.count === 1 ? 'entry' : 'entries'}`}</Text>
              </View>
            )}
            {root && <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3, marginTop: 1 }}>{node.count} {node.count === 1 ? 'entry' : 'entries'}</Text>}
          </View>
          <Text style={{ fontFamily: F.bold, fontSize: root ? 15 : 13.5, color: root && node.dir === 'in' ? C.up : C.ink }}>{compact(node.amount, hidden)}</Text>
        </Pressable>
      </View>
      {isOpen && kids.length > 0 && (
        <View style={{ flexDirection: 'row' }}>
          {depth > 0 && <View style={{ width: 18 }}>{!last && <View style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 1.5, backgroundColor: '#DDE2EC' }} />}</View>}
          <View style={{ flex: 1, paddingLeft: depth === 0 ? 4 : 0 }}>
            {kids.map((k, i) => <Branch key={k.key} node={k} depth={depth + 1} parent={node.amount} tone={tone} open={open} toggle={toggle} last={i === kids.length - 1} onEntry={onEntry} />)}
            {node.kind === 'cat' && node.count > kids.length && <Text style={{ fontFamily: F.semi, fontSize: 11.5, color: C.ink3, paddingLeft: 24, paddingVertical: 6 }}>+{node.count - kids.length} smaller entries</Text>}
          </View>
        </View>
      )}
    </View>
  );
}
