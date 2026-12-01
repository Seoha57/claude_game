// 유물·업적·칭호·네오·챕터·카드 종류 그림이 빠짐없이 있고 규칙(id·defs 금지)을 지키는지 본다.
// 2026-12-01: 최근 추가한 유물 10개와 업적 6개에 그림이 없어서 전투 칩에 이름 글자만 나왔다.
import { describe, it, expect } from 'vitest';
import { RELIC_SVG, ACHIEVEMENT_SVG, TITLE_SVG, NEOW_SVG, CHAPTER_SVG, CARD_TYPE_SVG } from './art';
import { RELIC_LIST } from '../content/relics';
import { ACHIEVEMENTS } from '../achievements';

const FORBIDDEN = /\sid="|<defs|<filter|<text|<animate|Gradient|NaN|undefined/;

describe('작은 그림들', () => {
  it('모든 유물에 아이콘이 있다', () => {
    expect(RELIC_LIST.map((r) => r.id).filter((id) => !RELIC_SVG[id])).toEqual([]);
  });
  it('모든 업적에 아이콘이 있다', () => {
    expect(ACHIEVEMENTS.map((a) => a.id).filter((id) => !ACHIEVEMENT_SVG[id])).toEqual([]);
  });
  it('칭호·네오·챕터·카드 종류 그림이 다 있다', () => {
    expect(['beginner', 'veteran', 'conqueror', 'legend'].filter((k) => !TITLE_SVG[k])).toEqual([]);
    expect(['neow', 'heal', 'gold', 'relic', 'power', 'potion', 'energy', 'curse'].filter((k) => !NEOW_SVG[k])).toEqual([]);
    expect([1, 2, 3, 4].filter((k) => !CHAPTER_SVG[k])).toEqual([]);
    expect(['attack', 'skill', 'power'].filter((k) => !CARD_TYPE_SVG[k])).toEqual([]);
  });
  it('id·defs·그라디언트·text를 쓰지 않는다', () => {
    const all = { ...RELIC_SVG, ...ACHIEVEMENT_SVG, ...TITLE_SVG, ...NEOW_SVG, ...CARD_TYPE_SVG, ...Object.fromEntries(Object.entries(CHAPTER_SVG).map(([k, v]) => [`ch${k}`, v])) };
    expect(Object.entries(all).filter(([, svg]) => FORBIDDEN.test(svg)).map(([k]) => k)).toEqual([]);
  });
});
