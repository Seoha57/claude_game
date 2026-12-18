// 덱·유물에 반응하는 이벤트 선택지 (2026-12-18)
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { startNewRun, getRun, makeCard } from '../state';
import { EVENT_DEFS, isRevealCondition } from '../content/events';
import { RELIC_DEFS } from '../content/relics';
import { CARD_DEFS } from '../content/cards';
import { canPickEventChoice, isEventChoiceVisible, applyEventEffects } from './rules';

beforeEach(() => localStorage.clear());

// 화면 시험에서 그 이벤트를 띄우려고 — 나머지는 진짜 규칙 그대로
const forced = vi.hoisted(() => ({ e: null as import('../content/events').EventDef | null }));
vi.mock('./rules', async (orig) => {
  const m = await orig<typeof import('./rules')>();
  return { ...m, eventFor: (run: Parameters<typeof m.eventFor>[0]) => forced.e ?? m.eventFor(run) };
});

const reveal = EVENT_DEFS.flatMap((e) => e.choices.filter((c) => isRevealCondition(c.condition)).map((c) => ({ e, c })));

describe('런에 반응하는 이벤트 선택지', () => {
  it('서른 개 넘게 있고, 가리키는 유물은 모두 있는 유물이다', () => {
    expect(reveal.length).toBeGreaterThanOrEqual(30);
    for (const { c } of reveal) {
      if (c.condition!.kind === 'relic') for (const id of c.condition!.ids) expect(RELIC_DEFS[id], id).toBeTruthy();
    }
  });

  it('조건이 안 맞으면 숨고, 맞으면 보인다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const whet = reveal.find(({ e }) => e.id === 'forge_master')!.c;
    expect(isEventChoiceVisible(run, whet)).toBe(false);
    run.player.relics.push('whetstone');
    expect(isEventChoiceVisible(run, whet)).toBe(true);

    const curse = reveal.find(({ e }) => e.id === 'old_altar')!.c;
    run.player.deck = run.player.deck.filter((c) => c.defId !== 'wound');
    expect(canPickEventChoice(run, curse)).toBe(false);
    run.player.deck.push(makeCard('doubt'));
    expect(canPickEventChoice(run, curse)).toBe(true);

    const potion = reveal.find(({ e }) => e.id === 'wounded_mercenary')!.c;
    run.player.potions = [];
    expect(isEventChoiceVisible(run, potion)).toBe(false);
    run.player.potions = ['health'];
    expect(isEventChoiceVisible(run, potion)).toBe(true);

    // 골드 조건은 예전처럼 늘 보인다 (흐리게)
    const gold = EVENT_DEFS.find((e) => e.id === 'merchant_deal')!.choices[0];
    run.player.gold = 0;
    expect(isEventChoiceVisible(run, gold)).toBe(true);
    expect(canPickEventChoice(run, gold)).toBe(false);
  });

  it('카드 종류·강화 수 조건은 덱을 센다 (저주는 세지 않는다)', () => {
    startNewRun(2, 0, 'swordmaster');
    const run = getRun();
    const blade = reveal.find(({ e }) => e.id === 'cursed_blade')!.c; // 공격 9장
    const attacks = () => run.player.deck.filter((c) => CARD_DEFS[c.defId].type === 'attack').length;
    while (attacks() < 8) run.player.deck.push(makeCard('strike'));
    expect(canPickEventChoice(run, blade)).toBe(false);
    run.player.deck.push(makeCard('strike'));
    expect(canPickEventChoice(run, blade)).toBe(true);

    const vet = reveal.find(({ e }) => e.id === 'old_veteran')!.c; // 강화 5장
    run.player.deck.forEach((c, i) => { c.upgraded = i < 4 ? 1 : 0; });
    expect(canPickEventChoice(run, vet)).toBe(false);
    run.player.deck[4].upgraded = 1;
    expect(canPickEventChoice(run, vet)).toBe(true);
  });

  it('저주·기본 카드를 없애고, 물약을 내고, 종류별로 강화한다', () => {
    startNewRun(3, 0, 'swordmaster');
    const run = getRun();
    run.player.deck.push(makeCard('wound'), makeCard('doubt'));
    const before = run.player.deck.length;
    const g1 = applyEventEffects(run, [{ kind: 'remove_curse', count: 2 }]);
    expect(run.player.deck.length).toBe(before - 2);
    expect(g1.removed.sort()).toEqual(['doubt', 'wound']);

    const strikes = run.player.deck.filter((c) => c.defId === 'strike').length;
    const unique = run.player.deck.filter((c) => run.player.deck.filter((d) => d.defId === c.defId).length === 1).map((c) => c.defId);
    const g2 = applyEventEffects(run, [{ kind: 'remove_starter', count: 1 }]);
    expect(g2.removed).toHaveLength(1);
    expect(CARD_DEFS[g2.removed[0]].rarity).toBe('starter');
    // 한 장뿐인 직업 고유 시작 카드는 건드리지 않는다
    for (const id of unique) expect(run.player.deck.some((c) => c.defId === id)).toBe(true);
    expect(run.player.deck.filter((c) => c.defId === 'strike').length).toBeLessThanOrEqual(strikes);

    run.player.potions = ['health', 'fire'];
    applyEventEffects(run, [{ kind: 'lose_potion', count: 1 }]);
    expect(run.player.potions).toEqual(['fire']);

    run.player.deck.forEach((c) => { c.upgraded = 0; });
    const g3 = applyEventEffects(run, [{ kind: 'upgrade_type', type: 'attack', count: 3 }]);
    expect(g3.upgraded).toHaveLength(3);
    for (const u of g3.upgraded) expect(CARD_DEFS[u.defId].type).toBe('attack');
  });
});

describe('열린 선택지 화면 — 영어', () => {
  it('서른두 개 모두 꼬리표·선택지·효과 칩·결과가 영어로 나온다', async () => {
    const i18n = await import('../i18n');
    const { renderEvent } = await import('../ui/event-ui');
    i18n.setLang('en');
    try {
      let seed = 100;
      for (const { e } of reveal.filter((x, i, a) => a.findIndex((y) => y.e.id === x.e.id) === i)) {
        // 이벤트 화면은 푼 이벤트를 (시드·챕터·칸)으로 기억해 결과부터 보여 주니 시드를 바꿔 가며
        startNewRun(seed++, 0, 'swordmaster');
        const run = getRun();
        // 모든 조건이 맞게
        run.player.relics.push(...new Set(reveal.flatMap(({ c }) => (c.condition!.kind === 'relic' ? c.condition!.ids : []))));
        for (let i = 0; i < 10; i++) run.player.deck.push(makeCard('strike'), makeCard('defend'));
        for (const id of ['inflame', 'metallicize_card', 'demon_form']) run.player.deck.push(makeCard(id));
        run.player.deck.forEach((c, i) => { if (i < 6 && CARD_DEFS[c.defId].type !== 'power') c.upgraded = 1; });
        run.player.deck.push(makeCard('wound'));
        run.player.potions = ['health'];
        forced.e = e;
        document.body.innerHTML = '';
        const root = renderEvent();
        document.body.appendChild(root);
        const unlocked = [...root.querySelectorAll('.event-choice.unlocked')];
        expect(unlocked.length, e.id).toBeGreaterThan(0);
        // 열린 선택지는 맨 위에
        expect(root.querySelector('.event-choice')!.classList.contains('unlocked'), e.id).toBe(true);
        (unlocked[0] as HTMLButtonElement).click();
        const text = root.textContent ?? '';
        expect(text.match(/[가-힣]+/g), `${e.id}: ${text}`).toBeNull();
      }
    } finally {
      forced.e = null;
      i18n.setLang('ko');
    }
  });
});
