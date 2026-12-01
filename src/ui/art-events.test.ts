// 모든 이벤트에 그림이 있고(이모지로 대신하지 않고), 적 그림과 같은 규칙을 지키는지 본다.
import { describe, it, expect } from 'vitest';
import { EVENT_SVG } from './art-events';
import { EVENT_DEFS } from '../content/events';

describe('이벤트 그림', () => {
  it('이벤트 id가 겹치지 않는다', () => {
    // 예전엔 '차원의 틈'과 '차원의 균열'이 같은 id라 그림을 같이 썼다.
    const ids = EVENT_DEFS.map((e) => e.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
  it('모든 이벤트에 그림이 있다', () => {
    expect(EVENT_DEFS.map((e) => e.id).filter((id) => !EVENT_SVG[id])).toEqual([]);
  });
  it('id·defs·filter·text를 쓰지 않는다', () => {
    expect(Object.entries(EVENT_SVG).filter(([, svg]) => /\sid="|<defs|<filter|<text|<animate|Gradient/.test(svg)).map(([id]) => id)).toEqual([]);
  });
  it('프레임은 첫 장만 보이고, 프레임 수가 짝이 맞는다', () => {
    for (const [id, svg] of Object.entries(EVENT_SVG)) {
      const byN = new Map<number, number[]>();
      for (const [, n, k, hidden] of svg.matchAll(/<g class="af af(\d)-(\d)"( visibility="hidden")?/g)) {
        expect(!!hidden, `${id} af${n}-${k}`).toBe(+k !== 0);
        const counts = byN.get(+n) ?? Array(+n).fill(0);
        counts[+k]++;
        byN.set(+n, counts);
      }
      for (const [n, counts] of byN) expect(new Set(counts).size, `${id} af${n} ${counts}`).toBe(1);
    }
  });
});
