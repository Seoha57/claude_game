// Persistent "discovered cards / relics" codex.

import { checkCodexCards, checkCodexRelics, checkCodexEnemies, checkCodexSynergies } from './achievements';
import { markDirty } from './sync/sync';

const STORAGE_KEY = 'dod_codex';
const CODEX_VERSION = 1;

interface CodexData {
  version: number;
  cards: string[];   // card def ids ever seen
  relics: string[];  // relic ids ever seen
  enemies: Record<string, number>;  // enemy def id → 처치 횟수
  synergies: string[]; // 한 번이라도 완성한 시너지 세트 id (2026-11-30)
  /** 반짝이로 손에 넣은 카드 id (2026-12-21) — 도감 "반짝이 모음" */
  shiny?: string[];
  /** 본 엔딩 에필로그 — "직업:normal" · "직업:true" (content/epilogues.ts) */
  epilogues?: string[];
  /** 본 이벤트 → 고른 선택지 번호(EVENT_DEFS 순서) (2026-12-22) — 도감 이벤트 칸 */
  events?: Record<string, number[]>;
  /** 손에 넣은 물약 id (2026-12-22) — 도감 물약 칸 */
  potions?: string[];
}

function emptyData(): CodexData {
  return { version: CODEX_VERSION, cards: [], relics: [], enemies: {}, synergies: [], shiny: [], epilogues: [], events: {}, potions: [] };
}

function load(): CodexData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const data = JSON.parse(raw) as CodexData;
    if (data.version !== CODEX_VERSION) return emptyData();
    return {
      version: CODEX_VERSION,
      cards: Array.isArray(data.cards) ? data.cards : [],
      relics: Array.isArray(data.relics) ? data.relics : [],
      enemies: (data.enemies && typeof data.enemies === 'object') ? data.enemies : {},
      synergies: Array.isArray(data.synergies) ? data.synergies : [],
      shiny: Array.isArray(data.shiny) ? data.shiny : [],
      epilogues: Array.isArray(data.epilogues) ? data.epilogues : [],
      events: (data.events && typeof data.events === 'object') ? data.events : {},
      potions: Array.isArray(data.potions) ? data.potions : [],
    };
  } catch {
    return emptyData();
  }
}

function persist(data: CodexData): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  markDirty();
}

export function recordCard(id: string): void {
  const d = load();
  if (!d.cards.includes(id)) {
    d.cards.push(id);
    persist(d);
    checkCodexCards(d.cards.length);
  }
}

export function recordCards(ids: string[]): void {
  const d = load();
  let changed = false;
  for (const id of ids) {
    if (!d.cards.includes(id)) { d.cards.push(id); changed = true; }
  }
  if (changed) {
    persist(d);
    checkCodexCards(d.cards.length);
  }
}

export function recordRelic(id: string): void {
  const d = load();
  if (!d.relics.includes(id)) {
    d.relics.push(id);
    persist(d);
    checkCodexRelics(d.relics.length);
  }
}

export function recordRelics(ids: string[]): void {
  const d = load();
  let changed = false;
  for (const id of ids) {
    if (!d.relics.includes(id)) { d.relics.push(id); changed = true; }
  }
  if (changed) {
    persist(d);
    checkCodexRelics(d.relics.length);
  }
}

export function recordEnemyKills(ids: string[]): void {
  if (ids.length === 0) return;
  const d = load();
  for (const id of ids) d.enemies[id] = (d.enemies[id] ?? 0) + 1;
  persist(d);
  checkCodexEnemies(Object.keys(d.enemies).length);
}

/** 완성한 시너지를 도감에 남긴다. 유물을 얻어 짝이 맞춰질 때와 전투 화면에서 부른다. */
export function recordSynergies(ids: string[]): void {
  if (ids.length === 0) return;
  const d = load();
  let changed = false;
  for (const id of ids) if (!d.synergies.includes(id)) { d.synergies.push(id); changed = true; }
  if (changed) {
    persist(d);
    checkCodexSynergies(d.synergies.length);
  }
}

/** 반짝이 카드를 덱에 넣었다 — 도감 반짝이 모음에 남긴다 */
export function recordShiny(id: string): void {
  const d = load();
  d.shiny ??= [];
  if (d.shiny.includes(id)) return;
  d.shiny.push(id);
  persist(d);
}

export function getShinyCards(): Set<string> {
  return new Set(load().shiny ?? []);
}

/** 엔딩 에필로그를 봤다 — 캐릭터 선택에서 다시 읽는다 */
export function recordEpilogue(cls: string, kind: 'normal' | 'true'): void {
  const d = load();
  d.epilogues ??= [];
  const key = `${cls}:${kind}`;
  if (d.epilogues.includes(key)) return;
  d.epilogues.push(key);
  persist(d);
}

export function getSeenEpilogues(): Set<string> {
  return new Set(load().epilogues ?? []);
}

/** 이벤트를 만났다 — 고른 선택지가 있으면 그 번호도 남긴다 */
export function recordEvent(id: string, choice?: number): void {
  const d = load();
  d.events ??= {};
  const picks = d.events[id];
  if (picks && (choice === undefined || picks.includes(choice))) return;
  d.events[id] = choice === undefined ? (picks ?? []) : [...(picks ?? []), choice].sort((a, b) => a - b);
  persist(d);
}

export function getSeenEvents(): Record<string, number[]> {
  return load().events ?? {};
}

/** 가진 물약을 도감에 남긴다 — 런을 저장할 때마다 부르므로 새 물약이 없으면 쓰지 않는다 */
export function recordPotions(ids: string[]): void {
  if (ids.length === 0) return;
  const d = load();
  d.potions ??= [];
  const fresh = ids.filter((id) => !d.potions!.includes(id));
  if (fresh.length === 0) return;
  d.potions.push(...new Set(fresh));
  persist(d);
}

export function getSeenPotions(): Set<string> {
  return new Set(load().potions ?? []);
}

export function getSeenSynergies(): Set<string> {
  return new Set(load().synergies);
}

export function getEnemyKills(): Record<string, number> {
  return load().enemies;
}

export function getSeenCards(): Set<string> {
  return new Set(load().cards);
}

export function getSeenRelics(): Set<string> {
  return new Set(load().relics);
}

export function getCodexCounts(): { cards: number; relics: number; enemies: number } {
  const d = load();
  return { cards: d.cards.length, relics: d.relics.length, enemies: Object.keys(d.enemies).length };
}

export function resetCodex(): void {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
