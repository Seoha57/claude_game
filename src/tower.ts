// 시련의 탑 (2026-12-02) — 일반 런에서 깎은 덱을 저장해 두고, 그 덱으로 15층을 난이도 1~20단계로 오른다.
// (2026-12-09 30웨이브 → 15층·층 규칙·보스 층 고정 — src/tower-floors.ts)
//
// - 저장: 3챕터 보스를 깬 런에서 "덱 저장". 칸은 모두 합쳐 3개다(직업별이 아니다). 덱·유물·최대 HP·최대 에너지를
//   통째로 남긴다(보스 유물로 오른 에너지까지). 물약·골드·열쇠는 안 남긴다. 저장한 덱은 몇 번이고 다시 쓴다.
// - 진행: 캐릭터 선택이 없다. 덱을 고르면 그 덱의 직업으로 들어간다. 웨이브 규칙·성장 보상·휴식은
//   무한 던전(run/rules.ts endless*)을 쓰고, 난이도 배수를 더 얹는다(towerHpMult·towerStrBonus).
//   층 구성(엘리트·보스 층·층 규칙)은 tower-floors.ts.
// - 해금: 어떤 덱으로든 N단계를 깨면 N+1이 열린다. 무한 던전 기록(최고 웨이브·리더보드·칭호·프레임)과는 섞지 않는다.
import type { CardInstance, CharacterClass, RunState } from './types';
import { markDirty } from './sync/sync';
import { checkTowerClear, checkTowerDecks } from './achievements';

export const TOWER_SLOTS = 3;
export { TOWER_FLOORS } from './tower-floors';
export const TOWER_LEVELS = 20;

export const SAVED_DECKS_KEY = 'dod_saved_decks';
export const TOWER_BEST_KEY = 'dod_tower_best';

export interface SavedDeck {
  id: string;
  cls: CharacterClass;
  cards: Omit<CardInstance, 'uid'>[];
  relics: string[];
  maxHp: number;
  maxEnergy: number;
  /** 저장한 런의 등반 단계 (칸에 보여 주기만 한다) */
  ascension: number;
  /** 진엔딩까지 깬 런인가 (칸에 보여 주기만 한다) */
  trueWin?: boolean;
  savedAt: number;
  /** 이 덱으로 깬 가장 높은 단계 */
  best?: number;
  /** 성장 보상을 이미 받은 단계 (tower-growth.ts) — 단계마다 처음 깰 때 한 번 */
  grown?: number[];
}

/**
 * 난이도 — 무한 던전 웨이브 배수 위에 곱하고(HP), 웨이브 힘에 더한다(힘). 1단계는 게임을 깬 덱이면 대개 깨고,
 * 덱이 단계마다 자라며(tower-growth.ts) 오르면 20단계는 한 자릿수 %가 되게 맞췄다.
 * 봇 사다리(단계마다 3번, 처음 깨면 성장) — 15층(2026-12-09)으로 다시 맞춘 값, 층 손잡이(tower-floors.ts)와 짝이다:
 *   평균 9.3단계, 1단계 첫 판 93%, 10단계 46%, 15단계 15%, 20단계 9% (시드 13).
 * 30웨이브 때는 0.4+0.04, -2+1/3이었다. 표와 버린 후보는 tools/tower-sim.ts 머리 주석.
 * 2026-12-17 단계당 0.03 → 0.035: 죽음의 사도를 ×0.85로 깎아(rules.ts TOWER_BOSS_HP) 5·9·13단계 벽을 걷어내자 평균이
 * 8.9 → 10.3단계로 올라서, 뒤 단계를 조금 더 가파르게 해 되돌렸다.
 * 2026-12-17 저녁 0.035 → 0.045: 갈림길(tower-floors.ts towerHasBranch)의 험한 길 보상으로 덱이 더 자라 평균이 9.8 → 13.6단계로
 * 올라서(험한 길 적 힘 +10을 넣고도 11.6) 되돌렸다. 표는 tools/tower-sim.ts "갈림길".
 */
export const TOWER_TUNING = { hpBase: 0.4, hpPerLevel: 0.045, strEvery: 4, strBase: -2 };

export function towerHpMult(level: number): number {
  return TOWER_TUNING.hpBase + TOWER_TUNING.hpPerLevel * (level - 1);
}

/** 웨이브 힘(무한 던전: 3웨이브마다 +1)에 더한다. 음수면 낮은 단계에서 적 힘을 덜어 준다(합이 0 아래면 0). */
export function towerStrBonus(level: number): number {
  return TOWER_TUNING.strBase + Math.floor((level - 1) / TOWER_TUNING.strEvery);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** 언제나 길이 TOWER_SLOTS — 빈 칸은 null */
export function loadSavedDecks(): (SavedDeck | null)[] {
  const raw = readJson<unknown>(SAVED_DECKS_KEY, []);
  const list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: TOWER_SLOTS }, (_, i) => {
    const d = list[i] as SavedDeck | null | undefined;
    return d && typeof d === 'object' && Array.isArray(d.cards) && d.cls ? d : null;
  });
}

/** deletedSlot: 지운 칸 — 언제 지웠는지 남겨야 다른 기기의 옛 덱이 되살아나지 않는다 (sync.ts mergeSavedDecks) */
export function writeSavedDecks(decks: (SavedDeck | null)[], deletedSlot = -1): void {
  try {
    const old = readJson<unknown>(SAVED_DECKS_KEY, []);
    const prev = (Array.isArray(old) ? old : []) as ({ deletedAt?: number } | null)[];
    const out = decks.map((d, i) => d ?? (i === deletedSlot ? { deletedAt: Date.now() } : prev[i]?.deletedAt ? { deletedAt: prev[i]!.deletedAt } : null));
    localStorage.setItem(SAVED_DECKS_KEY, JSON.stringify(out));
  } catch {
    // ignore storage errors
  }
  markDirty();
}

export function deckFromRun(run: RunState): SavedDeck {
  const p = run.player;
  return {
    id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    cls: run.characterClass,
    // 인장은 "영구"라 따라간다. 숙련(plays)은 "이 런에서 낸 횟수"라 두고 간다 (2026-12-30, 전엔 인장도 사라졌다)
    cards: p.deck.map(({ defId, upgraded, bonusDamage, seal, shiny }) => ({
      defId, ...(upgraded ? { upgraded } : {}), ...(bonusDamage ? { bonusDamage } : {}), ...(seal ? { seal } : {}), ...(shiny ? { shiny } : {}),
    })),
    relics: p.relics.slice(),
    maxHp: p.maxHp,
    maxEnergy: p.maxEnergy,
    ascension: run.ascension,
    ...(run.chapter >= 4 && run.winRecorded ? { trueWin: true } : {}),
    savedAt: Date.now(),
  };
}

/** 저장할 수 있는 런인가 — 3챕터 보스를 깬 런(승리로 센 런)만. 이 런을 이미 저장했으면 false. */
export function canSaveRunDeck(run: RunState | null): boolean {
  return !!run && !!run.winRecorded && !run.endless && !run.deckSavedId;
}

export function saveRunDeck(run: RunState, slot: number): SavedDeck {
  const decks = loadSavedDecks();
  const deck = deckFromRun(run);
  decks[slot] = deck;
  writeSavedDecks(decks);
  run.deckSavedId = deck.id;
  checkTowerDecks(0, decks.filter(Boolean).length, TOWER_SLOTS);
  return deck;
}

export function deleteSavedDeck(slot: number): void {
  const decks = loadSavedDecks();
  decks[slot] = null;
  writeSavedDecks(decks, slot);
}

export function getTowerBest(): number {
  const v = readJson<number>(TOWER_BEST_KEY, 0);
  return Math.min(TOWER_LEVELS, Math.max(0, Number(v) || 0));
}

/** 고를 수 있는 가장 높은 단계 */
export function towerUnlockedLevel(): number {
  return Math.min(TOWER_LEVELS, getTowerBest() + 1);
}

/** N단계를 깼다. 새로 연 단계를 돌려준다(없으면 0). 덱별 최고 기록도 남긴다. */
export function recordTowerClear(level: number, deckId?: string): number {
  const prevBest = getTowerBest();
  if (level > prevBest) {
    try { localStorage.setItem(TOWER_BEST_KEY, String(level)); } catch { /* ignore */ }
  }
  if (deckId) {
    const decks = loadSavedDecks();
    const d = decks.find((x) => x?.id === deckId);
    if (d && level > (d.best ?? 0)) { d.best = level; writeSavedDecks(decks); }
  }
  markDirty();
  checkTowerClear(level);
  return level > prevBest && level < TOWER_LEVELS ? level + 1 : 0;
}
