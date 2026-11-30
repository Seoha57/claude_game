// 적 아이콘이 모든 적에 있고, 프레임 애니메이션 조각이 짝이 맞는지 본다.
//
// 프레임은 art-shapes.ts F()가 만든 <g class="af afN-k">이고 style.css가 차례로 켠다.
// 첫 프레임만 보이고 나머지는 숨겨진 채로 들어와야 도감·움직임 줄이기에서 한 장만 보인다.
// 같은 적이 둘 나오면 같은 SVG가 두 번 붙으므로 id·defs를 쓰면 서로 엉킨다.

import { describe, it, expect } from 'vitest';
import { ENEMY_SVG } from './art-enemies';
import { ENEMY_DEFS } from '../content/enemies';

describe('적 아이콘', () => {
  it('모든 적에 아이콘이 있다', () => {
    const missing = Object.keys(ENEMY_DEFS).filter((id) => !ENEMY_SVG[id]);
    expect(missing).toEqual([]);
  });

  it('id·defs·filter·text를 쓰지 않는다', () => {
    const bad = Object.entries(ENEMY_SVG)
      .filter(([, svg]) => /\sid="|<defs|<filter|<text|<animate/.test(svg))
      .map(([id]) => id);
    expect(bad).toEqual([]);
  });

  it('프레임은 첫 장만 보이고, 프레임 수가 짝이 맞는다', () => {
    for (const [id, svg] of Object.entries(ENEMY_SVG)) {
      const groups = [...svg.matchAll(/<g class="af af(\d)-(\d)"( visibility="hidden")?/g)];
      const byN = new Map<number, number[]>();
      for (const [, n, k, hidden] of groups) {
        expect(!!hidden, `${id} af${n}-${k}`).toBe(+k !== 0);
        const counts = byN.get(+n) ?? Array(+n).fill(0);
        counts[+k]++;
        byN.set(+n, counts);
      }
      for (const [n, counts] of byN) {
        expect(n, id).toBeGreaterThanOrEqual(2);
        expect(n, id).toBeLessThanOrEqual(5);
        expect(new Set(counts).size, `${id} af${n} ${counts}`).toBe(1);
      }
    }
  });
});
