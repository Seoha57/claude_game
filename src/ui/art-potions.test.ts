// 모든 물약에 아이콘이 있고, 한 화면에 여러 번 붙어도 엉키지 않게 id·defs를 안 쓰는지 본다.
import { describe, it, expect } from 'vitest';
import { POTION_SVG } from './art-potions';
import { POTION_DEFS } from '../content/potions';

describe('물약 아이콘', () => {
  it('모든 물약에 아이콘이 있다', () => {
    expect(Object.keys(POTION_DEFS).filter((id) => !POTION_SVG[id])).toEqual([]);
  });
  it('id·defs·filter·text를 쓰지 않는다', () => {
    expect(Object.entries(POTION_SVG).filter(([, svg]) => /\sid="|<defs|<filter|<text|<animate/.test(svg)).map(([id]) => id)).toEqual([]);
  });
});
