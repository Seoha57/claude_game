// 카드 인장·챕터 기류·상점 변종·카드 바꾸기 (2026-12-23)
// test-setup.ts가 기류·상점 변종을 꺼 두므로 여기서 켜고 끈다.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, setScreen, startNextChapter, makeCard } from './state';
import { setLang } from './i18n';
import { CARD_DEFS, getEffectiveDef } from './content/cards';
import { SEAL_DEFS, SEAL_IDS, canSeal, SEAL_TUNING } from './content/seals';
import { CURRENT_TUNING, CURRENT_IDS, CURRENT_DEFS, activeCurrent, rollCurrent } from './run/currents';
import {
  SHOP_TUNING, buildShopItems, shopVariant, rollReward, restHealAmount, applyEventEffects,
  transformChoices, applyTransform, canTransform, eventFor, applyVictoryRewards,
} from './run/rules';
import { startCombat } from './combat/combat';
import { playCard } from './combat/effects';
import { renderMap } from './ui/map-ui';
import { renderShop } from './ui/shop-ui';
import { renderEvent } from './ui/event-ui';
import { EVENT_DEFS } from './content/events';
import { cardFace } from './ui/card-face';
import { ELITE_ENCOUNTERS } from './content/enemies';

const HANGUL = /[가-힣]/;

beforeEach(() => {
  localStorage.clear(); setLang('ko'); document.body.innerHTML = '';
  CURRENT_TUNING.on = false; CURRENT_TUNING.only = undefined;
  SHOP_TUNING.variantChance = 0; SHOP_TUNING.only = undefined;
});
afterEach(() => {
  setLang('ko');
  CURRENT_TUNING.on = false; CURRENT_TUNING.only = undefined;
  SHOP_TUNING.variantChance = 0; SHOP_TUNING.only = undefined;
});

const starter = (kind: 'attack' | 'skill') => getRun().player.deck.find((c) => CARD_DEFS[c.defId]?.rarity === 'starter' && CARD_DEFS[c.defId].type === kind)!;

describe('카드 인장', () => {
  it('정의에 덧씌워지고 설명 끝에 붙는다', () => {
    startNewRun(1, 0, 'swordmaster');
    const card = starter('attack');
    const base = getEffectiveDef(card);
    card.seal = 'guard';
    const sealed = getEffectiveDef(card);
    expect(sealed.effects.length).toBe(base.effects.length + 1);
    expect(sealed.effects[sealed.effects.length - 1]).toEqual({ kind: 'block', amount: SEAL_TUNING.guardBlock });
    expect(sealed.description.startsWith(base.description)).toBe(true);
    expect(sealed.description).toContain('🛡');
    card.seal = 'vanguard';
    expect(getEffectiveDef(card).innate).toBe(true);
    card.seal = 'keep';
    expect(getEffectiveDef(card).retain).toBe(true);
  });

  it('카드당 하나, 저주에는 못 새기고, 가벼움은 2코스트 이상만', () => {
    startNewRun(1, 0, 'swordmaster');
    const card = starter('attack');
    expect(canSeal(card, 'guard', getEffectiveDef(card))).toBe(true);
    card.seal = 'guard';
    expect(canSeal(card, 'flame', getEffectiveDef(card))).toBe(false);
    const wound = makeCard('wound');
    for (const id of SEAL_IDS) expect(canSeal(wound, id, getEffectiveDef(wound))).toBe(false);
    const cheap = Object.values(CARD_DEFS).find((d) => d.rarity === 'common' && d.cost === 1)!;
    const pricey = Object.values(CARD_DEFS).find((d) => d.rarity === 'common' && d.cost === 2)!;
    expect(SEAL_DEFS.light.canApply(cheap)).toBe(false);
    expect(SEAL_DEFS.light.canApply(pricey)).toBe(true);
    expect(SEAL_DEFS.light.apply(pricey).cost).toBe(1);
  });

  it('전투에서: 선봉 인장 카드는 첫 손패에, 수호 인장 카드는 낼 때 방어도', () => {
    startNewRun(3, 0, 'swordmaster');
    const run = getRun();
    const first = run.player.deck[run.player.deck.length - 1];
    first.seal = 'vanguard';
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    expect(cs.player.hand.some((c) => c.uid === first.uid)).toBe(true);

    startNewRun(3, 0, 'swordmaster');
    const run2 = getRun();
    const atk = run2.player.deck.find((c) => CARD_DEFS[c.defId]?.rarity === 'starter' && CARD_DEFS[c.defId].type === 'attack')!;
    atk.seal = 'guard';
    const cs2 = startCombat(run2.player, ['jaw_worm'], 1);
    if (!cs2.player.hand.includes(atk)) { cs2.player.hand.push(atk); cs2.player.draw = cs2.player.draw.filter((c) => c !== atk); }
    const blockBefore = cs2.player.block;
    playCard(cs2, atk, cs2.enemies[0], () => {});
    expect(cs2.player.block).toBe(blockBefore + SEAL_TUNING.guardBlock);
  });

  it('카드 칸 모서리에 인장 표시, 영어 설명에 한글이 없다', () => {
    startNewRun(1, 0, 'swordmaster');
    setLang('en');
    for (const id of SEAL_IDS) {
      const card = { ...starter('attack'), seal: id };
      if (!SEAL_DEFS[id].canApply(getEffectiveDef({ ...card, seal: undefined }))) continue;
      const face = cardFace(card);
      expect(face.querySelector('.seal-tag')?.textContent).toBe(SEAL_DEFS[id].icon);
      expect(face.textContent, id).not.toMatch(HANGUL);
      expect(face.querySelector('.seal-tag')?.getAttribute('data-tooltip'), id).not.toMatch(HANGUL);
    }
  });
});

describe('챕터 기류', () => {
  it('같은 런·같은 챕터면 같고, 바로 앞 챕터와 겹치지 않는다', () => {
    CURRENT_TUNING.on = true;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const a = getRun().current!.id;
      startNewRun(seed, 0, 'swordmaster');
      expect(getRun().current!.id).toBe(a);
      seen.add(a);
      startNextChapter();
      expect(getRun().current).toEqual({ ch: 2, id: expect.any(String) });
      expect(getRun().current!.id).not.toBe(a);
      expect(activeCurrent(getRun())).toBe(getRun().current!.id);
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it('오늘의 도전·무한 던전·4챕터에는 없다', () => {
    CURRENT_TUNING.on = true;
    startNewRun(5, 0, 'swordmaster');
    const run = getRun();
    expect(activeCurrent(run)).not.toBeNull();
    run.endless = { wave: 1, score: 0 };
    expect(activeCurrent(run)).toBeNull();
    run.endless = undefined;
    run.dailyConfig = { date: '2026-12-23', constraintId: 'x' };
    rollCurrent(run);
    expect(run.current).toBeUndefined();
    run.dailyConfig = undefined;
    run.chapter = 4;
    rollCurrent(run);
    expect(activeCurrent(run)).toBeNull();
  });

  it('기류마다 걸리는 곳에 걸린다', () => {
    CURRENT_TUNING.on = true;
    const at = (id: (typeof CURRENT_IDS)[number]) => {
      CURRENT_TUNING.only = id;
      startNewRun(11, 0, 'swordmaster');
      const run = getRun();
      run.floor = 3;
      return run;
    };
    const plain = () => { CURRENT_TUNING.on = false; startNewRun(11, 0, 'swordmaster'); const r = getRun(); r.floor = 3; return r; };

    const off = plain();
    const offReward = rollReward(off, false);
    const offRest = restHealAmount(off);
    const offShop = buildShopItems(off).find((i) => i.kind === 'relic')!.price;
    const offFight = startCombat(off.player, ['jaw_worm'], 7);
    const offHp = offFight.enemies[0].maxHp;
    const offHand = offFight.player.hand.length;
    CURRENT_TUNING.on = true;

    expect(rollReward(at('blood_moon'), false).cardChoices).toHaveLength(CURRENT_TUNING.bloodMoonCards);
    // 핏빛 달은 엘리트만 세진다
    expect(startCombat(at('blood_moon').player, [ELITE_ENCOUNTERS[0][0]], 7).enemies[0].statuses.strength ?? 0).toBeGreaterThanOrEqual(CURRENT_TUNING.bloodMoonStr);
    expect(startCombat(at('blood_moon').player, ['jaw_worm'], 7).enemies[0].statuses.strength ?? 0).toBe(0);
    expect(rollReward(at('gold_vein'), false).gold).toBe(Math.round(offReward.gold * CURRENT_TUNING.goldVeinGold));
    expect(startCombat(at('gold_vein').player, ['jaw_worm'], 7).enemies[0].maxHp).toBe(Math.round(offHp * CURRENT_TUNING.goldVeinHp));
    expect(restHealAmount(at('tailwind'))).toBe(Math.floor(offRest * CURRENT_TUNING.tailwindRest));
    const tw = startCombat(at('tailwind').player, ['jaw_worm'], 7);
    expect(tw.player.hand.length).toBe(offHand + CURRENT_TUNING.tailwindDraw);
    expect(buildShopItems(at('market_day')).find((i) => i.kind === 'relic')!.price).toBe(Math.round(offShop * CURRENT_TUNING.marketPrice));
    const bf = startCombat(at('bloody_field').player, ['jaw_worm'], 7);
    expect(bf.player.statuses.vulnerable).toBe(CURRENT_TUNING.bloodyVuln);
    expect(bf.enemies[0].statuses.vulnerable).toBe(CURRENT_TUNING.bloodyVuln);
    const sa = at('sanctuary');
    sa.player.hp = 10;
    applyVictoryRewards(sa, null);
    expect(sa.player.hp).toBeGreaterThanOrEqual(10 + CURRENT_TUNING.sanctuaryHeal);
  });

  it('지도 위에 한 줄로 보이고, 영어로는 한글이 없다', () => {
    CURRENT_TUNING.on = true;
    for (const id of CURRENT_IDS) {
      CURRENT_TUNING.only = id;
      startNewRun(2, 0, 'swordmaster');
      setScreen('map');
      setLang('ko');
      expect(renderMap().querySelector('.map-current .mc-name')?.textContent).toBe(CURRENT_DEFS[id].name);
      setLang('en');
      const bar = renderMap().querySelector('.map-current')!;
      expect(bar.textContent, id).not.toMatch(HANGUL);
      expect(bar.getAttribute('data-tooltip')).not.toMatch(HANGUL);
    }
  });
});

describe('상점 변종', () => {
  const shopRun = (seed = 21) => {
    startNewRun(seed, 0, 'swordmaster');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
    run.player.gold = 999;
    setScreen('shop');
    return run;
  };

  it('변종마다 물건이 다르다', () => {
    SHOP_TUNING.variantChance = 1;
    const kinds = (v: 'trader' | 'apothecary' | 'cursed') => {
      SHOP_TUNING.only = v;
      const items = buildShopItems(shopRun());
      expect(shopVariant(getRun())).toBe(v);
      const c = (k: string) => items.filter((i) => i.kind === k).length;
      return { card: c('card'), relic: c('relic'), potion: c('potion'), seal: c('seal'), transform: c('transform'), curse: items.filter((i) => i.curse).length };
    };
    expect(kinds('trader')).toEqual({ card: 3, relic: 1, potion: 1, seal: 0, transform: 2, curse: 0 });
    expect(kinds('apothecary')).toEqual({ card: 2, relic: 1, potion: SHOP_TUNING.potionCount, seal: 0, transform: 0, curse: 0 });
    expect(kinds('cursed')).toEqual({ card: 2, relic: 2, potion: 0, seal: 0, transform: 0, curse: 4 });
    // 반값
    const cursed = buildShopItems(shopRun()).find((i) => i.kind === 'relic')!;
    expect(cursed.price).toBe(75);
  });

  it('보통 상점에도 가끔 변종이 섞이고, 같은 칸이면 늘 같다', () => {
    SHOP_TUNING.variantChance = 0.45;
    const seen = new Set<string>();
    for (let seed = 1; seed < 80; seed++) {
      const run = shopRun(seed);
      const v = shopVariant(run);
      expect(shopVariant(run)).toBe(v);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual(['apothecary', 'cursed', 'normal', 'trader']);
  });

  it('저주 상인: 사면 저주가 따라오고, 되돌리면 둘 다 빠진다', () => {
    SHOP_TUNING.variantChance = 1; SHOP_TUNING.only = 'cursed';
    const run = shopRun(24);
    const deck0 = run.player.deck.length;
    const root = renderShop();
    expect(root.querySelector('h2')!.textContent).toContain('저주 상인');
    const card = root.querySelector<HTMLElement>('.card')!;
    card.click();
    expect(run.player.deck.length).toBe(deck0 + 2);
    expect(run.player.deck.some((c) => ['wound', 'decay', 'parasite', 'doubt'].includes(c.defId))).toBe(true);
    root.querySelector<HTMLButtonElement>('.shop-undo')!.click();
    expect(run.player.deck.length).toBe(deck0);
    expect(run.player.gold).toBe(999);
  });

  // 상점 화면은 칸마다 진열을 기억한다(seed·챕터·칸) — 테스트마다 시드를 달리한다
  it('인장 새기기: 고른 카드에 새기고 되돌릴 수 있다', () => {
    const run = shopRun(22);
    const root = renderShop();
    const item = buildShopItems(run).find((i) => i.kind === 'seal')!;
    const btn = root.querySelector<HTMLButtonElement>('.shop-seal button')!;
    btn.click();
    const pick = root.querySelector<HTMLElement>('.card')!;
    const name = pick.querySelector('.card-name')!.textContent;
    pick.click();
    const sealed = run.player.deck.filter((c) => c.seal);
    expect(sealed).toHaveLength(1);
    expect(sealed[0].seal).toBe(item.id);
    expect(getEffectiveDef(sealed[0]).name).toBe(name);
    expect(run.player.gold).toBe(999 - item.price);
    root.querySelector<HTMLButtonElement>('.shop-seal .shop-undo')!.click();
    expect(run.player.deck.some((c) => c.seal)).toBe(false);
    expect(run.player.gold).toBe(999);
  });

  it('카드 교환상: 카드를 고르고 후보 셋 중 하나로 바꾸며, 되돌리면 원래 카드가 돌아온다', () => {
    SHOP_TUNING.variantChance = 1; SHOP_TUNING.only = 'trader';
    const run = shopRun(23);
    const before = run.player.deck.map((c) => c.uid);
    const root = renderShop();
    root.querySelector<HTMLButtonElement>('.shop-transform button')!.click();
    const first = root.querySelector<HTMLElement>('.card')!;
    first.click();
    const choices = [...root.querySelectorAll<HTMLElement>('.card')];
    expect(choices).toHaveLength(3);
    choices[1].click();
    const after = run.player.deck.map((c) => c.uid);
    expect(after.filter((u) => !before.includes(u))).toHaveLength(1);
    expect(run.player.deck.length).toBe(before.length);
    root.querySelector<HTMLButtonElement>('.shop-transform .shop-undo')!.click();
    expect(run.player.deck.map((c) => c.uid)).toEqual(before);
  });

  it('바꾸기 후보는 같은 희귀도(기본 카드는 커먼), 자기 자신은 없다, 저주는 못 바꾼다', () => {
    const run = shopRun();
    const s = starter('attack');
    const ch = transformChoices(run, s);
    expect(ch).toHaveLength(3);
    for (const id of ch) { expect(CARD_DEFS[id].rarity).toBe('common'); expect(id).not.toBe(s.defId); }
    expect(transformChoices(run, s)).toEqual(ch);
    const w = makeCard('wound'); run.player.deck.push(w);
    expect(canTransform(run, w)).toBe(false);
    const up = starter('skill'); up.upgraded = 1;
    const next = applyTransform(run, up.uid, transformChoices(run, up)[0])!;
    expect(next.upgraded).toBe(1);
  });

  it('변종 상점 화면을 영어로 그려도 한글이 없다', () => {
    SHOP_TUNING.variantChance = 1;
    let seed = 30;
    for (const v of ['trader', 'apothecary', 'cursed'] as const) {
      SHOP_TUNING.only = v;
      shopRun(seed++);
      setLang('en');
      const root = renderShop();
      expect(root.textContent, v).not.toMatch(HANGUL);
      setLang('ko');
    }
    SHOP_TUNING.variantChance = 0;
    shopRun(seed);
    setLang('en');
    expect(renderShop().textContent).not.toMatch(HANGUL);
  });
});

describe('인장·바꾸기 이벤트', () => {
  it('떠돌이 각인사: 기본 카드가 아닌 카드부터 새긴다', () => {
    startNewRun(4, 0, 'swordmaster');
    const run = getRun();
    run.player.deck.push(makeCard(Object.values(CARD_DEFS).find((d) => d.rarity === 'uncommon' && d.cost >= 0 && !d.id.includes('_'))!.id));
    const g = applyEventEffects(run, [{ kind: 'seal_random', seal: 'flame' }]);
    expect(g.sealed).toHaveLength(1);
    expect(CARD_DEFS[g.sealed![0].defId].rarity).not.toBe('starter');
    expect(g.sealed![0].seal).toBe('flame');
  });

  it('일렁이는 연못: 기본 카드 두 장을 바꾼다', () => {
    startNewRun(4, 0, 'swordmaster');
    const run = getRun();
    const n = run.player.deck.length;
    const g = applyEventEffects(run, [{ kind: 'transform_starter', count: 2 }]);
    expect(g.transformed).toHaveLength(2);
    expect(run.player.deck.length).toBe(n);
    for (const tr of g.transformed!) expect(CARD_DEFS[tr.to.defId].rarity).toBe('common');
  });

  it('두 이벤트를 고르면 결과에 카드가 보이고, 영어로는 한글이 없다', () => {
    for (const id of ['wandering_engraver', 'mirror_pond']) {
      const ev = EVENT_DEFS.find((e) => e.id === id)!;
      let found = false;
      for (let seed = 1; seed < 2000 && !found; seed++) {
        startNewRun(seed, 0, 'swordmaster');
        const run = getRun();
        const node = run.map.find((m) => m.kind === 'event');
        if (!node) continue;
        run.currentNodeId = node.id; run.floor = node.y;
        if (eventFor(run).id !== id) continue;
        found = true;
        run.player.gold = 200;
        setLang('en');
        setScreen('event');
        const root = renderEvent();
        expect(root.textContent, id).not.toMatch(HANGUL);
        root.querySelectorAll<HTMLButtonElement>('.event-choice')[0].click();
        expect(root.querySelectorAll('.event-gain-cards .card').length, id).toBeGreaterThan(0);
        expect(root.textContent, id).not.toMatch(HANGUL);
        setLang('ko');
      }
      expect(found, `${ev.title}이 2000판 안에 안 나왔다`).toBe(true);
    }
  });
});

describe('지난 런 자세히 — 인장', () => {
  it('덱 기록에 인장이 남고, 묶을 때 인장이 다른 카드는 따로 센다', async () => {
    const { parseDeckEntry, groupDeck } = await import('./ui/history-ui');
    expect(parseDeckEntry('strike+1@guard')).toEqual({ id: 'strike', up: 1, seal: 'guard' });
    expect(parseDeckEntry('strike@flame')).toEqual({ id: 'strike', up: 0, seal: 'flame' });
    expect(parseDeckEntry('strike+2')).toEqual({ id: 'strike', up: 2 });
    expect(parseDeckEntry('strike@nope')).toEqual({ id: 'strike', up: 0 });
    const g = groupDeck(['strike', 'strike', 'strike@guard']);
    expect(g.find((x) => x.seal === 'guard')?.n).toBe(1);
    expect(g.find((x) => !x.seal)?.n).toBe(2);
  });
});
