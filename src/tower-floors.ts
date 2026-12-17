// 시련의 탑 층 (2026-12-09) — 예전엔 무한 던전 웨이브 30개를 그대로 돌아 "무한 던전과 뭐가 다르냐"는 말을 들었다.
// 15층으로 줄이고, 층마다 규칙 하나를 붙이고, 5·10·15층은 보스로 고정한다.
// 규칙 배치와 보스는 단계(level)로만 정해진다 — 같은 단계는 언제나 같은 탑이라, 떨어지면 외워서 다시 오른다.
// 일반·엘리트 층의 적은 판마다 다르다(시드).
//
// 난이도는 무한 던전 배수(적 HP·힘)를 층 × wavePerFloor 웨이브로 읽고 그 위에 단계 배수(tower.ts)를 얹는다.
// 규칙은 전투 하나에만 걸린다(combat.ts가 towerFloorRule로 읽는다).
import type { RunState, StatusKey } from './types';
import { t } from './i18n';
import { makeRng, shuffle } from './rng';

export const TOWER_FLOORS = 15;
export const TOWER_ELITE_FLOORS: readonly number[] = [3, 8, 13];
export const TOWER_BOSS_FLOORS: readonly number[] = [5, 10, 15];
/**
 * 층 손잡이 (tools/tower-sim.ts가 덮어써 잰다).
 *  wavePerFloor: 층 하나가 무한 던전 몇 웨이브만큼의 배수인가
 *  bossHeal: 마지막이 아닌 보스 층을 깨면 최대 HP의 이만큼 회복
 *  bossHpMult / floorHpMult: 보스 층 / 그 밖의 층 적 HP에 더 곱한다 (탑 단계 배수 위에). 직업 격차를 줄이려고
 *    보스를 약하게·층을 세게 해 봤지만 새 시드에서 격차가 그대로여서 1로 둔다 (tools/tower-sim.ts 머리 주석 2026-12-09~10)
 * 층당 2웨이브(15층 = 옛 30웨이브와 같은 끝 배수)로 시작했더니 층 규칙·고정 보스·휴식 없음이 겹쳐 평균 3.1단계로
 * 너무 어려웠다. 1.1로 낮추고 단계 배수(tower.ts TOWER_TUNING)를 같이 다시 맞췄다 — 표는 tools/tower-sim.ts.
 * 보스 회복 0.3 → 0.5는 사다리 결과가 한 자리도 안 바뀌어 0.3으로 둔다.
 *  eliteHpMult / lastBossHpMult: 엘리트 층(3·8·13) / 15층 보스에만 더 곱한다
 *  floorStr / eliteStr: 일반·엘리트 층 적 힘에 더한다 (엘리트는 둘 다)
 *    넷 다 (2026-12-17) 진 판의 99%가 15층 보스인 걸 앞 층으로 나눠 보려고 넣었는데, 층 HP ×2나 힘 +8로도 1~9층은
 *    아무도 못 떨어뜨렸다 — 기본값으로 둔다. 표는 tools/tower-sim.ts "해 봤다 (2026-12-17 저녁)".
 *  riskyHpMult: 갈림길에서 험한 길(엘리트 적·깨면 보상)을 고른 층의 적 HP에 더 곱한다 (엘리트 층 배수 위에)
 *  riskyStr: 험한 길 적 힘에 더한다
 *    험한 길이 HP ×1.25뿐이면 봇이 아홉 번 다 골라도 15층 입장 HP가 96 → 90%로 공짜 보상이었다. 들어설 때 최대 HP 8~12%를
 *    떼는 통행료도 보상에 회복 30%가 있어 그대로였다. 힘 +10이면 15층 입장 HP 82%, 진 판의 23%가 15층 앞에서 진다.
 *    표는 tools/tower-sim.ts "갈림길".
 */
export const TOWER_FLOOR_TUNING = { wavePerFloor: 1.1, bossHeal: 0.3, bossHpMult: 1, floorHpMult: 1, eliteHpMult: 1, lastBossHpMult: 1, floorStr: 0, eliteStr: 0, riskyHpMult: 1.25, riskyStr: 10 };
export const TOWER_BOSS_HEAL = TOWER_FLOOR_TUNING.bossHeal;

export type TowerFloorKind = 'normal' | 'elite' | 'boss';

export function towerFloorKind(floor: number): TowerFloorKind {
  if (TOWER_BOSS_FLOORS.includes(floor)) return 'boss';
  if (TOWER_ELITE_FLOORS.includes(floor)) return 'elite';
  return 'normal';
}

/**
 * 갈림길 (2026-12-17) — 진 판의 99%가 15층 보스라 1~14층에 고를 게 없었다. 일반 층마다 들어가기 전에 길을 고른다:
 *  평탄한 길 = 지금 그대로(일반 적), 험한 길 = 그 구간 엘리트 적·HP ×riskyHpMult, 깨면 성장 보상.
 * 층 사이 회복은 보스 층뿐이라, 험한 길로 덱을 키운 만큼 HP를 덜 들고 15층에 선다. 층 규칙은 어느 길이든 붙는다.
 */
export function towerHasBranch(floor: number): boolean {
  return towerFloorKind(floor) === 'normal';
}

/** 갈림길을 반영한 층 종류 — 험한 길을 고른 일반 층은 엘리트로 친다 */
export function towerEffectiveKind(floor: number, risky = false): TowerFloorKind {
  const kind = towerFloorKind(floor);
  return risky && kind === 'normal' ? 'elite' : kind;
}

/** 무한 던전 성장 보상을 고르는 층 — 엘리트·보스·험한 길 (마지막 층은 끝이라 없다) */
export function hasTowerReward(floor: number, risky = false): boolean {
  return floor < TOWER_FLOORS && towerEffectiveKind(floor, risky) !== 'normal';
}

/** 층 종류별 적 HP 배수 (보스 층과 나머지) */
export function towerFloorHpMult(floor: number, risky = false): number {
  const kind = towerEffectiveKind(floor, risky);
  if (kind === 'boss') return TOWER_FLOOR_TUNING.bossHpMult * (floor === TOWER_FLOORS ? TOWER_FLOOR_TUNING.lastBossHpMult : 1);
  return TOWER_FLOOR_TUNING.floorHpMult * (kind === 'elite' ? TOWER_FLOOR_TUNING.eliteHpMult : 1)
    * (risky && towerHasBranch(floor) ? TOWER_FLOOR_TUNING.riskyHpMult : 1);
}

/** 층 종류별 적 힘 더하기 (보스 층은 0) — 일반 층 floorStr, 엘리트 층(험한 길 포함)은 eliteStr을 더 */
export function towerFloorStr(floor: number, risky = false): number {
  const kind = towerEffectiveKind(floor, risky);
  if (kind === 'boss') return 0;
  return TOWER_FLOOR_TUNING.floorStr + (kind === 'elite' ? TOWER_FLOOR_TUNING.eliteStr : 0)
    + (risky && towerHasBranch(floor) ? TOWER_FLOOR_TUNING.riskyStr : 0);
}

export function towerEquivWave(floor: number): number {
  return Math.round(floor * TOWER_FLOOR_TUNING.wavePerFloor);
}

export interface TowerRule {
  id: string;
  name: string;
  desc: string;
  /** 적 HP 배율 */
  enemyHpMult?: number;
  /** 모든 적이 이 상태로 시작 */
  enemyStatus?: { status: StatusKey; amount: number };
  /** 플레이어가 이 상태로 시작 */
  playerStatus?: { status: StatusKey; amount: number };
  /** 매 턴 손패 ±N */
  handDrawDelta?: number;
  /** 매 턴 에너지 ±N */
  energyDelta?: number;
}

/** "{a}", "{b}"를 숫자로 바꾼 번역문 — 설명의 숫자는 규칙 값에서 읽는다 */
function tn(korean: string, a: number, b?: number): string {
  let s = t(korean).split('{a}').join(String(a));
  if (b !== undefined) s = s.split('{b}').join(String(b));
  return s;
}
const pct = (mult: number) => Math.round((mult - 1) * 100);

// 하나의 단계에 열두 개가 한 번씩 나온다(보스 층 셋을 뺀 열두 층). 플레이어에게 좋은 규칙도 섞었다 —
// 그 층에서 무엇을 아껴 쓸지 정하게. 측정은 tools/tower-sim.ts 머리 주석.
export const TOWER_RULES: TowerRule[] = [
  { id: 'thorn_wood', get name() { return t('가시덤불'); }, get desc() { return tn('모든 적 가시 +{a}', this.enemyStatus!.amount); },
    enemyStatus: { status: 'thorns', amount: 3 } },
  { id: 'iron_wall', get name() { return t('철벽'); }, get desc() { return tn('모든 적 금속화 +{a}', this.enemyStatus!.amount); },
    enemyStatus: { status: 'metallicize', amount: 4 } },
  { id: 'frenzy', get name() { return t('광란'); }, get desc() { return tn('모든 적 힘 +{a}', this.enemyStatus!.amount); },
    enemyStatus: { status: 'strength', amount: 3 } },
  { id: 'giants', get name() { return t('거인의 층'); }, get desc() { return tn('적 HP +{a}%', pct(this.enemyHpMult!)); },
    enemyHpMult: 1.3 },
  { id: 'heavy_air', get name() { return t('짓눌린 공기'); }, get desc() { return tn('매 턴 손패 -{a}', -this.handDrawDelta!); },
    handDrawDelta: -1 },
  { id: 'surge', get name() { return t('넘치는 힘'); }, get desc() { return tn('매 턴 에너지 +{a}, 적 HP +{b}%', this.energyDelta!, pct(this.enemyHpMult!)); },
    energyDelta: 1, enemyHpMult: 1.25 },
  { id: 'zealots', get name() { return t('광신'); }, get desc() { return tn('모든 적 의식 +{a} (매 턴 힘 +{a})', this.enemyStatus!.amount); },
    enemyStatus: { status: 'ritual', amount: 1 } },
  { id: 'blessing', get name() { return t('축복받은 층'); }, get desc() { return tn('재생 +{a}로 시작', this.playerStatus!.amount); },
    playerStatus: { status: 'regen', amount: 4 } },
  { id: 'weary', get name() { return t('지친 적'); }, get desc() { return tn('모든 적 약화 +{a}', this.enemyStatus!.amount); },
    enemyStatus: { status: 'weak', amount: 2 } },
  { id: 'exposed', get name() { return t('무방비'); }, get desc() { return tn('취약 +{a}로 시작', this.playerStatus!.amount); },
    playerStatus: { status: 'vulnerable', amount: 2 } },
  { id: 'haste', get name() { return t('서두름'); }, get desc() { return tn('매 턴 손패 +{a}, 모든 적 힘 +{b}', this.handDrawDelta!, this.enemyStatus!.amount); },
    handDrawDelta: 2, enemyStatus: { status: 'strength', amount: 2 } },
  { id: 'plated', get name() { return t('갑주'); }, get desc() { return tn('금속화 +{a}로 시작, 적 HP +{b}%', this.playerStatus!.amount, pct(this.enemyHpMult!)); },
    playerStatus: { status: 'metallicize', amount: 3 }, enemyHpMult: 1.2 },
];

/** 단계의 층별 규칙 (인덱스 = 층 - 1). 보스 층은 null — 보스가 그 층의 규칙이다. */
export function towerRules(level: number): (TowerRule | null)[] {
  const order = shuffle(makeRng(level * 7907 + 131), TOWER_RULES.slice());
  let k = 0;
  return Array.from({ length: TOWER_FLOORS }, (_, i) => (towerFloorKind(i + 1) === 'boss' ? null : order[k++ % order.length]));
}

/** 지금 싸우는 층의 규칙 (탑 런이 아니거나 보스 층이면 null) */
export function towerFloorRule(run: RunState | null | undefined): TowerRule | null {
  const tw = run?.endless?.tower;
  const floor = run?.endless?.wave ?? 0;
  if (!tw || floor < 1 || floor > TOWER_FLOORS) return null;
  return towerRules(tw.level)[floor - 1];
}
