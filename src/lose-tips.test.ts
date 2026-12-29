// 첫 클리어 전 패배 화면의 한 줄 조언 (2026-12-29)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loseTip, BIG_DECK } from './lose-tips';
import { renderLose } from './ui/end-ui';
import { startNewRun, getRun, makeCard } from './state';
import { setReleaseOverride } from './release';
import { setLang } from './i18n';

const lostAt = (kind: 'combat' | 'elite' | 'boss' | 'event') => {
  startNewRun(9, 0, 'priest');
  const run = getRun();
  const n = run.map[1]; n.kind = kind; run.currentNodeId = n.id; run.player.potions = [];
  return run;
};

describe('졌을 때 한 줄 조언', () => {
  beforeEach(() => { localStorage.clear(); setReleaseOverride(5); });
  afterEach(() => { localStorage.clear(); setReleaseOverride('all'); setLang('ko'); });

  it('이번 판에 맞춰 고른다', () => {
    expect(loseTip(lostAt('boss'))).toContain('모닥불');
    expect(loseTip(lostAt('elite'))).toContain('엘리트');
    expect(loseTip(lostAt('combat'))).toContain('방어 카드');
    const big = lostAt('combat');
    while (big.player.deck.length < BIG_DECK) big.player.deck.push(makeCard(big.player.deck[0].defId));
    expect(loseTip(big)).toContain(`${BIG_DECK}장`);
    const potions = lostAt('boss'); potions.player.potions = ['fire_potion', 'health_potion'];
    expect(loseTip(potions)).toContain('2개');
    expect(loseTip(lostAt('event'))).toBeNull();
  });

  it('한 번 깬 사람과 규칙이 다른 모드에는 없다', () => {
    const run = lostAt('boss');
    expect(renderLose().querySelector('.lose-tip')).toBeTruthy();
    run.endless = { wave: 3, score: 0 } as never;
    expect(loseTip(run)).toBeNull();
    delete run.endless;
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 1, perCharacter: {} }));
    expect(loseTip(run)).toBeNull();
    expect(renderLose().querySelector('.lose-tip')).toBeNull();
  });

  it('영어에 한글이 남지 않는다', () => {
    setLang('en');
    const runs = [lostAt('boss'), lostAt('elite'), lostAt('combat')].map((r) => loseTip(r));
    const p = lostAt('boss'); p.player.potions = ['fire_potion'];
    const b = lostAt('combat'); while (b.player.deck.length < BIG_DECK) b.player.deck.push(makeCard(b.player.deck[0].defId));
    for (const tip of [...runs, loseTip(p), loseTip(b)]) { expect(tip).toBeTruthy(); expect(tip).not.toMatch(/[가-힣{]/); }
  });
});
