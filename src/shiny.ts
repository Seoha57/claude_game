// 반짝이 카드 (2026-12-21) — 카드 보상에 드물게 금박 테두리에 빛이 흐르는 카드가 나온다. 성능은 같다(순수 꾸미기).
// 덱에 넣으면 도감 "반짝이 모음"에 남는다(codex.ts recordShiny). 승률과 상관없어 시뮬은 모른다.
import { makeRng } from './rng';
import type { RunState } from './types';

/** 보상 카드 한 장이 반짝이일 확률. 3장 × 3% → 보상 화면 9곳에 1곳쯤, 런마다 한두 번 본다 */
export const SHINY_CHANCE = 0.03;

/** 보상 화면의 카드 n장 중 어느 것이 반짝이인가. 같은 런·같은 칸·같은 리롤 횟수면 늘 같다 (다시 열어도 그대로) */
export function rollShinySlots(run: RunState, n: number, reroll = 0): boolean[] {
  const rng = makeRng(run.seed * 613 + run.chapter * 100003 + (run.floor + 1) * 29 + reroll * 7919);
  return Array.from({ length: n }, () => rng() < SHINY_CHANCE);
}
