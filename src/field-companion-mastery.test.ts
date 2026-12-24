// 전장 물체·동행 용병·카드 숙련 (2026-12-24)
// test-setup.ts가 셋 다 꺼 두므로 여기서 켜고 끈다.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, setScreen, setCombat } from './state';
import { setLang } from './i18n';
import { CARD_DEFS, getEffectiveDef } from './content/cards';
import { ENEMY_DEFS } from './content/enemies';
import { FIELD_TUNING, FIELD_OBJECT_IDS, fieldObjectFor, kegDamage, springHeal, totemHeal } from './content/field-objects';
import { COMPANION_TUNING, COMPANION_IDS, activeCompanion, hireCompanion } from './content/companions';
import { MASTERY_TUNING, isMastered } from './content/mastery';
import { buildShopItems, applyEventEffects, applyVictoryRewards, encounterFor, eventFor } from './run/rules';
import { startCombat, endPlayerTurn } from './combat/combat';
import { playCard, dealDamage } from './combat/effects';
import { foesDown } from './combat/foes';
import { renderCombat } from './ui/combat-ui';
import { renderMap } from './ui/map-ui';
import { renderShop } from './ui/shop-ui';
import { renderEvent } from './ui/event-ui';
import { cardFace } from './ui/card-face';
import { EVENT_DEFS } from './content/events';
import type { CardInstance } from './types';

const HANGUL = /[가-힣]/;
const off = () => {
  FIELD_TUNING.on = false; FIELD_TUNING.only = undefined;
  COMPANION_TUNING.on = false; COMPANION_TUNING.only = undefined;
  MASTERY_TUNING.on = false;
};
beforeEach(() => { localStorage.clear(); setLang('ko'); document.body.innerHTML = '<div id="app"></div>'; off(); });
afterEach(() => { setLang('ko'); off(); setCombat(null); });

const hit = (cs: ReturnType<typeof startCombat>, i: number, n: number) => dealDamage(cs, { statuses: {} }, cs.enemies[i], n, false);

describe('전장 물체', () => {
  it('보통·엘리트 칸에 가끔, 같은 칸이면 늘 같고, 오늘의 도전·무한 던전·4챕터에는 없다', () => {
    FIELD_TUNING.on = true;
    let seen = 0, total = 0;
    for (let seed = 1; seed < 200; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      for (const n of run.map.filter((m) => m.kind === 'combat' || m.kind === 'elite')) {
        total++;
        const a = fieldObjectFor(run, n.kind, n.x, n.y);
        expect(fieldObjectFor(run, n.kind, n.x, n.y)).toBe(a);
        if (a) { seen++; expect(FIELD_OBJECT_IDS).toContain(a); }
      }
      for (const n of run.map.filter((m) => m.kind === 'shop' || m.kind === 'boss')) expect(fieldObjectFor(run, n.kind, n.x, n.y)).toBeNull();
      run.chapter = 4;
      expect(run.map.every((n) => fieldObjectFor(run, n.kind, n.x, n.y) === null)).toBe(true);
    }
    const rate = seen / total;
    expect(rate).toBeGreaterThan(FIELD_TUNING.chance * 0.6);
    expect(rate).toBeLessThan(FIELD_TUNING.chance * 1.1);
    FIELD_TUNING.on = false;
    startNewRun(5, 0, 'swordmaster');
    expect(getRun().map.every((n) => fieldObjectFor(getRun(), n.kind, n.x, n.y) === null)).toBe(true);
  });

  it('전투에 물체가 끝에 붙고, 물체만 남으면 이긴다', () => {
    FIELD_TUNING.on = true; FIELD_TUNING.only = 'war_banner';
    let found = false;
    for (let seed = 1; seed < 100 && !found; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      const n = run.map.find((m) => m.kind === 'combat' && fieldObjectFor(run, m.kind, m.x, m.y));
      if (!n) continue;
      found = true;
      run.currentNodeId = n.id; run.floor = n.y;
      const enc = encounterFor(run, n);
      expect(enc[enc.length - 1]).toBe('war_banner');
      const cs = startCombat(run.player, enc, 1);
      expect(foesDown(cs)).toBe(false);
      cs.enemies.forEach((e, i) => { if (e.defId !== 'war_banner') hit(cs, i, 999); });
      expect(foesDown(cs)).toBe(true);
    }
    expect(found).toBe(true);
  });

  it('화약통은 부서지면 다른 적에게 터지고, 샘은 나를 고친다', () => {
    FIELD_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm', 'powder_keg'], 1);
    const hp0 = cs.enemies[0].hp;
    hit(cs, 1, 999);
    expect(cs.enemies[0].hp).toBe(Math.max(0, hp0 - kegDamage(run)));
    hit(cs, 1, 999); // 두 번 터지지 않는다
    expect(cs.enemies[0].hp).toBe(Math.max(0, hp0 - kegDamage(run)));

    const cs2 = startCombat(run.player, ['jaw_worm', 'healing_spring'], 1);
    cs2.player.hp = 10;
    hit(cs2, 1, 999);
    expect(cs2.player.hp).toBe(10 + springHeal(run));
  });

  it('토템은 적 턴마다 다른 적을 고치고, 깃발은 힘을 준다 — 물체끼리는 안 준다', () => {
    FIELD_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm', 'healing_totem', 'war_banner'], 1);
    cs.enemies[0].hp -= 10;
    const hp = cs.enemies[0].hp;
    ENEMY_DEFS.healing_totem.act(cs, cs.enemies[1]);
    expect(cs.enemies[0].hp).toBe(hp + totemHeal(run));
    ENEMY_DEFS.war_banner.act(cs, cs.enemies[2]);
    expect(cs.enemies[0].statuses.strength).toBe(FIELD_TUNING.bannerStr);
    expect(cs.enemies[1].statuses.strength ?? 0).toBe(0);
  });

  it('물체가 있는 전투를 영어로 그려도 한글이 없다', () => {
    FIELD_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    setLang('en');
    const cs = startCombat(run.player, ['jaw_worm', ...FIELD_OBJECT_IDS], 1);
    setCombat(cs); setScreen('combat');
    for (let t = 0; t < 2 && cs.phase === 'player'; t++) {
      document.body.innerHTML = '<div id="app"></div>';
      const root = renderCombat();
      expect(root.querySelectorAll('.enemy.is-object').length).toBe(FIELD_OBJECT_IDS.length);
      expect(root.textContent).not.toMatch(HANGUL);
      for (const e of root.querySelectorAll('[data-tooltip]')) expect(e.getAttribute('data-tooltip')).not.toMatch(HANGUL);
      endPlayerTurn(cs);
    }
    hit(cs, 1, 999);
    for (const l of cs.log) expect(l.en).not.toMatch(HANGUL);
  });
});

describe('동행 용병', () => {
  const fight = () => {
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm', 'jaw_worm'], 1);
    return { run, cs };
  };

  it('방패병은 내 턴 시작에 방어도, 궁수는 무작위 적, 창병은 내 턴 끝에 맨 앞 적', () => {
    COMPANION_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    hireCompanion(getRun(), 'shieldbearer');
    let { cs } = fight();
    expect(cs.player.block).toBe(COMPANION_TUNING.shieldBlock);

    hireCompanion(getRun(), 'archer');
    ({ cs } = fight());
    const lost = cs.enemies.reduce((a, e) => a + (e.maxHp - e.hp), 0);
    expect(lost).toBe(COMPANION_TUNING.archerDmg);

    hireCompanion(getRun(), 'spearman');
    ({ cs } = fight());
    const hp0 = cs.enemies[0].hp;
    cs.enemies[0].block = 0;
    endPlayerTurn(cs);
    expect(cs.enemies[0].hp).toBe(hp0 - COMPANION_TUNING.spearDmg);
  });

  it('물체는 노리지 않는다', () => {
    COMPANION_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    hireCompanion(getRun(), 'archer');
    for (let s = 1; s < 20; s++) {
      const cs = startCombat(getRun().player, ['powder_keg', 'jaw_worm', 'war_banner'], s);
      expect(cs.enemies[0].hp).toBe(cs.enemies[0].maxHp);
      expect(cs.enemies[2].hp).toBe(cs.enemies[2].maxHp);
    }
  });

  it('이길 때마다 하나씩 줄고 다 되면 떠난다, 약초꾼은 회복', () => {
    COMPANION_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    hireCompanion(run, 'herbalist');
    run.player.hp = 20;
    for (let i = 0; i < COMPANION_TUNING.fights; i++) {
      expect(activeCompanion(run)).toBe('herbalist');
      const r = applyVictoryRewards(run, null);
      expect(r.companionHealed).toBe(COMPANION_TUNING.herbHeal);
      expect(r.companionLeft).toBe(i === COMPANION_TUNING.fights - 1 ? 'herbalist' : null);
    }
    expect(activeCompanion(run)).toBeNull();
    expect(run.player.hp).toBe(20 + COMPANION_TUNING.herbHeal * COMPANION_TUNING.fights);
  });

  it('꺼져 있거나 오늘의 도전·무한 던전이면 없다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    hireCompanion(run, 'shieldbearer');
    expect(activeCompanion(run)).toBeNull();
    COMPANION_TUNING.on = true;
    expect(activeCompanion(run)).toBe('shieldbearer');
    run.endless = { wave: 1 } as never;
    expect(activeCompanion(run)).toBeNull();
  });

  it('이벤트 hire로 고용하고, 상점에서 사고 되돌린다', () => {
    COMPANION_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    applyEventEffects(getRun(), [{ kind: 'hire', companion: 'archer' }]);
    expect(activeCompanion(getRun())).toBe('archer');

    let found = false;
    for (let seed = 1; seed < 200 && !found; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
      n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
      const item = buildShopItems(run).find((i) => i.kind === 'companion');
      if (!item) continue;
      found = true;
      expect(COMPANION_IDS).toContain(item.id);
      run.player.gold = 999;
      setScreen('shop');
      setLang('en');
      const root = renderShop();
      expect(root.querySelector('.shop-companion')!.textContent).not.toMatch(HANGUL);
      root.querySelector<HTMLButtonElement>('.shop-companion button')!.click();
      expect(activeCompanion(run)).toBe(item.id);
      expect(run.player.gold).toBe(999 - item.price);
      root.querySelector<HTMLButtonElement>('.shop-companion .shop-undo')!.click();
      expect(activeCompanion(run)).toBeNull();
      expect(run.player.gold).toBe(999);
      // 데리고 있으면 상점에 안 나온다
      hireCompanion(run, 'spearman');
      expect(buildShopItems(run).some((i) => i.kind === 'companion')).toBe(false);
    }
    expect(found).toBe(true);
  });

  it('용병 야영지 이벤트·지도 줄·전투 칩을 영어로 그려도 한글이 없다', () => {
    COMPANION_TUNING.on = true;
    const ev = EVENT_DEFS.find((e) => e.id === 'mercenary_camp')!;
    let found = false;
    for (let seed = 1; seed < 3000 && !found; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      const node = run.map.find((m) => m.kind === 'event');
      if (!node) continue;
      run.currentNodeId = node.id; run.floor = node.y;
      if (eventFor(run).id !== ev.id) continue;
      found = true;
      run.player.gold = 200;
      setLang('en');
      setScreen('event');
      const root = renderEvent();
      expect(root.textContent).not.toMatch(HANGUL);
      root.querySelectorAll<HTMLButtonElement>('.event-choice')[2].click();
      expect(activeCompanion(run)).toBe('archer');
      expect(root.textContent).not.toMatch(HANGUL);
    }
    expect(found, '용병 야영지가 3000판 안에 안 나왔다').toBe(true);
    for (const id of COMPANION_IDS) {
      hireCompanion(getRun(), id);
      setScreen('map');
      const map = renderMap();
      expect(map.querySelector('.map-companion')!.textContent).not.toMatch(HANGUL);
      const cs = startCombat(getRun().player, ['jaw_worm'], 1);
      setCombat(cs); setScreen('combat');
      const root = renderCombat();
      const chip = root.querySelector('.companion-badge')!;
      expect(chip.getAttribute('data-tooltip')).not.toMatch(HANGUL);
      endPlayerTurn(cs);
      for (const l of cs.log) expect(l.en, id).not.toMatch(HANGUL);
    }
  });
});

describe('카드 숙련', () => {
  const pickCard = () => {
    const run = getRun();
    const id = Object.keys(CARD_DEFS).find((k) => {
      const d = CARD_DEFS[k];
      return k.startsWith('s') === false && d.rarity === 'common' && d.cost === 1 && d.effects[0]?.kind === 'damage' && !(d.effects[0] as { times?: number }).times;
    })!;
    const card: CardInstance = { uid: 'mastery-test', defId: id };
    run.player.deck.push(card);
    return card;
  };

  it('덱의 카드를 정한 횟수만큼 내면 숙련 — 첫 데미지가 오르고 설명에 ★', () => {
    MASTERY_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const card = pickCard();
    const base = getEffectiveDef(card);
    for (let i = 0; i < MASTERY_TUNING.plays; i++) {
      const cs = startCombat(run.player, ['jaw_worm'], i + 1);
      const inst = cs.player.draw.find((c) => c.uid === card.uid) ?? cs.player.hand.find((c) => c.uid === card.uid)!;
      cs.player.draw = cs.player.draw.filter((c) => c !== inst);
      if (!cs.player.hand.includes(inst)) cs.player.hand.push(inst);
      cs.player.energy = 9;
      playCard(cs, inst, cs.enemies[0], () => {});
      if (i === MASTERY_TUNING.plays - 1) expect(cs.log.some((l) => l.ko.includes('숙련'))).toBe(true);
    }
    expect(isMastered(card)).toBe(true);
    const m = getEffectiveDef(card);
    expect((m.effects[0] as { amount: number }).amount).toBe((base.effects[0] as { amount: number }).amount + MASTERY_TUNING.bonus);
    expect(m.description).toContain('★');
    const face = cardFace(card);
    expect(face.querySelector('.mastery-tag.done')).not.toBeNull();
    setLang('en');
    expect(getEffectiveDef(card).description).not.toMatch(HANGUL);
    expect(cardFace(card).querySelector('.mastery-tag')!.getAttribute('data-tooltip')).not.toMatch(HANGUL);
  });

  it('기본 카드는 세지 않고, 꺼져 있으면 아무 일 없다', () => {
    MASTERY_TUNING.on = true;
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const strike = run.player.deck.find((c) => CARD_DEFS[c.defId]?.rarity === 'starter' && CARD_DEFS[c.defId].type === 'attack')!;
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    const inst = [...cs.player.hand, ...cs.player.draw].find((c) => c.uid === strike.uid)!;
    if (!cs.player.hand.includes(inst)) { cs.player.hand.push(inst); cs.player.draw = cs.player.draw.filter((c) => c !== inst); }
    playCard(cs, inst, cs.enemies[0], () => {});
    expect(strike.plays ?? 0).toBe(0);
    MASTERY_TUNING.on = false;
    const card = pickCard();
    card.plays = 99;
    expect(getEffectiveDef(card).description).not.toContain('★');
  });
});
