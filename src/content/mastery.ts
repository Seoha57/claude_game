// 카드 숙련 (2026-12-24) — 런 안에서 한 카드를 여러 번 내면 그 카드가 자란다. 자주 쓰는 카드가 그 런의 주력이 된다.
//
// CardInstance.plays에 낸 횟수를 센다(effects.ts playCard, 덱에 있는 카드만). MASTERY_TUNING.plays번을 넘기면
// 숙련 — getEffectiveDef(content/cards.ts)가 첫 데미지·방어도에 bonus를 더한다(인장처럼 덧씌우기).
// 기본 카드(타격·수비)는 숙련되지 않는다: 덱을 깎는 것이 손해가 되지 않게, 고른 카드가 자라게.
// 데미지·방어도가 없는 카드(드로우·파워 등)도 숙련되지 않는다. 강화·인장과 겹친다.
// 갬블러 주사위 카드는 눈마다 +diceBonus(평균 눈 3.5), 흡혈 카드는 데미지처럼.
// 숫자를 맞춘 기록은 tools/level-sim.ts 머리 주석. 시뮬 손잡이 MASTERY=off.
import { tDesc } from '../i18n-desc';
import type { CardDef, CardInstance } from '../types';

export const MASTERY_TUNING = {
  on: true,
  /** 숙련까지 낸 횟수 (런 전체) */
  plays: 14,
  /** 첫 데미지·방어도에 더하는 값. 여러 대 치는 카드는 한 대마다 multiBonus */
  bonus: 2,
  blockBonus: 2,
  multiBonus: 1,
  /** 주사위 카드(갬블러)는 눈마다 — 평균 눈 3.5라 +1이면 데미지 +3.5쯤 */
  diceBonus: 1,
};

const NO_MASTERY = new Set<string>(['starter']);

const MASTERY_KINDS = new Set(['damage', 'damage_all', 'block', 'lifesteal', 'damage_dice', 'damage_all_dice', 'block_dice']);
const isDice = (kind: string) => kind.endsWith('_dice');

/** 숙련이 붙는 효과의 자리 — 첫 데미지·전체 데미지·방어도·흡혈, 주사위 데미지·방어도 */
function masteryIndex(def: CardDef): number {
  return def.effects.findIndex((e) => MASTERY_KINDS.has(e.kind));
}

/** 이 카드가 숙련될 수 있나 */
export function canMaster(def: CardDef): boolean {
  return MASTERY_TUNING.on && !NO_MASTERY.has(def.rarity) && def.cost >= 0 && masteryIndex(def) >= 0;
}

export function isMastered(card: Pick<CardInstance, 'plays'>): boolean {
  return MASTERY_TUNING.on && (card.plays ?? 0) >= MASTERY_TUNING.plays;
}

/** 숙련 문장 (화면 언어) — 설명 끝에 붙는다. 짧게: "★ 숙련: 데미지 +2"였는데 휴대폰 카드에서 한 줄을 더 먹어 예상 데미지가
 *  카드 밖으로 밀렸다(2026-12-28). 숙련이라는 말은 모서리 ★ 배지의 설명이 한다. */
function masteryLine(kind: string, n: number): string {
  const block = kind === 'block' || kind === 'block_dice';
  if (isDice(kind)) return block ? tDesc(`★ 눈마다 방어도 +${n}.`) : tDesc(`★ 눈마다 데미지 +${n}.`);
  return block ? tDesc(`★ 방어도 +${n}.`) : tDesc(`★ 데미지 +${n}.`);
}

/** getEffectiveDef 끝에서 — 숙련이면 첫 데미지·방어도를 키우고 설명에 한 줄 */
export function applyMastery(def: CardDef, card: Pick<CardInstance, 'plays'>): CardDef {
  if (!isMastered(card) || !canMaster(def)) return def;
  const i = masteryIndex(def);
  const e = def.effects[i] as { kind: string; amount?: number; base?: number; times?: number };
  const effects = def.effects.slice();
  let n: number;
  if (isDice(e.kind)) {
    n = MASTERY_TUNING.diceBonus;
    effects[i] = { ...e, base: (e.base ?? 0) + n } as CardDef['effects'][number];
  } else {
    n = (e.times ?? 1) > 1 ? MASTERY_TUNING.multiBonus : e.kind === 'block' ? MASTERY_TUNING.blockBonus : MASTERY_TUNING.bonus;
    effects[i] = { ...e, amount: (e.amount ?? 0) + n } as CardDef['effects'][number];
  }
  return { ...def, effects, description: `${def.description} ${masteryLine(e.kind, n)}` };
}

/** 카드를 낸 뒤 (effects.ts playCard) — 덱 카드의 횟수를 센다. 방금 숙련됐으면 true */
export function countPlay(card: CardInstance, def: CardDef): boolean {
  if (!MASTERY_TUNING.on || !canMaster(def)) return false;
  const before = card.plays ?? 0;
  card.plays = before + 1;
  return before < MASTERY_TUNING.plays && card.plays >= MASTERY_TUNING.plays;
}
