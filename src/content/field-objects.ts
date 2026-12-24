// 전장 물체 (2026-12-24) — 일부 전투에 적 옆에 놓이는 것. 적처럼 때릴 수 있지만 적은 아니다:
// 남아 있어도 다른 적을 다 쓰러뜨리면 이긴다(combat/foes.ts). 같은 적 조합이라도 무엇부터 칠지가 달라진다.
//
//   화약통      부수면 터져 다른 모든 적에게 피해 (내 편)
//   치유의 샘   부수면 내 HP 회복 (내 편)
//   치유 토템   적 턴마다 다른 적의 HP 회복 (적 편 — 먼저 부술지 고른다)
//   전투 깃발   적 턴마다 다른 적의 힘 +1 (적 편 — 오래 둘수록 세진다)
//
// 정의(행동)는 content/enemies.ts에 있고(ENEMY_DEFS에 같이 들어가야 전투·화면·시뮬이 그대로 쓴다), 숫자와
// 언제 나오는지는 여기. 일반 런 챕터 1~3의 일반·엘리트 전투에만 (오늘의 도전·무한 던전·챕터 4·보스는 없다).
// 숫자를 맞춘 기록은 tools/level-sim.ts 머리 주석. 시뮬 손잡이 FIELD=off·FIELD_ONLY=<id>.
import type { RunState } from '../types';
import { makeRng } from '../rng';
import { t } from '../i18n';

export type FieldObjectId = 'powder_keg' | 'healing_spring' | 'healing_totem' | 'war_banner';
export const FIELD_OBJECT_IDS: FieldObjectId[] = ['powder_keg', 'healing_spring', 'healing_totem', 'war_banner'];

export const FIELD_TUNING = {
  on: true,
  /** 시뮬 극단 측정: 나오는 전투마다 이것만 */
  only: undefined as FieldObjectId | undefined,
  /** 일반·엘리트 전투에 물체가 하나 놓일 확률 */
  chance: 0.3,
  kegHp: 6, kegDamage: 8, kegDamagePerCh: 4,
  springHp: 10, springHeal: 4, springHealPerCh: 2,
  totemHp: 14, totemHeal: 3, totemHealPerCh: 1,
  bannerHp: 12, bannerStr: 1,
};

export function isFieldObject(id: string): id is FieldObjectId {
  return (FIELD_OBJECT_IDS as string[]).includes(id);
}

const ch = (run: RunState | null) => Math.min(3, Math.max(1, run?.chapter ?? 1));
export const kegDamage = (run: RunState | null) => FIELD_TUNING.kegDamage + FIELD_TUNING.kegDamagePerCh * ch(run);
export const springHeal = (run: RunState | null) => FIELD_TUNING.springHeal + FIELD_TUNING.springHealPerCh * ch(run);
export const totemHeal = (run: RunState | null) => FIELD_TUNING.totemHeal + FIELD_TUNING.totemHealPerCh * ch(run);

/** 이 노드 전투에 놓일 물체. 적 조합과 다른 난수라 물체가 없는 전투는 예전과 같다. */
export function fieldObjectFor(run: RunState, nodeKind: string, x: number, y: number): FieldObjectId | null {
  if (!FIELD_TUNING.on || run.dailyConfig || run.endless || run.chapter < 1 || run.chapter > 3) return null;
  if (nodeKind !== 'combat' && nodeKind !== 'elite') return null;
  if (run.chapter === 1 && y <= 1) return null; // 처음 두 전투는 그냥 싸우는 법부터
  const rng = makeRng(run.seed * 6007 + y * 59 + x * 23 + run.chapter * 100019);
  if (rng() >= FIELD_TUNING.chance) return null;
  return FIELD_TUNING.only ?? FIELD_OBJECT_IDS[Math.floor(rng() * FIELD_OBJECT_IDS.length)];
}

/** 전투 화면 꼬리표 설명 — 읽을 때 번역한다 */
export function fieldObjectDesc(id: FieldObjectId, run: RunState | null): string {
  switch (id) {
    case 'powder_keg': return t('부수면 터져 다른 모든 적에게 {n} 데미지.').replace('{n}', String(kegDamage(run)));
    case 'healing_spring': return t('부수면 내 HP를 {n} 회복.').replace('{n}', String(springHeal(run)));
    case 'healing_totem': return t('적 턴마다 다른 적의 HP를 {n} 회복.').replace('{n}', String(totemHeal(run)));
    case 'war_banner': return t('적 턴마다 다른 적의 힘 +{n}.').replace('{n}', String(FIELD_TUNING.bannerStr));
  }
}
