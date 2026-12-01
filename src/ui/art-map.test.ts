// 지도 칸 아이콘이 모든 칸 종류에 있고, 적 그림과 같은 규칙(프레임 짝, id·defs 금지)을 지키는지 본다.
// 지도에는 같은 아이콘이 여러 번 붙는다.
import { describe, it, expect } from 'vitest';
import { MAP_NODE_SVG } from './art-map';
import type { NodeKind } from '../types';

const KINDS: NodeKind[] = ['start', 'combat', 'elite', 'rest', 'reward', 'shop', 'event', 'boss'];

describe('지도 칸 아이콘', () => {
  it('모든 칸 종류에 아이콘이 있다', () => {
    expect(KINDS.filter((k) => !MAP_NODE_SVG[k])).toEqual([]);
  });

  it('id·defs·filter·text를 쓰지 않는다', () => {
    expect(Object.entries(MAP_NODE_SVG).filter(([, svg]) => /\sid="|<defs|<filter|<text|<animate/.test(svg)).map(([k]) => k)).toEqual([]);
  });

  it('프레임은 첫 장만 보이고, 프레임 수가 짝이 맞는다', () => {
    for (const [k, svg] of Object.entries(MAP_NODE_SVG)) {
      const byN = new Map<number, number[]>();
      for (const [, n, i, hidden] of svg.matchAll(/<g class="af af(\d)-(\d)"( visibility="hidden")?/g)) {
        expect(!!hidden, `${k} af${n}-${i}`).toBe(+i !== 0);
        const counts = byN.get(+n) ?? Array(+n).fill(0);
        counts[+i]++;
        byN.set(+n, counts);
      }
      for (const [n, counts] of byN) expect(new Set(counts).size, `${k} af${n} ${counts}`).toBe(1);
    }
  });
});
