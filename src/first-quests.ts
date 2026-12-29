// 첫 모험 과제 (2026-12-30) — 던전을 처음 깰 때까지 하나씩 이루는 작은 목표 일곱.
// 오늘의 도전 같은 모드는 한 번 깨야 열리는데, 서툰 봇(tools/novice-sim.ts)은 1챕터를 넘긴 비율이 24~69%다.
// 처음 온 사람은 여러 판을 져도 이룬 것이 없어 보였다. 보상은 칭호와 카드 프레임뿐 — 전투가 쉬워지는 것은 주지 않는다.
//
// 대부분 도감(처치한 적)과 지금 런에서 읽는다. 화면이 바뀔 때마다 state.ts setScreen이 updateFirstQuests를 부르고,
// 이룬 것은 dod_first_quests에 남긴다(기기끼리는 합집합, sync.ts). 물약 쓰기만 전투 화면이 직접 적는다.
import { getEnemyKills } from './codex';
import { ENEMY_INDEX } from './content/enemies';
import { loadStats } from './stats';
import { markDirty } from './sync/sync';
import { t } from './i18n';
import type { RunState } from './types';

const KEY = 'dod_first_quests';
/** 한 판에 모을 유물 (시작할 때 둘을 들고 있다) */
export const QUEST_RELICS = 5;
/** 이만큼 이루면 칭호, 모두 이루면 카드 프레임 */
export const QUEST_TITLE_AT = 4;

export type QuestId = 'fight' | 'upgrade' | 'potion' | 'relics' | 'elite' | 'boss1' | 'boss2';
interface Quest { id: QuestId; readonly name: string; met: (run: RunState | null) => boolean }

const killed = (ok: (e: { chapter: number; kind: string }) => boolean) =>
  Object.keys(getEnemyKills()).some((id) => ENEMY_INDEX[id] && ok(ENEMY_INDEX[id]));

export const FIRST_QUESTS: readonly Quest[] = [
  { id: 'fight', get name() { return t('첫 전투에서 이기기'); }, met: () => killed((e) => e.chapter > 0) },
  { id: 'upgrade', get name() { return t('카드 강화하기'); }, met: (run) => !!run?.player.deck.some((c) => (c.upgraded ?? 0) > 0) },
  { id: 'potion', get name() { return t('전투에서 물약 쓰기'); }, met: () => false }, // markQuest('potion')
  { id: 'relics', get name() { return t('한 판에 유물 {n}개 모으기').replace('{n}', String(QUEST_RELICS)); }, met: (run) => (run?.player.relics.length ?? 0) >= QUEST_RELICS },
  { id: 'elite', get name() { return t('엘리트 쓰러뜨리기'); }, met: () => killed((e) => e.kind === 'elite') },
  { id: 'boss1', get name() { return t('챕터 {n} 보스 쓰러뜨리기').replace('{n}', '1'); }, met: () => killed((e) => e.kind === 'boss' && e.chapter === 1) },
  { id: 'boss2', get name() { return t('챕터 {n} 보스 쓰러뜨리기').replace('{n}', '2'); }, met: () => killed((e) => e.kind === 'boss' && e.chapter === 2) },
];

/** 아직 한 번도 적은 적이 없으면 null */
function load(): QuestId[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(v) ? FIRST_QUESTS.map((q) => q.id).filter((id) => v.includes(id)) : null;
  } catch { return null; }
}
function save(ids: QuestId[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { return; }
  markDirty();
}
const cleared = () => { try { return loadStats().totalWins > 0; } catch { return false; } };

/** 이룬 과제. 던전을 이미 깬 사람은 다 이룬 것으로 본다 — 과제가 생기기 전부터 하던 사람도 보상을 받는다 */
export function doneQuests(): Set<QuestId> {
  return new Set(cleared() ? FIRST_QUESTS.map((q) => q.id) : load() ?? []);
}

/** 다음에 할 과제 하나. 다 이뤘으면 null */
export function nextQuest(): Quest | null {
  const done = doneQuests();
  return FIRST_QUESTS.find((q) => !done.has(q.id)) ?? null;
}

/** 새로 이룬 과제를 적고 돌려준다. 처음 적을 때(이미 하던 사람)는 조용히 적는다 — 한꺼번에 여럿을 알리지 않게 */
export function updateFirstQuests(run: RunState | null): Quest[] {
  const before = load();
  if (before?.length === FIRST_QUESTS.length) return [];
  const news = FIRST_QUESTS.filter((q) => !before?.includes(q.id) && q.met(run));
  if (before && !news.length) return [];
  save([...(before ?? []), ...news.map((q) => q.id)]);
  return before && !cleared() ? news : [];
}

/** 화면이 직접 적는 과제 (물약). 새로 이뤘으면 그 과제 */
export function markQuest(id: QuestId): Quest | null {
  const before = load() ?? [];
  if (before.includes(id)) return null;
  save([...before, id]);
  return cleared() ? null : FIRST_QUESTS.find((q) => q.id === id)!;
}
