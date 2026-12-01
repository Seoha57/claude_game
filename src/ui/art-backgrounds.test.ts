// 챕터마다 넓은 화면용·휴대폰용 전투 배경이 있고, CSS url()로 넣을 수 있는 단순한 SVG인지 본다.
import { describe, it, expect } from 'vitest';
import { COMBAT_BG, COMBAT_BG_NARROW } from './art-backgrounds';

describe('전투 배경', () => {
  it('챕터 1~4에 넓은 화면용·휴대폰용이 있다', () => {
    for (const ch of [1, 2, 3, 4]) {
      expect(COMBAT_BG[ch], `ch${ch}`).toMatch(/viewBox="0 0 800 320"/);
      expect(COMBAT_BG_NARROW[ch], `ch${ch}`).toMatch(/viewBox="0 0 380 320"/);
    }
  });
  it('id·defs·text·스크립트를 쓰지 않고, 숫자가 깨지지 않았다', () => {
    for (const svg of [...Object.values(COMBAT_BG), ...Object.values(COMBAT_BG_NARROW)]) {
      expect(svg).not.toMatch(/\sid="|<defs|<text|<script|NaN|undefined/);
      expect(svg.length).toBeLessThan(20000);
    }
  });
});
