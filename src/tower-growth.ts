// 시련의 탑 덱 성장 (2026-12-02) — 저장한 덱은 일반 런이 끝난 그대로라 높은 단계에서 막힌다.
// 그 덱으로 어떤 단계를 *처음* 깨면 덱에 영구 보상 하나를 고른다(덱당 최대 TOWER_LEVELS번).
// 같은 낮은 단계를 반복해 끝없이 키우는 길은 없다 — 난이도 곡선을 맞출 수 있게.
//
//   카드 추가(직업 카드 3장 중, 8단계부터 엘리트 확률) · 카드 강화 · 카드 제거 · 최대 HP +GROWTH_MAXHP
//   5의 배수 단계는 유물(3개 중)도 고를 수 있다.
import { cardPools, rollRewardCards } from './run/rules';
import { canUpgrade } from './content/cards';
import { ELITE_RELICS, pickableRelics } from './content/relics';
import { isRelicUnlocked } from './unlocks';
import { makeRng, pick, shuffle } from './rng';
import { canAddCard, makeCard } from './state';
import { loadSavedDecks, writeSavedDecks } from './tower';
import { checkTowerDecks } from './achievements';
import type { SavedDeck } from './tower';
import type { CardInstance, RunState } from './types';

export const GROWTH_MAXHP = 6;
export const GROWTH_ELITE_FROM = 8;
/** 이 배수 단계를 처음 깨면 유물도 고를 수 있다 */
export const GROWTH_RELIC_EVERY = 5;

export type GrowthChoice =
  | { kind: 'card'; defId: string }
  | { kind: 'upgrade'; index: number }
  | { kind: 'remove'; index: number }
  | { kind: 'maxhp' }
  | { kind: 'relic'; id: string };

export function isRelicLevel(level: number): boolean {
  return level % GROWTH_RELIC_EVERY === 0;
}

function deckSeed(deck: SavedDeck, level: number, salt: number): number {
  let h = 2166136261;
  for (const ch of deck.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) + level * 7919 + salt * 104729) >>> 0;
}

/** 저장 덱을 카드 인스턴스로 (uid는 보여 주기용) */
export function deckInstances(deck: SavedDeck): CardInstance[] {
  return deck.cards.map((c) => ({ ...makeCard(c.defId), ...c }));
}

/** cardPools·relic 고르기가 런 모양을 원해서 최소한만 채운다 */
function pseudoRun(deck: SavedDeck): RunState {
  return { characterClass: deck.cls, player: { relics: deck.relics } } as unknown as RunState;
}

/** 카드 추가 후보 3장 — 같은 덱·같은 단계면 늘 같다(화면을 다시 그려도 바뀌지 않게) */
export function growthCardChoices(deck: SavedDeck, level: number): string[] {
  const rng = makeRng(deckSeed(deck, level, 1));
  const inst = deckInstances(deck);
  const all = rollRewardCards(rng, level >= GROWTH_ELITE_FROM, cardPools(pseudoRun(deck)));
  return all.filter((id) => canAddCard(inst, id));
}

/** 유물 후보 3개 — 직업 엘리트 유물 + 해금된 일반 유물 중 안 가진 것 */
export function growthRelicChoices(deck: SavedDeck, level: number): string[] {
  const rng = makeRng(deckSeed(deck, level, 2));
  const pool = [
    ...ELITE_RELICS.filter((r) => !r.forClass || r.forClass === deck.cls),
    ...pickableRelics().filter((r) => (!r.forClass || r.forClass === deck.cls) && isRelicUnlocked(r)),
  ].filter((r) => !deck.relics.includes(r.id));
  return shuffle(rng, pool).slice(0, 3).map((r) => r.id);
}

/** 강화할 수 있는 카드의 덱 안 위치 */
export function upgradableIndexes(deck: SavedDeck): number[] {
  return deckInstances(deck).map((c, i) => (canUpgrade(c) ? i : -1)).filter((i) => i >= 0);
}

/** 고른 보상을 저장 덱에 영구로 넣는다. 이 덱에 그 단계 보상이 이미 들어갔으면 아무것도 안 한다. */
export function applyGrowth(deckId: string, level: number, choice: GrowthChoice): boolean {
  const decks = loadSavedDecks();
  const deck = decks.find((d) => d?.id === deckId);
  if (!deck || !applyGrowthTo(deck, level, choice)) return false;
  writeSavedDecks(decks);
  checkTowerDecks((deck.grown ?? []).length, decks.filter(Boolean).length, decks.length);
  return true;
}

/** 저장소 없이 덱 객체에 바로 (시뮬이 쓴다) */
export function applyGrowthTo(deck: SavedDeck, level: number, choice: GrowthChoice): boolean {
  if ((deck.grown ?? []).includes(level)) return false;
  switch (choice.kind) {
    case 'card': deck.cards.push({ defId: choice.defId }); break;
    case 'upgrade': {
      const c = deck.cards[choice.index];
      if (!c || !canUpgrade({ ...makeCard(c.defId), ...c })) return false;
      c.upgraded = (c.upgraded ?? 0) + 1;
      break;
    }
    case 'remove':
      if (deck.cards.length <= 5) return false;
      deck.cards.splice(choice.index, 1);
      break;
    case 'maxhp': deck.maxHp += GROWTH_MAXHP; break;
    case 'relic':
      if (!isRelicLevel(level) || deck.relics.includes(choice.id)) return false;
      deck.relics.push(choice.id);
      break;
  }
  deck.grown = [...(deck.grown ?? []), level];
  return true;
}

/** 봇(시뮬)의 고르기: 5단계마다 유물, 아니면 강화 → 카드 추가(첫 후보) → 최대 HP */
export function botGrowth(deck: SavedDeck, level: number): GrowthChoice {
  if (isRelicLevel(level)) {
    const r = growthRelicChoices(deck, level);
    if (r.length) return { kind: 'relic', id: r[0] };
  }
  const up = upgradableIndexes(deck);
  if (up.length) {
    const rng = makeRng(deckSeed(deck, level, 3));
    return { kind: 'upgrade', index: pick(rng, up) };
  }
  const cards = growthCardChoices(deck, level);
  if (cards.length) return { kind: 'card', defId: cards[0] };
  return { kind: 'maxhp' };
}
