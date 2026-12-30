// 런 전체 시뮬레이터 — 맵을 실제로 걸어간다.
//
// simulator.ts는 전투만 본다 (시작 덱 고정, 중간 회복 없음). 그래서 승률이 전
// 캐릭터 0으로 깔려 "몇 전투까지 버텼나"로 간접 측정할 수밖에 없었다.
// 여기서는 run/rules.ts의 진짜 규칙으로 보상·모닥불·상점·유물·포션 드랍까지
// 태워서 챕터 3 보스까지 간다. 즉 이 파일이 내는 승률이 실제 플레이에 가깝다.
//
// 사람보다 못 두는 것: 선택지 하나하나의 판단(아래 정책 함수들). 모든 캐릭터에
// 같은 기준을 쓰므로 직업 간 비교와 변경 전후 비교에는 쓸 만하다.

import { REGION_IDS, regionChoiceFor, type RegionId } from '../run/regions';
import { startNewRun, getRun, makeCard, startNextChapter, canAddCard, enterEndless, startTowerRun } from '../state';
import { TOWER_FLOORS } from '../tower';
import { towerHasBranch } from '../tower-floors';
import type { SavedDeck } from '../tower';
import { ensureGoal, goalOnEnter, goalOnRest, goalOnEliteWin, goalOnBossWin } from '../run/chapter-goals';
import { ACHIEVEMENTS } from '../achievements';
import { CARD_DEFS, canUpgrade, getEffectiveDef } from '../content/cards';
import { startNode, nextNodes } from '../map/map';
import {
  encounterFor, combatSeedFor, rollReward, restHealAmount,
  buildShopItems, rerollShopCards, type ShopItem, applyVictoryRewards, chapterClearHeal, bossRelicChoices,
  applyBossRelicOnPickup, eventFor, canPickEventChoice, applyEventEffects, closeThreadFor, isEventChoiceVisible,
  neowChoices, applyNeowBlessing,
  isEndlessRestWave, applyEndlessRest, endlessEncounterIds, endlessCombatSeed, towerEncounterIds, afterWaveCleared, hasWaveReward, chooseTowerPath,
  applyEndlessScaling, hasEndlessReward, endlessRewardChoices, applyEndlessReward,
  calcEndlessScore, addMerchantCurse, canTransform, transformChoices, applyTransform,
  applyNodeMods, openVault, vaultCost, goblinLoot,
} from '../run/rules';
import type { EndlessRewardId } from '../run/rules';
import type { EventChoice, EventEffect } from '../content/events';
import { isRevealCondition, EVENT_DEFS } from '../content/events';
import { simulateCombat, hpLossOf, blunder, anyOf } from './simulator';
import { canSeal, type SealId } from '../content/seals';
import { hireCompanion, type CompanionId } from '../content/companions';
import type { CardDef, CardInstance, CharacterClass, CombatState, MapNode, RunState } from '../types';

/** 몇 챕터까지 도나 — 3이면 본편, 4면 진엔딩 챕터까지(열쇠 없이 늘 들어간다, tools/level-sim.ts CH4=1) */
export const SIM_CHAPTERS = { last: 3 };
const RARITY_RANK: Record<string, number> = { common: 1, uncommon: 2, rare: 3 };

export interface RunOutcome {
  result: 'won' | 'lost' | 'timeout';
  /** 쓰러진 챕터 (이겼으면 SIM_CHAPTERS.last) */
  chapter: number;
  /** 밟은 노드 수 — 같은 패배라도 얼마나 갔는지 */
  nodesCleared: number;
  /** 마지막으로 싸운 적 */
  killedBy: string[];
  hpLeftPct: number;
  deckSize: number;
  relics: number;
  gold: number;
}

// ── 선택 정책 ──
// 사람만큼 잘 두지는 않지만 모든 캐릭터에 같은 기준을 쓰므로 비교에는 쓸 만하다.

/** 특수 칸 봇 (2026-12-18): 강한 엘리트는 HP가 strongMinHp 넘으면 노리고, 잠긴 상자는 연 뒤 HP가 vaultMinHp 이상이면 연다.
 *  on=false면 특수 칸이 없는 것처럼(강한 엘리트도 보통으로 싸우고 상자는 안 연다) — 전후 비교용. */
export const SIM_MAP_NODES = { on: true, strong: true, vault: true, strongMinHp: 0.85, vaultMinHp: 0.5 };

/** 다음에 밟을 노드. HP가 아쉬우면 모닥불, 넉넉하면 엘리트(유물)를 노린다. */
function chooseNode(run: RunState, options: MapNode[]): MapNode {
  if (blunder()) return anyOf(options);
  const hpPct = run.player.hp / run.player.maxHp;
  const weight = (n: MapNode): number => {
    switch (n.kind) {
      case 'rest':   return hpPct < 0.6 ? 100 : 20;
      // 강한 엘리트(유물 둘)는 HP가 넉넉할 때만 (SIM_MAP_NODES — 끄면 보통 엘리트처럼 본다)
      case 'elite':  return n.mod === 'strong' && SIM_MAP_NODES.on && SIM_MAP_NODES.strong ? (hpPct > SIM_MAP_NODES.strongMinHp ? 75 : 2) : hpPct > 0.75 ? 70 : 5;
      case 'shop':   return run.player.gold >= 150 ? 60 : 25;
      case 'reward': return 55;
      case 'combat': return 40;
      case 'event':  return 30;
      default:       return 10;
    }
  };
  return options.reduce((a, b) => (weight(a) >= weight(b) ? a : b));
}

// HP를 잃을 때 이득을 주는 파워 (혈술사) — 이게 덱에 있으면 HP를 잃는 카드를 미루지 않는다
const HP_LOSS_PAYOFF = new Set(['v_blood_rage', 'v_blood_shield', 'v_hemomancer']);

/** 보상 카드 3장 중 하나. 등급이 높고 싼 쪽. HP를 잃는 카드(3 이상)는 한 등급 낮게 본다(2026-12-11 — 예전엔
 *  등급만 봐서 HP를 깎는 레어를 늘 집었다). 덱에 HP 손실 보상 파워가 있으면 그대로. */
function chooseCard(run: RunState, choices: string[]): string | null {
  const usable = choices
    .map((id) => CARD_DEFS[id])
    .filter((def) => def && canAddCard(run.player.deck, def.id));
  if (usable.length === 0) return null;
  if (blunder()) return anyOf(usable).id;
  const payoff = run.player.deck.some((c) => HP_LOSS_PAYOFF.has(c.defId));
  const rank = (d: CardDef) => (RARITY_RANK[d.rarity] ?? 0) - (!payoff && hpLossOf(d) >= 3 ? 1 : 0);
  return usable.reduce((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra > rb ? a : b;
    return a.cost <= b.cost ? a : b;
  }).id;
}

/** 강화할 카드 — 아직 안 올린 것 중 비싼 쪽(대개 더 세다). */
function chooseUpgrade(deck: CardInstance[]): CardInstance | null {
  const up = deck.filter((c) => canUpgrade(c));
  if (up.length === 0) return null;
  if (blunder()) return anyOf(up);
  return up.reduce((a, b) => {
    const la = a.upgraded ?? 0;
    const lb = b.upgraded ?? 0;
    if (la !== lb) return la < lb ? a : b;
    return (CARD_DEFS[a.defId]?.cost ?? 0) >= (CARD_DEFS[b.defId]?.cost ?? 0) ? a : b;
  });
}

// ── 노드 처리 ──

function doRest(run: RunState): void {
  const heal = restHealAmount(run);
  // 반피 밑이면 회복, 아니면 강화 — 강화가 장기적으로 더 이득이다.
  if (blunder() ? anyOf([true, false]) : run.player.hp / run.player.maxHp < 0.6) {
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
    goalOnRest(run);
    return;
  }
  const card = chooseUpgrade(run.player.deck);
  if (card) card.upgraded = (card.upgraded ?? 0) + 1;
  else { run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal); goalOnRest(run); }
}

function takeReward(run: RunState, isElite: boolean, strong = false, affix = false): void {
  const reward = rollReward(run, isElite, strong, affix);
  run.player.gold += reward.gold;
  const cardId = chooseCard(run, reward.cardChoices);
  if (cardId) run.player.deck.push(makeCard(cardId));
  if (reward.relicId && !run.player.relics.includes(reward.relicId)) {
    run.player.relics.push(reward.relicId);
  }
  if (reward.relicId2 && !run.player.relics.includes(reward.relicId2)) run.player.relics.push(reward.relicId2);
}

/** 시뮬 손잡이: 새 상점 물건(인장·카드 바꾸기·저주 상인)을 봇이 쓰나 — 끄면 안 산다 */
/** 앱의 광고 보상을 봇이 늘 쓴다고 치고 재는 손잡이 (tools/level-sim.ts AD_REVIVE·AD_SHOP). 기본은 끔 = 웹과 같은 런 */
/** 두 번째 시작으로 잰다 (content/alt-starts.ts) */
export const SIM_START = { alt: false };
/** 2챕터 갈림길 — 'off'면 예전 표, 지역 이름이면 늘 그쪽, 없으면 시드마다 번갈아 */
export const SIM_REGION: { pick?: 'off' | RegionId } = {};
export const SIM_ADS = { revive: false, shop: false };
export const SIM_SHOP = { seal: true, transform: true, cursed: true, companion: true };

const CURSE_IDS = ['wound', 'decay', 'parasite', 'doubt'];

/** 인장 새길 카드 — 기본 카드가 아닌 것 중 등급 높고 비싼 쪽 */
function chooseSealTarget(run: RunState, seal: SealId): CardInstance | null {
  const ok = run.player.deck.filter((c) => canSeal(c, seal, getEffectiveDef(c)));
  if (ok.length === 0) return null;
  const rank = (c: CardInstance) => (RARITY_RANK[CARD_DEFS[c.defId]?.rarity ?? ''] ?? 0) * 10 + (CARD_DEFS[c.defId]?.cost ?? 0);
  return ok.reduce((a, b) => (rank(a) >= rank(b) ? a : b));
}

function doShop(run: RunState): void {
  // 유물 > 카드 > 저주 제거 > 인장 > 카드 바꾸기 > 물약 순으로, 돈 되는 만큼 산다.
  const items = buildShopItems(run);
  if (SIM_ADS.shop) {
    // 새로 뽑은 쪽에 더 좋은 카드가 있을 때만 바꾼다 — 미리 보고 고르는 셈이라 실제보다 후한 상한이다
    const next = items.map((i) => ({ ...i }));
    if (rerollShopCards(run, next)) {
      const ids = (l: ShopItem[]) => l.filter((i) => i.kind === 'card' && i.id).map((i) => i.id!);
      const best = chooseCard(run, [...ids(items), ...ids(next)]);
      if (best && ids(next).includes(best)) items.splice(0, items.length, ...next);
    }
  }
  const order = { relic: 0, card: 1, removal: 2, seal: 3, companion: 4, transform: 5, potion: 6 } as const;
  // 저주 상인에게서는 하나만 산다 (유물 먼저) — 다 사면 저주 넷이라 사람은 그렇게 안 산다
  let cursedBought = 0;
  for (const item of items.slice().sort((a, b) => order[a.kind] - order[b.kind])) {
    if (run.player.gold < item.price) continue;
    if (blunder()) continue; // 초보는 살 수 있는 것도 지나친다
    if (item.curse && (!SIM_SHOP.cursed || cursedBought >= 1)) continue;
    if (item.curse) cursedBought++;
    if (item.kind === 'relic' && item.id) {
      if (run.player.relics.includes(item.id)) continue;
      run.player.gold -= item.price;
      run.player.relics.push(item.id);
      if (item.curse) addMerchantCurse(run);
    } else if (item.kind === 'card' && item.id) {
      if (!canAddCard(run.player.deck, item.id)) continue;
      run.player.gold -= item.price;
      run.player.deck.push(makeCard(item.id));
      if (item.curse) addMerchantCurse(run);
    } else if (item.kind === 'removal') {
      const idx = run.player.deck.findIndex((c) => CURSE_IDS.includes(c.defId));
      if (idx < 0) continue;
      run.player.gold -= item.price;
      run.player.deck.splice(idx, 1);
    } else if (item.kind === 'seal' && item.id) {
      if (!SIM_SHOP.seal) continue;
      const card = chooseSealTarget(run, item.id as SealId);
      if (!card) continue;
      run.player.gold -= item.price;
      card.seal = item.id as SealId;
    } else if (item.kind === 'transform') {
      if (!SIM_SHOP.transform) continue;
      const starter = run.player.deck.find((c) => CARD_DEFS[c.defId]?.rarity === 'starter' && canTransform(run, c)
        && run.player.deck.filter((d) => d.defId === c.defId).length >= 2);
      if (!starter) continue;
      const to = chooseCard(run, transformChoices(run, starter));
      if (!to) continue;
      run.player.gold -= item.price;
      applyTransform(run, starter.uid, to);
    } else if (item.kind === 'companion' && item.id) {
      if (!SIM_SHOP.companion || run.companion?.left) continue;
      run.player.gold -= item.price;
      hireCompanion(run, item.id as CompanionId);
    } else if (item.kind === 'potion' && item.id) {
      if (run.player.potions.length >= 3) continue;
      run.player.gold -= item.price;
      run.player.potions.push(item.id);
    }
  }
}

/** 챕터 클리어 — 25% 회복 + 보스 유물 1개. 런 전체에서 가장 큰 파워 스파이크다. */
function clearChapter(run: RunState, cleared: number): void {
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + chapterClearHeal(run));
  const choices = bossRelicChoices(run, cleared);
  if (choices.length === 0) return;
  // 집는 순간 손해 보는 것(저주·최대HP 감소)은 피하고, 아니면 첫 번째
  const safe = choices.find((r) => r.id !== 'doom_ring' && r.id !== 'energy_core') ?? choices[0];
  run.player.relics.push(safe.id);
  applyBossRelicOnPickup(run, safe.id, () => run.player.deck.push(makeCard('wound')));
}

/** 한 런을 끝까지 돌린다. 챕터 3 보스를 잡으면 'won'. */
// ── 네오의 축복 ──

// 축복은 네 개 중 하나를 고른다. 사람은 덱을 보고 고르지만, 여기서는 고정 선호를
// 쓴다 — 모든 직업에 같은 기준이라 비교에는 영향이 없다.
// (에너지 +1이 압도적이고, 그 다음이 보스 유물이다.)
const NEOW_PREFERENCE = ['energy_blessing', 'dark_pact', 'relic_blessing',
  'health_blessing', 'upgrade_blessing', 'potion_blessing', 'wealth_blessing'];

function takeNeowBlessing(run: RunState): void {
  const choices = neowChoices(run);
  const best = blunder() ? anyOf(choices) : choices.reduce((a, b) =>
    (NEOW_PREFERENCE.indexOf(a.id) <= NEOW_PREFERENCE.indexOf(b.id) ? a : b));
  applyNeowBlessing(run, best);
}

// ── 이벤트 ──

/**
 * 선택지 하나의 값어치. HP는 비율로 본다 — 62짜리 정령술사와 80짜리 격투가에게
 * "HP -8"의 무게가 다르다. 소지금은 쓸 데가 상점뿐이라 싸게 친다.
 */
function scoreEventEffect(run: RunState, e: EventEffect): number {
  const maxHp = run.player.maxHp;
  switch (e.kind) {
    case 'heal':             return Math.min(e.amount, maxHp - run.player.hp) * (100 / maxHp);
    case 'lose_hp':          return -e.amount * (100 / maxHp) * (run.player.hp <= e.amount + 10 ? 6 : 2);
    case 'max_hp':           return e.amount * (150 / maxHp);
    case 'gold':             return e.amount * 0.08;
    case 'lose_gold':        return run.player.gold < e.amount ? -100 : -e.amount * 0.08;
    case 'lose_all_gold':    return -run.player.gold * 0.08;
    case 'add_random_relic': return 25;
    case 'add_synergy_relic': return 30; // 시너지까지 붙으면 무작위 유물보다 낫다
    case 'add_card':         return e.rarity === 'rare' ? 14 : e.rarity === 'uncommon' ? 9 : 5;
    case 'add_blessing':     return e.count * 8;
    case 'upgrade_random':   return e.count * 7;
    case 'add_potion':       return run.player.potions.length < 3 ? 4 : 0;
    case 'add_curse':        return -e.count * 12;
    case 'remove_curse':     return Math.min(e.count, run.player.deck.filter((c) => ['wound', 'decay', 'parasite', 'doubt'].includes(c.defId)).length) * 12;
    case 'remove_starter':   return e.count * 8;
    case 'lose_potion':      return -e.count * 4;
    case 'upgrade_type':     return e.count * 7;
    case 'seal_random':      return 8;
    case 'hire':             return SIM_SHOP.companion ? 10 : -100;
    case 'transform_starter': return e.count * 5;
    // 이어지는 이야기: 뒷이벤트에서 가장 나은 선택지의 값을 조금 깎아 (나중이라 못 볼 수도 있다)
    case 'start_thread': {
      const follow = EVENT_DEFS.find((ev) => ev.thread === e.thread);
      if (!follow) return 0;
      return 0.8 * Math.max(...follow.choices.filter((c) => canPickEventChoice(run, c) || c.condition?.kind === 'min_gold').map((c) => c.effects.reduce((sum, x) => sum + scoreEventEffect(run, x), 0)));
    }
    default:                 return 0;
  }
}

function scoreEventChoice(run: RunState, choice: EventChoice): number {
  return choice.effects.reduce((sum, e) => sum + scoreEventEffect(run, e), 0);
}

/** 이벤트 노드 — 점수가 가장 높은 선택지를 고른다. 전부 손해면 그냥 지나간다. */
/** 시뮬 손잡이: 덱·유물에 반응하는 이벤트 선택지(2026-12-18)를 끄면 예전처럼 */
export const SIM_EVENTS = { reveal: true, threads: true };

function doEvent(run: RunState): void {
  const ev = eventFor(run);
  const pickable = ev.choices.filter((c) => canPickEventChoice(run, c) && isEventChoiceVisible(run, c)
    && (SIM_EVENTS.reveal || !isRevealCondition(c.condition))
    && (SIM_EVENTS.threads || !c.effects.some((e) => e.kind === 'start_thread')));
  if (pickable.length === 0) return;
  const careless = blunder();
  const best = careless ? anyOf(pickable) : pickable.reduce((a, b) => (scoreEventChoice(run, a) >= scoreEventChoice(run, b) ? a : b));
  // 이어지는 이야기의 뒷이벤트는 지나칠 수 없다 (빚쟁이) — 화면처럼 하나를 꼭 고른다
  if (!ev.thread && !careless && scoreEventChoice(run, best) <= 0) return;
  applyEventEffects(run, best.effects);
  closeThreadFor(run, ev);
}

/** 힘 재기용(tools/power-sim.ts): 런 시작에 카드·유물을 더 쥐여 준다. */
export interface RunExtras { cards?: string[]; relics?: string[] }

/** 시뮬 도구가 엿볼 곳 — tools/boss-sim.ts가 보스·엘리트를 몇 번 만났는지 센다. 게임은 안 쓴다. */
export const RUN_SIM_HOOKS: { onFight?: (enemyIds: string[], kind: MapNode['kind']) => void } = {};

export function simulateRun(cls: CharacterClass, seed: number, ascension = 0, extras?: RunExtras): RunOutcome {
  startNewRun(seed, ascension, cls, { start: SIM_START.alt ? 'alt' : undefined });
  const run = getRun();
  takeNeowBlessing(run);
  for (const id of extras?.cards ?? []) run.player.deck.push(makeCard(id));
  for (const id of extras?.relics ?? []) {
    if (run.player.relics.includes(id)) continue;
    run.player.relics.push(id);
    applyBossRelicOnPickup(run, id, () => run.player.deck.push(makeCard('wound')));
  }
  let nodesCleared = 0;
  let killedBy: string[] = [];

  const outcome = (result: RunOutcome['result']): RunOutcome => ({
    result,
    chapter: run.chapter,
    nodesCleared,
    killedBy,
    hpLeftPct: Math.max(0, run.player.hp) / run.player.maxHp,
    deckSize: run.player.deck.length,
    relics: run.player.relics.length,
    gold: run.player.gold,
  });

  for (let chapter = 1; chapter <= SIM_CHAPTERS.last; chapter++) {
    let node = startNode(run.map);
    run.currentNodeId = node.id;
    ensureGoal(run);

    // 맵은 13층짜리라 넉넉히 잡아도 이 안에서 끝난다
    for (let step = 0; step < 40; step++) {
      const options = nextNodes(run.map, node);
      if (options.length === 0) break;

      node = chooseNode(run, options);
      node.visited = true;
      run.currentNodeId = node.id;
      run.floor = node.y;
      nodesCleared++;

      if (node.kind === 'combat' || node.kind === 'elite' || node.kind === 'boss') {
        const enemyIds = encounterFor(run, node);
        run.combatEnemyDefIds = enemyIds.slice();
        killedBy = enemyIds;
        RUN_SIM_HOOKS.onFight?.(enemyIds, node.kind);
        const fightNode = node;
        // 강한 엘리트는 SIM_MAP_NODES로, 변종은 지도를 만들 때(map.ts MAP_AFFIX) 끈다
        const modNode: MapNode = SIM_MAP_NODES.on && SIM_MAP_NODES.strong ? fightNode : { ...fightNode, mod: undefined };
        let fightState: CombatState | null = null;
        let result = simulateCombat(run.player, enemyIds, combatSeedFor(run, node), (cs) => { applyNodeMods(modNode, cs, run.chapter); fightState = cs; });
        if (result === 'lost' && SIM_ADS.revive && !run.revived) {
          run.revived = true;
          run.player.hp = Math.ceil(run.player.maxHp / 2);
          result = simulateCombat(run.player, enemyIds, combatSeedFor(run, node), (cs) => { applyNodeMods(modNode, cs, run.chapter); fightState = cs; });
        }
        if (result !== 'won') return outcome(result === 'lost' ? 'lost' : 'timeout');
        if (fightState) goblinLoot(run, fightState);
        if (node.kind === 'elite') goalOnEliteWin(run);
        if (node.kind === 'boss') goalOnBossWin(run);
        applyVictoryRewards(run, node);
        takeReward(run, node.kind === 'elite', SIM_MAP_NODES.on && SIM_MAP_NODES.strong && node.mod === 'strong', !!node.affix);
      } else if (node.kind === 'rest') {
        doRest(run);
      } else if (node.kind === 'reward') {
        takeReward(run, false);
        if (SIM_MAP_NODES.on && SIM_MAP_NODES.vault && node.mod === 'vault' && run.player.hp - vaultCost(run) >= run.player.maxHp * SIM_MAP_NODES.vaultMinHp) openVault(run);
      } else if (node.kind === 'shop') {
        goalOnEnter(run, 'shop');
        doShop(run);
      } else if (node.kind === 'event') {
        goalOnEnter(run, 'event');
        doEvent(run);
      }

      if (node.kind === 'boss') break;
    }

    if (chapter < SIM_CHAPTERS.last) {
      clearChapter(run, chapter);
      // 갈림길은 시드로 반반 — 봇은 보스를 보고 고르지 않으므로 두 지역의 평균이 나온다
      const region = regionChoiceFor(run) && SIM_REGION.pick !== 'off'
        ? SIM_REGION.pick ?? REGION_IDS[Math.floor(seed / 7) % 2] : undefined;
      startNextChapter(region);
    }
  }

  return outcome('won');
}

export interface RunReport {
  cls: CharacterClass;
  runs: number;
  ascension: number;
  winRate: number;
  /** 진 런이 평균 몇 번째 챕터에서 끝났나 */
  avgChapter: number;
  avgNodes: number;
  /** 이긴 런 기준 — 끝났을 때 남은 HP 비율 */
  avgHpLeftPct: number;
  avgDeckSize: number;
  avgRelics: number;
  timeouts: number;
  /** 가장 자주 런을 끝낸 적 */
  topKiller: string;
  /** 챕터 1을 넘긴 비율 — 고단계에서는 여기서 승부가 갈린다 */
  clearedCh1: number;
}

/**
 * 측정을 시작하기 전에 해금 상태를 똑같이 맞춘다.
 *
 * 카드·유물 풀은 누적 승수와 업적에 따라 열린다 (unlocks.ts). 그런데 전투 중에
 * checkRitual·checkBurnKill이 업적을 저장해서, 앞 캐릭터를 많이 돌릴수록 뒤
 * 캐릭터의 풀이 커졌다 — 열 직업을 한 번에 돌리면 갬블러가 40.3%, 혼자 돌리면
 * 43.2%로 나왔다. 전부 열어두고 재면 순서에 흔들리지 않는다.
 *
 * 2026-11-11: 도감도 같이 고정해야 했다. startNewRun의 도감 보상은 발견 수가
 * 31/62/93을 넘으면 골드 +30, 최대 HP +5, **최대 에너지 +1**을 준다. 도감은
 * 런 중에 쌓이고 여기서 지워지지 않아서, 먼저 잰 직업은 3에너지로 돌고 나중에
 * 잰 직업은 4에너지로 돌았다 — 혈술사 A0이 혼자 재면 50.3%, 아홉 직업 뒤에
 * 재면 53.1%였다. 직업 간 비교를 통째로 망치는 2.8%p다.
 */
function unlockEverythingForSim(): void {
  try {
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalRuns: 99, totalWins: 99, totalTrueWins: 9, totalLosses: 0 }));
    localStorage.setItem('dod_achievements', JSON.stringify({
      version: 1, unlocked: ACHIEVEMENTS.map((a) => a.id), perCharClear: {}, perCharTrue: {},
    }));
    // 빈 도감으로 고정한다. 도감을 전부 채우면 4에너지가 되고 A0 승률이 52%에서
    // 80%로 뛴다 — 밸런스를 잰 적 없는 상태다. 지금까지의 모든 측정은 맨 처음
    // 잰 직업(= 빈 도감) 기준이었으니 비교 가능성도 이쪽이 유지된다.
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: [], relics: [], enemies: {} }));
  } catch { /* 저장소가 없는 환경이면 기본 해금 상태로 잰다 */ }
}

/** seedBase를 바꾸면 처음 보는 시드로 잰다 — 맞춘 시드로 검증하면 결과가 부풀려진다. */
export function reportRuns(cls: CharacterClass, runs: number, ascension = 0, seedBase = 1000, extras?: RunExtras): RunReport {
  unlockEverythingForSim();
  let wins = 0, timeouts = 0, pastCh1 = 0;
  let chapterSum = 0, nodeSum = 0, hpSum = 0, deckSum = 0, relicSum = 0;
  const killers = new Map<string, number>();

  for (let i = 0; i < runs; i++) {
    const o = simulateRun(cls, seedBase + i * 7919, ascension, extras);
    if (o.result === 'won') { wins++; hpSum += o.hpLeftPct; }
    else {
      if (o.result === 'timeout') timeouts++;
      const key = o.killedBy.join('+') || '?';
      killers.set(key, (killers.get(key) ?? 0) + 1);
    }
    if (o.chapter > 1 || o.result === 'won') pastCh1++;
    chapterSum += o.chapter;
    nodeSum += o.nodesCleared;
    deckSum += o.deckSize;
    relicSum += o.relics;
  }

  const top = [...killers.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    cls,
    runs,
    ascension,
    winRate: wins / runs,
    avgChapter: chapterSum / runs,
    avgNodes: nodeSum / runs,
    avgHpLeftPct: wins > 0 ? hpSum / wins : 0,
    avgDeckSize: deckSum / runs,
    avgRelics: relicSum / runs,
    timeouts,
    topKiller: top ? `${top[0]} (${top[1]})` : '-',
    clearedCh1: pastCh1 / runs,
  };
}

// ── 무한 던전 ──
// 무한 던전은 게임을 깬 덱으로 이어서 도전하는 모드다. 그래서 여기서는 이긴
// 런을 그대로 이어 태운다 — 덱을 따로 지어내지 않는다.

export interface EndlessOutcome {
  /** 쓰러지기 전까지 넘긴 웨이브 */
  wavesCleared: number;
  score: number;
}

/** 다친 만큼 회복을 먼저 집고, 아니면 영구 성장을 집는다.
 *  2026-12-01 새 성장 길: 힘 다음에 (중독·화상 카드 3장 이상이면 독술,) 단련, 판금. */
const ENDLESS_REWARD_PREFERENCE: EndlessRewardId[] = ['str', 'temper', 'plating', 'upgrade', 'dex', 'maxhp', 'potion', 'heal'];

function dotCardCount(run: RunState): number {
  return run.player.deck.filter((c) => getEffectiveDef(c).effects.some((e) =>
    (e.kind === 'apply_enemy' || e.kind === 'apply_all') && (e.status === 'poison' || e.status === 'burn'))).length;
}

export function takeEndlessReward(run: RunState): void {
  const choices = endlessRewardChoices(run);
  const hurt = run.player.hp / run.player.maxHp < 0.55;
  if (hurt && choices.includes('heal')) {
    applyEndlessReward(run, 'heal');
    return;
  }
  if (choices.includes('venom') && !choices.includes('str') && dotCardCount(run) >= 3) {
    applyEndlessReward(run, 'venom');
    return;
  }
  for (const id of ENDLESS_REWARD_PREFERENCE) {
    if (choices.includes(id)) {
      applyEndlessReward(run, id);
      return;
    }
  }
}

export function simulateEndless(run: RunState, maxWaves = 60): EndlessOutcome {
  enterEndless(run);
  const endless = run.endless!;

  while (endless.wave < maxWaves) {
    endless.wave += 1;
    const wave = endless.wave;

    if (isEndlessRestWave(wave)) {
      applyEndlessRest(run);
      continue;
    }

    const enemyIds = endlessEncounterIds(run, wave);
    run.combatEnemyDefIds = enemyIds.slice();
    const result = simulateCombat(
      run.player, enemyIds, endlessCombatSeed(run, wave),
      (cs) => applyEndlessScaling(run, cs, wave),
    );
    if (result !== 'won') {
      endless.wave = wave - 1;
      break;
    }

    applyVictoryRewards(run, null);
    if (hasEndlessReward(wave)) takeEndlessReward(run);
  }

  return { wavesCleared: endless.wave, score: calcEndlessScore(run) };
}

/**
 * 시련의 탑 한 판 (src/tower.ts, tower-floors.ts) — 저장한 덱으로 level단계 15층. 층 규칙은 전투가 읽고,
 * startTowerRun이 난이도와 직업 입장 보정을 건다. 깬 층 수(15면 클리어)를 돌려준다.
 */
/** 봇의 탑 갈림길 — HP가 최대의 riskyMinHp 이상이면 험한 길 (tools/tower-sim.ts가 RISKY_HP로 덮어쓴다) */
export const SIM_TOWER_PATH = { riskyMinHp: 0.6 };
/** 잰 값 — 15층 들어갈 때 HP 비율 합·횟수, 험한 길·갈림길 수 (tools/tower-sim.ts가 읽는다) */
export const SIM_TOWER_STATS = { lastHpSum: 0, lastN: 0, risky: 0, forks: 0 };

export function simulateTower(deck: SavedDeck, level: number, seed: number): number {
  startTowerRun(deck, level, seed);
  const run = getRun();
  const endless = run.endless!;
  while (endless.wave < TOWER_FLOORS) {
    const wave = ++endless.wave;
    if (towerHasBranch(wave)) {
      const risky = run.player.hp >= run.player.maxHp * SIM_TOWER_PATH.riskyMinHp;
      chooseTowerPath(run, wave, risky);
      SIM_TOWER_STATS.forks++;
      if (risky) SIM_TOWER_STATS.risky++;
    }
    if (wave === TOWER_FLOORS) { SIM_TOWER_STATS.lastHpSum += run.player.hp / run.player.maxHp; SIM_TOWER_STATS.lastN++; }
    const enemyIds = towerEncounterIds(run, wave);
    run.combatEnemyDefIds = enemyIds.slice();
    const result = simulateCombat(run.player, enemyIds, endlessCombatSeed(run, wave), (cs) => applyEndlessScaling(run, cs, wave));
    if (result !== 'won') return wave - 1;
    applyVictoryRewards(run, null);
    afterWaveCleared(run);
    if (hasWaveReward(run, wave)) takeEndlessReward(run);
  }
  return TOWER_FLOORS;
}

export const ENDLESS_MILESTONES = [5, 10, 15, 20, 25, 30];

export interface EndlessReport {
  cls: CharacterClass;
  /** 돌린 런 수 — 이 중 이긴 런만 무한 던전으로 이어진다 */
  runs: number;
  wins: number;
  avgWave: number;
  medianWave: number;
  maxWave: number;
  avgScore: number;
  /** 웨이브별 도달률 (이긴 런 기준) */
  reach: number[];
}

/** seedBase를 바꾸면 처음 보는 시드로 잰다 (손잡이를 맞춘 시드로 검증하지 않는다). */
export function reportEndless(cls: CharacterClass, runs: number, ascension = 0, seedBase = 13): EndlessReport {
  unlockEverythingForSim();
  const waves: number[] = [];
  let scoreSum = 0;

  for (let i = 0; i < runs; i++) {
    if (simulateRun(cls, i * 7919 + seedBase, ascension).result !== 'won') continue;
    const out = simulateEndless(getRun());
    waves.push(out.wavesCleared);
    scoreSum += out.score;
  }

  const sorted = waves.slice().sort((a, b) => a - b);
  const n = sorted.length;
  return {
    cls,
    runs,
    wins: n,
    avgWave: n > 0 ? waves.reduce((s, w) => s + w, 0) / n : 0,
    medianWave: n > 0 ? sorted[Math.floor(n / 2)] : 0,
    maxWave: n > 0 ? sorted[n - 1] : 0,
    avgScore: n > 0 ? scoreSum / n : 0,
    reach: ENDLESS_MILESTONES.map((m) => (n > 0 ? waves.filter((w) => w >= m).length / n : 0)),
  };
}
