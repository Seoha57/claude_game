// 직업 에필로그·도감 적 상세·최고 한방·덱 통계 (2026-12-21)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, makeCard, setScreen } from './state';
import { setLang } from './i18n';
import { epilogueText, EPILOGUE_CLASSES } from './content/epilogues';
import { epilogueBlock } from './ui/end-ui';
import { getSeenEpilogues, recordEpilogue } from './codex';
import { renderCharacterSelect } from './ui/character-select-ui';
import { ENEMY_DEFS } from './content/enemies';
import { enemyMoves } from './content/enemy-moves';
import { openEnemyDetail } from './ui/codex-ui';
import { startCombat } from './combat/combat';
import { dealDamage, playCard } from './combat/effects';
import { recordCombat, chronicleSummary } from './run-chronicle';
import { loadStats, recordBestHit } from './stats';
import { mergeSnapshots } from './sync/sync';
import { deckStats } from './ui/deck-overlay';
import type { CharacterClass } from './types';

const HANGUL = /[가-힣]/;

beforeEach(() => { localStorage.clear(); setLang('ko'); document.body.innerHTML = ''; });
afterEach(() => setLang('ko'));

describe('직업 에필로그', () => {
  it('열두 직업 모두 일반·진엔딩이 두 언어로 있고, 셋 중 하나로 바뀌는 보스 이름은 쓰지 않는다', () => {
    expect(EPILOGUE_CLASSES).toHaveLength(12);
    for (const cls of EPILOGUE_CLASSES) {
      for (const kind of ['normal', 'true'] as const) {
        setLang('ko');
        const ko = epilogueText(cls, kind);
        expect(ko.length, `${cls} ${kind}`).toBeGreaterThan(40);
        expect(ko).not.toMatch(/공허의 심장|차원의 지배자|죽음의 사도|군림자/);
        setLang('en');
        const en = epilogueText(cls, kind);
        expect(en.length).toBeGreaterThan(40);
        expect(en, `${cls} ${kind}`).not.toMatch(HANGUL);
        expect(en).not.toMatch(/Void Heart|Lord of Dimensions/);
      }
    }
  });

  it('엔딩 화면에 나오면 도감에 남고, 캐릭터 선택에서 다시 읽는다 (안 본 쪽은 잠김)', () => {
    startNewRun(1, 0, 'bard');
    const run = getRun();
    expect(renderCharacterSelect(1, 0).querySelector('.cs-epilogue-section')).toBeNull();
    const [block] = epilogueBlock(run, 'normal');
    expect(block.textContent).toBe(epilogueText('bard', 'normal'));
    expect(getSeenEpilogues().has('bard:normal')).toBe(true);
    localStorage.setItem('dod_last_class', 'bard');
    const cs = renderCharacterSelect(1, 0);
    const sec = cs.querySelector('.cs-epilogue-section')!;
    expect(sec.textContent).toContain('1/2');
    expect(sec.querySelectorAll('.cs-epilogue.locked')).toHaveLength(1);
    expect(sec.textContent).toContain(epilogueText('bard', 'normal'));
    // 무한 던전 런에는 없다
    run.endless = { wave: 1 } as never;
    expect(epilogueBlock(run, 'true')).toEqual([]);
  });

  it('기기를 합치면 본 에필로그도 합쳐진다', () => {
    recordEpilogue('gunner', 'true');
    const a = JSON.parse(localStorage.getItem('dod_codex')!);
    const b = { ...a, epilogues: ['knight:normal'] };
    const m = mergeSnapshots({ store: { dod_codex: a }, updatedAt: 0 }, { store: { dod_codex: b }, updatedAt: 0 }).store;
    expect([...(m.dod_codex as { epilogues: string[] }).epilogues].sort()).toEqual(['gunner:true', 'knight:normal']);
  });
});

describe('도감 적 상세', () => {
  it('모든 적의 행동을 모을 수 있고, 지금 런을 건드리지 않는다', () => {
    startNewRun(2, 0, 'swordmaster');
    const run = getRun();
    const before = JSON.stringify(run);
    for (const id of Object.keys(ENEMY_DEFS)) expect(enemyMoves(id).length, id).toBeGreaterThan(0);
    expect(JSON.stringify(run)).toBe(before);
  });

  it('누르면 그림·행동·페이즈가 뜨고, 영어에 한글이 없다', () => {
    setLang('en');
    openEnemyDetail(ENEMY_DEFS.abyss_lord, 3);
    const box = document.querySelector('.enemy-detail')!;
    expect(box.querySelector('.enemy-detail-art svg')).not.toBeNull();
    expect(box.querySelectorAll('.edm-row').length).toBeGreaterThan(2);
    expect(box.querySelector('.edm-row.late')).not.toBeNull();
    expect(box.textContent).not.toMatch(HANGUL);
    // 모든 적을 영어로
    for (const def of Object.values(ENEMY_DEFS)) {
      openEnemyDetail(def, 1);
      expect(document.querySelector('.enemy-detail')!.textContent, def.id).not.toMatch(HANGUL);
    }
    expect(document.querySelectorAll('.enemy-detail-overlay')).toHaveLength(1);
  });
});

describe('최고 한방', () => {
  it('내 공격 한 대의 크기와 카드를 세고, 남은 만큼 오버킬로 남긴다', () => {
    startNewRun(3, 0, 'swordmaster');
    const run = getRun();
    const strike = makeCard('strike');
    run.player.deck = [strike];
    const cs = startCombat(run.player, ['jaw_worm', 'cultist'], 1);
    cs.player.hand = [strike];
    cs.player.energy = 3;
    playCard(cs, strike, cs.enemies[0], () => {});
    expect(cs.flags.bestHit?.card).toBe('strike');
    expect(cs.flags.playingCard).toBeUndefined();
    const e = cs.enemies[1];
    e.hp = 5; e.block = 0;
    dealDamage(cs, cs.player, e, 30, true);
    expect(cs.flags.bestHit).toEqual({ n: 30, card: undefined });
    expect(cs.flags.overkill?.[e.uid]).toBe(25);
    // 적이 나를 친 것은 세지 않는다
    dealDamage(cs, e.hp > 0 ? e : cs.enemies[0], cs.player, 50, true);
    expect(cs.flags.bestHit!.n).toBe(30);

    recordCombat(run, cs);
    expect(chronicleSummary(run).best).toEqual({ n: 30, card: undefined });
    expect(loadStats().bestHit).toEqual({ n: 30, card: undefined, cls: 'swordmaster' });
    expect(recordBestHit(12, 'strike', 'swordmaster' as CharacterClass)).toBe(false);
    expect(recordBestHit(44, 'strike', 'swordmaster' as CharacterClass)).toBe(true);
    expect(loadStats().bestHit!.n).toBe(44);
  });

  it('기기를 합치면 큰 쪽', () => {
    recordBestHit(50, 'bash', 'fighter');
    const a = JSON.parse(localStorage.getItem('dod_stats')!);
    const b = { ...a, bestHit: { n: 80, card: 'strike', cls: 'gunner' } };
    const m = mergeSnapshots({ store: { dod_stats: a }, updatedAt: 0 }, { store: { dod_stats: b }, updatedAt: 0 }).store;
    expect((m.dod_stats as { bestHit: { n: number } }).bestHit.n).toBe(80);
  });
});

describe('덱 통계', () => {
  it('비용 곡선·평균·종류·강화 수 — 저주는 빼고 X 비용은 따로', () => {
    startNewRun(4, 0, 'swordmaster');
    setScreen('map');
    const deck = getRun().player.deck;
    const up = deck.find((c) => c.defId === 'strike')!;
    up.upgraded = 1;
    deck.push(makeCard('wound'));
    const s = deckStats(deck);
    const playable = deck.length - 1;
    expect(s.curve.reduce((a, b) => a + b, 0) + s.x).toBe(playable);
    expect(s.attack + s.skill + s.power).toBe(playable);
    expect(s.upgraded).toBe(1);
    expect(s.avg).toBeGreaterThan(0);
  });
});
