// 전투 화면의 시각 효과 — 피격 표시, 방어도 획득, 데미지 숫자, 파티클.
// combat-ui.ts에서 떼어냈다. 상태는 pendingFx 하나뿐이고, 밖으로 나가는 건
// snapshot/detect/flush 네 쌍과 카드 연출뿐이다.
import { getRunOrNull } from '../state';
import { playSfx } from '../audio';
import { haptic } from '../haptics';
import { checkDamage } from '../achievements';
import { getSettings } from '../game-settings';
import { ic } from './art';
import { t } from '../i18n';
import type { CombatState } from '../types';
import { nodeAt } from '../run/rules';
import { bestHitEver } from '../stats';

// ── Visual effects (attack hit marks, block gain, damage numbers) ──
type PendingFx =
  | { kind: 'attack'; enemyUid: string; damage: number; blocked: number; broke: boolean; big: boolean }
  | { kind: 'player_shield_break' }
  | { kind: 'player_blocked'; amount: number }
  | { kind: 'block'; amount: number }
  | { kind: 'player_dmg'; amount: number }
  | { kind: 'player_heal'; amount: number }
  | { kind: 'enemy_died'; enemyUid: string }
  | { kind: 'enemy_fled'; enemyUid: string }
  | { kind: 'energy_gain' }
  | { kind: 'enemy_lunge'; enemyUid: string; delay: number }
  | { kind: 'phase'; enemyUid: string; line: string }
  | { kind: 'overkill'; enemyUid: string; amount: number }
  | { kind: 'record'; enemyUid: string; amount: number };
let pendingFx: PendingFx[] = [];
/** 이 전투에서 넘으면 "최고 한방 경신"을 띄울 값 — 전투를 시작할 때 통계에서 읽는다 (null이면 아직 안 읽음) */
let recordToBeat: number | null = null;
/** 오버킬은 이 이상만 띄운다 — 1·2 넘친 것까지 띄우면 매번 뜬다 */
export const OVERKILL_MIN = 5;
/** 최고 한방 경신은 이 이상부터 — 첫 런 첫 전투의 6 데미지마다 "경신!"이 뜨지 않게 */
export const RECORD_MIN = 20;

/** 전투 사이에 남은 연출을 버린다 (resetCombatUiState에서 호출). */
export function resetFx(): void {
  pendingFx = [];
  phaseBubbles.clear();
  recordToBeat = null;
}

export function snapshotFx(state: CombatState) {
  return {
    enemies: state.enemies.map((e) => ({ uid: e.uid, total: e.hp + e.block, hp: e.hp, block: e.block, maxHp: e.maxHp, phase: !!e.phaseTriggered })),
    playerBlock: state.player.block,
    playerHp: state.player.hp,
    playerEnergy: state.player.energy,
    playerAbsorbed: state.flags.playerBlockAbsorbed ?? 0,
  };
}

export function detectFx(state: CombatState, before: ReturnType<typeof snapshotFx>): void {
  for (const e of state.enemies) {
    const b = before.enemies.find((x) => x.uid === e.uid);
    if (!b) continue;
    const dmg = b.total - (e.hp + e.block);
    if (dmg > 0) {
      // HP로 들어간 몫(빨강)과 적 방어도에 막힌 몫(파랑)을 나눠 띄운다
      const hpDmg = Math.max(0, Math.min(dmg, b.hp - e.hp));
      // 방어도를 뚫고 HP까지 들어갔으면 "깨졌다", 크게 들어갔으면 "큰 피해" (2026-12-18)
      const broke = b.block > 0 && e.block === 0 && hpDmg > 0;
      pendingFx.push({ kind: 'attack', enemyUid: e.uid, damage: hpDmg, blocked: dmg - hpDmg, broke, big: isBigHit(hpDmg, b.maxHp) });
      checkDamage(dmg);
    }
    if (b.hp > 0 && e.hp <= 0) {
      pendingFx.push({ kind: 'enemy_died', enemyUid: e.uid });
    }
    const over = state.flags.overkill?.[e.uid] ?? 0;
    if (over >= OVERKILL_MIN && e.hp <= 0) pendingFx.push({ kind: 'overkill', enemyUid: e.uid, amount: over });
  }
  state.flags.overkill = {};
  // 최고 한방 경신 (2026-12-21) — 통계에 남는 건 전투를 떠날 때(run-chronicle.ts), 여기는 알림만
  const hit = state.flags.bestHit;
  if (hit && hit.n >= RECORD_MIN) {
    recordToBeat ??= bestHitEver();
    if (hit.n > recordToBeat) {
      recordToBeat = hit.n;
      const target = state.enemies.find((e) => before.enemies.some((x) => x.uid === e.uid && x.total > e.hp + e.block));
      if (target) pendingFx.push({ kind: 'record', enemyUid: target.uid, amount: hit.n });
    }
  }
  detectPhase(state, before);
  const blockGained = state.player.block - before.playerBlock;
  if (blockGained > 0) {
    pendingFx.push({ kind: 'block', amount: blockGained });
  }
  const hpLost = before.playerHp - state.player.hp;
  if (hpLost > 0) {
    pendingFx.push({ kind: 'player_dmg', amount: hpLost });
  }
  const hpGained = state.player.hp - before.playerHp;
  if (hpGained > 0) {
    pendingFx.push({ kind: 'player_heal', amount: hpGained });
  }
  if (state.player.energy > before.playerEnergy) {
    pendingFx.push({ kind: 'energy_gain' });
  }
}

export function detectEnemyTurnFx(state: CombatState, before: ReturnType<typeof snapshotFx>): void {
  const hpLost = before.playerHp - state.player.hp;
  // 적 턴이 끝나면 새 턴이 시작돼 방어도가 0이 되므로 방어도 앞뒤로는 못 센다 — 엔진의 누계를 본다
  const absorbed = (state.flags.playerBlockAbsorbed ?? 0) - before.playerAbsorbed;
  if (absorbed > 0) pendingFx.push({ kind: 'player_blocked', amount: absorbed });
  // 방어도로 막다가 다 깎이고 HP까지 들어왔다 — 내 방패가 깨졌다
  if (absorbed > 0 && hpLost > 0) pendingFx.push({ kind: 'player_shield_break' });
  const blockGained = state.player.block - before.playerBlock;
  // Lunge all living enemies that acted (staggered)
  let lungeIdx = 0;
  for (const e of state.enemies) {
    const b = before.enemies.find((x) => x.uid === e.uid);
    if (!b || b.hp <= 0) continue;
    if (e.defId === 'treasure_goblin') continue; // 치지 않는다 — 웅크려 막기만
    pendingFx.push({ kind: 'enemy_lunge', enemyUid: e.uid, delay: lungeIdx * 200 });
    lungeIdx++;
  }
  if (hpLost > 0) {
    pendingFx.push({ kind: 'player_dmg', amount: hpLost });
  }
  if (blockGained > 0) {
    pendingFx.push({ kind: 'block', amount: blockGained });
  }
  detectPhase(state, before);
  // Detect enemies that died during enemy turn (e.g., thorns/poison)
  for (const e of state.enemies) {
    const b = before.enemies.find((x) => x.uid === e.uid);
    if (!b) continue;
    if (b.hp > 0 && e.hp <= 0) {
      pendingFx.push(e.fled ? { kind: 'enemy_fled', enemyUid: e.uid } : { kind: 'enemy_died', enemyUid: e.uid });
    }
  }
}

/** 이번 행동으로 HP 절반 아래로 떨어져 강해진 적 (살아 있을 때만 — 한 방에 죽었으면 쓰러짐만 본다) */
function detectPhase(state: CombatState, before: ReturnType<typeof snapshotFx>): void {
  for (const e of state.enemies) {
    const b = before.enemies.find((x) => x.uid === e.uid);
    if (b && !b.phase && e.phaseTriggered && e.hp > 0 && e.phaseLine) pendingFx.push({ kind: 'phase', enemyUid: e.uid, line: e.phaseLine });
  }
}

export function flushFx(): void {
  const run = getRunOrNull();
  const cc = run?.characterClass ?? 'swordmaster';
  let playedDmg = false;
  let playedBlock = false;
  let playedPlayerDmg = false;
  let maxDamageThisFlush = 0;
  // 진동은 한 번에 하나만 (겹침 막기 70ms) — 가장 센 사건 하나를 골라 마지막에 낸다
  let buzz: { kind: Parameters<typeof haptic>[0]; amount: number; rank: number } | null = null;
  const want = (kind: Parameters<typeof haptic>[0], rank: number, amount = 0) => { if (!buzz || rank > buzz.rank) buzz = { kind, amount, rank }; };
  let playedBig = false;
  let playedBreak = false;
  for (const fx of pendingFx) {
    if (fx.kind === 'attack') {
      const enemyEl = document.querySelector(`[data-enemy-uid="${fx.enemyUid}"]`);
      if (enemyEl) {
        spawnAttackFx(enemyEl as HTMLElement, cc);
        if (fx.damage > 0) spawnDamageNumber(enemyEl as HTMLElement, fx.damage, fx.big);
        if (fx.blocked > 0) spawnBlockedNumber(enemyEl as HTMLElement, fx.blocked, fx.damage > 0);
        triggerHitFlash(enemyEl as HTMLElement);
        if (fx.broke) spawnShieldShatter(enemyEl as HTMLElement);
        if (fx.big) triggerBigHit(enemyEl as HTMLElement, fx.damage);
      }
      if (fx.broke && !playedBreak) { playSfx('shield_break'); playedBreak = true; want('shield_break', 2); }
      if (fx.big && !playedBig) { playSfx('heavy_hit'); playedBig = true; want('big_hit', 3, fx.damage); }
      if (!playedDmg && !fx.big) { playSfx('damage_hit'); playedDmg = true; }
      if (fx.damage > maxDamageThisFlush) maxDamageThisFlush = fx.damage;
    } else if (fx.kind === 'block') {
      spawnBlockFx(fx.amount);
      if (!playedBlock) { playSfx('block_gain'); playedBlock = true; }
    } else if (fx.kind === 'player_dmg') {
      spawnPlayerDamageNumber(fx.amount);
      triggerPlayerHitFlash();
      if (!playedPlayerDmg) { playSfx('enemy_attack'); want('hit', 1, fx.amount); playedPlayerDmg = true; }
      if (fx.amount > maxDamageThisFlush) maxDamageThisFlush = fx.amount;
    } else if (fx.kind === 'player_heal') {
      spawnHealNumber(fx.amount);
      triggerHealGlow();
    } else if (fx.kind === 'energy_gain') {
      triggerEnergyPulse();
    } else if (fx.kind === 'enemy_died') {
      spawnGoblinCoins(fx.enemyUid);
      const big = triggerEnemyDeath(fx.enemyUid, true);
      want(big ? 'big_kill' : 'kill', big ? 5 : 4);
    } else if (fx.kind === 'overkill') {
      const enemyEl = document.querySelector(`[data-enemy-uid="${fx.enemyUid}"]`) as HTMLElement | null;
      if (enemyEl) spawnTagFloat(enemyEl, 'overkill-float', t('오버킬 +{n}').replace('{n}', String(fx.amount)), 1300);
    } else if (fx.kind === 'record') {
      const enemyEl = document.querySelector(`[data-enemy-uid="${fx.enemyUid}"]`) as HTMLElement | null;
      if (enemyEl) spawnTagFloat(enemyEl, 'record-float', `🏆 ${t('최고 한방 경신!')} ${fx.amount}`, 1800);
      want('big_hit', 3, fx.amount);
    } else if (fx.kind === 'phase') {
      // 맞는 연출(번쩍·숫자)이 먼저 보이고 한 박자 뒤에 깨어난다
      setTimeout(() => triggerPhaseBurst(fx.enemyUid, fx.line), 260);
    }
  }
  if (maxDamageThisFlush >= 25) triggerScreenShake('heavy');
  else if (maxDamageThisFlush >= 15) triggerScreenShake('light');
  const b = buzz as { kind: Parameters<typeof haptic>[0]; amount: number } | null;
  if (b) haptic(b.kind, b.amount);
  pendingFx = [];
}

/** 적 위에 잠깐 뜨는 꼬리표 (오버킬·최고 한방) — 적 칸이 다시 그려져도 남게 몸통 위치에 붙인다 */
function spawnTagFloat(enemyEl: HTMLElement, cls: string, text: string, ms: number): void {
  const r = enemyEl.getBoundingClientRect();
  const tag = document.createElement('div');
  tag.className = `tag-float ${cls}`;
  tag.textContent = text;
  tag.style.left = `${r.left + r.width / 2}px`;
  // 경신은 적 머리 위, 오버킬은 몸통 아래쪽 — 둘이 같이 떠도 겹치지 않게
  tag.style.top = cls === 'record-float' ? `${Math.max(4, r.top - 30)}px` : `${r.top + r.height * 0.62}px`;
  document.body.appendChild(tag);
  setTimeout(() => tag.remove(), ms);
}

/** 큰 피해 — 20 이상이거나, 10 이상으로 최대 HP의 40%를 한 번에 깎았을 때 */
export function isBigHit(hpDamage: number, maxHp: number): boolean {
  return hpDamage >= 20 || (hpDamage >= 10 && hpDamage >= maxHp * 0.4);
}

export function flushEnemyTurnFx(): void {
  const lunges = pendingFx.filter((fx): fx is Extract<PendingFx, { kind: 'enemy_lunge' }> => fx.kind === 'enemy_lunge');
  const playerDmg = pendingFx.find((fx): fx is Extract<PendingFx, { kind: 'player_dmg' }> => fx.kind === 'player_dmg');
  const blockFx = pendingFx.find((fx): fx is Extract<PendingFx, { kind: 'block' }> => fx.kind === 'block');
  const blockedFx = pendingFx.find((fx): fx is Extract<PendingFx, { kind: 'player_blocked' }> => fx.kind === 'player_blocked');
  const deaths = pendingFx.filter((fx): fx is Extract<PendingFx, { kind: 'enemy_died' }> => fx.kind === 'enemy_died');
  const fled = pendingFx.filter((fx): fx is Extract<PendingFx, { kind: 'enemy_fled' }> => fx.kind === 'enemy_fled');
  const shieldBroke = pendingFx.some((fx) => fx.kind === 'player_shield_break');
  const phases = pendingFx.filter((fx): fx is Extract<PendingFx, { kind: 'phase' }> => fx.kind === 'phase');

  const maxDelay = lunges.length > 0 ? Math.max(...lunges.map((l) => l.delay)) : 0;

  for (const lunge of lunges) {
    setTimeout(() => {
      const enemyEl = document.querySelector(`[data-enemy-uid="${lunge.enemyUid}"]`);
      if (enemyEl) triggerEnemyLunge(enemyEl as HTMLElement);
    }, lunge.delay);
  }

  // Player damage appears after first lunge impact
  const impactDelay = lunges.length > 0 ? 150 : 0;
  setTimeout(() => {
    if (shieldBroke) {
      const stats = document.querySelector('.player-stats') as HTMLElement | null;
      if (stats) spawnShieldShatter(stats);
      playSfx('shield_break');
    }
    if (playerDmg) {
      spawnPlayerDamageNumber(playerDmg.amount);
      triggerPlayerHitFlash();
      playSfx('enemy_attack');
      haptic(shieldBroke && playerDmg.amount < 10 ? 'shield_break' : 'hit', playerDmg.amount);
      if (playerDmg.amount >= 25) triggerScreenShake('heavy');
      else if (playerDmg.amount >= 15) triggerScreenShake('light');
    }
    if (blockedFx) {
      spawnPlayerBlockedNumber(blockedFx.amount, !!playerDmg);
      // 다 막았으면 맞는 소리 대신 방패 소리
      if (!playerDmg) { playSfx('block_hit'); haptic('block'); }
    }
    if (blockFx) {
      spawnBlockFx(blockFx.amount);
      playSfx('block_gain');
    }
  }, impactDelay);

  // Deaths after all lunges
  setTimeout(() => {
    for (const d of deaths) triggerEnemyDeath(d.enemyUid);
  }, maxDelay + 300);
  for (const f of fled) setTimeout(() => triggerEnemyFlee(f.enemyUid), maxDelay + 200);
  // 적 턴(중독·화상·가시)에 절반을 넘었으면 치고 난 뒤에 깨어난다
  for (const p of phases) setTimeout(() => triggerPhaseBurst(p.enemyUid, p.line), maxDelay + 360);

  pendingFx = [];
}

const PHASE_BUBBLE_MS = 3200;
const phaseBubbles = new Map<string, { say: string; detail: string; until: number; top: number | null }>();

function phaseBubbleEl(say: string, detail: string, fresh: boolean, top: number | null): HTMLElement {
  const bubble = document.createElement('div');
  bubble.className = `phase-bubble${fresh ? ' fresh' : ''}`;
  // 그림 한가운데에 — 머리 위 행동 예고와 아래 이름·HP를 가리지 않게
  if (top !== null) bubble.style.top = `${top}px`;
  const sayEl = document.createElement('div');
  sayEl.className = 'phase-say';
  sayEl.textContent = say;
  bubble.appendChild(sayEl);
  if (detail) {
    const d = document.createElement('div');
    d.className = 'phase-detail';
    d.textContent = detail;
    bubble.appendChild(d);
  }
  return bubble;
}

/** 아직 떠 있어야 할 페이즈 말풍선 — renderEnemy가 다시 그릴 때 붙인다 */
export function phaseBubbleFor(enemyUid: string): HTMLElement | null {
  const b = phaseBubbles.get(enemyUid);
  if (!b || b.until < performance.now()) return null;
  return phaseBubbleEl(b.say, b.detail, false, b.top);
}

/**
 * 보스 페이즈 전환 (2026-12-21): 예전엔 로그 한 줄과 소리뿐이라 보스가 강해진 걸 모르고 지나갔다.
 * 화면 가장자리가 붉게 번쩍이고 크게 흔들리며, 보스 머리 위에 그 말을 말풍선으로 3초 띄운다.
 * 괄호 안 수치("힘 +3, 의식 +1")는 말풍선 아래 작은 줄로. 소리·진동은 엔진(maybeTriggerPhase)이 이미 냈다.
 */
export function triggerPhaseBurst(enemyUid: string, lineKo: string): void {
  const enemyEl = document.querySelector(`[data-enemy-uid="${enemyUid}"]`) as HTMLElement | null;
  if (!enemyEl) return;
  const text = t(lineKo);
  const cut = text.lastIndexOf(' (');
  const say = cut > 0 ? text.slice(0, cut) : text;
  const detail = cut > 0 && text.endsWith(')') ? text.slice(cut + 2, -1) : '';
  // 말풍선이 떠 있는 동안 카드를 내 화면을 다시 그려도 남도록 기억해 두고 renderEnemy가 다시 붙인다
  const art = enemyEl.querySelector('.enemy-art') as HTMLElement | null;
  const top = art && art.offsetHeight > 0 ? Math.round(art.offsetTop + art.offsetHeight / 2) : null;
  phaseBubbles.set(enemyUid, { say, detail, until: performance.now() + PHASE_BUBBLE_MS, top });
  enemyEl.querySelector('.phase-bubble')?.remove();
  enemyEl.appendChild(phaseBubbleEl(say, detail, true, top));
  setTimeout(() => {
    phaseBubbles.delete(enemyUid);
    document.querySelectorAll(`[data-enemy-uid="${enemyUid}"] .phase-bubble`).forEach((b) => b.remove());
  }, PHASE_BUBBLE_MS);
  enemyEl.classList.remove('phase-wake');
  void enemyEl.offsetWidth;
  enemyEl.classList.add('phase-wake');
  setTimeout(() => enemyEl.classList.remove('phase-wake'), 900);
  const root = document.querySelector('.combat-screen');
  if (root) {
    const flash = document.createElement('div');
    flash.className = 'phase-flash';
    root.appendChild(flash);
    setTimeout(() => flash.remove(), 900);
  }
  triggerScreenShake('heavy');
}

/** 보물 고블린을 잡으면 자루가 터져 금화가 튄다 */
function spawnGoblinCoins(enemyUid: string): void {
  const enemyEl = document.querySelector(`[data-enemy-uid="${enemyUid}"]`) as HTMLElement | null;
  if (!enemyEl?.classList.contains('is-goblin')) return;
  playSfx('gold');
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const r = enemyEl.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('div');
    c.className = 'goblin-coin';
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const d = 50 + Math.random() * 60;
    c.style.left = `${r.left + r.width / 2}px`;
    c.style.top = `${r.top + r.height * 0.45}px`;
    c.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    c.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    c.style.animationDelay = `${Math.random() * 80}ms`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 1000);
  }
}

/** 보물 고블린이 달아난다: 쓰러짐이 아니라 자루를 메고 옆으로 뛰어 사라진다. 먼지 한 줌 */
function triggerEnemyFlee(enemyUid: string): void {
  const enemyEl = document.querySelector(`[data-enemy-uid="${enemyUid}"]`) as HTMLElement | null;
  if (!enemyEl || enemyEl.classList.contains('flee-anim')) return;
  enemyEl.classList.remove('hit-flash', 'big-hit', 'enemy-lunge');
  enemyEl.classList.add('flee-anim');
  const puff = document.createElement('div');
  puff.className = 'flee-puff';
  puff.textContent = '💨';
  enemyEl.appendChild(puff);
  playSfx('card_draw');
}

function triggerEnemyLunge(enemyEl: HTMLElement): void {
  enemyEl.classList.remove('enemy-lunge');
  void enemyEl.offsetWidth;
  enemyEl.classList.add('enemy-lunge');
  setTimeout(() => enemyEl.classList.remove('enemy-lunge'), 400);
}

/**
 * 쓰러짐 (2026-12-18 다듬음): 하얗게 굳는 한순간(멈칫) → 넋이 위로 빠져나가고 충격파·파편이 퍼진다.
 * 엘리트·보스는 더 크게, 화면도 흔든다. 큰 쓰러짐이었으면 true. silent면 진동은 부르는 쪽이 낸다.
 */
function triggerEnemyDeath(enemyUid: string, silent = false): boolean {
  const enemyEl = document.querySelector(`[data-enemy-uid="${enemyUid}"]`) as HTMLElement | null;
  if (!enemyEl || enemyEl.classList.contains('death-anim')) return false;
  const big = enemyEl.classList.contains('is-boss') || isEliteFight();
  const rect = enemyEl.getBoundingClientRect();
  spawnDeathParticles(rect, big);
  spawnDeathRing(rect, big);
  spawnSoulWisp(enemyEl);
  // 맞는 깜빡임(.hit-flash, 0.36초)이 같은 칸의 애니메이션을 덮어써서, 예전엔 쓰러지는 연출이 0.36초 늦게
  // 시작했고 그동안 적이 그냥 사라져 있었다(.dead는 투명) — 마지막 적을 잡으면 거의 안 보였다
  enemyEl.classList.remove('hit-flash', 'big-hit');
  enemyEl.classList.add('death-anim');
  if (big) enemyEl.classList.add('death-big');
  playSfx('enemy_death');
  if (big) { triggerScreenShake('heavy'); triggerImpactFlash(true); }
  if (!silent) haptic(big ? 'big_kill' : 'kill');
  return big;
}

function isEliteFight(): boolean {
  const run = getRunOrNull();
  if (!run || run.endless) return false;
  try { return nodeAt(run)?.kind === 'elite'; } catch { return false; }
}

/** 큰 피해: 적이 한순간 하얗게 멈칫하고(히트스톱), 충격 고리가 터진다. 30 이상은 화면 가장자리도 번쩍 */
function triggerBigHit(enemyEl: HTMLElement, damage: number): void {
  enemyEl.classList.remove('big-hit');
  void enemyEl.offsetWidth;
  enemyEl.classList.add('big-hit');
  setTimeout(() => enemyEl.classList.remove('big-hit'), 420);
  const burst = document.createElement('div');
  burst.className = 'impact-burst' + (damage >= 40 ? ' huge' : '');
  for (let i = 0; i < 8; i++) {
    const ray = document.createElement('i');
    ray.style.setProperty('--a', `${i * 45 + Math.random() * 20}deg`);
    burst.appendChild(ray);
  }
  enemyEl.appendChild(burst);
  setTimeout(() => burst.remove(), 520);
  if (damage >= 30) triggerImpactFlash(false);
}

function triggerImpactFlash(kill: boolean): void {
  const root = document.querySelector('.combat-screen') as HTMLElement | null;
  if (!root) return;
  const flash = document.createElement('div');
  flash.className = 'impact-flash' + (kill ? ' kill' : '');
  root.appendChild(flash);
  setTimeout(() => flash.remove(), 420);
}

/** 방어도가 깨질 때 — 방패가 두 쪽으로 갈라져 날아가고 파란 조각이 흩어진다 */
function spawnShieldShatter(target: HTMLElement): void {
  const wrap = document.createElement('div');
  wrap.className = 'shield-shatter';
  const left = document.createElement('div');
  left.className = 'shatter-half left';
  left.innerHTML = ic('shield');
  const right = document.createElement('div');
  right.className = 'shatter-half right';
  right.innerHTML = ic('shield');
  wrap.append(left, right);
  for (let i = 0; i < 7; i++) {
    const shard = document.createElement('i');
    const angle = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 30 + Math.random() * 30;
    shard.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    shard.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    shard.style.setProperty('--r', `${Math.random() * 360}deg`);
    wrap.appendChild(shard);
  }
  target.appendChild(wrap);
  setTimeout(() => wrap.remove(), 700);
}

function spawnDeathRing(rect: DOMRect, big: boolean): void {
  const ring = document.createElement('div');
  ring.className = 'death-ring' + (big ? ' big' : '');
  ring.style.left = `${rect.left + rect.width / 2}px`;
  ring.style.top = `${rect.top + rect.height / 2}px`;
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), big ? 900 : 650);
}

/** 넋 — 쓰러진 자리에서 희미한 빛이 위로 빠져나간다 */
function spawnSoulWisp(enemyEl: HTMLElement): void {
  // 적 칸은 쓰러지며 투명해지니 넋은 문서에 따로 띄운다
  const art = (enemyEl.querySelector('.enemy-art') ?? enemyEl).getBoundingClientRect();
  const wisp = document.createElement('div');
  wisp.className = 'soul-wisp';
  wisp.style.left = `${art.left + art.width / 2}px`;
  wisp.style.top = `${art.top + art.height * 0.35}px`;
  document.body.appendChild(wisp);
  setTimeout(() => wisp.remove(), 1000);
}

function triggerHitFlash(enemyEl: HTMLElement): void {
  enemyEl.classList.remove('hit-flash');
  // Force reflow so re-adding the class restarts the animation
  void enemyEl.offsetWidth;
  enemyEl.classList.add('hit-flash');
  setTimeout(() => enemyEl.classList.remove('hit-flash'), 360);
}

function triggerPlayerHitFlash(): void {
  const root = document.querySelector('.combat-screen');
  if (!root) return;
  root.classList.remove('player-hit-flash');
  void (root as HTMLElement).offsetWidth;
  root.classList.add('player-hit-flash');
  setTimeout(() => root.classList.remove('player-hit-flash'), 360);
  const stats = document.querySelector('.player-stats') as HTMLElement | null;
  if (stats) {
    stats.classList.remove('player-hit-shake');
    void stats.offsetWidth;
    stats.classList.add('player-hit-shake');
    setTimeout(() => stats.classList.remove('player-hit-shake'), 350);
  }
}

function triggerScreenShake(intensity: 'light' | 'heavy'): void {
  if (!getSettings().screenShake) return;
  const root = document.querySelector('.combat-screen');
  if (!root) return;
  const cls = intensity === 'heavy' ? 'screen-shake-heavy' : 'screen-shake-light';
  root.classList.remove(cls);
  void (root as HTMLElement).offsetWidth;
  root.classList.add(cls);
  setTimeout(() => root.classList.remove(cls), intensity === 'heavy' ? 380 : 260);
}

/** 큰 피해일수록 숫자를 크게 — 20 이상은 금색 */
function dmgSizeClass(amount: number): string {
  return amount >= 40 ? ' dmg-huge' : amount >= 20 ? ' dmg-big' : amount >= 10 ? ' dmg-mid' : '';
}

/** 적 방어도에 막힌 몫 — 파란 방패 숫자. HP 피해 숫자와 겹치지 않게 옆·아래로 비킨다 */
function spawnBlockedNumber(target: HTMLElement, amount: number, besideDamage: boolean): void {
  const float = document.createElement('div');
  float.className = 'blocked-float enemy-blocked-float';
  float.innerHTML = `${ic('shield')} ${amount}`;
  float.style.left = besideDamage ? '24%' : '50%';
  target.appendChild(float);
  setTimeout(() => float.remove(), 1000);
}

/** 적 공격을 내 방어도로 막은 양 — "막음 N" */
function spawnPlayerBlockedNumber(amount: number, besideDamage: boolean): void {
  const stats = document.querySelector('.player-stats') as HTMLElement | null;
  if (!stats) return;
  const float = document.createElement('div');
  float.className = 'blocked-float player-blocked-float';
  float.innerHTML = `${ic('shield')} ${t('막음 {n}').replace('{n}', String(amount))}`;
  // 피해 숫자(가운데)와 겹치지 않게 그 위로 쌓는다 — 옆으로 비키면 왼쪽 유물 칸에 가렸다
  if (besideDamage) float.classList.add('stacked');
  stats.appendChild(float);
  setTimeout(() => float.remove(), 1100);
  if (!besideDamage) {
    stats.classList.remove('player-block-clank');
    void stats.offsetWidth;
    stats.classList.add('player-block-clank');
    setTimeout(() => stats.classList.remove('player-block-clank'), 320);
  }
}

function spawnDamageNumber(target: HTMLElement, amount: number, big = false): void {
  const float = document.createElement('div');
  float.className = 'damage-float enemy-damage-float' + dmgSizeClass(amount) + (big ? ' dmg-crit' : '');
  float.textContent = `-${amount}`;
  // Random horizontal offset so multi-hits don't overlap perfectly
  float.style.left = `${42 + Math.random() * 16}%`;
  target.appendChild(float);
  setTimeout(() => float.remove(), 1000);
}

function spawnHealNumber(amount: number): void {
  const stats = document.querySelector('.player-stats');
  if (!stats) return;
  const float = document.createElement('div');
  float.className = 'heal-float';
  float.textContent = `+${amount}`;
  (stats as HTMLElement).style.position = 'relative';
  stats.appendChild(float);
  setTimeout(() => float.remove(), 1050);
}

function triggerHealGlow(): void {
  const stats = document.querySelector('.player-stats') as HTMLElement | null;
  if (!stats) return;
  stats.classList.remove('heal-glow');
  void stats.offsetWidth;
  stats.classList.add('heal-glow');
  setTimeout(() => stats.classList.remove('heal-glow'), 600);
}

function triggerEnergyPulse(): void {
  const orb = document.querySelector('.energy-orb') as HTMLElement | null;
  if (!orb) return;
  orb.classList.remove('energy-pulse');
  void orb.offsetWidth;
  orb.classList.add('energy-pulse');
  setTimeout(() => orb.classList.remove('energy-pulse'), 450);
}

export function spawnCardPlayAnim(cardEl: HTMLElement, opts: { exhaust?: boolean; targetEl?: HTMLElement } = {}): void {
  const rect = cardEl.getBoundingClientRect();
  // Avoid animating cards that aren't actually visible
  if (rect.width === 0 || rect.height === 0) return;
  const clone = cardEl.cloneNode(true) as HTMLElement;
  clone.style.position = 'fixed';
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.margin = '0';
  clone.style.zIndex = '1500';
  clone.style.pointerEvents = 'none';
  // Strip any hotkey badge — distracting on the floating clone
  const hotkey = clone.querySelector('.card-hotkey');
  if (hotkey) (hotkey as HTMLElement).style.display = 'none';
  // 손패에서의 상태는 떼고 날린다. 휴대폰에서 고른 카드(.selected)에는 무한 반복 맥박 애니메이션이
  // 더 센 선택자로 걸려 있어서, 그게 날아가는 애니메이션을 덮었다 — 공격 카드가 날아가지 않고
  // 제자리에서 0.5초 동안 진하게 깜빡이다 사라졌다(2026-12-01, "잔상"). 부채꼴 기울기도 뗀다.
  clone.classList.remove('selected', 'card-fresh');
  clone.style.transform = '';
  clone.style.animation = '';

  if (opts.exhaust) {
    clone.classList.add('card-exhausting');
    document.body.appendChild(clone);
    // Spawn dissipating particles
    spawnExhaustParticles(rect);
    setTimeout(() => clone.remove(), 520);
  } else if (opts.targetEl) {
    const targetRect = opts.targetEl.getBoundingClientRect();
    const flyX = (targetRect.left + targetRect.width / 2) - (rect.left + rect.width / 2);
    const flyY = (targetRect.top + targetRect.height / 2) - (rect.top + rect.height / 2);
    clone.style.setProperty('--fly-x', `${flyX}px`);
    clone.style.setProperty('--fly-y', `${flyY}px`);
    clone.classList.add('card-flying');
    document.body.appendChild(clone);
    setTimeout(() => clone.remove(), 300);
  } else {
    clone.classList.add('card-playing');
    document.body.appendChild(clone);
    setTimeout(() => clone.remove(), 300);
  }
}

function spawnExhaustParticles(rect: DOMRect): void {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const count = 12;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'exhaust-particle';
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 60 + Math.random() * 80;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    p.style.animationDelay = `${Math.random() * 0.1}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}

function spawnDeathParticles(rect: DOMRect, big = false): void {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const count = big ? 30 : 18;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'death-particle' + (big && i % 3 === 0 ? ' gold' : '');
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 100 + Math.random() * 150;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    p.style.animationDelay = `${Math.random() * 0.12}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
}

function spawnPlayerDamageNumber(amount: number): void {
  const stats = document.querySelector('.player-stats');
  if (!stats) return;
  const float = document.createElement('div');
  float.className = 'damage-float player-damage-float' + dmgSizeClass(amount);
  float.textContent = `-${amount}`;
  stats.appendChild(float);
  setTimeout(() => float.remove(), 1000);
}

function spawnAttackFx(target: HTMLElement, cc: string): void {
  const wrap = document.createElement('div');
  wrap.className = 'attack-fx';

  if (cc === 'gunner') {
    wrap.classList.add('bullet-fx');
    for (let i = 0; i < 3; i++) {
      const hole = document.createElement('div');
      hole.className = 'bullet-hole';
      hole.style.left = `${28 + Math.random() * 44}%`;
      hole.style.top = `${28 + Math.random() * 44}%`;
      hole.style.animationDelay = `${i * 0.07}s`;
      wrap.appendChild(hole);
    }
    setTimeout(() => wrap.remove(), 900);
  } else if (cc === 'fighter') {
    wrap.classList.add('hit-fx');
    const burst = document.createElement('div');
    burst.className = 'hit-burst';
    burst.textContent = '💥';
    wrap.appendChild(burst);
    const ring = document.createElement('div');
    ring.className = 'hit-ring';
    wrap.appendChild(ring);
    setTimeout(() => wrap.remove(), 600);
  } else if (cc === 'magician') {
    wrap.classList.add('magic-fx');
    // Central sparkle burst
    const burst = document.createElement('div');
    burst.className = 'magic-burst';
    burst.innerHTML = ic('sparkle');
    wrap.appendChild(burst);
    // Expanding arcane ring
    const ring = document.createElement('div');
    ring.className = 'magic-ring';
    wrap.appendChild(ring);
    // Orbital sparkle particles
    for (let i = 0; i < 5; i++) {
      const dot = document.createElement('div');
      dot.className = 'magic-dot';
      const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.4;
      dot.style.left = `${50 + Math.cos(angle) * 18}%`;
      dot.style.top = `${50 + Math.sin(angle) * 18}%`;
      dot.style.animationDelay = `${i * 0.04}s`;
      wrap.appendChild(dot);
    }
    setTimeout(() => wrap.remove(), 750);
  } else {
    wrap.classList.add('slash-fx');
    const b1 = document.createElement('div');
    b1.className = 'slash-bar slash-bar-1';
    const b2 = document.createElement('div');
    b2.className = 'slash-bar slash-bar-2';
    wrap.appendChild(b1);
    wrap.appendChild(b2);
    setTimeout(() => wrap.remove(), 700);
  }
  target.appendChild(wrap);
}

function spawnBlockFx(amount: number): void {
  const stats = document.querySelector('.player-stats');
  if (!stats) return;
  // Floating +X text
  const float = document.createElement('div');
  float.className = 'block-float';
  float.innerHTML = `${ic('shield')} +${amount}`;
  stats.appendChild(float);
  setTimeout(() => float.remove(), 1100);
  // Pulse on badge
  const badge = stats.querySelector('.block-badge') as HTMLElement | null;
  if (badge) {
    badge.classList.remove('pulse');
    void badge.offsetWidth;
    badge.classList.add('pulse');
  }
  // Brief shield overlay on player stats
  const shield = document.createElement('div');
  shield.className = 'block-shield-overlay';
  stats.appendChild(shield);
  setTimeout(() => shield.remove(), 800);
}
