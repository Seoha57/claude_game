// 전투가 끝났나 — 전장 물체(content/field-objects.ts)는 남아 있어도 이긴다.
import type { CombatState, Enemy } from '../types';
import { ENEMY_DEFS } from '../content/enemies';

export const isObjectEnemy = (e: Pick<Enemy, 'defId'>): boolean => !!ENEMY_DEFS[e.defId]?.object;

/** 쓰러뜨려야 할 적이 다 쓰러졌다 */
export function foesDown(state: CombatState): boolean {
  return state.enemies.every((e) => e.hp <= 0 || isObjectEnemy(e));
}
