// 카드 인장 (2026-12-23) — 카드 한 장에 영구로 붙는 효과 하나. 같은 직업이어도 덱마다 다르게 굴러가게.
//
// 인장은 CardInstance.seal에 적히고, getEffectiveDef(content/cards.ts)가 정의에 덧씌운다.
// 그래서 전투·손패 설명·덱 보기·시뮬이 따로 손대지 않아도 인장을 안다. 카드 한 장에 하나만.
// 얻는 곳: 상점 "인장 새기기"(run/rules.ts buildShopItems), 이벤트 "떠돌이 각인사"(effect seal_random).
// 숫자는 tools/level-sim.ts 머리 주석 "인장·챕터 기류·상점 변종".
import { t } from '../i18n';
import { tDesc } from '../i18n-desc';
import type { CardDef, CardInstance } from '../types';

export type SealId = 'guard' | 'insight' | 'vanguard' | 'keep' | 'flame' | 'light';

export interface SealDef {
  id: SealId;
  icon: string;
  readonly name: string;
  /** 카드 설명 끝에 붙는 문장 (화면 언어) */
  readonly line: string;
  /** 이 카드에 새길 수 있나 (이미 같은 성질이면 못 새긴다) */
  canApply(def: CardDef): boolean;
  apply(def: CardDef): CardDef;
}

/** 손잡이 — 시뮬로 맞춘 값 */
export const SEAL_TUNING = { guardBlock: 3, flameBurn: 2 };

const CURSE_IDS = new Set(['wound', 'decay', 'parasite', 'doubt']);
const playable = (def: CardDef) => !CURSE_IDS.has(def.id) && def.cost >= 0;

export const SEAL_DEFS: Record<SealId, SealDef> = {
  guard: {
    id: 'guard', icon: '🛡',
    get name() { return t('수호 인장'); },
    get line() { return tDesc(`방어도 +${SEAL_TUNING.guardBlock}.`); },
    canApply: playable,
    apply: (def) => ({ ...def, effects: [...def.effects, { kind: 'block', amount: SEAL_TUNING.guardBlock }] }),
  },
  insight: {
    id: 'insight', icon: '📜',
    get name() { return t('통찰 인장'); },
    get line() { return tDesc('카드 1장 드로우.'); },
    canApply: playable,
    apply: (def) => ({ ...def, effects: [...def.effects, { kind: 'draw', amount: 1 }] }),
  },
  vanguard: {
    id: 'vanguard', icon: '⭐',
    get name() { return t('선봉 인장'); },
    get line() { return tDesc('선천.'); },
    canApply: (def) => playable(def) && !def.innate,
    apply: (def) => ({ ...def, innate: true }),
  },
  keep: {
    id: 'keep', icon: '🔒',
    get name() { return t('간직 인장'); },
    get line() { return tDesc('유지.'); },
    canApply: (def) => playable(def) && !def.retain && !def.ethereal,
    apply: (def) => ({ ...def, retain: true }),
  },
  flame: {
    id: 'flame', icon: '🔥',
    get name() { return t('화염 인장'); },
    get line() { return tDesc(`모든 적에게 화상 +${SEAL_TUNING.flameBurn}.`); },
    canApply: playable,
    apply: (def) => ({ ...def, effects: [...def.effects, { kind: 'apply_all', status: 'burn', amount: SEAL_TUNING.flameBurn }] }),
  },
  light: {
    id: 'light', icon: '🪶',
    get name() { return t('가벼움 인장'); },
    get line() { return tDesc('비용 1 감소.'); },
    canApply: (def) => playable(def) && def.cost >= 2,
    apply: (def) => ({ ...def, cost: def.cost - 1 }),
  },
};

export const SEAL_IDS = Object.keys(SEAL_DEFS) as SealId[];

/** 인장이 붙은 정의 — 설명 끝에 "🛡 방어도 +3." 같은 문장을 붙인다. getEffectiveDef가 부른다. */
export function applySeal(def: CardDef, seal: SealId | undefined): CardDef {
  const s = seal ? SEAL_DEFS[seal] : undefined;
  if (!s) return def;
  const out = s.apply(def);
  return { ...out, description: `${def.description} ${s.icon} ${s.line}` };
}

/** 이 카드에 이 인장을 새길 수 있나 (인장은 카드당 하나) */
export function canSeal(card: CardInstance, seal: SealId, def: CardDef): boolean {
  return !card.seal && SEAL_DEFS[seal].canApply(def);
}
