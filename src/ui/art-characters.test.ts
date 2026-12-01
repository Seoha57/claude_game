// 캐릭터 그림이 모든 직업에 있고, 적 그림과 같은 규칙(프레임 짝, id·defs 금지)을 지키는지 본다.
// 같은 그림이 한 화면에 여러 번 붙고(기록·업적 칩) 프레임은 큰 초상화에서만 돈다.
import { describe, it, expect } from 'vitest';
import { CHARACTER_SVG } from './art-characters';
import { ALL_CLASSES } from '../sim/simulator';

describe('캐릭터 그림', () => {
  it('모든 직업에 그림이 있다', () => {
    expect(ALL_CLASSES.filter((c) => !CHARACTER_SVG[c])).toEqual([]);
  });

  it('id·defs·filter·text를 쓰지 않는다', () => {
    expect(Object.entries(CHARACTER_SVG).filter(([, svg]) => /\sid="|<defs|<filter|<text|<animate/.test(svg)).map(([id]) => id)).toEqual([]);
  });

  it('프레임은 첫 장만 보이고, 프레임 수가 짝이 맞는다', () => {
    for (const [id, svg] of Object.entries(CHARACTER_SVG)) {
      const groups = [...svg.matchAll(/<g class="af af(\d)-(\d)"( visibility="hidden")?/g)];
      expect(groups.length, `${id}: 움직이는 부분이 없다`).toBeGreaterThan(0);
      const byN = new Map<number, number[]>();
      for (const [, n, k, hidden] of groups) {
        expect(!!hidden, `${id} af${n}-${k}`).toBe(+k !== 0);
        const counts = byN.get(+n) ?? Array(+n).fill(0);
        counts[+k]++;
        byN.set(+n, counts);
      }
      for (const [n, counts] of byN) expect(new Set(counts).size, `${id} af${n} ${counts}`).toBe(1);
    }
  });
});
