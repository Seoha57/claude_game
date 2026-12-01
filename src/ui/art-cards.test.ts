// 모든 카드에 그림이 있고, 같은 카드가 한 화면에 여러 장 붙어도 엉키지 않게 id·defs를 안 쓰는지 본다.
import { describe, it, expect } from 'vitest';
import { CARD_ART } from './art-cards';
import { CARD_DEFS } from '../content/cards';

describe('카드 그림', () => {
  it('모든 카드에 그림이 있다', () => {
    expect(Object.keys(CARD_DEFS).filter((id) => !CARD_ART[id])).toEqual([]);
  });
  it('id·defs·그라디언트·text를 쓰지 않고 100×50 틀이다', () => {
    const bad = Object.entries(CARD_ART).filter(([, svg]) =>
      /\sid="|<defs|<filter|<text|<animate|Gradient|NaN|undefined/.test(svg) || !svg.includes('viewBox="0 0 100 50"'));
    expect(bad.map(([id]) => id)).toEqual([]);
  });
});
