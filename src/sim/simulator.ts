// 헤드리스 전투 시뮬레이터
//
// 실제 전투 엔진(combat.ts / effects.ts)을 그대로 돌린다. UI는 건드리지 않고,
// UI가 하던 일(에너지 차감, 타겟 선택, 승리 판정)만 여기서 대신한다.
//
// 보상·모닥불·상점은 재현하지 않는다. 즉 모든 캐릭터가 시작 덱 그대로
// 싸우므로, 시작 덱과 시작 유물의 균형을 비교하는 용도다.
// 런 전체(보상·모닥불·상점·챕터 유물까지)를 보려면 run-sim.ts를 쓴다.

import { startNewRun, getRun, getRunOrNull, makeCard } from '../state';
import { POTION_DEFS } from '../content/potions';
import { startCombat, endPlayerTurn } from '../combat/combat';
import { playCard, melodyOutcome } from '../combat/effects';
import { getEffectiveDef } from '../content/cards';
import { cardPools, usePotion } from '../run/rules';
import {
  EASY_ENCOUNTERS,
  NORMAL_ENCOUNTERS,
  ELITE_ENCOUNTERS,
  BOSS_ENCOUNTERS,
} from '../content/enemies';
import type { CardInstance, CharacterClass, CombatState, Enemy, Player } from '../types';
import { foesDown } from '../combat/foes';

const CURSE_IDS = new Set(['wound', 'decay', 'parasite', 'doubt']);
const MAX_TURNS = 80;

export type CombatResult = 'won' | 'lost' | 'timeout';

/** 적 의도에서 이번 턴 들어올 데미지를 추정한다. */
function incomingDamage(state: CombatState): number {
  let total = 0;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const it = e.intent;
    if (it?.kind === 'attack' && it.damage) total += it.damage * (it.hits ?? 1);
  }
  return total;
}

function isDefensive(card: CardInstance): boolean {
  return getEffectiveDef(card).effects.some((e) => e.kind === 'block' || e.kind === 'block_dice');
}

function isOffensive(card: CardInstance): boolean {
  return getEffectiveDef(card).effects.some((e) =>
    e.kind === 'damage' || e.kind === 'damage_all' || e.kind === 'lifesteal'
    || e.kind === 'lifesteal_all' || e.kind === 'damage_dice' || e.kind === 'damage_all_dice'
    || e.kind === 'damage_from_block' || e.kind === 'damage_all_from_block');
}

/** 방어도만큼 치는 카드(방패기사)가 지금 내면 몇이나 들어가나 — 카드가 먼저 주는 방어도까지 친다. */
function blockDamageNow(card: CardInstance, state: CombatState): number | null {
  const def = getEffectiveDef(card);
  let block = state.player.block;
  let dmg: number | null = null;
  for (const e of def.effects) {
    if (e.kind === 'block') block += e.amount;
    if (e.kind === 'damage_from_block' || e.kind === 'damage_all_from_block') dmg = (dmg ?? 0) + Math.floor((block * e.percent) / 100);
  }
  // 무거운 휘두르기처럼 고정 데미지가 같이 있으면 그것까지 (방어도가 없어도 낼 만하다)
  if (dmg !== null) for (const e of def.effects) if (e.kind === 'damage') dmg += e.amount;
  return dmg;
}

/**
 * 카드 우선순위. 맞을 데미지를 못 막겠으면 방어, 아니면 공격.
 * 사람처럼 잘 두지는 않지만 모든 캐릭터에 같은 기준을 적용하므로 비교에는 쓸 만하다.
 */
/** 실험용 손잡이. 게임에는 영향이 없다 (시뮬 봇만 읽는다). */
export const SIM_KNOBS = {
  /** 영구 데미지 증가(scaling) 카드에 더하는 점수 — 사람처럼 키우는 카드를 먼저 내는 봇을 흉내 낸다 */
  scalingFirst: 0,
  /** 음유시인: 선율을 잇는 카드·화음을 완성하는 카드에 더하는 점수 */
  melodyFirst: 18,
  chordFirst: 28,
  /** HP를 잃는 카드는 내고 나서(이번 턴 맞을 피해까지 빼고) 최대 HP의 이 비율 아래로 떨어지면 안 낸다 */
  hpLossFloor: 0.25,
};

/** 초보 봇 (2026-12-28, tools/novice-sim.ts): 판단 하나하나를 이 확률로 아무렇게나 한다. 0이면 예전 봇 그대로(난수도 안 쓴다).
 *  1이면 낼 수 있는 카드를 아무 순서로 아무 적에게 내고, 맞을 피해를 보지 않는다. */
export const SIM_NOVICE = { p: 0, rng: Math.random as () => number };
/** 이번 판단을 아무렇게나 하나 */
export const blunder = (): boolean => SIM_NOVICE.p > 0 && SIM_NOVICE.rng() < SIM_NOVICE.p;
export const anyOf = <T>(l: readonly T[]): T => l[Math.floor(SIM_NOVICE.rng() * l.length)];

function scoreCard(card: CardInstance, state: CombatState): number {
  const def = getEffectiveDef(card);
  if (CURSE_IDS.has(def.id)) return -1;
  const unblocked = incomingDamage(state) - state.player.block;
  const needsBlock = unblocked > 0;
  let score = 10;
  if (def.type === 'power') score += 30;           // 파워는 빨리 깔수록 이득
  if (isDefensive(card)) score += needsBlock ? 40 : 2;
  if (isOffensive(card)) score += needsBlock ? 15 : 35;
  if (def.effects.some((e) => e.kind === 'draw' || e.kind === 'energy')) score += 12;
  score -= def.cost * 3;
  if (def.scaling) score += SIM_KNOBS.scalingFirst;
  // 방어도만큼 치는 카드는 방어도를 먼저 쌓고 낸다 (사람은 방어도 0일 때 방패 강타를 안 낸다).
  // 방어도를 다 잃는 카드는 이번 턴 맞을 공격이 없을 때만.
  const bd = blockDamageNow(card, state);
  if (bd !== null) {
    if (bd < 6) score -= 30;
    const consumes = def.effects.some((e) => e.kind === 'damage_from_block' && e.consume);
    if (consumes && incomingDamage(state) > 0) score -= 40;
  }
  if (def.effects.some((e) => e.kind === 'block_multiply')) score += state.player.block >= 10 ? 20 : -30;
  // 요새화: 방어도를 쌓은 뒤에 (방어도 15면 금속화 3)
  if (def.effects.some((e) => e.kind === 'apply_self_from_block')) score += state.player.block >= 15 ? 30 : -40;
  // 음유시인: 선율을 잇는 음을 먼저, 화음을 완성하는 음은 더 먼저 (사람은 도→미→솔 순서로 낸다).
  // 순서가 아닌 음은 선율을 끊지 않지만 이을 수 있었던 자리를 버리니 조금 미룬다.
  const melody = melodyOutcome(state, def.note);
  if (melody.chord) score += SIM_KNOBS.chordFirst;
  else if (melody.inMelody) score += SIM_KNOBS.melodyFirst;
  else if (def.note) score -= 6;
  if (def.effects.some((e) => e.kind === 'melody_advance' || e.kind === 'complete_chord')) score += 10;
  // HP를 잃는 카드 (2026-12-11). 예전 봇은 손에 들면 HP와 상관없이 다 냈다 — 혈술사 골수 추출(HP -5)이 직업 안 짝 비교에서
  // -12.5%p, 과잉 학살류가 늘 낮게 나와 "함정 카드"로 재졌다. 사람은 HP가 넉넉할 때만 낸다:
  // 이번 턴 맞을 피해까지 빼고 HP 25% 아래로 떨어지면 내지 않고(-1, playTurn이 거른다), 아니면 잃는 HP만큼 조금 미룬다.
  const hpLoss = hpLossOf(def);
  if (hpLoss > 0) {
    const p = state.player;
    if (p.hp - hpLoss - Math.max(0, unblocked) <= p.maxHp * SIM_KNOBS.hpLossFloor) return -1;
    score -= hpLoss * (p.hp < p.maxHp * 0.5 ? 4 : 1);
  }
  return score;
}

export function hpLossOf(def: { effects: readonly { kind: string; amount?: number }[] }): number {
  return def.effects.reduce((s, e) => s + (e.kind === 'lose_hp' ? e.amount ?? 0 : 0), 0);
}

/** 가장 체력이 적은 생존 적 — 빨리 죽일수록 맞는 횟수가 준다. */
function pickTarget(state: CombatState): Enemy | null {
  const alive = state.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0) return null;
  return alive.reduce((a, b) => (a.hp <= b.hp ? a : b));
}

/**
 * 포션을 쓴다. 전에는 "위급할 때 가방의 첫 포션"이라 화염 물약으로 피를 채우려
 * 드는 일이 있었다. 지금은 상황에 맞는 포션을 고르고, 긴 싸움(보스·엘리트처럼
 * 적 HP가 많이 남은 경우)에는 공격 포션도 쓴다.
 */
const DEFENSIVE_POTIONS = new Set(['health_potion', 'block_potion', 'weak_potion', 'vulnerable_potion', 'freeze_potion',
  'dex_potion', 'regen_potion', 'thorns_potion', 'iron_potion', 'stoneskin_potion', 'giant_potion', 'vampire_potion']);
const OFFENSIVE_POTIONS = new Set(['fire_potion', 'poison_potion', 'burn_potion', 'strength_potion', 'energy_potion',
  'explosive_potion', 'draw_potion', 'fury_potion', 'toxic_mist', 'ember_mist', 'shatter_potion', 'clarity_potion', 'echo_potion',
  'vampire_potion']);

function maybeDrinkPotion(state: CombatState): void {
  const run = getRunOrNull();
  if (!run || run.player.potions.length === 0) return;
  if (blunder()) return; // 초보는 물약이 있는 줄 잊는다

  const unblocked = incomingDamage(state) - state.player.block;
  const inDanger = unblocked >= state.player.hp * 0.5;
  const enemyHpLeft = state.enemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0);
  const longFight = enemyHpLeft >= 80;
  if (!inDanger && !longFight) return;

  const wanted = inDanger ? DEFENSIVE_POTIONS : OFFENSIVE_POTIONS;
  // 정화 물약은 디버프가 걸려 있을 때만 (사람도 그렇게 쓴다)
  const debuffed = ['weak', 'vulnerable', 'frail', 'poison', 'burn'].some((k) => (state.player.statuses as Record<string, number>)[k] > 0);
  const potionId = run.player.potions.find((id) => wanted.has(id) || (inDanger && debuffed && id === 'cleanse_potion'));
  // 쓸 만한 게 없으면 아낀다 — 가방이 꽉 찼을 때만 아무거나 비운다.
  const id = potionId ?? (run.player.potions.length >= 3 ? run.player.potions[0] : null);
  if (!id) return;

  const target = POTION_DEFS[id]?.target === 'enemy' ? pickTarget(state) : null;
  usePotion(state, run, id, target);
}

function playTurn(state: CombatState): void {
  maybeDrinkPotion(state);
  // 더 낼 카드가 없을 때까지 반복
  for (let guard = 0; guard < 40; guard++) {
    if (state.phase !== 'player') return;
    const careless = blunder();
    const playable = state.player.hand
      .filter((c) => {
        const def = getEffectiveDef(c);
        return !CURSE_IDS.has(def.id) && def.cost >= 0 && state.player.energy >= def.cost && (careless || scoreCard(c, state) >= 0);
      })
      .sort((a, b) => scoreCard(b, state) - scoreCard(a, state));
    if (playable.length === 0) return;

    const card = careless ? anyOf(playable) : playable[0];
    const def = getEffectiveDef(card);
    const target = def.target !== 'enemy' ? null : careless ? anyOf(state.enemies.filter((e) => e.hp > 0)) ?? null : pickTarget(state);
    if (def.target === 'enemy' && !target) return;

    state.player.energy -= def.cost;
    playCard(state, card, target, () => { /* 로그 무시 */ });

    // 화면(combat-ui checkCombatEnd)과 같은 순서: 내가 쓰러졌으면 마지막 적을 같이 쓰러뜨렸어도 진다.
    if (state.player.hp <= 0) { state.phase = 'lost'; return; }
    if (foesDown(state)) { state.phase = 'won'; return; }
  }
}

export interface CombatStats {
  result: CombatResult;
  turns: number;
  /** 적 전체 HP 중 깎아낸 비율 (0~1). 졌을 때 얼마나 근접했는지 보는 연속 지표. */
  enemyDamagePct: number;
}

/** 전투 하나를 끝까지 돌린다. player는 그 자리에서 변경된다. */
/** tune: 전투 시작 직후 적·플레이어를 손볼 기회 (무한 던전 웨이브 배수 등). */
export function simulateCombatStats(player: Player, enemyIds: string[], seed: number, tune?: (s: CombatState) => void): CombatStats {
  const state = startCombat(player, enemyIds, seed);
  tune?.(state);
  const totalEnemyHp = state.enemies.reduce((s, e) => s + e.hp, 0);
  let turns = 0;
  for (; turns < MAX_TURNS; turns++) {
    if (state.phase !== 'player') break;
    playTurn(state);
    if (state.phase !== 'player') break;
    endPlayerTurn(state);
  }
  const left = state.enemies.reduce((s, e) => s + Math.max(0, e.hp), 0);
  const result: CombatResult = state.phase === 'won' ? 'won'
    : (state.phase === 'lost' || player.hp <= 0) ? 'lost' : 'timeout';
  return {
    result,
    turns,
    enemyDamagePct: totalEnemyHp > 0 ? (totalEnemyHp - left) / totalEnemyHp : 1,
  };
}

export function simulateCombat(player: Player, enemyIds: string[], seed: number, tune?: (s: CombatState) => void): CombatResult {
  return simulateCombatStats(player, enemyIds, seed, tune).result;
}

function pick<T>(table: T[], seed: number): T {
  return table[Math.abs(seed) % table.length];
}

export interface FightOutcome {
  result: CombatResult;
  hpLeft: number;
  maxHp: number;
  /** 갠틀릿에서만 의미 있음 — 돌파한 전투 수 */
  cleared?: number;
}

/** 시작 덱 그대로 챕터 1 보스와 단판 승부. */
export function simulateBossFight(cls: CharacterClass, seed: number, ascension = 0): FightOutcome {
  startNewRun(seed, ascension, cls);
  const player = getRun().player;
  const boss = pick(BOSS_ENCOUNTERS, seed);
  const result = simulateCombat(player, boss, seed);
  return { result, hpLeft: Math.max(0, player.hp), maxHp: player.maxHp };
}

/** 쉬움 3 → 보통 2 → 엘리트 1 → 보스 1. 중간 회복 없음. */
export function simulateGauntlet(cls: CharacterClass, seed: number, ascension = 0, boost = 0): FightOutcome {
  startNewRun(seed, ascension, cls);
  boostDeck(boost, seed);
  const player = getRun().player;
  const fights: string[][] = [
    pick(EASY_ENCOUNTERS, seed), pick(EASY_ENCOUNTERS, seed + 1), pick(EASY_ENCOUNTERS, seed + 2),
    pick(NORMAL_ENCOUNTERS, seed + 3), pick(NORMAL_ENCOUNTERS, seed + 4),
    pick(ELITE_ENCOUNTERS, seed + 5),
    pick(BOSS_ENCOUNTERS, seed + 6),
  ];
  for (let i = 0; i < fights.length; i++) {
    const r = simulateCombat(player, fights[i], seed + i * 31);
    if (r !== 'won') {
      return { result: r, hpLeft: Math.max(0, player.hp), maxHp: player.maxHp, cleared: i };
    }
  }
  return { result: 'won', hpLeft: Math.max(0, player.hp), maxHp: player.maxHp, cleared: fights.length };
}

/** 갠틀릿에서 돌파한 전투 수 (0~7). 승률이 전부 0이라 이쪽이 변별력이 있다. */
export const GAUNTLET_LENGTH = 7;

/**
 * 런 중반 덱을 흉내 낸다 — 현재 런의 직업 풀에서 n장을 덱에 넣는다.
 * 시작 덱만 쓰면 "획득 카드로 완성되는" 직업(마법사 광역 등)이 구조적으로 불리하다.
 * 실제 보상 흐름(3장 중 1장)을 타는 쪽은 run-sim.ts다.
 */
export function boostDeck(n: number, seed: number): void {
  if (n <= 0) return;
  const pools = cardPools(getRun());
  const pool = [...pools.common, ...pools.uncommon];
  const deck = getRun().player.deck;
  for (let i = 0; i < n; i++) {
    const def = pool[Math.abs(seed * 31 + i * 97) % pool.length];
    deck.push(makeCard(def.id));
  }
}

/** 한 전투만 떼어서 본다 — 시작 덱으로 이 난이도를 어떻게 넘기는지. */
function singleFight(cls: CharacterClass, table: string[][], seed: number, ascension: number, boost = 0) {
  startNewRun(seed, ascension, cls);
  boostDeck(boost, seed);
  const player = getRun().player;
  const stats = simulateCombatStats(player, pick(table, seed), seed);
  return { ...stats, hpLeftPct: Math.max(0, player.hp) / player.maxHp };
}

export interface ClassReport {
  cls: CharacterClass;
  runs: number;
  easyWinRate: number;
  normalWinRate: number;
  eliteWinRate: number;
  /** 쉬움 전투를 이기고 남은 평균 HP 비율 — 같은 승률이어도 손해가 다르다. */
  easyHpLeftPct: number;
  /** 보스 HP를 평균 몇 % 깎는가. 시작 덱으로는 거의 못 이기므로 이쪽이 변별력이 있다. */
  bossDamagePct: number;
  gauntletWinRate: number;
  /** 갠틀릿에서 평균 몇 전투까지 갔나 (최대 7) */
  gauntletCleared: number;
  timeouts: number;
}

export function reportClass(cls: CharacterClass, runs: number, ascension = 0, boost = 0): ClassReport {
  let easy = 0, normal = 0, elite = 0, gauntlet = 0, timeouts = 0;
  let easyHpSum = 0, bossDmgSum = 0, clearedSum = 0;
  for (let i = 0; i < runs; i++) {
    const seed = 1000 + i * 7919;

    const e = singleFight(cls, EASY_ENCOUNTERS, seed, ascension, boost);
    if (e.result === 'won') { easy++; easyHpSum += e.hpLeftPct; }
    if (e.result === 'timeout') timeouts++;

    const n = singleFight(cls, NORMAL_ENCOUNTERS, seed + 1, ascension, boost);
    if (n.result === 'won') normal++;
    if (n.result === 'timeout') timeouts++;

    const el = singleFight(cls, ELITE_ENCOUNTERS, seed + 2, ascension, boost);
    if (el.result === 'won') elite++;
    if (el.result === 'timeout') timeouts++;

    const b = singleFight(cls, BOSS_ENCOUNTERS, seed + 3, ascension, boost);
    bossDmgSum += b.enemyDamagePct;
    if (b.result === 'timeout') timeouts++;

    const g = simulateGauntlet(cls, seed, ascension, boost);
    if (g.result === 'won') gauntlet++;
    if (g.result === 'timeout') timeouts++;
    clearedSum += g.cleared ?? 0;
  }
  return {
    cls,
    runs,
    easyWinRate: easy / runs,
    normalWinRate: normal / runs,
    eliteWinRate: elite / runs,
    easyHpLeftPct: easy > 0 ? easyHpSum / easy : 0,
    bossDamagePct: bossDmgSum / runs,
    gauntletWinRate: gauntlet / runs,
    gauntletCleared: clearedSum / runs,
    timeouts,
  };
}

export const ALL_CLASSES: CharacterClass[] = [
  'swordmaster', 'gunner', 'fighter', 'magician', 'priest',
  'thief', 'summoner', 'engineer', 'gambler', 'blood_mage', 'knight', 'bard',
];
