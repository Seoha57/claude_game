// 동행 용병 (2026-12-24) — 몇 전투 동안 함께 싸우는 동료 하나. 런마다 덱 말고도 굴러가는 게 하나 더.
//
// RunState.companion = { id, left }. 전투에서 이길 때마다 left가 하나 줄고 0이면 떠난다(applyVictoryRewards).
// 한 번에 하나만 — 새로 고용하면 앞 용병은 떠난다.
//   창병    내 턴이 끝날 때 맨 앞 적에게 데미지
//   방패병  내 턴이 시작될 때 방어도
//   궁수    내 턴이 시작될 때 무작위 적에게 데미지
//   약초꾼  전투에서 이길 때마다 HP 회복
// 데미지는 공격이 아니라(힘·약화 안 붙음) 방어도는 깎는다. 전장 물체는 노리지 않는다.
// 얻는 곳: 이벤트 "용병 야영지"(effect hire), 보통 상점 "용병 고용"(run/rules.ts buildShopItems).
// 일반 런에만 — 오늘의 도전·무한 던전은 상점·이벤트에서 안 나온다(companionsApply).
// 숫자를 맞춘 기록은 tools/level-sim.ts 머리 주석. 시뮬 손잡이 COMPANION=off·COMPANION_ONLY=<id>.
import { t } from '../i18n';
import type { RunState } from '../types';

export type CompanionId = 'spearman' | 'shieldbearer' | 'archer' | 'herbalist';
export const COMPANION_IDS: CompanionId[] = ['spearman', 'shieldbearer', 'archer', 'herbalist'];

export const COMPANION_TUNING = {
  on: true,
  only: undefined as CompanionId | undefined,
  /** 함께하는 전투 수 */
  fights: 4,
  spearDmg: 5,
  shieldBlock: 3,
  archerDmg: 3,
  herbHeal: 4,
  /** 보통 상점에 용병이 나올 확률 (데리고 있지 않을 때) */
  shopChance: 0.3,
  shopPrice: 70,
};

export interface CompanionDef {
  id: CompanionId;
  icon: string;
  readonly name: string;
  /** 하는 일 한 줄 (화면 언어) */
  readonly desc: string;
}

const tn = (ko: string, n: number) => t(ko).replace('{n}', String(n));

export const COMPANION_DEFS: Record<CompanionId, CompanionDef> = {
  spearman: {
    id: 'spearman', icon: '🗡',
    get name() { return t('창병'); },
    get desc() { return tn('내 턴이 끝날 때 맨 앞 적에게 {n} 데미지', COMPANION_TUNING.spearDmg); },
  },
  shieldbearer: {
    id: 'shieldbearer', icon: '🛡',
    get name() { return t('방패병'); },
    get desc() { return tn('내 턴이 시작될 때 방어도 +{n}', COMPANION_TUNING.shieldBlock); },
  },
  archer: {
    id: 'archer', icon: '🏹',
    get name() { return t('궁수'); },
    get desc() { return tn('내 턴이 시작될 때 무작위 적에게 {n} 데미지', COMPANION_TUNING.archerDmg); },
  },
  herbalist: {
    id: 'herbalist', icon: '🌿',
    get name() { return t('약초꾼'); },
    get desc() { return tn('전투에서 이길 때마다 HP +{n}', COMPANION_TUNING.herbHeal); },
  },
};

export function companionsApply(run: RunState): boolean {
  return COMPANION_TUNING.on && !run.dailyConfig && !run.endless;
}

/** 지금 데리고 있는 용병 */
export function activeCompanion(run: RunState | null | undefined): CompanionId | null {
  const c = run?.companion;
  if (!COMPANION_TUNING.on || !c || run?.endless) return null;
  return c.left > 0 ? c.id : null;
}

export function hireCompanion(run: RunState, id: CompanionId): void {
  run.companion = { id: COMPANION_TUNING.only ?? id, left: COMPANION_TUNING.fights };
}

/** 전투에서 이긴 뒤 (applyVictoryRewards). 약초꾼 회복을 돌려준다 — 떠났으면 left 0 */
export function companionAfterWin(run: RunState): { healed: number; left: boolean } {
  const id = activeCompanion(run);
  if (!id || !run.companion) return { healed: 0, left: false };
  let healed = 0;
  if (id === 'herbalist') {
    healed = Math.min(COMPANION_TUNING.herbHeal, run.player.maxHp - run.player.hp);
    run.player.hp += healed;
  }
  run.companion.left -= 1;
  return { healed, left: run.companion.left <= 0 };
}
