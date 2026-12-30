// 런 진행 규칙 — 전투 밖에서 벌어지는 일들.
//
// 원래 reward-ui / shop-ui / rest-ui / map-ui / combat-ui 안에 흩어져 있었다.
// DOM과 섞여 있어서 시뮬레이터가 쓸 수 없었고, 그래서 시뮬은 보상·상점·모닥불을
// 아예 재현하지 않았다 (시작 덱으로만 싸웠다). 여기로 끄집어내서 UI와 시뮬이
// 같은 함수를 부른다 — 시뮬 숫자가 실제 게임과 어긋나지 않는다.
//
// 규칙만 둔다. 도감 기록·효과음·리렌더 같은 부수효과는 UI 쪽에 남겨둔다.

import { activeRegion } from './regions';
import { releasedEncounters, isEventReleased, isCardReleased } from '../release';
import {
  COMMON_CARDS, UNCOMMON_CARDS, RARE_CARDS,
  GUNNER_COMMON_CARDS, GUNNER_UNCOMMON_CARDS, GUNNER_RARE_CARDS,
  FIGHTER_COMMON_CARDS, FIGHTER_UNCOMMON_CARDS, FIGHTER_RARE_CARDS,
  MAGICIAN_COMMON_CARDS, MAGICIAN_UNCOMMON_CARDS, MAGICIAN_RARE_CARDS,
  PRIEST_COMMON_CARDS, PRIEST_UNCOMMON_CARDS, PRIEST_RARE_CARDS,
  THIEF_COMMON_CARDS, THIEF_UNCOMMON_CARDS, THIEF_RARE_CARDS,
  SUMMONER_COMMON_CARDS, SUMMONER_UNCOMMON_CARDS, SUMMONER_RARE_CARDS,
  ENGINEER_COMMON_CARDS, ENGINEER_UNCOMMON_CARDS, ENGINEER_RARE_CARDS,
  GAMBLER_COMMON_CARDS, GAMBLER_UNCOMMON_CARDS, GAMBLER_RARE_CARDS,
  BLOOD_MAGE_COMMON_CARDS, BLOOD_MAGE_UNCOMMON_CARDS, BLOOD_MAGE_RARE_CARDS,
  KNIGHT_COMMON_CARDS, KNIGHT_UNCOMMON_CARDS, KNIGHT_RARE_CARDS,
  BARD_COMMON_CARDS, BARD_UNCOMMON_CARDS, BARD_RARE_CARDS,
  canUpgrade, getEffectiveDef, CARD_DEFS,
} from '../content/cards';
import { pickableRelics, ELITE_RELICS, BOSS_RELICS, getActiveSynergies, synergyHintsFor } from '../content/relics';
import { POTION_LIST, POTION_DEFS } from '../content/potions';
import { isCardUnlocked, isRelicUnlocked } from '../unlocks';
import { getModifiers } from '../ascension';
import { makeRng, pick, shuffle } from '../rng';
import {
  EASY_ENCOUNTERS, NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, BOSS_ENCOUNTERS,
  CH2_NORMAL_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS, REGION_ENCOUNTERS,
  CH3_NORMAL_ENCOUNTERS, CH3_ELITE_ENCOUNTERS, CH3_BOSS_ENCOUNTERS,
  CH4_NORMAL_ENCOUNTERS, CH4_ELITE_ENCOUNTERS, CH4_BOSS_ENCOUNTERS,
  pickEncounter,
  TREASURE_GOBLIN,
  ENEMY_DEFS,
} from '../content/enemies';
import { applyStatus } from '../combat/statuses';
import { drawCards, maybeTriggerPhase } from '../combat/effects';
import { EVENT_DEFS } from '../content/events';
import { activeSeason } from '../season';
import { activeCurrent, currentGoldMult, CURRENT_TUNING } from './currents';
import { SEAL_IDS, canSeal } from '../content/seals';
import { applyEliteAffix, ELITE_AFFIX_TUNING } from '../content/elite-affixes';
import { rollBlessings } from '../content/neow';
import type { NeowBlessing } from '../content/neow';
import type { EventChoice, EventDef, EventEffect } from '../content/events';
import { isRevealCondition } from '../content/events';
import { makeCard, canAddCard } from '../state';
import { towerHpMult, towerStrBonus } from '../tower';
import { TOWER_FLOORS, TOWER_FLOOR_TUNING, towerFloorKind, hasTowerReward, towerEquivWave, towerFloorHpMult, towerFloorStr, towerEffectiveKind, towerHasBranch } from '../tower-floors';
import type { CardDef, CardInstance, CombatState, Effect, Enemy, MapNode, RelicDef, RunState } from '../types';
import { fieldObjectFor } from '../content/field-objects';
import { activeCompanion, companionAfterWin, companionsApply, hireCompanion, COMPANION_IDS, COMPANION_TUNING, type CompanionId } from '../content/companions';

// ── 카드 풀 ──

export interface CardPools {
  common: CardDef[];
  uncommon: CardDef[];
  rare: CardDef[];
}

const CLASS_POOLS: Record<string, CardDef[][]> = {
  gunner:     [GUNNER_COMMON_CARDS,     GUNNER_UNCOMMON_CARDS,     GUNNER_RARE_CARDS],
  fighter:    [FIGHTER_COMMON_CARDS,    FIGHTER_UNCOMMON_CARDS,    FIGHTER_RARE_CARDS],
  magician:   [MAGICIAN_COMMON_CARDS,   MAGICIAN_UNCOMMON_CARDS,   MAGICIAN_RARE_CARDS],
  priest:     [PRIEST_COMMON_CARDS,     PRIEST_UNCOMMON_CARDS,     PRIEST_RARE_CARDS],
  thief:      [THIEF_COMMON_CARDS,      THIEF_UNCOMMON_CARDS,      THIEF_RARE_CARDS],
  summoner:   [SUMMONER_COMMON_CARDS,   SUMMONER_UNCOMMON_CARDS,   SUMMONER_RARE_CARDS],
  engineer:   [ENGINEER_COMMON_CARDS,   ENGINEER_UNCOMMON_CARDS,   ENGINEER_RARE_CARDS],
  gambler:    [GAMBLER_COMMON_CARDS,    GAMBLER_UNCOMMON_CARDS,    GAMBLER_RARE_CARDS],
  blood_mage: [BLOOD_MAGE_COMMON_CARDS, BLOOD_MAGE_UNCOMMON_CARDS, BLOOD_MAGE_RARE_CARDS],
  knight:     [KNIGHT_COMMON_CARDS,     KNIGHT_UNCOMMON_CARDS,     KNIGHT_RARE_CARDS],
  bard:       [BARD_COMMON_CARDS,       BARD_UNCOMMON_CARDS,       BARD_RARE_CARDS],
};

function filterUnlocked(pool: CardDef[], ignoreLocks: boolean): CardDef[] {
  if (ignoreLocks) return pool;
  const out = pool.filter((c) => isCardUnlocked(c));
  return out.length > 0 ? out : pool;
}

/** 이 직업이 보상·상점에서 만날 카드 풀. 데일리는 잠금을 무시한다. */
export function cardPools(run: RunState): CardPools {
  const [c0, u0, r0] = CLASS_POOLS[run.characterClass] ?? [COMMON_CARDS, UNCOMMON_CARDS, RARE_CARDS];
  // 출시 일정으로 아직 안 나온 카드는 뺀다. 새 카드는 목록 끝에 붙어서, 빼고 나면 예전과 같은 순서다 — 같은 시드가 같은 보상을 낸다.
  const released = (pool: CardDef[]) => pool.filter((x) => isCardReleased(x.id));
  const [c, u, r] = [released(c0), released(u0), released(r0)];
  const ignoreLocks = !!run.dailyConfig;
  return {
    common: filterUnlocked(c, ignoreLocks),
    uncommon: filterUnlocked(u, ignoreLocks),
    rare: filterUnlocked(r, ignoreLocks),
  };
}

// ── 보상 ──

/** 보상 카드 3장. 엘리트는 희귀 쪽으로 기운다. */
export function rollRewardCards(rng: () => number, isElite: boolean, pools: CardPools, count = 3): string[] {
  const choices: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = rng();
    let pool = pools.common;
    if (isElite) {
      if (r < 0.4) pool = pools.common;
      else if (r < 0.85) pool = pools.uncommon;
      else pool = pools.rare;
    } else {
      if (r < 0.6) pool = pools.common;
      else if (r < 0.95) pool = pools.uncommon;
      else pool = pools.rare;
    }
    const tries = shuffle(rng, pool.slice());
    let picked = tries[0]?.id;
    for (const c of tries) {
      if (!choices.includes(c.id)) { picked = c.id; break; }
    }
    if (picked) choices.push(picked);
  }
  return choices;
}

export interface RolledReward {
  cardChoices: string[];
  gold: number;
  relicId: string | null;
  /** 강한 엘리트의 두 번째 유물 */
  relicId2?: string | null;
}

/** 보상 노드/전투 승리 보상. 같은 런·같은 층이면 항상 같은 값이 나온다. */
export function rollReward(run: RunState, isElite: boolean, strong = false, affix = false): RolledReward {
  const rng = makeRng(run.seed * 7 + (run.floor + 1) * 91 + chapterSalt(run));
  const cardChoices = rollRewardCards(rng, isElite, cardPools(run), rewardCardCount(run));
  const gold = Math.round((isElite ? 25 + Math.floor(rng() * 10) : 10 + Math.floor(rng() * 10)) * currentGoldMult(run));
  const relicId = isElite ? rollEliteRelic(run, rng) : null;
  // 강한 엘리트는 유물을 하나 더 (첫 유물과 다른 것)
  const relicId2 = isElite && strong && relicId ? rollEliteRelic(run, rng, [relicId]) : null;
  return { cardChoices, gold: gold + (strong ? MAP_NODE_TUNING.strongGold : 0) + (isElite && affix ? ELITE_AFFIX_TUNING.gold : 0), relicId, relicId2 };
}

// ── 특수 칸 (2026-12-18) ── 숫자는 tools/level-sim.ts 머리 주석 "지도 특수 칸"
export const MAP_NODE_TUNING = {
  /** 강한 엘리트: 적 HP 배수 · 힘 · 더 주는 골드. 처음 값(×1.3·힘 +2·골드 +25)은 유물 하나 더가 너무 커서 A5 +3.7%p */
  strongHpMult: 1.6, strongStr: 5, strongGold: 0,
  /** 잠긴 상자: 여는 데 드는 HP (최대 HP 비율). 15%는 A5 +3.5%p, 30%는 +1.3, 35%는 +0.6 */
  vaultHpCost: 0.35,
};

export function nodeAt(run: RunState): MapNode | null {
  return run.currentNodeId ? run.map.find((n) => n.id === run.currentNodeId) ?? null : null;
}

/** 강한 엘리트면 전투를 시작한 직후 적을 키운다 — 화면(map-ui)과 시뮬이 같이 쓴다 */
export function applyNodeMods(node: MapNode | null, state: CombatState, ch = 1): void {
  // 보물 고블린은 챕터가 깊을수록 단단하다
  for (const e of state.enemies) {
    if (e.defId !== 'treasure_goblin' || e.maxHp !== e.hp) continue;
    e.maxHp += TREASURE_GOBLIN.hpPerCh * (ch - 1);
    e.hp = e.maxHp;
  }
  // 전장 물체는 엘리트 변종·강한 엘리트 보정을 받지 않는다
  const foes = state.enemies.filter((e) => !ENEMY_DEFS[e.defId]?.object);
  if (node?.kind === 'elite' && node.affix) {
    for (const e of foes) applyEliteAffix(e, node.affix, ch, applyStatus);
    return;
  }
  if (node?.mod !== 'strong' || node.kind !== 'elite') return;
  for (const e of foes) {
    e.maxHp = Math.round(e.maxHp * MAP_NODE_TUNING.strongHpMult);
    e.hp = e.maxHp;
    applyStatus(e, 'strength', MAP_NODE_TUNING.strongStr);
  }
}

/** 잠긴 상자를 여는 값 (HP) */
export function vaultCost(run: RunState): number {
  return Math.ceil(run.player.maxHp * MAP_NODE_TUNING.vaultHpCost);
}

/** 잠긴 상자 속 유물 — 같은 런·같은 칸이면 같다 */
export function vaultRelic(run: RunState): string | null {
  return rollEliteRelic(run, makeRng(run.seed * 53 + (run.floor + 1) * 211 + chapterSalt(run)));
}

/** 잠긴 상자를 연다: HP를 내고 유물을 받는다. HP가 모자라면(값 이하) 못 연다. 받은 유물 id */
export function openVault(run: RunState): string | null {
  const cost = vaultCost(run);
  if (run.player.hp <= cost) return null;
  const id = vaultRelic(run);
  if (!id) return null;
  run.player.hp -= cost;
  if (!run.player.relics.includes(id)) run.player.relics.push(id);
  return id;
}

/** 리롤한 보상 카드 (가격은 UI의 REROLL_COSTS가 본다). */
export function rerollRewardCards(run: RunState, isElite: boolean, rerollCount: number): string[] {
  const rng = makeRng(run.seed * 13 + run.floor * 47 + rerollCount * 311 + chapterSalt(run));
  return rollRewardCards(rng, isElite, cardPools(run), rewardCardCount(run));
}

/** 보상 카드 수 — 핏빛 달(챕터 기류)이면 넷 */
export function rewardCardCount(run: RunState): number {
  return activeCurrent(run) === 'blood_moon' ? CURRENT_TUNING.bloodMoonCards : 3;
}

function rollEliteRelic(run: RunState, rng: () => number, exclude: string[] = []): string | null {
  const classRelics = ELITE_RELICS.filter((r) => !r.forClass || r.forClass === run.characterClass);
  const unowned = classRelics.filter((r) => !run.player.relics.includes(r.id) && !exclude.includes(r.id));
  if (unowned.length > 0) return pick(rng, unowned).id;

  const ignoreLocks = !!run.dailyConfig;
  const unlocked = ignoreLocks ? pickableRelics() : pickableRelics().filter((r) => isRelicUnlocked(r));
  const pool = unlocked.length > 0 ? unlocked : pickableRelics();
  const fallback = pool.filter((r) => !run.player.relics.includes(r.id) && !exclude.includes(r.id));
  return fallback.length > 0 ? pick(rng, fallback).id : null;
}

// ── 모닥불 ──

/** 휴식으로 회복되는 HP. 등반 단계가 오르면 줄어든다. */
export const FIELD_RATIONS_HEAL = 20;
export function restHealAmount(run: RunState): number {
  const base = Math.floor(run.player.maxHp * getModifiers(run.ascension).restHealMult)
    + (run.player.relics.includes('field_rations') ? FIELD_RATIONS_HEAL : 0);
  return activeCurrent(run) === 'tailwind' ? Math.floor(base * CURRENT_TUNING.tailwindRest) : base;
}

// ── 상점 ──

const BASE_CARD_PRICE: Record<string, number> = { common: 40, uncommon: 60, rare: 110 };
const BASE_RELIC_PRICE = 150;
const BASE_REMOVAL_PRICE = 75;
const BASE_POTION_PRICE = 55;

/**
 * 상점 변종 (2026-12-23) — 가끔 보통 상점 대신 다른 상인이 나온다. 숫자는 tools/level-sim.ts 머리 주석 "인장·챕터 기류·상점 변종".
 *  trader 카드 교환상: 카드 바꾸기 두 번 · apothecary 물약 상인: 물약 다섯 개 싸게 · cursed 저주 상인: 레어·유물이 반값, 살 때마다 저주 한 장, 카드 제거도 반값.
 */
export type ShopVariant = 'normal' | 'trader' | 'apothecary' | 'cursed';
export const SHOP_TUNING = {
  /** 변종이 나올 확률 (셋이 나눠 가진다). 0이면 늘 보통 상점 */
  variantChance: 0.45,
  /** 시뮬: 변종이 나오면 늘 이것 (하나씩 재기) */
  only: undefined as ShopVariant | undefined,
  sealPrice: 80,
  transformPrices: [60, 90],
  potionMult: 0.6, potionCount: 5,
  cursedMult: 0.5,
  /** 저주 상인의 카드 제거 값 배수 — 산 저주를 바로 지울 수 있게 */
  cursedRemovalMult: 0.5,
};

export interface ShopItem {
  kind: 'card' | 'relic' | 'removal' | 'potion' | 'seal' | 'transform' | 'companion';
  /** 카드·유물·물약 id, 인장이면 인장 id, 용병이면 용병 id */
  id?: string;
  price: number;
  sold: boolean;
  /** 저주 상인 물건 — 사면 저주 한 장 */
  curse?: boolean;
}

/** 이 상점의 상인. 같은 런·같은 칸이면 늘 같다. */
export function shopVariant(run: RunState): ShopVariant {
  if (SHOP_TUNING.variantChance <= 0 || run.endless) return 'normal';
  const rng = makeRng(run.seed * 409 + run.floor * 61 + 3 + chapterSalt(run));
  const r = rng();
  if (r >= SHOP_TUNING.variantChance) return 'normal';
  const k = Math.floor((r / SHOP_TUNING.variantChance) * 3);
  return SHOP_TUNING.only ?? (['trader', 'apothecary', 'cursed'] as const)[Math.min(2, k)];
}

/** 상인마다 물건이 다르다. 보통: 카드 3장(등급별 1장) + 유물 2개 + 포션 2개 + 카드 제거 + 인장 새기기. */
export function buildShopItems(run: RunState): ShopItem[] {
  const rng = makeRng(run.seed * 13 + run.floor * 37 + 1 + chapterSalt(run));
  const discount = run.player.relics.includes('regulars_token') ? 0.7 : 1; // 단골 증표
  const market = activeCurrent(run) === 'market_day' ? CURRENT_TUNING.marketPrice : 1; // 장날 (챕터 기류)
  const mult = getModifiers(run.ascension).shopPriceMult * discount * market;
  const price = (base: number) => Math.round(base * mult);
  const items: ShopItem[] = [];
  const variant = shopVariant(run);

  const pools = cardPools(run);
  const picked = new Set<string>();
  const cardTiers = variant === 'cursed' ? [pools.rare, pools.rare]
    : variant === 'apothecary' ? [pools.common, pools.uncommon]
    : [pools.common, pools.uncommon, pools.rare];
  for (const pool of cardTiers) {
    const card = shuffle(rng, pool.slice()).find((c) => !picked.has(c.id));
    if (card) {
      picked.add(card.id);
      const base = BASE_CARD_PRICE[card.rarity] ?? 50;
      items.push(variant === 'cursed'
        ? { kind: 'card', id: card.id, price: price(base * SHOP_TUNING.cursedMult), sold: false, curse: true }
        : { kind: 'card', id: card.id, price: price(base), sold: false });
    }
  }

  const ignoreLocks = !!run.dailyConfig;
  const relicSource = ignoreLocks ? pickableRelics() : pickableRelics().filter((r) => isRelicUnlocked(r));
  const relicPool = (relicSource.length > 0 ? relicSource : pickableRelics())
    .filter((r) => !run.player.relics.includes(r.id));
  const relicCount = variant === 'normal' || variant === 'cursed' ? 2 : 1;
  for (const relic of shuffle(rng, relicPool.slice()).slice(0, relicCount)) {
    items.push(variant === 'cursed'
      ? { kind: 'relic', id: relic.id, price: price(BASE_RELIC_PRICE * SHOP_TUNING.cursedMult), sold: false, curse: true }
      : { kind: 'relic', id: relic.id, price: price(BASE_RELIC_PRICE), sold: false });
  }

  const potionCount = variant === 'apothecary' ? SHOP_TUNING.potionCount : variant === 'cursed' ? 0 : variant === 'trader' ? 1 : 2;
  const potionBase = variant === 'apothecary' ? BASE_POTION_PRICE * SHOP_TUNING.potionMult : BASE_POTION_PRICE;
  for (const pot of shuffle(rng, POTION_LIST.slice()).slice(0, potionCount)) {
    items.push({ kind: 'potion', id: pot.id, price: price(potionBase), sold: false });
  }

  items.push({ kind: 'removal', price: price(BASE_REMOVAL_PRICE * (variant === 'cursed' ? SHOP_TUNING.cursedRemovalMult : 1)), sold: false });
  if (variant === 'normal') {
    // 인장 새기기 — 진열 난수와 따로 굴려서 예전 진열(카드·유물·물약)이 그대로다
    const sr = makeRng(run.seed * 17 + run.floor * 43 + 5 + chapterSalt(run));
    items.push({ kind: 'seal', id: SEAL_IDS[Math.floor(sr() * SEAL_IDS.length)], price: price(SHOP_TUNING.sealPrice), sold: false });
    // 용병 고용 (content/companions.ts) — 데리고 있지 않을 때만, 이것도 따로 굴린다
    const cr = makeRng(run.seed * 23 + run.floor * 71 + 9 + chapterSalt(run));
    if (companionsApply(run) && !activeCompanion(run) && cr() < COMPANION_TUNING.shopChance) {
      items.push({ kind: 'companion', id: COMPANION_IDS[Math.floor(cr() * COMPANION_IDS.length)], price: price(COMPANION_TUNING.shopPrice), sold: false });
    }
  }
  if (variant === 'trader') {
    for (const p of SHOP_TUNING.transformPrices) items.push({ kind: 'transform', price: price(p), sold: false });
  }
  return items;
}

/** 진열된 카드 중 안 산 것을 같은 등급의 다른 카드로 바꾼다 (앱에서 광고 보고 새로 뽑기, 2026-12-28).
 *  값·저주 꼬리표는 그대로. 방금 진열돼 있던 카드와 더 못 넣는 카드는 빼고 뽑는다. 바꾼 장수를 돌려준다. */
export function rerollShopCards(run: RunState, items: ShopItem[]): number {
  const rng = makeRng(run.seed * 31 + run.floor * 59 + 11 + chapterSalt(run));
  const pools = cardPools(run);
  const seen = new Set(items.filter((i) => i.kind === 'card').map((i) => i.id));
  let n = 0;
  items.forEach((item, idx) => {
    if (item.kind !== 'card' || item.sold || !item.id) return;
    const rarity = CARD_DEFS[item.id].rarity;
    const pool = rarity === 'rare' ? pools.rare : rarity === 'uncommon' ? pools.uncommon : pools.common;
    const next = shuffle(rng, pool.slice()).find((c) => !seen.has(c.id) && canAddCard(run.player.deck, c.id));
    if (!next) return;
    seen.add(next.id);
    items[idx] = { ...item, id: next.id };
    n++;
  });
  return n;
}

/** 저주 상인 물건을 사면 받는 저주 한 장 — 덱에 넣고 id를 돌려준다 */
export function addMerchantCurse(run: RunState): CardInstance {
  const rng = makeRng(run.seed * 67 + run.floor * 19 + run.player.deck.length * 7 + chapterSalt(run));
  const card = makeCard(CURSE_POOL[Math.floor(rng() * CURSE_POOL.length)]);
  run.player.deck.push(card);
  return card;
}

// ── 카드 바꾸기 (교환상·거울 연못) ──

/** 바꿀 수 있는 카드 — 저주가 아니고 덱에 둘 이상 남을 때 */
export function canTransform(run: RunState, card: CardInstance): boolean {
  return !isCurseCard(card.defId) && run.player.deck.length > 1 && !!CARD_DEFS[card.defId];
}

/** 이 카드를 바꿀 때 고를 후보 셋 — 같은 희귀도(기본 카드는 커먼), 같은 런·같은 칸·같은 자리 카드면 늘 같다 */
export function transformChoices(run: RunState, card: CardInstance, n = 3): string[] {
  const rarity = CARD_DEFS[card.defId]?.rarity;
  const pools = cardPools(run);
  const pool = rarity === 'rare' ? pools.rare : rarity === 'uncommon' ? pools.uncommon : pools.common;
  // uid는 전역 번호라 시뮬을 거듭 돌리면 바뀐다 — 덱 속 자리와 카드 id로 섞는다
  let h = Math.max(0, run.player.deck.indexOf(card)) * 7919;
  for (const ch of card.defId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rng = makeRng(run.seed * 29 + run.floor * 83 + h % 100000 + chapterSalt(run));
  return shuffle(rng, pool.filter((c) => c.id !== card.defId && canAddCard(run.player.deck, c.id)).slice())
    .slice(0, n).map((c) => c.id);
}

/** 카드를 다른 카드로 바꾼다 — 같은 자리에, 강화했던 카드면 새 카드도 한 번 강화. 새 카드를 돌려준다 */
export function applyTransform(run: RunState, uid: string, toId: string): CardInstance | null {
  const deck = run.player.deck;
  const idx = deck.findIndex((c) => c.uid === uid);
  if (idx < 0 || !CARD_DEFS[toId]) return null;
  const old = deck[idx];
  const next = makeCard(toId);
  if ((old.upgraded ?? 0) > 0 && canUpgrade(next)) next.upgraded = 1;
  deck[idx] = next;
  return next;
}

/**
 * 층 번호는 챕터마다 0부터 다시 세므로, 시드에 챕터를 섞지 않으면 챕터 2의 N층이
 * 챕터 1의 N층과 같은 보상 카드·상점·이벤트·전투를 낸다. 챕터 1은 0이라 예전 결과와 같다.
 */
function chapterSalt(run: RunState): number {
  return (run.chapter - 1) * 100003;
}

// ── 노드 진입 ──

/** 이 노드에서 만날 적. 같은 런·같은 좌표면 항상 같은 조합이 나온다. */
export function encounterFor(run: RunState, node: MapNode): string[] {
  const rng = makeRng(run.seed + node.y * 31 + node.x + chapterSalt(run));
  const ch = run.chapter;
  let table =
    ch === 4 ? CH4_NORMAL_ENCOUNTERS :
    ch === 3 ? CH3_NORMAL_ENCOUNTERS :
    ch === 2 ? CH2_NORMAL_ENCOUNTERS :
    NORMAL_ENCOUNTERS;
  if (node.kind === 'elite')
    table = ch === 4 ? CH4_ELITE_ENCOUNTERS : ch === 3 ? CH3_ELITE_ENCOUNTERS : ch === 2 ? CH2_ELITE_ENCOUNTERS : ELITE_ENCOUNTERS;
  else if (node.kind === 'boss')
    table = ch === 4 ? CH4_BOSS_ENCOUNTERS : ch === 3 ? CH3_BOSS_ENCOUNTERS : ch === 2 ? CH2_BOSS_ENCOUNTERS : BOSS_ENCOUNTERS;
  else if (ch === 1 && node.y <= 3) table = EASY_ENCOUNTERS;
  // 2챕터 갈림길에서 고른 지역이면 그 지역의 표 (run/regions.ts)
  const region = activeRegion(run);
  if (region) table = REGION_ENCOUNTERS[region][node.kind === 'elite' || node.kind === 'boss' ? node.kind : 'normal'];
  const enc = pickEncounter(rng, releasedEncounters(table));
  // 전장 물체 (content/field-objects.ts) — 적 고르기와 다른 난수라 물체가 없는 전투는 예전과 같다
  const obj = fieldObjectFor(run, node.kind, node.x, node.y);
  if (obj) return [...enc, obj];
  // 보물 고블린 — 적 고르기와 다른 난수라 고블린이 없는 전투의 적 조합은 예전과 같다
  if (node.kind === 'combat' && MAP_GOBLIN.on && enc.length <= 2 && !(ch === 1 && node.y <= 1)) {
    const g = makeRng(run.seed * 389 + node.y * 47 + node.x * 13 + chapterSalt(run));
    if (g() < TREASURE_GOBLIN.chance) return [...enc, 'treasure_goblin'];
  }
  return enc;
}

/** 시뮬 손잡이 — 끄면 보물 고블린이 안 나온다 (tools/level-sim.ts GOBLIN=off) */
export const MAP_GOBLIN = { on: true };

/** 보물 고블린을 달아나기 전에 잡았으면 자루 — 전투 승리 때 한 번 (combat-victory.ts, 시뮬) */
export function goblinLoot(run: RunState, state: CombatState): { gold: number; potion: string | null } | null {
  const gob = state.enemies.find((e) => e.defId === 'treasure_goblin');
  if (!gob || gob.fled || gob.hp > 0) return null;
  const gold = TREASURE_GOBLIN.gold + TREASURE_GOBLIN.goldPerCh * run.chapter;
  run.player.gold += gold;
  let potion: string | null = null;
  if (TREASURE_GOBLIN.potion && run.player.potions.length < 3) {
    potion = pick(makeRng(run.seed * 433 + run.floor * 17 + chapterSalt(run)), POTION_LIST).id;
    run.player.potions.push(potion);
  }
  return { gold, potion };
}

/** 전투 시드 — 같은 노드를 다시 들어가도 같은 전투가 된다. */
export function combatSeedFor(run: RunState, node: MapNode): number {
  return run.seed + node.y * 17 + node.x * 7 + chapterSalt(run);
}

// ── 전투 승리 후 ──

/** 승리 시 유물이 주는 회복·골드, 그리고 포션 드랍. 도감 기록은 호출하는 쪽에서 한다. */
export function applyVictoryRewards(run: RunState, node: MapNode | null): { companionHealed: number; companionLeft: CompanionId | null } {
  const p = run.player;
  // 동행 용병 (content/companions.ts) — 약초꾼 회복, 남은 전투 하나 줄이기
  const compId = activeCompanion(run);
  const comp = companionAfterWin(run);
  const out = { companionHealed: comp.healed, companionLeft: comp.left ? compId : null };
  const heal = (n: number) => { p.hp = Math.min(p.maxHp, p.hp + n); };

  if (p.relics.includes('blood_vial')) heal(4);
  // 약초 주머니: 작은 생명수(4 회복)와 숫자만 다르던 것 — 적게 회복하는 대신 최대 HP가 자란다 (2026-12-11)
  // 최대 HP +1을 모든 전투에서 주니 희귀 전쟁 연대기(+15%p)보다 셌다(+17.7%p, 2026-12-16) — 엘리트·보스만.
  if (p.relics.includes('herb_pouch')) { if (node?.kind === 'elite' || node?.kind === 'boss') p.maxHp += 1; heal(3); }
  if (p.relics.includes('meat_on_the_bone') && p.hp / p.maxHp <= 0.5) heal(18);
  if (p.relics.includes('rich_seal')) p.gold += 15;
  if (p.relics.includes('trophy_necklace')) { heal(8); p.gold += 12; }
  if (p.relics.includes('war_chronicle')) { p.maxHp += 1; p.hp += 1; }
  if (activeCurrent(run) === 'sanctuary') heal(CURRENT_TUNING.sanctuaryHeal);
  for (const syn of getActiveSynergies(p.relics)) {
    if (syn.timing === 'combat_end' && syn.id === 'undying') heal(10);
    if (syn.timing === 'combat_end' && syn.id === 'blood_feast') heal(6);
  }

  if (p.relics.includes('alchemist_kit') && p.potions.length < 3) {
    const rng = makeRng(run.seed * 97 + (run.endless?.wave ?? run.floor) * 29 + chapterSalt(run));
    if (rng() < 0.5) p.potions.push(pick(rng, POTION_LIST).id);
  }

  if (p.potions.length < 3) {
    const isElite = node?.kind === 'elite' || !!run.endless;
    const rng = makeRng(run.seed * 71 + (run.endless?.wave ?? run.floor) * 13 + chapterSalt(run));
    if (rng() < (isElite ? 0.5 : 0.3)) p.potions.push(pick(rng, POTION_LIST).id);
  }
  return out;
}

// ── 챕터 클리어 ──

/** 챕터를 깨면 최대 HP의 25%를 회복한다. */
export function chapterClearHeal(run: RunState): number {
  return Math.ceil(run.player.maxHp * 0.25);
}

/** 보스 유물 후보 3개 — 아직 없는 것 중에서. */
export function bossRelicChoices(run: RunState, clearedChapter: number): RelicDef[] {
  const rng = makeRng(run.seed * 31 + clearedChapter * 77);
  return shuffle(rng, BOSS_RELICS.slice())
    .filter((r) => !run.player.relics.includes(r.id))
    .slice(0, 3);
}

/** 보스 유물 중 집는 순간 스탯을 바꾸는 것들. */
export function applyBossRelicOnPickup(run: RunState, id: string, addWound: () => void): void {
  const p = run.player;
  switch (id) {
    case 'energy_core':
      p.maxEnergy += 1;
      p.maxHp = Math.max(1, p.maxHp - 6);
      p.hp = Math.min(p.hp, p.maxHp);
      break;
    case 'warriors_heart':
      p.maxHp += 20;
      p.hp = Math.min(p.maxHp, p.hp + 20);
      break;
    case 'doom_ring':
      p.maxEnergy += 1;
      addWound();
      addWound();
      break;
    case 'titan_heart':
      p.maxHp += 6;
      p.hp = Math.min(p.maxHp, p.hp + 6);
      break;
    case 'eternal_flame':
      addWound();
      break;
    case 'berserk_mask':
      p.maxHp = Math.max(1, p.maxHp - 8);
      p.hp = Math.min(p.hp, p.maxHp);
      break;
  }
}

// ── 이벤트 ──

const CURSE_POOL = ['wound', 'decay', 'parasite', 'doubt'];
const BLESSING_POOL = ['divine_strike', 'divine_shield', 'miracle'];

/** 이어지는 이야기가 뒷이벤트를 낼 때가 됐나 — 건 뒤 THREAD_GAP층이 지났거나 다음 챕터 */
export const THREAD_GAP = 4;

function threadSpot(run: RunState): string {
  return `${run.chapter}_${run.currentNodeId}`;
}

/** 이 칸에 나올 이어지는 이야기의 뒷이벤트. 이미 이 칸에서 나왔으면 그것, 아니면 때가 된 가장 먼저 건 이야기 */
export function threadEventFor(run: RunState): EventDef | null {
  const threads = run.threads;
  if (!threads?.length) return null;
  const spot = threadSpot(run);
  const due = threads.find((th) => th.firedAt === spot)
    ?? threads.find((th) => !th.firedAt && (run.chapter > th.ch || run.floor >= th.floor + THREAD_GAP));
  return due ? EVENT_DEFS.find((e) => e.thread === due.id) ?? null : null;
}

/** 뒷이벤트의 선택지를 골랐다 — 이야기를 닫는다 (같은 칸을 다시 그려도 같은 이벤트가 나오게 자리를 적는다) */
export function closeThreadFor(run: RunState, ev: EventDef): void {
  if (!ev.thread) return;
  const th = run.threads?.find((x) => x.id === ev.thread && !x.firedAt);
  if (th) th.firedAt = threadSpot(run);
}

/** 이 층에서 만날 이벤트. 같은 런·같은 노드면 항상 같다. */
export function eventFor(run: RunState): EventDef {
  const follow = threadEventFor(run);
  if (follow) return follow;
  const gift = seasonEventFor(run);
  if (gift) return gift;
  const local = localEventFor(run);
  if (local) return local;
  const rng = makeRng(run.seed * 53 + run.floor * 17 + chapterSalt(run));
  // 아직 안 나온 이벤트(release.ts의 events)는 뺀다. 새 이벤트는 목록 끝에 붙여서, 출시 전 단계에서는
  // 같은 시드가 예전과 같은 이벤트를 낸다.
  const pool = EVENT_DEFS.filter((e) =>
    isEventReleased(e.id) && !e.thread && !e.season && !e.region && !e.chapter &&
    (e.id !== 'mercenary_camp' || companionsApply(run)) &&
    (!e.forClass || e.forClass === run.characterClass) &&
    (!e.minKeys || run.player.keys.length >= e.minKeys),
  );
  return pick(rng, pool);
}

/** 그 자리에서만 나오는 이벤트(지역·4챕터)가 나올 확률 — 이벤트 칸마다 */
export const LOCAL_EVENT_CHANCE = 0.5;

/** 2챕터 지역 이벤트·4챕터 이벤트. 다른 이벤트 뽑기와 다른 난수라, 안 나온 칸은 예전과 같은 이벤트다.
 *  같은 챕터에서 되도록 겹치지 않게 층으로 돌려 고른다. */
function localEventFor(run: RunState): EventDef | null {
  if (run.endless || run.dailyConfig) return null;
  const region = activeRegion(run);
  const pool = EVENT_DEFS.filter((e) => isEventReleased(e.id)
    && ((e.region && e.region === region) || (e.chapter && e.chapter === run.chapter)));
  if (pool.length === 0) return null;
  if (makeRng(run.seed * 71 + run.floor * 29 + chapterSalt(run) + 5)() >= LOCAL_EVENT_CHANCE) return null;
  return pool[(run.seed + run.floor) % pool.length];
}

/**
 * 계절 이벤트 (season.ts) — 기간이면 런마다 첫 이벤트 칸이 그 이벤트다. 어느 칸이었는지 런에 적어 두어,
 * 고른 뒤 화면을 다시 그려도 같은 이벤트가 나온다. 무한 던전·탑에는 없다.
 */
function seasonEventFor(run: RunState): EventDef | null {
  if (run.endless) return null;
  const key = `${run.chapter}:${run.currentNodeId ?? ''}`;
  if (run.seasonGift) {
    if (run.seasonGift.at !== key) return null;
    return EVENT_DEFS.find((e) => e.id === run.seasonGift!.event) ?? null;
  }
  const season = activeSeason();
  if (!season) return null;
  const ev = EVENT_DEFS.find((e) => e.id === season.eventId);
  if (!ev) return null;
  run.seasonGift = { at: key, event: ev.id };
  return ev;
}

/** 조건(소지금 등)을 만족해 고를 수 있는 선택지인가. */
export function canPickEventChoice(run: RunState, choice: EventChoice): boolean {
  const cond = choice.condition;
  if (!cond) return true;
  const p = run.player;
  switch (cond.kind) {
    case 'min_gold': return p.gold >= cond.amount;
    case 'relic': return cond.ids.some((id) => p.relics.includes(id));
    case 'cards': return p.deck.filter((c) => cardDefType(c.defId) === cond.type && !isCurseCard(c.defId)).length >= cond.min;
    case 'curse': return p.deck.some((c) => isCurseCard(c.defId));
    case 'upgraded': return p.deck.filter((c) => (c.upgraded ?? 0) > 0).length >= cond.min;
    case 'potion': return p.potions.length > 0;
  }
  return true;
}

/** 화면에 보일 선택지인가 — 덱·유물에 반응하는 선택지는 조건이 맞을 때만 나타난다 */
export function isEventChoiceVisible(run: RunState, choice: EventChoice): boolean {
  // 이미 건 이야기를 또 거는 선택지는 감춘다 (뒷이벤트는 런마다 한 번)
  if (choice.effects.some((e) => e.kind === 'start_thread' && run.threads?.some((th) => th.id === e.thread))) return false;
  return !isRevealCondition(choice.condition) || canPickEventChoice(run, choice);
}

function isCurseCard(defId: string): boolean {
  return CURSE_POOL.includes(defId);
}

function cardDefType(defId: string): CardDef['type'] | undefined {
  return CARD_DEFS[defId]?.type;
}

/** 시작 덱에서 온 기본 카드 중 두 장 이상 있는 것 (타격·수비 같은) — 하나만 있는 시작 카드(직업 고유)는 남긴다 */
function duplicateStarters(deck: CardInstance[]): CardInstance[] {
  const count = new Map<string, number>();
  for (const c of deck) if (CARD_DEFS[c.defId]?.rarity === 'starter' && !isCurseCard(c.defId)) count.set(c.defId, (count.get(c.defId) ?? 0) + 1);
  return deck.filter((c) => (count.get(c.defId) ?? 0) >= 2);
}

/** 이벤트 효과로 실제 덱·유물에 들어간 것들 — 도감 기록은 UI 몫이다. */
export interface EventGains {
  relicId: string | null;
  cardIds: string[];
  /** 무작위 강화로 강화된 카드와 강화 뒤 단계 — 결과 화면이 "무엇이 강화됐나"를 보여 준다 (2026-12-03) */
  upgraded: { defId: string; level: number }[];
  /** UI가 낼 효과음 (중복 없이, 적용 순서대로) */
  sfx: string[];
  /** 덱에서 없앤 카드 (저주·기본 카드) */
  removed: string[];
  /** 인장을 새긴 카드 (seal_random) */
  sealed?: CardInstance[];
  /** 바뀐 카드 (transform_starter) — 전 카드 id와 새 카드 */
  transformed?: { from: string; to: CardInstance }[];
}

/** 선택지 효과를 런에 적용한다. 효과음·도감·리렌더는 호출하는 쪽에서. */
export function applyEventEffects(run: RunState, effects: EventEffect[]): EventGains {
  const rng = makeRng(run.seed * 53 + run.floor * 17 + 1 + chapterSalt(run));
  const p = run.player;
  const gains: EventGains = { relicId: null, cardIds: [], upgraded: [], sfx: [], removed: [] };
  const sfx = (name: string) => { if (!gains.sfx.includes(name)) gains.sfx.push(name); };

  for (const effect of effects) {
    switch (effect.kind) {
      case 'heal':
        p.hp = Math.min(p.maxHp, p.hp + effect.amount);
        sfx('heal');
        break;
      case 'lose_hp':
        p.hp = Math.max(1, p.hp - effect.amount);
        break;
      case 'gold':
        p.gold += effect.amount;
        sfx('gold');
        break;
      case 'lose_gold':
        p.gold = Math.max(0, p.gold - effect.amount);
        break;
      case 'lose_all_gold':
        p.gold = 0;
        break;
      case 'max_hp':
        p.maxHp = Math.max(1, p.maxHp + effect.amount);
        // 늘면 현재 HP도 그만큼 늘고, 줄면 새 최대치를 넘는 만큼만 깎는다.
        // 예전엔 줄 때도 현재 HP를 같이 깎아 "최대 HP -8"이 HP 8을 더 가져갔다.
        p.hp = effect.amount >= 0 ? Math.min(p.maxHp, p.hp + effect.amount) : Math.min(p.maxHp, p.hp);
        break;
      case 'add_curse':
        for (let i = 0; i < effect.count; i++) {
          p.deck.push(makeCard(CURSE_POOL[Math.floor(rng() * CURSE_POOL.length)]));
        }
        break;
      case 'add_blessing': {
        for (let i = 0; i < effect.count; i++) {
          const available = BLESSING_POOL.filter((b) => canAddCard(p.deck, b));
          if (available.length === 0) break;
          p.deck.push(makeCard(available[Math.floor(rng() * available.length)]));
        }
        sfx('upgrade');
        break;
      }
      case 'upgrade_random': {
        // 아직 강화 안 한 카드가 먼저, 없으면 +를 ++로.
        const fresh = p.deck.filter((c) => canUpgrade(c) && !c.upgraded);
        const plus = p.deck.filter((c) => canUpgrade(c) && c.upgraded === 1);
        const target = shuffle(rng, (fresh.length > 0 ? fresh : plus).slice()).slice(0, effect.count);
        for (const card of target) {
          card.upgraded = (card.upgraded ?? 0) + 1;
          gains.upgraded.push({ defId: card.defId, level: card.upgraded });
        }
        if (target.length > 0) sfx('upgrade');
        break;
      }
      case 'add_random_relic':
      case 'add_synergy_relic': {
        const ignoreLocks = !!run.dailyConfig;
        const allowed = ignoreLocks ? pickableRelics() : pickableRelics().filter((r) => isRelicUnlocked(r));
        const source = allowed.length > 0 ? allowed : pickableRelics();
        const unowned = source.filter((r) => !p.relics.includes(r.id));
        // 감정사: 가진 유물과 짝이 맞는 것부터. 없으면 무작위와 같다.
        const matching = effect.kind === 'add_synergy_relic'
          ? unowned.filter((r) => synergyHintsFor(r.id, p.relics).some((h) => h.complete))
          : [];
        if (unowned.length > 0) {
          const chosen = pick(rng, matching.length > 0 ? matching : unowned);
          p.relics.push(chosen.id);
          gains.relicId = chosen.id;
          sfx('relic');
        }
        break;
      }
      case 'add_card': {
        const pools = cardPools(run);
        const pool = pools[effect.rarity].filter((c) => canAddCard(p.deck, c.id));
        if (pool.length > 0) {
          const chosen = pick(rng, pool);
          p.deck.push(makeCard(chosen.id));
          gains.cardIds.push(chosen.id);
        }
        break;
      }
      case 'add_potion':
        if (p.potions.length < 3) {
          p.potions.push(pick(rng, POTION_LIST).id);
          sfx('potion');
        }
        break;
      case 'remove_curse':
      case 'remove_starter': {
        for (let i = 0; i < effect.count; i++) {
          const pool = effect.kind === 'remove_curse' ? p.deck.filter((c) => isCurseCard(c.defId)) : duplicateStarters(p.deck);
          if (pool.length === 0) break;
          const card = pick(rng, pool);
          p.deck.splice(p.deck.indexOf(card), 1);
          gains.removed.push(card.defId);
        }
        if (gains.removed.length) sfx('upgrade');
        break;
      }
      case 'lose_potion':
        p.potions.splice(0, effect.count);
        break;
      case 'start_thread': {
        run.threads ??= [];
        if (!run.threads.some((th) => th.id === effect.thread)) run.threads.push({ id: effect.thread, ch: run.chapter, floor: run.floor });
        break;
      }
      case 'hire':
        hireCompanion(run, effect.companion);
        sfx('upgrade');
        break;
      case 'seal_random': {
        // 기본 카드보다 고른 카드에 — 없으면 기본 카드에라도
        const ok = p.deck.filter((c) => canSeal(c, effect.seal, getEffectiveDef(c)));
        const chosen = ok.filter((c) => CARD_DEFS[c.defId]?.rarity !== 'starter');
        const pool = chosen.length > 0 ? chosen : ok;
        if (pool.length > 0) {
          const card = pick(rng, pool);
          card.seal = effect.seal;
          (gains.sealed ??= []).push(card);
          sfx('upgrade');
        }
        break;
      }
      case 'transform_starter': {
        for (let i = 0; i < effect.count; i++) {
          const pool = duplicateStarters(p.deck);
          if (pool.length === 0) break;
          const card = pick(rng, pool);
          const to = transformChoices(run, card, 1)[0];
          if (!to) break;
          const next = applyTransform(run, card.uid, to);
          if (next) (gains.transformed ??= []).push({ from: card.defId, to: next });
        }
        if (gains.transformed?.length) sfx('upgrade');
        break;
      }
      case 'upgrade_type': {
        const ofType = p.deck.filter((c) => canUpgrade(c) && cardDefType(c.defId) === effect.type);
        const fresh = ofType.filter((c) => !c.upgraded);
        const plus = ofType.filter((c) => c.upgraded === 1);
        const target = shuffle(rng, (fresh.length > 0 ? fresh : plus).slice()).slice(0, effect.count);
        for (const card of target) {
          card.upgraded = (card.upgraded ?? 0) + 1;
          gains.upgraded.push({ defId: card.defId, level: card.upgraded });
        }
        if (target.length > 0) sfx('upgrade');
        break;
      }
    }
  }
  return gains;
}

// ── 네오의 축복 ──

/** 런 시작 축복 후보 4개. 같은 런이면 항상 같다 (저장 후 이어하기 때문에). */
export function neowChoices(run: RunState): NeowBlessing[] {
  return rollBlessings(makeRng(run.seed ^ 0x9e3779b1), 4);
}

/** 축복을 적용하고, 새로 생긴 유물 id를 돌려준다 (도감 기록은 UI 몫). */
export function applyNeowBlessing(run: RunState, blessing: NeowBlessing): string[] {
  const p = run.player;
  const before = new Set(p.relics);
  blessing.apply(p, makeRng(run.seed ^ 0x9e3779b1));
  const gained = p.relics.filter((id) => !before.has(id));
  // "사악한 거래"가 주는 보스 유물도 챕터 보스 보상과 똑같이 집는 순간 효과(에너지 +1, 최대 HP 증감, 상처)를 건다.
  for (const id of gained) {
    if (BOSS_RELICS.some((r) => r.id === id)) applyBossRelicOnPickup(run, id, () => p.deck.push(makeCard('wound')));
  }
  return gained;
}

// ── 포션 ──

/**
 * 포션을 쓴다. 가방에서 빼고 효과를 적용한다 — 효과음·리렌더는 호출하는 쪽 몫.
 * 적 대상 포션은 target이 필요하다. 쓸 수 없으면 false.
 */
export function usePotion(
  state: CombatState, run: RunState, potionId: string, target: Enemy | null,
): boolean {
  const idx = run.player.potions.indexOf(potionId);
  if (idx < 0) return false;
  const def = POTION_DEFS[potionId];
  if (!def) return false;
  if (def.target === 'enemy' && !target) return false;
  run.player.potions.splice(idx, 1);

  switch (potionId) {
    case 'health_potion':
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 20);
      break;
    case 'strength_potion':
      applyStatus(state.player, 'strength', 5);
      break;
    case 'block_potion':
      state.player.block += 15;
      break;
    case 'energy_potion':
      // 설명대로 그냥 +2. 예전엔 "최대 에너지+2"까지로 막혀 있어서 카드로 에너지를 이미 5까지 올린 상태(최대 3)에서
      // 마시면 하나도 안 오르고 물약만 사라졌다 (2026-12-04 테스터 제보).
      state.player.energy += 2;
      break;
    case 'weak_potion':
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'weak', 3);
      break;
    case 'vulnerable_potion':
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'vulnerable', 3);
      break;
    case 'poison_potion':
      applyStatus(target!, 'poison', 8);
      break;
    case 'fire_potion': {
      const dmg = Math.max(0, 20 - target!.block);
      target!.block = Math.max(0, target!.block - 20);
      target!.hp = Math.max(0, target!.hp - dmg);
      maybeTriggerPhase(state, target!); // 보스 반피 변신은 물약 피해로도 바로 건다
      break;
    }
    case 'burn_potion':
      applyStatus(target!, 'burn', 5);
      break;
    case 'freeze_potion':
      applyStatus(target!, 'freeze', 1);
      applyStatus(target!, 'weak', 2);
      break;
    case 'draw_potion':
      state.player.energy += 1;
      drawCards(state, 3);
      break;
    case 'dex_potion':
      applyStatus(state.player, 'dexterity', 5);
      break;
    case 'regen_potion':
      applyStatus(state.player, 'regen', 6);
      break;
    case 'thorns_potion':
      applyStatus(state.player, 'thorns', 6);
      state.player.block += 8;
      break;
    case 'cleanse_potion':
      for (const k of ['weak', 'vulnerable', 'frail', 'poison', 'burn'] as const) delete state.player.statuses[k];
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 10);
      break;
    case 'explosive_potion':
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const absorbed = Math.min(e.block, 18);
        e.block -= absorbed;
        e.hp = Math.max(0, e.hp - (18 - absorbed));
        maybeTriggerPhase(state, e);
      }
      break;
    // ── 2026-12-18 추가 ──
    case 'iron_potion':
      applyStatus(state.player, 'metallicize', 5);
      break;
    case 'vampire_potion': {
      const absorbed = Math.min(target!.block, 16);
      target!.block -= absorbed;
      const dealt = Math.min(target!.hp, 16 - absorbed);
      target!.hp -= dealt;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + dealt);
      maybeTriggerPhase(state, target!);
      break;
    }
    case 'fury_potion':
      run.player.hp = Math.max(1, run.player.hp - 6);
      applyStatus(state.player, 'strength', 3);
      state.player.energy += 1;
      break;
    case 'giant_potion':
      run.player.maxHp += 3;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 3);
      break;
    case 'toxic_mist':
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'poison', 8);
      break;
    case 'ember_mist':
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'burn', 6);
      break;
    case 'stoneskin_potion':
      state.player.block += 8;
      applyStatus(state.player, 'dexterity', 2);
      break;
    case 'shatter_potion':
      target!.block = 0;
      applyStatus(target!, 'vulnerable', 3);
      applyStatus(target!, 'weak', 1);
      break;
    case 'clarity_potion': {
      const n = state.player.hand.length;
      state.player.discard.push(...state.player.hand);
      state.player.hand = [];
      drawCards(state, n + 1);
      state.player.energy += 1;
      break;
    }
    case 'echo_potion': {
      const hand = state.player.hand;
      if (hand.length === 0 || hand.length >= 10) break;
      const best = hand.reduce((a, b) => (getEffectiveDef(b).cost > getEffectiveDef(a).cost ? b : a));
      hand.push({ ...makeCard(best.defId), upgraded: best.upgraded, bonusDamage: best.bonusDamage });
      state.player.energy += 1;
      break;
    }
  }
  // 물약 벨트 — 어떤 물약이든 마시면 방어도 +5, 카드 1장
  if (run.player.relics.includes('potion_belt')) {
    state.player.block += 10;
    drawCards(state, 2);
  }
  return true;
}

// ── 무한 던전 ──
// 원래 endless-ui.ts 안에 있어서 시뮬레이터가 이 모드를 전혀 볼 수 없었다.
// 웨이브 구성·스케일링·보상만 여기로 옮기고, 화면 전환과 효과음은 UI에 남긴다.

/**
 * 무한 던전 보스 웨이브에서 빼는 보스. 거울 여왕(2026-11-30 추가)은 본편에서는 다른
 * 챕터 2 보스와 같은 난이도인데, 무한 던전에서는 가시가 다단 공격 직업(도적)만
 * 때리고 흡혈(혈술사)은 받아내서 직업 편차를 벌렸다 (300런, 두 시드에서
 * 4.2 → 6.8, 5.1 → 6.9웨이브. 빼면 5.1, 5.6).
 */
const ENDLESS_EXCLUDED_BOSSES = ['mirror_queen'];

/**
 * 웨이브 40부터 나오는 보스 (2026-12-17). 원래 웨이브 30 보스 후보는 챕터 2·3 보스였는데, 죽은 판의 41%가 웨이브 30 하나에
 * 몰렸고 그건 어느 보스를 뽑았느냐로 갈렸다 — 웨이브 30 직전 상태 660개로 후보를 전부 붙여 보니 죽음의 사도 99%·역병 의사 96%·
 * 공허의 심장 93% 대 챕터 2 보스 26~33%(카르낙 62%). 셋은 적 힘을 10 빼도(88%·95%·52%) HP를 ×0.7로 해도(98%·89%·86%)
 * 그대로라 숫자로는 못 맞춘다 — 이긴 덱이 웨이브 30 배수에서 이길 수 없는 싸움이다. 웨이브 40으로 미뤘다.
 * 측정은 tools/endless-sim.ts 머리 주석.
 */
const ENDLESS_LATE_BOSSES = ['death_apostle', 'plague_doctor', 'void_heart'];

/**
 * 무한 던전 보스마다 HP를 더 곱한다 (2026-12-17). 카르낙(룬술사)은 같은 웨이브 보스보다 혼자 세다 —
 * 웨이브 20 패배율 37%(나머지 3~13%), 웨이브 10 12%(나머지 0~2%). ×0.8이면 웨이브 20에서 ~20%.
 */
export const ENDLESS_BOSS_HP: Record<string, number> = { karnak_runemaster: 0.8 };

/** 무한 던전 그 웨이브 적 HP 배수 — 보스 웨이브면 그 판에 나올 보스의 보정까지 (전투와 화면이 같이 쓴다) */
export function endlessWaveHpMult(run: RunState, wave: number): number {
  const boss = wave % 10 === 0 ? (ENDLESS_BOSS_HP[endlessEncounterIds(run, wave)[0]] ?? 1) : 1;
  return endlessHpMult(wave) * boss;
}

export function endlessEncounterTable(wave: number): string[][] {
  return releasedEncounters(endlessTableAll(wave));
}

function endlessTableAll(wave: number): string[][] {
  if (wave % 10 === 0) {
    const bosses = wave >= 40 ? CH3_BOSS_ENCOUNTERS.concat(CH4_BOSS_ENCOUNTERS)
      : wave >= 30 ? CH2_BOSS_ENCOUNTERS.concat(CH3_BOSS_ENCOUNTERS)
        : BOSS_ENCOUNTERS.concat(CH2_BOSS_ENCOUNTERS);
    return bosses.filter((e) => !e.some((id) => ENDLESS_EXCLUDED_BOSSES.includes(id) || (wave < 40 && ENDLESS_LATE_BOSSES.includes(id))));
  }
  if (wave % 5 === 0) {
    if (wave >= 25) return CH3_ELITE_ENCOUNTERS.concat(CH4_ELITE_ENCOUNTERS);
    if (wave >= 15) return CH2_ELITE_ENCOUNTERS.concat(CH3_ELITE_ENCOUNTERS);
    return ELITE_ENCOUNTERS.concat(CH2_ELITE_ENCOUNTERS);
  }
  if (wave <= 5) return CH2_NORMAL_ENCOUNTERS;
  if (wave <= 10) return CH3_NORMAL_ENCOUNTERS;
  return CH3_NORMAL_ENCOUNTERS.concat(CH4_NORMAL_ENCOUNTERS);
}

export function endlessHpMult(wave: number): number {
  return 1.3 + wave * 0.07;
}

export function endlessStrBonus(wave: number): number {
  return Math.floor(wave / 3);
}

/** 보스 웨이브가 아닌 5의 배수를 넘긴 직후는 전투 대신 휴식이다. */
export function isEndlessRestWave(wave: number): boolean {
  return wave > 1 && (wave - 1) % 5 === 0 && (wave - 1) % 10 !== 0;
}

/** 휴식 웨이브 회복을 적용하고 회복량을 돌려준다. */
export function applyEndlessRest(run: RunState): number {
  const heal = Math.ceil(run.player.maxHp * 0.3);
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
  return heal;
}

export function endlessEncounterIds(run: RunState, wave: number): string[] {
  return pickEncounter(makeRng(run.seed * 97 + wave * 31), endlessEncounterTable(wave));
}

// ── 시련의 탑 층 (src/tower-floors.ts) ──
// 일반·엘리트 층은 판마다 다르고, 보스 층(5·10·15)은 단계로만 정해진다 — 같은 단계는 같은 보스.
function towerTableAll(floor: number, risky = false): string[][] {
  const kind = towerEffectiveKind(floor, risky);
  const band = floor <= 5 ? 1 : floor <= 10 ? 2 : 3;
  const noMirror = (t: string[][]) => t.filter((e) => !e.some((id) => ENDLESS_EXCLUDED_BOSSES.includes(id)));
  if (kind === 'boss') {
    if (band === 1) return noMirror(BOSS_ENCOUNTERS);
    if (band === 2) return noMirror(CH2_BOSS_ENCOUNTERS);
    // 4챕터(진엔딩) 보스를 11단계부터 섞었더니 그 단계에서 봇이 전부 막혔다(≥L15 0%) — 3챕터 보스만
    return noMirror(CH3_BOSS_ENCOUNTERS);
  }
  if (kind === 'elite') {
    if (band === 1) return ELITE_ENCOUNTERS.concat(CH2_ELITE_ENCOUNTERS);
    if (band === 2) return CH2_ELITE_ENCOUNTERS.concat(CH3_ELITE_ENCOUNTERS);
    return CH3_ELITE_ENCOUNTERS.concat(CH4_ELITE_ENCOUNTERS);
  }
  if (band === 1) return CH2_NORMAL_ENCOUNTERS;
  if (band === 2) return CH3_NORMAL_ENCOUNTERS;
  return CH3_NORMAL_ENCOUNTERS.concat(CH4_NORMAL_ENCOUNTERS);
}

/** 그 단계의 보스 층 적 — 화면(탑 고르기·다음 층 안내)도 이걸로 이름을 그린다 */
export function towerBossEncounter(level: number, floor: number): string[] {
  return pickEncounter(makeRng(level * 6007 + floor * 101), releasedEncounters(towerTableAll(floor)));
}

export function towerEncounterIds(run: RunState, floor: number): string[] {
  const level = run.endless?.tower?.level ?? 1;
  if (towerFloorKind(floor) === 'boss') return towerBossEncounter(level, floor);
  return pickEncounter(makeRng(run.seed * 97 + floor * 31), releasedEncounters(towerTableAll(floor, isTowerRisky(run, floor))));
}

/** 이 층에서 험한 길을 골랐나 (갈림길 — tower-floors.ts towerHasBranch) */
export function isTowerRisky(run: RunState | null | undefined, floor: number): boolean {
  return !!run?.endless?.tower?.risky?.includes(floor) && towerHasBranch(floor);
}

/** 갈림길에서 길을 고른다 — 다음 층(floor)에 들어가기 전에. 평탄한 길이면 표시를 지운다 */
export function chooseTowerPath(run: RunState, floor: number, risky: boolean): void {
  const tw = run.endless?.tower;
  if (!tw || !towerHasBranch(floor)) return;
  const rest = (tw.risky ?? []).filter((f) => f !== floor);
  tw.risky = risky ? [...rest, floor] : rest;
}

/** 무한 던전·시련의 탑 공통 — 이번 웨이브(층)의 적 */
export function waveEncounterIds(run: RunState, wave: number): string[] {
  return run.endless?.tower ? towerEncounterIds(run, wave) : endlessEncounterIds(run, wave);
}

/** 휴식 웨이브인가 — 탑에는 휴식 층이 없다(보스를 깨면 회복) */
export function isRestWave(run: RunState, wave: number): boolean {
  return !run.endless?.tower && isEndlessRestWave(wave);
}

/** 이 웨이브(층)를 깨면 성장 보상을 고르는가 */
export function hasWaveReward(run: RunState, wave: number): boolean {
  return run.endless?.tower ? hasTowerReward(wave, isTowerRisky(run, wave)) : hasEndlessReward(wave);
}

/** 탑의 마지막 층을 깼나 */
export function isTowerTop(run: RunState): boolean {
  return !!run.endless?.tower && (run.endless.wave ?? 0) >= TOWER_FLOORS;
}

/** 웨이브(층)를 깬 직후 한 번 — 탑의 보스 층(마지막 빼고)이면 회복하고 회복량을 돌려준다 */
export function afterWaveCleared(run: RunState): number {
  const tw = run.endless?.tower;
  const floor = run.endless?.wave ?? 0;
  if (!tw || towerFloorKind(floor) !== 'boss' || floor >= TOWER_FLOORS) return 0;
  const heal = Math.ceil(run.player.maxHp * TOWER_FLOOR_TUNING.bossHeal);
  const before = run.player.hp;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
  run.endless!.lastHeal = run.player.hp - before;
  return run.endless!.lastHeal;
}

/** 무한 던전 배수를 읽을 웨이브 — 탑은 층 × 2 */
/** 탑의 그 단계·그 층 적 HP 배수 — 전투와 화면(탑 고르기·다음 층 안내)이 같이 쓴다 */
export function towerEnemyHpMult(level: number, floor: number, risky = false): number {
  const boss = towerFloorKind(floor) === 'boss' ? (TOWER_BOSS_HP[towerBossEncounter(level, floor)[0]] ?? 1) : 1;
  return endlessHpMult(towerEquivWave(floor)) * towerHpMult(level) * towerFloorHpMult(floor, risky) * boss;
}

/**
 * 시련의 탑 보스마다 HP를 더 곱한다 (2026-12-17). 탑의 승패는 거의 15층 보스 하나로 갈렸는데(진 판의 99%), 그 보스는
 * 단계마다 고정이라 죽음의 사도가 걸린 5·9·13단계가 벽이었다(멈춘 단계의 51~58%가 이 셋). 15층 직전 상태 1009개로
 * 네 보스를 HP 배수별로 붙여 보면 ×1에서 사도 48% · 공허의 심장 29% · 역병 의사 25% · 이사리스 15%.
 * 넷 다 평균에 맞추면(이사리스 ×1.3) 이사리스가 걸린 3·4단계가 이사리스에 약한 직업(격투가 52~69%)의 새 벽이 돼서
 * 사도만 깎았다 — 세 단계에 멈추는 비중 27~34%. 직업마다 보스 궁합이 크게 달라(공허의 심장: 성직자 6% · 도적 55~70%)
 * 평균 하나로 맞추는 건 직업 격차를 벌린다. 측정은 tools/tower-sim.ts 머리 주석.
 */
export const TOWER_BOSS_HP: Record<string, number> = { death_apostle: 0.85 };

/** 탑의 그 단계·그 층 적 힘 — 웨이브 힘 + 단계 힘 + 층 종류 힘. 전투와 화면이 같이 쓴다 */
export function towerEnemyStr(level: number, floor: number, risky = false): number {
  return endlessStrBonus(towerEquivWave(floor)) + towerStrBonus(level) + towerFloorStr(floor, risky);
}

export function scalingWave(run: RunState | null | undefined, wave: number): number {
  return run?.endless?.tower ? towerEquivWave(wave) : wave;
}

export function endlessCombatSeed(run: RunState, wave: number): number {
  return run.seed + wave * 17;
}

/** 웨이브 배수를 적에게, 누적 보너스를 플레이어에게 입힌다. */
/**
 * 무한 던전에서 흡혈 회복 상한 = 카드 수치 × 이 값 (2026-11-30).
 *
 * 흡혈은 입힌 데미지만큼 회복하는데, 무한 던전의 힘 보상이 데미지를 올리니 혈술사만
 * 회복까지 같이 불어났다 (tools/endless-sim.ts 머리 주석). 11-10에는 흡혈을 전체에서
 * 줄이는 안만 재서 A0까지 깎이는 바람에 접었는데, 이 상한은 무한 던전 전투에만
 * 걸리므로 본편은 한 판도 안 바뀐다 (혈술사 A0 51.00% · A10 11.83% 그대로).
 * 300런, 처음 보는 시드(9000000): 직업 편차 11.6 → 6.4웨이브, 혈술사 32.7 → 27.4,
 * 나머지 아홉 직업은 한 칸도 안 움직인다. 1.5배로는 편차 7.7.
 */
export const ENDLESS_LIFESTEAL_CAP = 1;

export function applyEndlessScaling(run: RunState, state: CombatState, wave: number): void {
  state.flags.endlessLifestealCap = ENDLESS_LIFESTEAL_CAP;
  // 시련의 탑이면 단계 배수를 더 얹는다 (src/tower.ts)
  const tower = run.endless?.tower;
  const sw = scalingWave(run, wave);
  const risky = isTowerRisky(run, wave);
  const hpMult = tower ? towerEnemyHpMult(tower.level, wave, risky) : endlessWaveHpMult(run, wave);
  const strBonus = tower ? towerEnemyStr(tower.level, wave, risky) : endlessStrBonus(sw);
  for (const e of state.enemies) {
    e.maxHp = Math.round(e.maxHp * hpMult);
    e.hp = e.maxHp;
    if (strBonus > 0) applyStatus(e, 'strength', strBonus);
  }
  const bStr = run.endless?.bonusStr ?? 0;
  const bDex = run.endless?.bonusDex ?? 0;
  if (bStr > 0) applyStatus(state.player, 'strength', bStr);
  if (bDex > 0) applyStatus(state.player, 'dexterity', bDex);
  const bPlate = run.endless?.bonusPlating ?? 0;
  if (bPlate > 0) applyStatus(state.player, 'metallicize', bPlate);
  state.flags.endlessDotBonus = run.endless?.bonusDot ?? 0;
}

export function calcEndlessScore(run: RunState): number {
  const wave = run.endless?.wave ?? 0;
  const base = wave * 100 + run.player.hp + run.player.gold + run.player.relics.length * 25;
  return Math.floor(base * (1 + (run.ascension ?? 0) * 0.1));
}

export type EndlessRewardId = 'str' | 'dex' | 'heal' | 'upgrade' | 'maxhp' | 'potion' | 'temper' | 'venom' | 'plating';

/**
 * 무한 던전의 다른 성장 길 (2026-12-01). 그 전엔 적과 같이 커지는 게 힘 보상과 영구 데미지 카드
 * (scaling)뿐이라 "결국 그 카드를 키워야 간다"는 제보가 있었다. 세 갈래를 더한다:
 *  - 단련: 고른 공격 카드 1장 영구 데미지 +ENDLESS_TEMPER (scaling 카드가 없는 덱도 키울 카드를 정한다)
 *  - 독술: 카드로 거는 중독·화상 +1 누적 (덱에 중독·화상 카드가 있을 때만 나온다)
 *  - 판금: 전투 시작 시 금속화 +ENDLESS_PLATING 누적 (방어 쪽 성장)
 * 값과 전후 측정은 tools/endless-sim.ts 머리 주석.
 */
export const ENDLESS_TEMPER = 5;
export const ENDLESS_PLATING = 2;

/** 단련할 수 있는 카드 — 데미지 효과(damage·damage_all)가 있어야 영구 데미지가 붙는다. */
export function temperableCards(run: RunState): CardInstance[] {
  return run.player.deck.filter((c) => getEffectiveDef(c).effects.some((e: Effect) => e.kind === 'damage' || e.kind === 'damage_all'));
}

/** 덱에 카드로 거는 중독·화상이 있나 (독술 보상을 보일지) */
function deckAppliesDot(run: RunState): boolean {
  return run.player.deck.some((c) => getEffectiveDef(c).effects.some((e: Effect) =>
    (e.kind === 'apply_enemy' || e.kind === 'apply_all') && (e.status === 'poison' || e.status === 'burn')));
}

/** 고르지 않았을 때(봇·자동) 단련할 카드: 기본 데미지가 가장 큰 것, 같으면 싼 것. */
export function defaultTemperTarget(run: RunState): CardInstance | null {
  const dmg = (c: CardInstance) => Math.max(0, ...getEffectiveDef(c).effects
    .map((e: Effect) => (e.kind === 'damage' ? e.amount * (e.times ?? 1) : e.kind === 'damage_all' ? e.amount : 0)));
  const pool = temperableCards(run).filter((c) => !getEffectiveDef(c).exhaust);
  const list = pool.length > 0 ? pool : temperableCards(run);
  return list.slice().sort((a, b) => dmg(b) - dmg(a) || getEffectiveDef(a).cost - getEffectiveDef(b).cost)[0] ?? null;
}

export interface EndlessRewardResult {
  id: EndlessRewardId;
  /** heal이면 회복량, maxhp면 증가량, str·dex면 누적 보너스 */
  amount: number;
  potionId?: string;
  /** 강화할 카드가 없는 등, 아무 일도 못 한 경우 */
  noop?: boolean;
  /** 단련한 카드 uid */
  cardUid?: string;
  sfx?: string;
}

export function hasEndlessReward(wave: number): boolean {
  return wave > 0 && wave % 5 === 0;
}

export function endlessRewardChoices(run: RunState): EndlessRewardId[] {
  const wave = run.endless?.wave ?? 0;
  const pool: EndlessRewardId[] = ['str', 'dex', 'heal', 'upgrade', 'maxhp'];
  if (run.player.potions.length < 3) pool.push('potion');
  const rng = makeRng(run.seed * 59 + wave * 43);
  const bossWave = run.endless?.tower ? towerFloorKind(wave) === 'boss' : wave % 10 === 0;
  const base = shuffle(rng, pool).slice(0, bossWave ? 4 : 3);
  // 새 성장 길은 한 칸 더 얹는다. 같은 후보 안에 섞었더니 힘이 나올 확률이 50% → 33%로 줄어,
  // 여러 번 때리는 하위 직업(도적·총잡이)이 오히려 약해졌다 (tools/endless-sim.ts 2026-12-01).
  const growth: EndlessRewardId[] = ['plating'];
  if (temperableCards(run).length > 0) growth.push('temper');
  if (deckAppliesDot(run)) growth.push('venom');
  return [...base, pick(rng, growth)];
}

export function applyEndlessReward(run: RunState, id: EndlessRewardId, temperUid?: string): EndlessRewardResult {
  const wave = run.endless?.wave ?? 0;
  switch (id) {
    case 'temper': {
      const card = (temperUid && temperableCards(run).find((c) => c.uid === temperUid)) || defaultTemperTarget(run);
      if (!card) return { id, amount: 0, noop: true };
      card.bonusDamage = (card.bonusDamage ?? 0) + ENDLESS_TEMPER;
      return { id, amount: card.bonusDamage, cardUid: card.uid, sfx: 'upgrade' };
    }
    case 'venom':
      run.endless!.bonusDot = (run.endless!.bonusDot ?? 0) + 1;
      return { id, amount: run.endless!.bonusDot };
    case 'plating':
      run.endless!.bonusPlating = (run.endless!.bonusPlating ?? 0) + ENDLESS_PLATING;
      return { id, amount: run.endless!.bonusPlating };
    case 'str':
      run.endless!.bonusStr = (run.endless!.bonusStr ?? 0) + 1;
      return { id, amount: run.endless!.bonusStr };
    case 'dex':
      run.endless!.bonusDex = (run.endless!.bonusDex ?? 0) + 1;
      return { id, amount: run.endless!.bonusDex };
    case 'heal': {
      const heal = Math.ceil(run.player.maxHp * 0.3);
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
      return { id, amount: heal };
    }
    case 'maxhp':
      run.player.maxHp += 8;
      run.player.hp += 8;
      return { id, amount: 8, sfx: 'potion' };
    case 'upgrade': {
      const fresh = run.player.deck.filter((c) => canUpgrade(c) && !c.upgraded);
      const plus = run.player.deck.filter((c) => canUpgrade(c) && c.upgraded === 1);
      const pool = fresh.length > 0 ? fresh : plus;
      if (pool.length === 0) return { id, amount: 0, noop: true };
      const card = pick(makeRng(run.seed * 71 + wave), pool);
      card.upgraded = (card.upgraded ?? 0) + 1;
      return { id, amount: 1, cardUid: card.uid, sfx: 'upgrade' };
    }
    case 'potion': {
      if (run.player.potions.length >= 3) return { id, amount: 0, noop: true };
      const chosen = pick(makeRng(run.seed * 83 + wave), POTION_LIST);
      run.player.potions.push(chosen.id);
      return { id, amount: 1, potionId: chosen.id, sfx: 'potion' };
    }
  }
}
