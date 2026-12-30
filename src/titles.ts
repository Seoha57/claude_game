// 칭호 — 수집하고 하나를 골라 장착한다.
// 획득 여부는 기존 기록(업적/도감/전적/등반)에서 파생하므로 저장은 "선택한 칭호" 하나뿐이다.

import { t } from './i18n';
import { totalEnemies, isUnlocked, allClassesReleased, regionClearCount, TRUE_BOSSES } from './achievements';
import { isClassReleased, isModeReleased, releasedMaxAscension, isAltStartReleased, isRegionReleased } from './release';
import { REGION_IDS } from './run/regions';
import { getMastery } from './stats';
import { doneQuests, QUEST_TITLE_AT } from './first-quests';
import type { CharacterClass } from './types';

const STORAGE_KEY = 'dod_title';

export interface TitleDef {
  id: string;
  /** 아직 안 나온 직업·모드·등반에 묶인 칭호는 목록에서 뺀다 */
  released?: () => boolean;
  name: string;
  emoji: string;
  condition: string;
  check: () => boolean;
}

function readAchCount(): number {
  try {
    const d = JSON.parse(localStorage.getItem('dod_achievements') ?? '{}');
    return Array.isArray(d.unlocked) ? d.unlocked.length : 0;
  } catch { return 0; }
}
function readCodex(): { cards: number; relics: number; enemies: number } {
  try {
    const d = JSON.parse(localStorage.getItem('dod_codex') ?? '{}');
    return {
      cards: Array.isArray(d.cards) ? d.cards.length : 0,
      relics: Array.isArray(d.relics) ? d.relics.length : 0,
      enemies: (d.enemies && typeof d.enemies === 'object') ? Object.keys(d.enemies).length : 0,
    };
  } catch { return { cards: 0, relics: 0, enemies: 0 }; }
}
function readTrueWins(): number {
  try {
    const d = JSON.parse(localStorage.getItem('dod_stats') ?? '{}');
    return d.totalTrueWins ?? 0;
  } catch { return 0; }
}
function readAscension(): number {
  try { return parseInt(localStorage.getItem('dod_ascension') ?? '0', 10) || 0; } catch { return 0; }
}
function readEndlessBest(): number {
  try { return parseInt(localStorage.getItem('dod_endless_best') ?? '0', 10) || 0; } catch { return 0; }
}

const ALL_CLASSES: CharacterClass[] = [
  'swordmaster', 'gunner', 'fighter', 'magician', 'priest',
  'thief', 'summoner', 'engineer', 'gambler', 'blood_mage', 'knight', 'bard',
];

function masteryLevels(): number[] {
  return ALL_CLASSES.map((c) => {
    try { return getMastery(c).level; } catch { return 0; }
  });
}

// 캐릭터별 숙련 칭호 — 해당 캐릭터 숙련도 Lv.3에서 획득
const CLASS_TITLES: { cls: CharacterClass; charName: string; name: string; emoji: string }[] = [
  { cls: 'swordmaster', get charName() { return t('검사'); },     get name() { return t('한 칼이면 된다'); },      emoji: '🗡️' },
  { cls: 'gunner',      get charName() { return t('총잡이'); },   get name() { return t('장전은 끝났다'); },       emoji: '🎯' },
  { cls: 'fighter',     get charName() { return t('격투가'); },   get name() { return t('주먹이 답이다'); },       emoji: '🥊' },
  { cls: 'magician',    get charName() { return t('마법사'); },   get name() { return t('재가 되어라'); },         emoji: '🔮' },
  { cls: 'priest',      get charName() { return t('성직자'); },   get name() { return t('쓰러질 때가 아니다'); },  emoji: '⛪' },
  { cls: 'thief',       get charName() { return t('도적'); },     get name() { return t('알아챘을 땐 늦었다'); },  emoji: '🌑' },
  { cls: 'summoner',    get charName() { return t('정령술사'); }, get name() { return t('혼자 온 게 아니야'); },   emoji: '🧿' },
  { cls: 'engineer',    get charName() { return t('공학자'); },   get name() { return t('설계대로군'); },          emoji: '⚙️' },
  { cls: 'gambler',     get charName() { return t('갬블러'); },   get name() { return t('운도 실력이지'); },       emoji: '🎰' },
  { cls: 'blood_mage',  get charName() { return t('혈술사'); },   get name() { return t('피 맛 좀 볼까?'); },      emoji: '🩸' },
  { cls: 'knight',      get charName() { return t('방패기사'); }, get name() { return t('이 선은 못 넘는다'); },   emoji: '🛡️' },
  { cls: 'bard',        get charName() { return t('음유시인'); }, get name() { return t('앙코르는 없다'); },       emoji: '🎻' },
];

const CLASS_TITLE_DEFS: TitleDef[] = CLASS_TITLES.map((c) => ({
  id: `mastery_${c.cls}`,
  get name() { return c.name; },
  emoji: c.emoji,
  get condition() { return `${c.charName} ${t('숙련도')} Lv.3`; },
  released: () => isClassReleased(c.cls),
  check: () => {
    try { return getMastery(c.cls).level >= 3; } catch { return false; }
  },
}));

export const TITLES: TitleDef[] = [
  { id: 'pathfinder', get name() { return t('길이 보이기 시작했어'); }, emoji: '🧭', get condition() { return t('첫 모험 과제 {n}개').replace('{n}', String(QUEST_TITLE_AT)); }, check: () => doneQuests().size >= QUEST_TITLE_AT },
  { id: 'beginner',   get name() { return t('이제 좀 알겠어'); },  emoji: '🌱', get condition() { return t('도전과제 3개'); },        check: () => readAchCount() >= 3 },
  { id: 'veteran',    get name() { return t('몇 번 죽어봤지'); },  emoji: '⚔️', get condition() { return t('도전과제 8개'); },        check: () => readAchCount() >= 8 },
  { id: 'conqueror',  get name() { return t('여긴 내 앞마당이야'); },  emoji: '🔥', get condition() { return t('도전과제 15개'); },       check: () => readAchCount() >= 15 },
  { id: 'legend',     get name() { return t('이름은 남는다'); },  emoji: '👑', get condition() { return t('도전과제 22개'); },       check: () => readAchCount() >= 22 },
  { id: 'hunter',     get name() { return t('다음은 누구지?'); },       emoji: '🏹', get condition() { return t('적 30종 처치'); },    check: () => readCodex().enemies >= 30 },
  { id: 'naturalist', get name() { return t('안 만나본 놈이 없다'); },     emoji: '📕', get condition() { return t('적 {n}종 처치').replace('{n}', String(totalEnemies())); },
    // 새 주차에 적이 늘어도 이미 단 칭호는 빼앗지 않는다
    check: () => readCodex().enemies >= totalEnemies() || isUnlocked('enemies_all') },
  { id: 'collector',  get name() { return t('이거 다 내 거야'); },       emoji: '💎', get condition() { return t('카드·유물 93종'); },  check: () => { const c = readCodex(); return c.cards + c.relics >= 93; } },
  { id: 'ace',        get name() { return t('나보다 잘하는 놈 있나?'); },       emoji: '🥇', get condition() { return t('숙련도 Lv.5 달성'); }, check: () => masteryLevels().some((l) => l >= 5) },
  { id: 'allrounder', get name() { return t('뭘 줘도 한다'); },  emoji: '🎭', get condition() { return t('전 캐릭터 Lv.3'); },  released: allClassesReleased, check: () => masteryLevels().every((l) => l >= 3) },
  { id: 'truth',      get name() { return t('끝을 봤다'); }, emoji: '✨', get condition() { return t('진엔딩 달성'); },     check: () => readTrueWins() >= 1 },
  { id: 'climber',    get name() { return t('더 높이'); },       emoji: '🧗', get condition() { return t('등반 A5 해금'); },    check: () => readAscension() >= 5 },
  { id: 'unbroken',   get name() { return t('아직 안 끝났어'); },         emoji: '🛡️', get condition() { return t('등반 A10 해금'); },   released: () => releasedMaxAscension() >= 10, check: () => readAscension() >= 10 },
  { id: 'endless',    get name() { return t('끝이 없잖아'); },    emoji: '♾️', get condition() { return t('무한 웨이브 20'); },  released: () => isModeReleased('endless'), check: () => readEndlessBest() >= 20 },
  { id: 'second_face', get name() { return t('이번엔 다르게 간다'); }, emoji: '🎭', get condition() { return t('두 번째 시작으로 클리어'); }, released: () => isAltStartReleased(), check: () => isUnlocked('alt_win') },
  { id: 'both_roads',  get name() { return t('둘 다 가 봤어'); },     emoji: '🔀', get condition() { return t('제련소와 기록고를 모두 지나 클리어'); }, released: () => isRegionReleased(), check: () => regionClearCount() >= REGION_IDS.length },
  { id: 'four_ends',   get name() { return t('끝은 하나가 아니더라'); }, emoji: '🌌', get condition() { return t('진엔딩 보스 {n}종 처치').replace('{n}', String(TRUE_BOSSES.length)); }, check: () => isUnlocked('true_bosses') },
  ...CLASS_TITLE_DEFS,
];

export function isTitleEarned(id: string): boolean {
  return TITLES.find((x) => x.id === id)?.check() ?? false;
}

/** 지금 보여 줄 칭호 — 안 나온 직업·모드·등반에 묶인 것은 뺀다 */
export function visibleTitles(): TitleDef[] {
  return TITLES.filter((x) => !x.released || x.released());
}

export function getEarnedCount(): number {
  return visibleTitles().filter((x) => x.check()).length;
}

/** 장착한 칭호. 미선택이거나 아직 못 얻었으면 null. */
export function getSelectedTitle(): TitleDef | null {
  let id: string | null = null;
  try { id = localStorage.getItem(STORAGE_KEY); } catch { /* ignore */ }
  if (!id) return null;
  const def = TITLES.find((x) => x.id === id);
  return def && def.check() ? def : null;
}

export function setSelectedTitle(id: string | null): void {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* ignore */ }
}
