// 전투가 끝났나 — 전장 물체(content/field-objects.ts)는 남아 있어도 이긴다.
import type { CombatState, Enemy } from '../types';
import { ENEMY_DEFS } from '../content/enemies';

export const isObjectEnemy = (e: Pick<Enemy, 'defId'>): boolean => !!ENEMY_DEFS[e.defId]?.object;

/** 쓰러뜨려야 할 적이 다 쓰러졌다 */
export function foesDown(state: CombatState): boolean {
  return state.enemies.every((e) => e.hp <= 0 || isObjectEnemy(e));
}

/** 나를 쓰러뜨린 적들의 이름 — "감시 석상 ×2 · 광신도". 전장 물체와 보물 고블린(치지 않는다)은 빼고 같은 적은 묶는다.
 *  예전에는 "감시 석상 · 감시 석상 · 화약통 에게 쓰러졌다"로 나왔다 (2026-12-29) */
export function killerNames(defIds: readonly string[], nameOf: (id: string) => string | undefined): string {
  const count = new Map<string, number>();
  for (const id of defIds) {
    if (id === 'treasure_goblin' || isObjectEnemy({ defId: id })) continue;
    const name = nameOf(id);
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(' · ');
}
