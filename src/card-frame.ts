import { t } from './i18n';
import { releasedAchievements, ALL_CLASSES, allClassesReleased, altClearCount, regionClearCount, trueBossCount, ALT_CLASSES_GOAL, TRUE_BOSSES } from './achievements';
import { REGION_IDS } from './run/regions';
import { loadStats } from './stats';
import { getAllDailyResults } from './daily';
import { getAttendance } from './daily-attendance';
import { CARD_DEFS } from './content/cards';
import { RELIC_LIST } from './content/relics';
import { FIRST_QUESTS, doneQuests } from './first-quests';
import { isRelicReleased, isCardReleased, isModeReleased, releasedMaxAscension, isAltStartReleased, isRegionReleased } from './release';

const STORAGE_KEY = 'dod_card_frame';

export type CardFrame =
  | 'default' | 'pathfinder' | 'bronze' | 'silver' | 'gold' | 'diamond' | 'ruby' | 'sapphire' | 'dawn' | 'emerald'
  | 'amethyst' | 'obsidian' | 'crimson' | 'abyss' | 'spire' | 'zenith' | 'celestial' | 'crown' | 'prism' | 'mythic'
  | 'twin' | 'crossroads' | 'finale';

export interface FrameDef {
  id: CardFrame;
  name: string;
  emoji: string;
  unlockLabel: string;
  check: () => boolean;
  /** 아직 안 나온 모드·등반·직업에 묶인 프레임은 고르기 화면에서 뺀다 */
  released?: () => boolean;
  /** 해금까지 [지금, 목표] — 프레임 고르기 화면에 "12/15"로 보인다. 둘 중 하나뿐인 조건은 없음. */
  progress?: () => [number, number];
}

// 화면에 숫자를 손으로 적지 않는다(CLAUDE.md). 조건 숫자는 여기 한 곳에 두고 문구도 이걸로 만든다.
// 2026-12-01: 황금은 "도감 50%"라고 적혀 있었지만 실제 조건은 카드·유물 62종이었다(지금 도감은 456종이라
// 14%). 이미 연 사람이 잃지 않게 조건은 두고 문구를 맞췄다. 에메랄드는 "7캐릭"이라 적혀 있었는데 직업이
// 열 개로 늘었다. 진홍은 해금된 최고 등반(dod_ascension ≥ 7)을 봐서 A6만 깨도 열렸다 — A7을 깨야 연다.
const N = {
  bronzeDays: 7, silverWins: 5, goldCodex: 62, diamondAch: 15, sapphireWave: 20, dawnDaily: 10,
  obsidianAch: 22, crimsonAsc: 7, abyssWave: 40, spireLevel: 10, zenithLevel: 20,
};
const tn = (korean: string, n: number) => t(korean).replace('{n}', String(n));

function readAch(): { unlocked?: string[]; perCharClear?: Record<string, boolean>; perCharTrue?: Record<string, boolean> } {
  try { return JSON.parse(localStorage.getItem('dod_achievements') ?? '{}'); } catch { return {}; }
}
function readCodex(): { cards?: string[]; relics?: string[] } {
  try { return JSON.parse(localStorage.getItem('dod_codex') ?? '{}'); } catch { return {}; }
}
function readEndless(): number {
  try {
    const raw = localStorage.getItem('dod_endless_best');
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch { return 0; }
}
/** 시련의 탑에서 깬 가장 높은 단계 (src/tower.ts TOWER_BEST_KEY) */
function readTower(): number {
  try { return parseInt(localStorage.getItem('dod_tower_best') ?? '0', 10) || 0; } catch { return 0; }
}
const wins = () => { const s = loadStats(); return (s.totalWins ?? 0) + (s.totalTrueWins ?? 0); };
const achCount = () => readAch().unlocked?.length ?? 0;
const hasAch = (id: string) => (readAch().unlocked ?? []).includes(id);
const codexAny = () => { const c = readCodex(); return (c.cards?.length ?? 0) + (c.relics?.length ?? 0); };
const bestAsc = () => { const s = loadStats(); return Math.max(-1, ...ALL_CLASSES.map((c) => s.perCharacter[c]?.bestAscension ?? -1)); };
const dailyClears = () => getAllDailyResults().filter((r) => r.outcome === 'won' || r.outcome === 'true_won').length;
const classCount = (k: 'perCharClear' | 'perCharTrue') => { const m = readAch()[k] ?? {}; return ALL_CLASSES.filter((c) => m[c]).length; };

/** 도감 화면과 같은 기준 — 저주를 뺀 모든 카드와 모든 유물. 지금 정의에 있는 것만 센다. */
const CURSES = new Set(['wound', 'decay', 'parasite', 'doubt']);
function codexFull(): [number, number] {
  const cards = Object.keys(CARD_DEFS).filter((id) => !CURSES.has(id) && isCardReleased(id));
  const c = readCodex(), seenC = new Set(c.cards ?? []), seenR = new Set(c.relics ?? []);
  const relics = RELIC_LIST.filter((r) => isRelicReleased(r.id)); // 출시 일정으로 아직 안 나온 유물은 빼고
  const have = cards.filter((id) => seenC.has(id)).length + relics.filter((r) => seenR.has(r.id)).length;
  return [have, cards.length + relics.length];
}

export const FRAMES: FrameDef[] = [
  { id: 'default', get name() { return t('기본'); }, emoji: '🃏', unlockLabel: '', check: () => true },
  { id: 'pathfinder', get name() { return t('길잡이'); }, emoji: '🧭', get unlockLabel() { return tn('첫 모험 과제 {n}개 또는 첫 클리어', FIRST_QUESTS.length); },
    check: () => doneQuests().size >= FIRST_QUESTS.length, progress: () => [doneQuests().size, FIRST_QUESTS.length] },
  { id: 'bronze', get name() { return t('청동'); }, emoji: '🥉', get unlockLabel() { return tn('출석 {n}일', N.bronzeDays); },
    check: () => getAttendance().totalDays >= N.bronzeDays, progress: () => [getAttendance().totalDays, N.bronzeDays] },
  { id: 'silver', get name() { return t('은빛'); }, emoji: '🥈', get unlockLabel() { return tn('{n}승 달성', N.silverWins); },
    check: () => wins() >= N.silverWins, progress: () => [wins(), N.silverWins] },
  { id: 'gold', get name() { return t('황금'); }, emoji: '🥇', get unlockLabel() { return tn('카드·유물 {n}종 발견', N.goldCodex); },
    check: () => codexAny() >= N.goldCodex, progress: () => [codexAny(), N.goldCodex] },
  { id: 'diamond', get name() { return t('다이아'); }, emoji: '💎', get unlockLabel() { return tn('도전과제 {n}개', N.diamondAch); },
    check: () => achCount() >= N.diamondAch, progress: () => [achCount(), N.diamondAch] },
  { id: 'ruby', get name() { return t('루비'); }, emoji: '🔴', get unlockLabel() { return t('진엔딩 달성'); },
    check: () => (loadStats().totalTrueWins ?? 0) >= 1 },
  { id: 'sapphire', released: () => isModeReleased('endless'), get name() { return t('사파이어'); }, emoji: '🔵', get unlockLabel() { return tn('무한 웨이브 {n}', N.sapphireWave); },
    check: () => readEndless() >= N.sapphireWave, progress: () => [readEndless(), N.sapphireWave] },
  { id: 'dawn', released: () => isModeReleased('daily'), get name() { return t('여명'); }, emoji: '🌅', get unlockLabel() { return tn('오늘의 도전 {n}번 클리어', N.dawnDaily); },
    check: () => dailyClears() >= N.dawnDaily, progress: () => [dailyClears(), N.dawnDaily] },
  { id: 'emerald', released: allClassesReleased, get name() { return t('에메랄드'); }, emoji: '🟢', get unlockLabel() { return tn('{n}직업 모두 클리어', ALL_CLASSES.length); },
    check: () => hasAch('all_classes_win'), progress: () => [classCount('perCharClear'), ALL_CLASSES.length] },
  { id: 'amethyst', get name() { return t('자수정'); }, emoji: '🟣', get unlockLabel() { return t('등반 A5 클리어'); },
    check: () => hasAch('asc5') },
  { id: 'obsidian', get name() { return t('흑요석'); }, emoji: '⚫', get unlockLabel() { return tn('도전과제 {n}개', N.obsidianAch); },
    check: () => achCount() >= N.obsidianAch, progress: () => [achCount(), N.obsidianAch] },
  { id: 'crimson', released: () => releasedMaxAscension() >= 7, get name() { return t('진홍'); }, emoji: '🩸', get unlockLabel() { return t('등반 A7 클리어'); },
    check: () => bestAsc() >= N.crimsonAsc },
  { id: 'twin', released: () => isAltStartReleased(), get name() { return t('양면'); }, emoji: '🎭', get unlockLabel() { return tn('두 번째 시작으로 {n}직업 클리어', ALT_CLASSES_GOAL); },
    check: () => altClearCount() >= ALT_CLASSES_GOAL, progress: () => [Math.min(altClearCount(), ALT_CLASSES_GOAL), ALT_CLASSES_GOAL] },
  { id: 'crossroads', released: () => isRegionReleased(), get name() { return t('두 갈래'); }, emoji: '🔀', get unlockLabel() { return t('제련소와 기록고를 모두 지나 클리어'); },
    check: () => regionClearCount() >= REGION_IDS.length, progress: () => [regionClearCount(), REGION_IDS.length] },
  { id: 'finale', get name() { return t('종막'); }, emoji: '🌌', get unlockLabel() { return tn('진엔딩 보스 {n}종 처치', TRUE_BOSSES.length); },
    check: () => trueBossCount() >= TRUE_BOSSES.length, progress: () => [trueBossCount(), TRUE_BOSSES.length] },
  { id: 'abyss', released: () => isModeReleased('endless'), get name() { return t('심연'); }, emoji: '🐙', get unlockLabel() { return tn('무한 웨이브 {n}', N.abyssWave); },
    check: () => readEndless() >= N.abyssWave, progress: () => [readEndless(), N.abyssWave] },
  { id: 'spire', released: () => isModeReleased('tower'), get name() { return t('첨탑'); }, emoji: '🗼', get unlockLabel() { return tn('시련의 탑 {n}단계', N.spireLevel); },
    check: () => readTower() >= N.spireLevel, progress: () => [Math.min(readTower(), N.spireLevel), N.spireLevel] },
  { id: 'zenith', released: () => isModeReleased('tower'), get name() { return t('정점'); }, emoji: '🌅', get unlockLabel() { return tn('시련의 탑 {n}단계', N.zenithLevel); },
    check: () => readTower() >= N.zenithLevel, progress: () => [Math.min(readTower(), N.zenithLevel), N.zenithLevel] },
  { id: 'celestial', released: () => releasedMaxAscension() >= 10, get name() { return t('천상'); }, emoji: '✨', get unlockLabel() { return t('등반 A10 클리어'); },
    check: () => hasAch('asc10') },
  { id: 'crown', released: allClassesReleased, get name() { return t('왕관'); }, emoji: '👑', get unlockLabel() { return tn('{n}직업 모두 진엔딩', ALL_CLASSES.length); },
    check: () => hasAch('all_classes_true'), progress: () => [classCount('perCharTrue'), ALL_CLASSES.length] },
  { id: 'prism', get name() { return t('프리즘'); }, emoji: '🌈', get unlockLabel() { return t('카드·유물 도감 완성'); },
    check: () => { const [a, b] = codexFull(); return a >= b; }, progress: codexFull },
  { id: 'mythic', get name() { return t('신화'); }, emoji: '🪽', get unlockLabel() { return t('도전과제 모두 달성'); },
    check: () => achCount() >= releasedAchievements().length, progress: () => [Math.min(achCount(), releasedAchievements().length), releasedAchievements().length] },
];

/** 지금 보여 줄 프레임 — 안 나온 모드·등반·직업에 묶인 것은 뺀다 */
export function visibleFrames(): FrameDef[] {
  return FRAMES.filter((f) => !f.released || f.released());
}

export function getCardFrame(): CardFrame {
  try {
    const v = localStorage.getItem(STORAGE_KEY) as CardFrame | null;
    if (v && FRAMES.some((f) => f.id === v)) return v;
  } catch { /* ignore */ }
  return 'default';
}

export function setCardFrame(frame: CardFrame): void {
  try { localStorage.setItem(STORAGE_KEY, frame); } catch { /* ignore */ }
}
