// 챕터 도전 과제 (2026-12-21) — 챕터 1~3마다 선택 목표가 하나 붙는다. 이루고 보스를 잡으면 보스 보상에 더 얹어 준다.
// 같은 직업으로 다시 해도 길을 고르는 이유를 주려는 것(엘리트를 더 찾아갈까, 상점을 건너뛸까).
// 안 해도 손해는 없다 — 실패해도 벌은 없고 보상만 없다. 숫자는 GOAL_TUNING (맞춘 값은 tools/level-sim.ts 머리 주석).
//
// 과제는 지도에 처음 올 때 정한다(ensureGoal) — 같은 런·같은 챕터면 늘 같다. 진행은 칸에 들어갈 때·쉴 때·
// 엘리트/보스를 잡을 때 화면(map-ui·rest-ui·combat-victory)과 시뮬(run-sim)이 같은 함수를 부른다.
import { t } from '../i18n';
import { makeRng, pick } from '../rng';
import { pickableRelics } from '../content/relics';
import { isRelicUnlocked } from '../unlocks';
import type { MapNode, RunState } from '../types';

export type GoalId = 'elites2' | 'boss_healthy' | 'no_shop' | 'no_rest' | 'events3' | 'gold_hoard';
export const GOAL_IDS: GoalId[] = ['elites2', 'boss_healthy', 'no_shop', 'no_rest', 'events3', 'gold_hoard'];

export interface ChapterGoal {
  ch: number;
  id: GoalId;
  /** 세는 과제(엘리트·이벤트)의 지금 수 */
  progress: number;
  /** 어겼다 (상점·휴식) — 이 챕터엔 더 못 이룬다 */
  failed?: boolean;
  /** 보스를 잡고 판정을 끝냈다 */
  settled?: boolean;
  /** 이뤘다 (보스 처치 때 판정) */
  done?: boolean;
}

export const GOAL_TUNING = {
  elites: 2,
  events: 3,
  /** 보스를 잡을 때 남은 HP 비율 */
  bossHp: 0.5,
  /** 보스 앞에서 가진 골드 (보스 처치 보상 받기 전) */
  hoard: 180,
  /** 과제가 주는 골드 (2026-12-21 75 → 40) */
  gold: 40,
  /** true면 엘리트·보스 HP·상점 과제는 유물을 준다 — 승률이 2%p 올라 껐다 (tools/level-sim.ts 머리 주석) */
  relics: false,
  /** 과제 유물을 고르는 희귀도 */
  relicRarity: ['common', 'uncommon'] as string[],
};

interface GoalDef {
  readonly name: string;
  /** 지도에 보이는 진행 (예: "1/2") — 세는 과제만 */
  target?: number;
  readonly reward: 'relic' | 'gold';
}
const relicGoal = () => (GOAL_TUNING.relics ? 'relic' : 'gold') as 'relic' | 'gold';

export const GOAL_DEFS: Record<GoalId, GoalDef> = {
  elites2: { get name() { return t('엘리트 {n}마리 처치').replace('{n}', String(GOAL_TUNING.elites)); }, target: GOAL_TUNING.elites, get reward() { return relicGoal(); } },
  boss_healthy: { get name() { return t('HP 절반 이상 남기고 보스 처치'); }, get reward() { return relicGoal(); } },
  no_shop: { get name() { return t('상점에 들르지 않고 보스 처치'); }, get reward() { return relicGoal(); } },
  no_rest: { get name() { return t('모닥불에서 쉬지 않고 보스 처치'); }, reward: 'gold' },
  events3: { get name() { return t('이벤트 {n}곳 들르기').replace('{n}', String(GOAL_TUNING.events)); }, target: GOAL_TUNING.events, reward: 'gold' },
  gold_hoard: { get name() { return t('골드 {n} 이상 모아 보스 처치').replace('{n}', String(GOAL_TUNING.hoard)); }, reward: 'gold' },
};

/** 시뮬 손잡이 — 끄면 과제가 안 붙는다 (tools/level-sim.ts GOALS=off) */
export const CHAPTER_GOALS = { on: true };

export function goalApplies(run: RunState): boolean {
  return CHAPTER_GOALS.on && !run.endless && run.chapter >= 1 && run.chapter <= 3;
}

/** 이 챕터의 과제를 정한다(아직 없으면). 같은 런·같은 챕터면 같다 */
export function ensureGoal(run: RunState): ChapterGoal | null {
  if (!goalApplies(run)) return null;
  if (run.goal?.ch === run.chapter) return run.goal;
  // 상점 없는 데일리에는 '상점에 들르지 않기'를 안 낸다 (공짜)
  const pool = GOAL_IDS.filter((g) => !(g === 'no_shop' && run.dailyConfig?.noShop));
  const rng = makeRng(run.seed * 787 + run.chapter * 4099);
  run.goal = { ch: run.chapter, id: pick(rng, pool), progress: 0 };
  return run.goal;
}

function live(run: RunState): ChapterGoal | null {
  const g = run.goal;
  return g && g.ch === run.chapter && !g.settled && !g.failed ? g : null;
}

/** 칸에 들어갈 때 — 상점은 '상점 안 가기'를 깨고, 이벤트는 센다 */
export function goalOnEnter(run: RunState, kind: MapNode['kind']): void {
  const g = live(run);
  if (!g) return;
  if (kind === 'shop' && g.id === 'no_shop') g.failed = true;
  if (kind === 'event' && g.id === 'events3') g.progress++;
}

/** 모닥불에서 쉬었다 (HP 회복을 골랐다) */
export function goalOnRest(run: RunState): void {
  const g = live(run);
  if (g?.id === 'no_rest') g.failed = true;
}

export function goalOnEliteWin(run: RunState): void {
  const g = live(run);
  if (g?.id === 'elites2') g.progress++;
}

export interface GoalReward { id: GoalId; gold: number; relic: string | null }

/** 보스를 잡았다 — 이뤘으면 보상을 주고 무엇을 줬는지 돌려준다. 한 챕터에 한 번 */
export function goalOnBossWin(run: RunState): GoalReward | null {
  const g = live(run);
  if (!g) { if (run.goal && run.goal.ch === run.chapter) run.goal.settled = true; return null; }
  g.settled = true;
  const p = run.player;
  const ok =
    g.id === 'elites2' ? g.progress >= GOAL_TUNING.elites :
    g.id === 'events3' ? g.progress >= GOAL_TUNING.events :
    g.id === 'boss_healthy' ? p.hp >= p.maxHp * GOAL_TUNING.bossHp :
    g.id === 'gold_hoard' ? p.gold >= GOAL_TUNING.hoard :
    true; // no_shop·no_rest: 어기지 않고 여기까지 왔다
  if (!ok) return null;
  g.done = true;
  run.goalsDone = (run.goalsDone ?? 0) + 1;
  if (GOAL_DEFS[g.id].reward === 'gold') {
    p.gold += GOAL_TUNING.gold;
    return { id: g.id, gold: GOAL_TUNING.gold, relic: null };
  }
  const relic = goalRelic(run);
  if (relic) p.relics.push(relic);
  return { id: g.id, gold: 0, relic };
}

/** 과제 보상 유물 — 보통·고급 유물 중 아직 없는 것 (보스·엘리트 전용 유물은 빼고) */
function goalRelic(run: RunState): string | null {
  const rng = makeRng(run.seed * 1559 + run.chapter * 7);
  const ignoreLocks = !!run.dailyConfig;
  const pool = pickableRelics().filter((r) =>
    GOAL_TUNING.relicRarity.includes(r.rarity)
    && (!r.forClass || r.forClass === run.characterClass)
    && !run.player.relics.includes(r.id)
    && (ignoreLocks || isRelicUnlocked(r)));
  return pool.length ? pick(rng, pool).id : null;
}

/** 지도에 보이는 한 줄의 진행 표시 ("1/2", "어김", "이룸") */
export function goalProgressText(g: ChapterGoal): string {
  if (g.failed) return t('실패');
  if (g.done) return t('달성');
  const def = GOAL_DEFS[g.id];
  if (def.target) return `${Math.min(g.progress, def.target)}/${def.target}`;
  return t('진행 중');
}
