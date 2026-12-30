// 적 턴 미리 보기 — 지금 턴을 끝내면 적들이 얼마나 칠까. 적 머리 위 예고 숫자, 받을 피해 배지, ✓(다 막음)가 쓴다.
//
// 예전에는 지금 상태 그대로 계산해서 실제와 어긋났다(2026-12-13 제보: 진보스전에서 예고보다 덜 맞기도,
// 방어도가 예고보다 많은데 뚫리기도). 진보스 넷과 2,934턴을 돌려 본 어긋남은 셋이었다:
//   · 내 턴 끝에 생기는 방어도(금속화·신성한 인장·절제의 부적)를 안 셌다 — 덜 맞음, 681턴
//   · 내 취약 1은 내 턴 끝에 풀려 적이 칠 때는 없는데 1.5배로 셌다 — 덜 맞음, 73턴
//     (그 뒤 내 취약은 적 턴이 끝나고 줄도록 바꿨다 — combat.ts. 이제 적이 칠 때 그대로 있다)
//   · 적 턴에 중독으로 보스가 HP 절반을 넘으면 행동 전에 강해진다(힘·내 취약) — 더 맞음, 27턴
// 그래서 실제 순서(combat.ts endPlayerTurn)를 그대로 따라 사본으로 계산한다. 순서를 바꾸면 여기도 같이 바꾼다.
// 고친 뒤 같은 측정(직업 여섯, 무작위로 카드를 내며 턴마다 미리 본 '막고 남는 피해'와 실제 잃은 HP 비교):
// 진보스 2,934턴 어긋남 0, 전 챕터 보스·엘리트·일반 3,197턴 어긋남 0.
// 나머지 여섯 직업(기사·음유시인·정령술사·공학자·갬블러·혈술사) 4,449턴에서 2턴이 남았다 — 앞 적이 공격하며 건
// 취약으로 뒤 적이 1.5배로 쳤다. 아래 givesVulnerable로 고친 뒤 0.
// 2026-12-30 아무 덱·유물·적으로 12만 판을 돌려 셋을 더 찾았다: 퇴마 사냥꾼의 '정화 + 데미지'가 공격이 아니라 버프로 적혀
// 합계에서 빠짐, 촛불 필경사가 올린 힘으로 뒤 적이 더 세게 침, 내 턴 끝 방패 광휘에 죽거나 약해질 적까지 셈.
import type { CombatState, Combatant, Enemy } from '../types';
import { ENEMY_DEFS } from '../content/enemies';
import { getRunOrNull } from '../state';
import { modifiedAttackDamage, getStatus, applyStatus } from './statuses';
import { TEMPERANCE_BLOCK } from './combat';
import { ALT_TUNING } from '../content/alt-starts';

export interface EnemyPreview {
  /** 한 대씩 들어올 피해 (방어도로 막기 전). 공격이 아니거나 빙결이면 빈 배열 */
  hits: number[];
  /** 이번 적 턴에 HP 절반을 넘어 페이즈가 바뀐다 */
  phase: boolean;
}

export interface EnemyTurnPreview {
  byEnemy: Map<Enemy, EnemyPreview>;
  /** 이번 적 턴 받을 피해 합계 (방어도로 막기 전) */
  total: number;
  /** 적이 칠 때 내 방어도 — 지금 방어도 + 내 턴 끝에 생기는 방어도 */
  block: number;
  /** 방어도로 막고 남는 피해 */
  after: number;
}

type Stub = Combatant & { maxHp: number; phaseTriggered?: boolean; defId?: string };

function stubOf<T extends Combatant>(c: T): T {
  return { ...c, statuses: { ...c.statuses } };
}

/** 절반 HP를 넘었으면 사본에 페이즈 전환을 건다. onHalfHp는 모두 상태·방어도만 바꾼다(사본에 써도 안전) */
function maybePhase(state: CombatState, e: Stub & Enemy, out: EnemyPreview): void {
  if (e.hp <= 0 || e.phaseTriggered || e.hp > e.maxHp / 2) return;
  const def = ENEMY_DEFS[e.defId];
  if (!def?.onHalfHp) return;
  e.phaseTriggered = true;
  out.phase = true;
  def.onHalfHp(state, e);
}

export function previewEnemyTurn(state: CombatState): EnemyTurnPreview {
  const relics = getRunOrNull()?.player.relics ?? [];
  const player = stubOf(state.player);

  // ── 내 턴 끝 (endPlayerTurn 순서) ──
  if (player.energy > 0 && relics.includes('temperance_charm')) player.block += player.energy * TEMPERANCE_BLOCK;
  if (getStatus(player.statuses, 'regen') > 0 && relics.includes('holy_seal')) player.block += 2;
  player.block += getStatus(player.statuses, 'metallicize');
  // 내 취약은 적 턴이 끝난 뒤에 줄어든다(combat.ts) — 약화·쇠약은 적 피해와 상관없다
  const block = player.block;

  // onHalfHp가 state.player에 거는 것(취약 등)이 사본에 가도록
  // 난수는 가짜로 — 점액 군주의 분열처럼 난수를 쓰는 페이즈가 미리 보기만으로 실제 전투의 난수를 밀지 않게
  const sim: CombatState = { ...state, player, enemies: state.enemies.map(stubOf), rng: () => 0.5 };
  const byEnemy = new Map<Enemy, EnemyPreview>();
  let mirror = relics.includes('mirror_shard') && !state.flags.mirrorShardUsed;
  let total = 0;

  const stubs = sim.enemies.slice() as (Stub & Enemy)[]; // 분열로 sim.enemies가 늘어도 원래 적만 센다
  const outs = state.enemies.map((real): EnemyPreview => {
    const out: EnemyPreview = { hits: [], phase: false };
    byEnemy.set(real, out);
    return out;
  });
  // 징벌의 성구(성직자 두 번째 시작) — 재생이 발동하면 무작위 적을 친다. 적이 하나일 때만 누가 맞을지 안다
  const alive = stubs.filter((e) => e.hp > 0);
  if (getStatus(player.statuses, 'regen') > 0 && relics.includes('verdict_scripture') && alive.length === 1) {
    const e = alive[0];
    const absorbed = Math.min(e.block, ALT_TUNING.verdict);
    e.block -= absorbed;
    e.hp = Math.max(0, e.hp - (ALT_TUNING.verdict - absorbed));
    maybePhase(sim, e, outs[stubs.indexOf(e)]);
  }
  // 방패 광휘 — 적이 움직이기 전에 남은 방어도의 N%로 모두를 친다
  const radiant = Math.floor((block * getStatus(player.statuses, 'radiant_shield')) / 100);
  if (radiant > 0) {
    stubs.forEach((e, i) => {
      if (e.hp <= 0) return;
      e.hp = Math.max(0, e.hp - Math.max(0, radiant - e.block));
      maybePhase(sim, e, outs[i]);
    });
  }

  stubs.forEach((e, i) => {
    const out = outs[i];
    if (e.hp <= 0) return;
    e.block = 0;
    const poison = getStatus(e.statuses, 'poison');
    if (poison > 0) { e.hp = Math.max(0, e.hp - poison); maybePhase(sim, e, out); }
    if (e.hp <= 0 || getStatus(e.statuses, 'freeze') > 0) return;
    const it = e.intent;
    // 먼저 행동한 적이 거는 취약은 뒤에 치는 적부터 1.5배다 (유랑 검사 '5 + 취약' 뒤의 검은 신도 등).
    // 적 행동(act)은 예고 문구와 같이 쓰여 있어 문구의 '취약'으로 본다 — 실제로 거는 양은 상관없다(있기만 하면 1.5배)
    const givesVulnerable = /취약/.test(it.label ?? '');
    const isAttack = it.kind === 'attack' || it.kind === 'attack_block' || it.kind === 'attack_buff';
    // 모든 적의 힘을 올리는 적 (촛불 필경사, 전투 깃발) — 뒤에 치는 적부터 더 아프다
    const allStr = /적 힘 \+(\d+)/.exec(it.label ?? '');
    if (allStr) for (const o of stubs) if (o.hp > 0) applyStatus(o, 'strength', Number(allStr[1]));
    // 정화하며 치는 적은 약화를 풀고 친다 (퇴마 사냥꾼)
    if (isAttack && /정화/.test(it.label ?? '')) delete e.statuses.weak;
    if (!isAttack || it.damage === undefined) {
      if (givesVulnerable && getStatus(player.statuses, 'vulnerable') <= 0) applyStatus(player, 'vulnerable', 1);
      return;
    }
    for (let h = 0; h < (it.hits ?? 1); h++) {
      if (e.hp <= 0) break; // 가시로 죽으면 남은 타격은 없다 (effects.ts dealDamage)
      let dmg = modifiedAttackDamage(it.damage, e, player);
      if (mirror && dmg > 0) { mirror = false; dmg = 0; }
      out.hits.push(dmg);
      total += dmg;
      const thorns = getStatus(player.statuses, 'thorns');
      if (thorns > 0) {
        const ab = Math.min(e.block, thorns);
        e.block -= ab;
        e.hp = Math.max(0, e.hp - (thorns - ab)); // 가시로는 페이즈를 안 본다 — dealDamage가 맞는 쪽(나)만 본다
      }
    }
    if (givesVulnerable && getStatus(player.statuses, 'vulnerable') <= 0) applyStatus(player, 'vulnerable', 1);
    const burn = getStatus(e.statuses, 'burn');
    if (burn > 0 && e.hp > 0) { e.hp = Math.max(0, e.hp - burn); maybePhase(sim, e, out); }
  });

  return { byEnemy, total, block, after: Math.max(0, total - block) };
}
