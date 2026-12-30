import type { CharacterClass, RunState } from './types';
import { markDirty } from './sync/sync';
import { loadStats } from './stats';
import { t } from './i18n';
import { releasedSynergies } from './content/relics';
import { releasedScheduledEnemies, isAltStartReleased, isRegionReleased, isEnemyReleased, isRelicReleased, isClassReleased, isModeReleased, releasedMaxAscension } from './release';
import type { GameMode } from './mode-unlocks';

export const ALL_CLASSES: CharacterClass[] = ['swordmaster', 'gunner', 'fighter', 'magician', 'priest', 'thief', 'summoner', 'engineer', 'gambler', 'blood_mage', 'knight', 'bard'];

/**
 * 출시 때부터 있던 적 수. content/enemies를 여기서 불러오면 순환 import(achievements →
 * enemies → combat/effects → achievements)라 상수로 둔다 — 적을 추가하면 바꾼다.
 * 주차마다 여는 적(release.ts RELEASES의 enemies)은 totalEnemies()가 그 주차부터 더한다 —
 * 안 나온 적까지 세면 그 주차 전에는 도감 완성을 못 한다.
 * progression.test가 다 연 상태에서 ENEMY_DEFS 수와 같은지 본다.
 */
const BASE_ENEMIES = 66; // 2026-12-24 전장 물체 넷
/** 지금 잡을 수 있는 적 도감 전체 수 */
export function totalEnemies(): number { return BASE_ENEMIES + releasedScheduledEnemies().length; }
/** 시너지 세트 수 (relics.ts는 순환이 없어 바로 센다). 출시 일정으로 아직 안 나온 시너지는 뺀다. */
export function totalSynergies(): number { return releasedSynergies().length; }

/** 진엔딩 보스 넷 — 순환 import라 content/enemies의 CH4_BOSS_ENCOUNTERS 대신 적는다. 같은지는 replay-goals.test가 본다. */
export const TRUE_BOSSES = ['abyss_lord', 'star_devourer', 'time_sovereign', 'void_avatar'];
/** 두 번째 시작으로 몇 직업을 깨면 "두 번째 얼굴"·양면 프레임인가 */
export const ALT_CLASSES_GOAL = 6;

/** "{n}"을 숫자로 바꾼 번역문. 화면 숫자를 손으로 적지 않기 위해. */
const tn = (korean: string, n: number) => t(korean).replace('{n}', String(n));

const STORAGE_KEY = 'dod_achievements';
const STORAGE_VERSION = 1;

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  category: 'progression' | 'character' | 'difficulty' | 'collection' | 'combat';
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // ── Progression ──
  { id: 'first_win',    get title() { return t('첫 영웅'); },   get description() { return t('일반 엔딩(챕터 3 클리어)을 한 번 달성.'); },     emoji: '🏆', category: 'progression' },
  { id: 'true_win',     get title() { return t('진정한 영웅'); }, get description() { return t('진엔딩(챕터 4 클리어)을 한 번 달성.'); },        emoji: '✨', category: 'progression' },
  { id: 'all_classes_win',  get title() { return t('만능 모험가'); },  get description() { return tn('{n} 캐릭터 모두로 일반 엔딩 달성.', ALL_CLASSES.length); },     emoji: '🎭', category: 'progression' },
  { id: 'all_classes_true', get title() { return t('경지에 오르다'); }, get description() { return tn('{n} 캐릭터 모두로 진엔딩 달성.', ALL_CLASSES.length); },         emoji: '👑', category: 'progression' },

  // 다시 할 이유 (2026-12-30) — 두 번째 시작(alt-starts.ts)과 2챕터 갈림길(run/regions.ts). 그 주차 전에는 숨긴다.
  { id: 'alt_win',     get title() { return t('다른 길로'); },     get description() { return t('두 번째 시작으로 일반 엔딩 달성.'); },   emoji: '🔀', category: 'progression' },
  { id: 'alt_six',     get title() { return t('두 번째 얼굴'); },  get description() { return tn('{n} 캐릭터를 두 번째 시작으로 클리어.', ALT_CLASSES_GOAL); }, emoji: '🎭', category: 'progression' },
  { id: 'foundry_win', get title() { return t('쇳물을 건너'); },   get description() { return t('녹슨 제련소를 지나 일반 엔딩 달성.'); },  emoji: '🏭', category: 'progression' },
  { id: 'archive_win', get title() { return t('봉인을 풀고'); },   get description() { return t('잠긴 기록고를 지나 일반 엔딩 달성.'); },  emoji: '📜', category: 'progression' },

  // ── Character ──
  { id: 'sword_clear',  get title() { return t('검사 클리어'); },    get description() { return t('검사로 일반 엔딩 달성.'); },    emoji: '⚔️', category: 'character' },
  { id: 'gun_clear',    get title() { return t('총잡이 클리어'); },    get description() { return t('총잡이로 일반 엔딩 달성.'); },    emoji: '🔫', category: 'character' },
  { id: 'fight_clear',  get title() { return t('격투가 클리어'); },  get description() { return t('격투가로 일반 엔딩 달성.'); },  emoji: '🥊', category: 'character' },
  { id: 'mage_clear',   get title() { return t('마법사 클리어'); },  get description() { return t('마법사로 일반 엔딩 달성.'); },  emoji: '🔮', category: 'character' },
  { id: 'priest_clear', get title() { return t('성직자 클리어'); },  get description() { return t('성직자로 일반 엔딩 달성.'); },  emoji: '⛪', category: 'character' },
  { id: 'thief_clear',  get title() { return t('도적 클리어'); },    get description() { return t('도적으로 일반 엔딩 달성.'); },  emoji: '🗡️', category: 'character' },
  { id: 'summoner_clear', get title() { return t('정령술사 클리어'); }, get description() { return t('정령술사로 일반 엔딩 달성.'); }, emoji: '🪬', category: 'character' },
  { id: 'engineer_clear', get title() { return t('공학자 클리어'); }, get description() { return t('공학자로 일반 엔딩 달성.'); }, emoji: '🔧', category: 'character' },
  { id: 'gambler_clear', get title() { return t('갬블러 클리어'); }, get description() { return t('갬블러로 일반 엔딩 달성.'); }, emoji: '🎲', category: 'character' },
  { id: 'blood_mage_clear', get title() { return t('혈술사 클리어'); }, get description() { return t('혈술사로 일반 엔딩 달성.'); }, emoji: '🩸', category: 'character' },
  { id: 'knight_clear', get title() { return t('방패기사 클리어'); }, get description() { return t('방패기사로 일반 엔딩 달성.'); }, emoji: '🛡️', category: 'character' },
  { id: 'bard_clear', get title() { return t('음유시인 클리어'); }, get description() { return t('음유시인으로 일반 엔딩 달성.'); }, emoji: '🎻', category: 'character' },

  // ── Difficulty ──
  { id: 'asc5',  get title() { return t('등반자'); },  get description() { return t('등반 A5 이상에서 일반 엔딩 달성.'); },  emoji: '⛰', category: 'difficulty' },
  { id: 'asc10', get title() { return t('정상 정복'); }, get description() { return t('등반 A10에서 일반 엔딩 달성.'); },     emoji: '🏔', category: 'difficulty' },
  { id: 'alt_asc5', get title() { return t('낯선 손으로'); }, get description() { return t('두 번째 시작으로 등반 A5 이상에서 일반 엔딩 달성.'); }, emoji: '🧗', category: 'difficulty' },
  // 시련의 탑 (2026-12-02, src/tower.ts)
  { id: 'tower_1',    get title() { return t('탑의 문턱'); },   get description() { return t('시련의 탑 1단계 클리어.'); },          emoji: '🗼', category: 'difficulty' },
  { id: 'tower_5',    get title() { return t('탑을 오르다'); }, get description() { return t('시련의 탑 5단계 클리어.'); },          emoji: '🗼', category: 'difficulty' },
  { id: 'tower_10',   get title() { return t('시련의 중턱'); }, get description() { return t('시련의 탑 10단계 클리어.'); },         emoji: '🗼', category: 'difficulty' },
  { id: 'tower_20',   get title() { return t('탑의 정점'); },   get description() { return t('시련의 탑 20단계 클리어.'); },         emoji: '🗼', category: 'difficulty' },
  { id: 'tower_grow', get title() { return t('자라는 덱'); },   get description() { return t('한 덱을 시련의 탑에서 10번 성장시킴.'); }, emoji: '🌱', category: 'difficulty' },
  { id: 'tower_full', get title() { return t('세 개의 덱'); },  get description() { return t('덱 저장 칸 3개를 모두 채움.'); },      emoji: '🃏', category: 'difficulty' },

  // ── Combat ──
  { id: 'one_shot',   get title() { return t('일격필살'); },  get description() { return t('단일 카드로 30 이상 데미지.'); }, emoji: '💥', category: 'combat' },
  { id: 'iron_wall',  get title() { return t('철벽'); },      get description() { return t('한 전투에서 방어도 50 이상 누적.'); }, emoji: '🛡', category: 'combat' },
  { id: 'quick_kill', get title() { return t('신속 처리'); }, get description() { return t('3턴 이내로 전투 승리.'); },       emoji: '💨', category: 'combat' },
  { id: 'mighty',     get title() { return t('강해지다'); },  get description() { return t('힘 +8 이상 보유.'); },            emoji: '💪', category: 'combat' },
  { id: 'pyromaniac', get title() { return t('불의 마스터'); }, get description() { return t('화상으로 적을 처치.'); },         emoji: '🔥', category: 'combat' },
  { id: 'cryomancer', get title() { return t('얼음의 지배자'); }, get description() { return t('빙결로 적 행동을 4턴 연속 봉인.'); }, emoji: '❄', category: 'combat' },
  { id: 'venomous',   get title() { return t('맹독술사'); },  get description() { return t('한 적에게 중독 20 이상 누적.'); }, emoji: '☠️', category: 'combat' },
  { id: 'big_hit',    get title() { return t('필살의 일격'); }, get description() { return t('단일 카드로 60 이상 데미지.'); }, emoji: '🌟', category: 'combat' },
  { id: 'spirit_master', get title() { return t('정령의 주인'); }, get description() { return t('한 전투에서 의식(ritual) 10 이상 누적.'); }, emoji: '🪬', category: 'combat' },
  { id: 'glass_cannon',  get title() { return t('유리 대포'); },   get description() { return t('HP 1인 상태에서 전투 승리.'); }, emoji: '💀', category: 'combat' },
  // 10주차 적·6주차 유물 (2026-12-08). 그 주차 전에는 할 수 없어 업적 화면에서 숨긴다(isAchievementReleased).
  { id: 'moon_hunter', get title() { return t('혈월 사냥'); },   get description() { return t('혈월 사냥꾼 처치.'); }, emoji: '🌕', category: 'combat' },
  { id: 'defuse',      get title() { return t('불발'); },        get description() { return t('화약 고블린이 터지기 전에 처치.'); }, emoji: '🧨', category: 'combat' },
  { id: 'phoenix_rise', get title() { return t('재에서 일어서다'); }, get description() { return t('불사조의 재로 다시 일어선 전투에서 승리.'); }, emoji: '🪶', category: 'combat' },
  { id: 'nameless',    get title() { return t('잃어버린 이름'); }, get description() { return t('이름 잃은 왕 처치.'); }, emoji: '👤', category: 'combat' },
  { id: 'true_bosses', get title() { return t('네 개의 끝'); },    get description() { return tn('진엔딩 보스 {n}종 모두 처치.', TRUE_BOSSES.length); }, emoji: '🌌', category: 'combat' },
  { id: 'soul_eater',    get title() { return t('영혼 포식자'); }, get description() { return t('한 전투에서 카드 10장 이상 소멸.'); }, emoji: '🌀', category: 'combat' },

  // ── Collection ──
  { id: 'cards_30',  get title() { return t('카드 수집가'); }, get description() { return t('30종 카드 발견.'); },  emoji: '📖', category: 'collection' },
  { id: 'cards_60',  get title() { return t('카드 박사'); },   get description() { return t('60종 카드 발견.'); },  emoji: '📚', category: 'collection' },
  { id: 'cards_120', get title() { return t('카드 마스터'); }, get description() { return t('120종 카드 발견.'); }, emoji: '🃏', category: 'collection' },
  { id: 'relics_5',  get title() { return t('유물 탐험가'); }, get description() { return t('5종 유물 발견.'); },   emoji: '💎', category: 'collection' },
  { id: 'relics_15', get title() { return t('유물 수집가'); }, get description() { return t('15종 유물 발견.'); },  emoji: '👑', category: 'collection' },
  { id: 'relics_30', get title() { return t('유물의 군주'); }, get description() { return t('30종 유물 발견.'); },  emoji: '🏛️', category: 'collection' },
  { id: 'enemies_15',  get title() { return t('사냥 입문'); },   get description() { return t('15종 적 처치.'); },      emoji: '🐾', category: 'collection' },
  { id: 'enemies_30',  get title() { return t('현상금 사냥꾼'); }, get description() { return t('30종 적 처치.'); },      emoji: '🎯', category: 'collection' },
  { id: 'synergy_1',   get title() { return t('첫 조합'); },     get description() { return t('유물 시너지를 처음 완성.'); },  emoji: '⚡', category: 'collection' },
  { id: 'synergy_6',   get title() { return t('조합의 달인'); }, get description() { return tn('유물 시너지 {n}종 완성.', 6); }, emoji: '🔗', category: 'collection' },
  { id: 'synergy_all', get title() { return t('완벽한 조합'); }, get description() { return tn('모든 유물 시너지 {n}종 완성.', totalSynergies()); }, emoji: '🌟', category: 'collection' },
  { id: 'enemies_all', get title() { return t('도감 완성'); },   get description() { return tn('모든 적 {n}종 처치.', totalEnemies()); }, emoji: '📕', category: 'collection' },
];

interface AchData {
  version: number;
  unlocked: string[];
  perCharClear: Partial<Record<CharacterClass, boolean>>;
  perCharTrue:  Partial<Record<CharacterClass, boolean>>;
  /** 두 번째 시작으로 깬 직업 */
  perAltClear: Partial<Record<CharacterClass, boolean>>;
  /** 지나서 깬 2챕터 지역 */
  regionClear: Partial<Record<Region, boolean>>;
}
type Region = NonNullable<RunState['region']>;

function emptyData(): AchData {
  return { version: STORAGE_VERSION, unlocked: [], perCharClear: {}, perCharTrue: {}, perAltClear: {}, regionClear: {} };
}

function load(): AchData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const data = JSON.parse(raw) as AchData;
    if (data.version !== STORAGE_VERSION) return emptyData();
    return {
      version: STORAGE_VERSION,
      unlocked: Array.isArray(data.unlocked) ? data.unlocked : [],
      perCharClear: data.perCharClear ?? {},
      perCharTrue: data.perCharTrue ?? {},
      perAltClear: data.perAltClear ?? {},
      regionClear: data.regionClear ?? {},
    };
  } catch {
    return emptyData();
  }
}

function persist(data: AchData): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  markDirty();
}

export function isUnlocked(id: string): boolean {
  return load().unlocked.includes(id);
}

export function getUnlockedSet(): Set<string> {
  return new Set(load().unlocked);
}

export function getUnlockedCount(): number {
  return load().unlocked.length;
}

export interface AchievementTitle { name: string; emoji: string; threshold: number }

export const ACHIEVEMENT_TITLES: AchievementTitle[] = [
  { threshold: 3, emoji: '🌱', get name() { return t('이제 좀 알겠어'); } },
  { threshold: 8, emoji: '⚔️', get name() { return t('몇 번 죽어봤지'); } },
  { threshold: 15, emoji: '🔥', get name() { return t('여긴 내 앞마당이야'); } },
  { threshold: 22, emoji: '👑', get name() { return t('이름은 남는다'); } },
];

export function getAchievementTitle(): AchievementTitle | null {
  const count = getUnlockedCount();
  let best: AchievementTitle | null = null;
  for (const title of ACHIEVEMENT_TITLES) {
    if (count >= title.threshold) best = title;
  }
  return best;
}

// 캐릭터별 클리어/진엔딩 현황 (도전과제 화면 표시용). stats도 교차 참조.
export function getCharClearStatus(): {
  clear: Record<CharacterClass, boolean>;
  trueClear: Record<CharacterClass, boolean>;
} {
  const d = load();
  const stats = loadStats();
  const clear = {} as Record<CharacterClass, boolean>;
  const trueClear = {} as Record<CharacterClass, boolean>;
  for (const c of ALL_CLASSES) {
    const cs = stats.perCharacter[c];
    clear[c] = !!d.perCharClear[c] || (cs?.wins ?? 0) > 0 || (cs?.trueWins ?? 0) > 0;
    trueClear[c] = !!d.perCharTrue[c] || (cs?.trueWins ?? 0) > 0;
  }
  return { clear, trueClear };
}

let notifyHandler: ((def: AchievementDef) => void) | null = null;
export function setAchievementNotifier(fn: (def: AchievementDef) => void): void {
  notifyHandler = fn;
}

function unlockId(id: string): boolean {
  const d = load();
  if (d.unlocked.includes(id)) return false;
  d.unlocked.push(id);
  persist(d);
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (def && notifyHandler) notifyHandler(def);
  return true;
}

// ── Public trigger functions ──

/** 어떻게 깼나 — 두 번째 시작이었는지, 2챕터에서 어느 길로 갔는지 */
export type WinPath = Pick<RunState, 'start' | 'region'>;

export function checkWin(cls: CharacterClass, ascension: number, path: WinPath = {}): void {
  unlockId('first_win');
  unlockId(charClearId(cls));
  if (ascension >= 5) unlockId('asc5');
  if (ascension >= 10) unlockId('asc10');
  const d = load();
  d.perCharClear[cls] = true;
  const alt = path.start === 'alt';
  if (alt) d.perAltClear[cls] = true;
  if (path.region) d.regionClear[path.region] = true;
  persist(d);
  if (ALL_CLASSES.every((c) => d.perCharClear[c])) unlockId('all_classes_win');
  if (alt) unlockId('alt_win');
  if (alt && ascension >= 5) unlockId('alt_asc5');
  if (altClearCount() >= ALT_CLASSES_GOAL) unlockId('alt_six');
  if (path.region) unlockId(`${path.region}_win`);
}

/** 두 번째 시작으로 깬 직업 수 */
export function altClearCount(): number { const d = load(); return ALL_CLASSES.filter((c) => d.perAltClear[c]).length; }
/** 지나서 깬 2챕터 지역 수 */
export function regionClearCount(): number { return Object.values(load().regionClear).filter(Boolean).length; }
/** 잡아 본 진엔딩 보스 수 (도감 기록) */
export function trueBossCount(): number {
  try {
    const kills = JSON.parse(localStorage.getItem('dod_codex') ?? '{}').enemies ?? {};
    return TRUE_BOSSES.filter((id) => kills[id] > 0).length;
  } catch { return 0; }
}

/** 시련의 탑 N단계를 깼다 */
export function checkTowerClear(level: number): void {
  for (const n of [1, 5, 10, 20]) if (level >= n) unlockId(`tower_${n}`);
}

/** 덱 성장 횟수(그 덱), 저장 칸이 다 찼는지 */
export function checkTowerDecks(maxGrowth: number, slotsFilled: number, slots: number): void {
  if (maxGrowth >= 10) unlockId('tower_grow');
  if (slotsFilled >= slots) unlockId('tower_full');
}

export function checkTrueWin(cls: CharacterClass, ascension: number, path: WinPath = {}): void {
  unlockId('true_win');
  // True win also counts as regular clear
  checkWin(cls, ascension, path);
  const d = load();
  d.perCharTrue[cls] = true;
  persist(d);
  if (ALL_CLASSES.every((c) => d.perCharTrue[c])) unlockId('all_classes_true');
}


// 이미 기록된 perCharClear/perCharTrue를 보고 도전과제를 소급 평가한다.
// 과거 버그(charClearId가 마법사/성직자/도적을 모두 mage_clear로 반환,
// all_classes가 4캐릭만 체크)로 누락된 도전과제를 게임 시작 시 보정.
export function reconcileAchievements(): void {
  const d = load();
  const stats = loadStats();
  let changed = false;

  // stats의 per-캐릭터 승수를 perCharClear/perCharTrue로 역보정 (더 견고)
  for (const c of ALL_CLASSES) {
    const cs = stats.perCharacter[c];
    if (cs?.wins > 0 && !d.perCharClear[c]) { d.perCharClear[c] = true; changed = true; }
    if (cs?.trueWins > 0 && !d.perCharTrue[c]) { d.perCharTrue[c] = true; changed = true; }
  }

  // 캐릭터별 클리어 도전과제 소급
  for (const c of ALL_CLASSES) {
    if (d.perCharClear[c] && !d.unlocked.includes(charClearId(c))) {
      d.unlocked.push(charClearId(c));
      changed = true;
    }
  }
  // all_classes 소급 (토스트 없이 조용히)
  if (ALL_CLASSES.every((c) => d.perCharClear[c]) && !d.unlocked.includes('all_classes_win')) {
    d.unlocked.push('all_classes_win');
    changed = true;
  }
  if (ALL_CLASSES.every((c) => d.perCharTrue[c]) && !d.unlocked.includes('all_classes_true')) {
    d.unlocked.push('all_classes_true');
    changed = true;
  }
  // 최소 1캐릭 클리어 기록이 있으면 first_win/true_win도 보정
  if (ALL_CLASSES.some((c) => d.perCharClear[c]) && !d.unlocked.includes('first_win')) {
    d.unlocked.push('first_win'); changed = true;
  }
  if (ALL_CLASSES.some((c) => d.perCharTrue[c]) && !d.unlocked.includes('true_win')) {
    d.unlocked.push('true_win'); changed = true;
  }

  // 난이도 도전과제 소급 (stats의 캐릭별 최고 등반 기준)
  const bestAsc = Math.max(-1, ...ALL_CLASSES.map((c) => stats.perCharacter[c]?.bestAscension ?? -1));
  if (bestAsc >= 5 && !d.unlocked.includes('asc5')) { d.unlocked.push('asc5'); changed = true; }
  if (bestAsc >= 10 && !d.unlocked.includes('asc10')) { d.unlocked.push('asc10'); changed = true; }

  // 컬렉션 도전과제 소급 (코덱 발견 수 기준)
  // codex.ts가 achievements를 import하므로 순환 회피 위해 localStorage 직접 읽음.
  const codex = readCodexCounts();
  if (codex.cards >= 30 && !d.unlocked.includes('cards_30')) { d.unlocked.push('cards_30'); changed = true; }
  if (codex.cards >= 60 && !d.unlocked.includes('cards_60')) { d.unlocked.push('cards_60'); changed = true; }
  if (codex.cards >= 120 && !d.unlocked.includes('cards_120')) { d.unlocked.push('cards_120'); changed = true; }
  if (codex.relics >= 5 && !d.unlocked.includes('relics_5')) { d.unlocked.push('relics_5'); changed = true; }
  if (codex.relics >= 15 && !d.unlocked.includes('relics_15')) { d.unlocked.push('relics_15'); changed = true; }
  if (codex.relics >= 30 && !d.unlocked.includes('relics_30')) { d.unlocked.push('relics_30'); changed = true; }
  if (codex.enemies >= 15 && !d.unlocked.includes('enemies_15')) { d.unlocked.push('enemies_15'); changed = true; }
  if (codex.enemies >= 30 && !d.unlocked.includes('enemies_30')) { d.unlocked.push('enemies_30'); changed = true; }
  if (codex.enemies >= totalEnemies() && !d.unlocked.includes('enemies_all')) { d.unlocked.push('enemies_all'); changed = true; }
  if (trueBossCount() >= TRUE_BOSSES.length && !d.unlocked.includes('true_bosses')) { d.unlocked.push('true_bosses'); changed = true; }
  if (codex.synergies >= 1 && !d.unlocked.includes('synergy_1')) { d.unlocked.push('synergy_1'); changed = true; }
  if (codex.synergies >= 6 && !d.unlocked.includes('synergy_6')) { d.unlocked.push('synergy_6'); changed = true; }
  if (codex.synergies >= totalSynergies() && !d.unlocked.includes('synergy_all')) { d.unlocked.push('synergy_all'); changed = true; }

  if (changed) persist(d);
}

function readCodexCounts(): { cards: number; relics: number; enemies: number; synergies: number } {
  try {
    const raw = localStorage.getItem('dod_codex');
    if (!raw) return { cards: 0, relics: 0, enemies: 0, synergies: 0 };
    const data = JSON.parse(raw);
    return {
      cards: Array.isArray(data.cards) ? data.cards.length : 0,
      relics: Array.isArray(data.relics) ? data.relics.length : 0,
      enemies: (data.enemies && typeof data.enemies === 'object') ? Object.keys(data.enemies).length : 0,
      synergies: Array.isArray(data.synergies) ? data.synergies.length : 0,
    };
  } catch {
    return { cards: 0, relics: 0, enemies: 0, synergies: 0 };
  }
}

function charClearId(cls: CharacterClass): string {
  switch (cls) {
    case 'swordmaster': return 'sword_clear';
    case 'gunner': return 'gun_clear';
    case 'fighter': return 'fight_clear';
    case 'magician': return 'mage_clear';
    case 'priest': return 'priest_clear';
    case 'thief': return 'thief_clear';
    case 'summoner': return 'summoner_clear';
    case 'engineer': return 'engineer_clear';
    case 'gambler': return 'gambler_clear';
    case 'blood_mage': return 'blood_mage_clear';
    case 'knight': return 'knight_clear';
    case 'bard': return 'bard_clear';
  }
}

export function checkDamage(amount: number): void {
  if (amount >= 30) unlockId('one_shot');
  if (amount >= 60) unlockId('big_hit');
}
export function checkPoison(amount: number): void {
  if (amount >= 20) unlockId('venomous');
}
export function checkBlock(amount: number): void {
  if (amount >= 50) unlockId('iron_wall');
}
export function checkTurnCount(turn: number): void {
  if (turn <= 3) unlockId('quick_kill');
}
export function checkStrength(amount: number): void {
  if (amount >= 8) unlockId('mighty');
}
export function checkBurnKill(): void {
  unlockId('pyromaniac');
}
export function checkFreezeChain(consecutive: number): void {
  if (consecutive >= 4) unlockId('cryomancer');
}
export function checkRitual(amount: number): void {
  if (amount >= 10) unlockId('spirit_master');
}
export function checkGlassCannon(hp: number): void {
  if (hp === 1) unlockId('glass_cannon');
}
/** 이긴 전투에서 만난 적과 그 전투에서 있었던 일 (combat-ui가 승리 때 부른다) */
export function checkVictoryFoes(enemyIds: string[], opts: { goblinBlasts: number; phoenixUsed: boolean }): void {
  if (enemyIds.includes('blood_moon_hunter')) unlockId('moon_hunter');
  if (enemyIds.includes('powder_goblin') && opts.goblinBlasts === 0) unlockId('defuse');
  if (enemyIds.includes('nameless_king')) unlockId('nameless');
  if (opts.phoenixUsed) unlockId('phoenix_rise');
}

/** 출시 일정으로 아직 할 수 없는 업적인가 — 업적 화면은 그 주차까지 숨긴다. */
/** 직업이 다 나왔나 — "모든 직업" 업적·칭호·프레임은 그때부터 보인다 (2026-12-11: 1주차에 "12 캐릭터"·안 나온 직업 칭호가 보였다) */
export function allClassesReleased(): boolean { return ALL_CLASSES.every((c) => isClassReleased(c)); }

const SCHEDULED_ACHIEVEMENTS: Record<string, { enemy?: string; relic?: string; cls?: CharacterClass; allClasses?: boolean; asc?: number; mode?: GameMode; alt?: boolean; region?: boolean }> = {
  alt_win: { alt: true }, alt_six: { alt: true }, alt_asc5: { alt: true, asc: 5 },
  foundry_win: { region: true }, archive_win: { region: true }, nameless: { enemy: 'nameless_king' },
  all_classes_win: { allClasses: true }, all_classes_true: { allClasses: true },
  sword_clear: { cls: 'swordmaster' }, gun_clear: { cls: 'gunner' }, fight_clear: { cls: 'fighter' }, mage_clear: { cls: 'magician' },
  priest_clear: { cls: 'priest' }, thief_clear: { cls: 'thief' }, summoner_clear: { cls: 'summoner' }, engineer_clear: { cls: 'engineer' },
  gambler_clear: { cls: 'gambler' }, blood_mage_clear: { cls: 'blood_mage' }, knight_clear: { cls: 'knight' }, bard_clear: { cls: 'bard' },
  asc5: { asc: 5 }, asc10: { asc: 10 },
  tower_1: { mode: 'tower' }, tower_5: { mode: 'tower' }, tower_10: { mode: 'tower' }, tower_20: { mode: 'tower' },
  tower_grow: { mode: 'tower' }, tower_full: { mode: 'tower' },
  moon_hunter: { enemy: 'blood_moon_hunter' },
  defuse: { enemy: 'powder_goblin' },
  phoenix_rise: { relic: 'phoenix_ash' },
};
/** 지금 할 수 있는 업적 — 화면의 "N / M 달성"과 "업적 모두 달성" 테두리가 이것으로 센다 */
export function releasedAchievements(): AchievementDef[] { return ACHIEVEMENTS.filter((a) => isAchievementReleased(a.id)); }
export function isAchievementReleased(id: string): boolean {
  const s = SCHEDULED_ACHIEVEMENTS[id];
  if (!s) return true;
  if (s.enemy && !isEnemyReleased(s.enemy)) return false;
  if (s.relic && !isRelicReleased(s.relic)) return false;
  if (s.alt && !isAltStartReleased()) return false;
  if (s.region && !isRegionReleased()) return false;
  if (s.cls && !isClassReleased(s.cls)) return false;
  if (s.allClasses && !allClassesReleased()) return false;
  if (s.asc !== undefined && releasedMaxAscension() < s.asc) return false;
  if (s.mode && !isModeReleased(s.mode)) return false;
  return true;
}

export function checkExhaust(count: number): void {
  if (count >= 10) unlockId('soul_eater');
}

export function checkCodexCards(count: number): void {
  if (count >= 30) unlockId('cards_30');
  if (count >= 60) unlockId('cards_60');
  if (count >= 120) unlockId('cards_120');
}
export function checkCodexRelics(count: number): void {
  if (count >= 5) unlockId('relics_5');
  if (count >= 15) unlockId('relics_15');
  if (count >= 30) unlockId('relics_30');
}

export function checkCodexEnemies(count: number): void {
  if (count >= 15) unlockId('enemies_15');
  if (count >= 30) unlockId('enemies_30');
  if (count >= totalEnemies()) unlockId('enemies_all');
  if (trueBossCount() >= TRUE_BOSSES.length) unlockId('true_bosses');
}

export function checkCodexSynergies(count: number): void {
  if (count >= 1) unlockId('synergy_1');
  if (count >= 6) unlockId('synergy_6');
  if (count >= totalSynergies()) unlockId('synergy_all');
}

export function resetAchievements(): void {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
