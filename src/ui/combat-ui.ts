import { activeRegion } from '../run/regions';
import { enemySvg } from './season-ui';
import { ELITE_AFFIXES } from '../content/elite-affixes';
import { el, holdTaps, isTouchOnly } from './dom';
import { cardName } from './card-name';
import { cardArt, noteLabel } from './art-cards';
import { getRunOrNull, getScreen, getCombatOrNull } from '../state';
import { getCombat, setScreen, rerender, showQuestToast } from '../state';
import { markQuest } from '../first-quests';
import { getEffectiveDef } from '../content/cards';
import { openDeckOverlay } from './deck-overlay';
import { ENEMY_DEFS, enemyName, TREASURE_GOBLIN } from '../content/enemies';
import { usePotion } from '../run/rules';
import { STATUS_INFO, modifiedAttackDamage, getStatusValueLabel, getStatusTooltip, getStatus, BULWARK_MAX } from '../combat/statuses';
import { liveDesc } from './card-live-desc';
import { shinyBits } from './shiny-ui';
import { sealBits } from './seal-ui';
import { STATUS_ICON } from './keywords';
import { noteStatusSeen } from './status-intro';
import { ENEMY_SVG, POTION_SVG, ic } from './art';
import { renderRelicBar } from './relic-bar';
import { COMBAT_BG, COMBAT_BG_NARROW, REGION_BG, REGION_BG_NARROW } from './art-backgrounds';
import { cardBackUrl, drawTrail, installFrameStyles } from './art-cardback';
import { buildIntentDisplay } from '../combat/intent';
import { previewEnemyTurn } from '../combat/preview';
import { endPlayerTurn } from '../combat/combat';
import { playCard, modifyAttackAmount, melodyOutcome, nextNote, MELODY_NOTES } from '../combat/effects';
import type { CardInstance, CombatState, Enemy, Note } from '../types';
import { POTION_DEFS } from '../content/potions';
import { isCurseLike } from './deck-overlay';
import { hapticsControls } from './haptics-controls';
import { playSfx, getMuted, setMuted, getVolume, setVolume, getBgmMuted, setBgmMuted, getBgmVolume, setBgmVolume } from '../audio';
import { haptic } from '../haptics';
import { checkBlock, checkTurnCount, checkStrength, checkFreezeChain, checkPoison, checkGlassCannon, checkExhaust, checkVictoryFoes } from '../achievements';
import { t } from '../i18n';
import { adsAvailable, showRewarded, warmAds } from '../ads';
import type { RunState } from '../types';
import { getCardFrame } from '../card-frame';
import { renderCombatVictory } from './combat-victory';
import { snapshotFx, detectFx, detectEnemyTurnFx, flushFx, flushEnemyTurnFx, spawnCardPlayAnim, resetFx, phaseBubbleFor } from './combat-fx';
import { getSettings } from '../game-settings';

function playCost(baseCost: number): number {
  const run = getRunOrNull();
  return baseCost + (run?.dailyConfig?.costIncrease ?? 0);
}
import { isTutorialDone, showTutorialOverlay, showClassHint, isClassHintDone, KNIGHT_HINT_KEY, BARD_HINT_KEY } from './tutorial-overlay';
import { logLine, logText } from '../combat/log';
import { foesDown } from '../combat/foes';
import { isFieldObject, fieldObjectDesc } from '../content/field-objects';
import { activeCompanion, COMPANION_DEFS } from '../content/companions';

let selectedCardUid: string | null = null;
let selectedPotionId: string | null = null;
let hoveredCardUid: string | null = null;

// 새 전투 시작 시 전투 UI 모듈 상태를 초기화한다.
// (전역 변수들이 이전 전투의 잔여 상태를 들고 가는 것을 방지)
// HP 막대 잔상 — 깎인 몫이 밝은 색으로 잠깐 남았다가 줄어든다. 전투 화면은 카드 한 장마다 통째로
// 다시 그리므로, 잔상이 어디까지 줄었는지를 여기 두고 새 막대에서 그 시점부터 이어서 돌린다.
const HP_TRAIL_DELAY = 150;
const HP_TRAIL_MS = 450;
const hpTrail = new Map<string, { pct: number; from: number; at: number }>();

function prefersReducedMotion(): boolean {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}

function hpTrailEl(key: string, pct: number): HTMLElement | null {
  const now = performance.now();
  const s = hpTrail.get(key);
  const live = s && now - s.at < HP_TRAIL_DELAY + HP_TRAIL_MS;
  let from = pct;
  let at = now;
  if (s && pct < s.pct) {
    // 또 깎였다 — 아직 줄어드는 중이던 잔상의 시작점은 그대로 두고 처음부터 다시 줄인다
    from = live ? s.from : s.pct;
  } else if (s && pct === s.pct && live) {
    from = s.from; at = s.at; // 같은 값으로 다시 그림 — 하던 데서 잇는다
  }
  hpTrail.set(key, { pct, from, at });
  if (from <= pct) return null;
  const lag = el('div', { class: 'lag', style: { width: `${pct * 100}%` } });
  if (typeof lag.animate !== 'function') return null;
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null; } catch { /* 없으면 돌린다 */ }
  const anim = lag.animate([{ width: `${from * 100}%` }, { width: `${pct * 100}%` }], {
    duration: HP_TRAIL_MS, delay: HP_TRAIL_DELAY, easing: 'ease-in', fill: 'backwards',
  });
  anim.currentTime = now - at;
  return lag;
}

// 마지막 적을 쓰러뜨린 장면을 잠깐 보여 준 뒤 승리 화면으로 (2026-12-03 피드백).
// 바로 넘어가면 그 카드의 데미지 숫자와 내 HP 변화(혈술사의 HP 소모 같은)가 그려질 자리가 없어,
// HP가 안 깎인 것처럼 보였다. 움직임 줄이기에서는 기다리지 않는다.
const VICTORY_HOLD_MS = 900;
let victoryHoldUntil = 0;

export function resetCombatUiState(): void {
  victoryHoldUntil = 0;
  hpTrail.clear();
  handNudged = false;
  selectedCardUid = null;
  selectedPotionId = null;
  hoveredCardUid = null;
  previousHandUids = new Set<string>();
  targetedEnemyIdx = 0;
  lastPhasePlayed = null;
  resetFx();
  prevStatusKeys.clear();
}

// Compute damage preview for a card against a specific enemy.
// 플레이어 힘/약화 + 적 취약을 반영. 콤보 조건이 현재 충족되면 보너스 데미지도,
// 스케일링 카드는 현재 카운터 기준 데미지도 포함. 방어도는 빼지 않음.
function computeCardDamageVsEnemy(card: CardInstance, state: CombatState, enemy: Enemy): number {
  const def = getEffectiveDef(card);
  const player = state.player;
  let total = 0;
  // 공격 카드를 내면 attackCount가 먼저 +1 되고, 그 값이 카드의 모든 타격에 공통 적용된다.
  const previewAc = (state.flags.attackCount ?? 0) + (def.type === 'attack' ? 1 : 0);
  const addDamage = (amount: number, times = 1) => {
    const withRelics = modifyAttackAmount(state, amount, previewAc);
    total += modifiedAttackDamage(withRelics, player as any, enemy) * times;
  };
  const dice = state.flags.diceRoll ?? 1;
  // 방패기사: 방어도 비례 데미지는 카드 안에서 먼저 얻는 방어도까지 쳐서 본다 (방패 강타 "방어도 +3. 방어도만큼 데미지")
  let block = player.block;
  for (const eff of def.effects) {
    if (eff.kind === 'block') block += eff.amount + (player.statuses.dexterity ?? 0);
    else if (eff.kind === 'damage_from_block' || eff.kind === 'damage_all_from_block') {
      addDamage(Math.floor((block * eff.percent) / 100));
    } else if (eff.kind === 'conditional' && eff.condition.kind === 'block_at_least' && block >= eff.condition.n) {
      for (const sub of eff.then) if (sub.kind === 'damage') addDamage(sub.amount, sub.times ?? 1);
    }
  }
  for (const eff of def.effects) {
    if (eff.kind === 'damage') {
      addDamage(eff.amount, eff.times ?? 1);
    } else if (eff.kind === 'damage_all') {
      addDamage(eff.amount);
    } else if (eff.kind === 'damage_dice') {
      addDamage(eff.base * dice, eff.times ?? 1);
    } else if (eff.kind === 'damage_all_dice') {
      addDamage(eff.base * dice);
    } else if (eff.kind === 'lifesteal') {
      addDamage(eff.amount, eff.times ?? 1);
    } else if (eff.kind === 'lifesteal_all') {
      addDamage(eff.amount);
    } else if (eff.kind === 'damage_per_attack') {
      addDamage(eff.amount * (state.flags.attackCount ?? 0));
    } else if (eff.kind === 'damage_per_card_this_turn') {
      addDamage(eff.amount * ((state.flags.cardsPlayedThisTurn ?? 0) + 1));
    } else if (eff.kind === 'damage_per_chord') {
      // 이 카드로 화음이 되면 그 화음도 센다(화음은 카드 효과 뒤에 세지만 피날레는 솔이라 보통 앞서 끝난 화음만)
      addDamage(eff.base + eff.per * (state.flags.chords ?? 0));
    } else if (eff.kind === 'conditional' && previewConditionMet(state, eff.condition, def.note)) {
      for (const sub of eff.then) {
        if (sub.kind === 'damage') addDamage(sub.amount, sub.times ?? 1);
        else if (sub.kind === 'damage_all') addDamage(sub.amount);
        else if (sub.kind === 'damage_dice') addDamage(sub.base * dice, sub.times ?? 1);
        else if (sub.kind === 'damage_all_dice') addDamage(sub.base * dice);
      }
    }
  }
  return total;
}

// 미리보기용 콤보 조건 평가 — 이 카드를 내면 cardsPlayedThisTurn이 +1 되므로
// 그 시점 기준으로 판단 (effects.ts의 실제 평가와 동일하게 맞춤).
function previewConditionMet(state: CombatState, cond: any, note?: Note): boolean {
  const playedAfter = (state.flags.cardsPlayedThisTurn ?? 0) + 1;
  if (cond.kind === 'in_melody') return melodyOutcome(state, note).inMelody;
  if (cond.kind === 'chord') return melodyOutcome(state, note).chord;
  if (cond.kind === 'nth_or_more') return playedAfter >= cond.n;
  if (cond.kind === 'first_this_turn') return playedAfter === 1;
  if (cond.kind === 'after_type') return state.flags.lastPlayedType === cond.type;
  // block_at_least는 카드 안 방어도까지 쳐야 해서 위에서 따로 본다
  return false;
}

function onCardHover(uid: string | null): void {
  hoveredCardUid = uid;
  updateDamagePreviews();
}

function updateDamagePreviews(): void {
  // Clear existing previews
  document.querySelectorAll('.dmg-preview').forEach((el) => el.remove());
  // 휴대폰은 고른 카드만 본다 (2026-12-08 테스터: 카드를 눌렀다 취소해도 데미지 표시가 남아 적의 다음 행동을
  // 가렸다). 탭 뒤에 따라오는 가짜 마우스가 hover를 켜는데, 손가락을 떼도 mouseleave가 오지 않아 계속 남았다.
  // 마우스는 올린 카드, 없으면 고른 카드(대상 고르는 중).
  const uid = isTouchOnly() ? selectedCardUid : (hoveredCardUid ?? selectedCardUid);
  if (!uid) return;
  const state = getCombatOrNull();
  if (!state || state.phase !== 'player') return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card) return;
  const def = getEffectiveDef(card);
  // Only show damage preview for cards that deal damage to enemies
  const showsOnAll = def.target === 'all_enemies' || def.target === 'random_enemy';
  const showsOnEnemyTarget = def.target === 'enemy';
  if (!showsOnAll && !showsOnEnemyTarget) return;

  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const dmg = computeCardDamageVsEnemy(card, state, e);
    if (dmg <= 0) continue;
    const enemyEl = document.querySelector(`[data-enemy-uid="${e.uid}"]`);
    if (!enemyEl) continue;
    const preview = document.createElement('div');
    preview.className = 'dmg-preview';
    preview.textContent = `↦ ${dmg}`;
    enemyEl.appendChild(preview);
  }
}

export { ENEMY_SVG as ENEMY_ART };

let lastPhasePlayed: string | null = null;

export function renderCombat(): HTMLElement {
  const state = getCombat();
  // 턴 시작 직접 데미지(마탑의 결정/폭풍의 핵)나 도트로 마지막 적이
  // 플레이어 행동 없이 죽었을 수 있으니 렌더 전에 승리 판정을 한 번 더 한다.
  if (state.phase === 'player' && foesDown(state)) {
    state.phase = 'won';
  }
  // Achievement spot checks (idempotent)
  checkCombatAchievements(state);
  let holding = false;
  if (state.phase === 'won') {
    if (lastPhasePlayed !== 'won') {
      playSfx('victory');
      haptic('victory');
      checkTurnCount(state.turn);
      checkGlassCannon(state.player.hp);
      checkExhaust(state.player.exhaust.length);
      checkVictoryFoes(state.enemies.map((e) => e.defId), { goblinBlasts: state.flags.goblinBlasts ?? 0, phoenixUsed: !!state.flags.phoenixUsed });
      lastPhasePlayed = 'won';
      if (!prefersReducedMotion()) {
        victoryHoldUntil = performance.now() + VICTORY_HOLD_MS;
        setTimeout(() => { if (getCombatOrNull() === state && getScreen() === 'combat') rerender(); }, VICTORY_HOLD_MS);
      }
    }
    if (performance.now() >= victoryHoldUntil) return renderCombatVictory(state);
    holding = true;
  }
  if (state.phase === 'lost') {
    if (lastPhasePlayed !== 'lost') { playSfx('defeat'); haptic('defeat'); lastPhasePlayed = 'lost'; }
    const run = getRunOrNull();
    // 한 번 더 버티기 (2026-12-02): 앱에서, 시련의 탑·무한 던전에서 쓰러지면 리워드 광고를 보고 런당 한 번
    // 최대 HP의 절반으로 그 웨이브를 처음부터 다시 싸운다. 웹(광고 없음)이나 이미 썼으면 바로 결과로.
    // 일반 런도 같다 (2026-12-28) — 오늘의 도전·챌린지는 모두 같은 조건이어야 해서 뺀다.
    // 한 번 보인 제안은 광고를 못 받아도 거두지 않는다 — 왜 안 됐는지 읽고 스스로 결과로 가게.
    if (run && (reviveShownFor === state || canRevive(run))) { reviveShownFor = state; return renderReviveOffer(run); }
    setTimeout(() => setScreen(run?.endless ? 'endless_result' : 'lose'), 0);
    return el('div', { class: `combat-screen ch-${(run?.chapter ?? 1)}` });
  }
  if (state.turn === 1) warmAds(); // 쓰러지거나 보상을 고를 때 바로 띄우게 (필요할 때만 받는다)
  // Reset for next combat
  if (state.phase === 'player' && lastPhasePlayed !== null) lastPhasePlayed = null;

  // Clear hover state if hovered card is no longer in hand (was played, discarded, etc.)
  if (hoveredCardUid && !state.player.hand.some((c) => c.uid === hoveredCardUid)) {
    hoveredCardUid = null;
  }
  // Re-apply damage previews after DOM mount
  requestAnimationFrame(updateDamagePreviews);

  // 첫 전투 첫 턴에 튜토리얼 오버레이
  if (state.turn === 1 && !isTutorialDone()) {
    requestAnimationFrame(() => showTutorialOverlay());
  }

  const run = getRunOrNull();
  // 방패기사 첫 전투: 견고(방어도가 턴을 넘어 남는다)는 다른 직업과 규칙이 달라 한 번 알려 준다.
  if (state.turn === 1 && run?.characterClass === 'knight' && isTutorialDone() && !isClassHintDone(KNIGHT_HINT_KEY)
    && getStatus(state.player.statuses, 'bulwark') > 0) {
    requestAnimationFrame(() => showKnightHint(state));
  }
  // 음유시인 첫 전투: 음표·선율·화음은 이 직업에만 있는 규칙이라 한 번 알려 준다.
  if (state.turn === 1 && run?.characterClass === 'bard' && isTutorialDone() && !isClassHintDone(BARD_HINT_KEY)) {
    requestAnimationFrame(() => showBardHint());
  }
  const ch = run?.chapter ?? 1;
  const screen = el(
    'div',
    { class: `combat-screen ch-${ch}${holding ? ' combat-won-hold' : ''}${isTargeting(state) ? ' targeting' : ''}` },
    renderTop(state),
    renderMid(state),
    el('div', { class: 'combat-hand-row' },
      renderHand(state),
      renderDeckPile(state),
    ),
    ...[renderPotionPanel(state), renderTargetHint(state)].filter((x): x is HTMLElement => !!x),
  );

  // Swipe-left to end turn (mobile) — skip if touch started in hand area
  let touchStartX = 0;
  let touchStartY = 0;
  let touchInHand = false;
  screen.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchInHand = !!(e.target as Element)?.closest?.('.combat-bottom');
  }, { passive: true });
  screen.addEventListener('touchend', (e) => {
    if (touchInHand) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (dx < -80 && Math.abs(dy) < 60 && state.phase === 'player') {
      screen.classList.add('swipe-flash');
      // 버튼·단축키와 같은 길로 끝낸다 — 고른 카드·물약을 풀고 적 공격 연출도 보인다.
      endTurnHotkey();
    }
  }, { passive: true });

  return screen;
}

/** 이번 턴에 받을 공격 피해 합계 — 적 예고를 하나씩 더하지 않아도 되게 (2026-12-01 편의 패치).
 *  적 턴 미리 보기(combat/preview.ts)로 실제 순서대로 센다: 내 턴 끝 방어도·풀리는 취약·적 턴 중 페이즈 전환·빙결.
 *  가시·반사처럼 내가 받는 쪽이 아닌 건 세지 않는다. */
export function turnIncoming(state: CombatState): number {
  return previewEnemyTurn(state).total;
}

function renderIncoming(state: CombatState): HTMLElement {
  if (state.phase !== 'player') return el('span');
  const pv = previewEnemyTurn(state);
  const total = pv.total;
  if (total <= 0) return el('span');
  const after = pv.after;
  const badge = el('span', {
    class: `incoming-badge${after === 0 ? ' safe' : ''}`,
    'data-tooltip': `${t('이번 턴 받을 피해')}: ${total}\n${t('방어도로 막고 남는 피해')}: ${after}`,
  });
  badge.innerHTML = after === 0
    ? `${ic('sword')} ${total} ${ic('shield')}`
    : pv.block > 0 ? `${ic('sword')} ${total}<span class="incoming-after">→ ${after}</span>` : `${ic('sword')} ${total}`;
  return badge;
}

/** 챕터 배경을 CSS url()로 — 한 번 만들어 둔다 */
const bgUrlCache = new Map<string, string>();
function combatBgUrl(svg: string | undefined): string | undefined {
  if (!svg) return undefined;
  let url = bgUrlCache.get(svg);
  if (!url) { url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`; bgUrlCache.set(svg, url); }
  return url;
}

/** 적 등장 연출을 이미 보여 준 전투 */
let introPlayedFor: CombatState | null = null;

function renderTop(state: CombatState): HTMLElement {
  const enemiesEl = el('div', { class: 'enemies' });
  const enemyRow = el('div', { style: { display: 'flex', gap: '32px' } });
  // 등장 연출은 전투마다 처음 그릴 때 한 번만. 예전엔 "1턴이면"이라, 첫 턴에 카드를 고르거나 낼
  // 때마다(다시 그릴 때마다) 적이 사라졌다 위에서 떨어지며 다시 나타났다 (2026-12-01).
  const intro = introPlayedFor !== state;
  introPlayedFor = state;
  for (let i = 0; i < state.enemies.length; i++) {
    const enemyEl = renderEnemy(state, state.enemies[i]);
    if (intro && state.enemies[i].hp > 0) {
      enemyEl.classList.add('enemy-intro');
      enemyEl.style.animationDelay = `${i * 120}ms`;
    }
    enemyRow.appendChild(enemyEl);
  }
  enemiesEl.appendChild(enemyRow);

  const log = el('div', { class: 'combat-log' });
  // 적 턴 요약: "── 턴 N" 마커 이후 로그를 하이라이트
  // 구분은 한국어 줄로 본다 — 예전엔 화면 글자로 봐서 영어에서는 적 턴 강조가 안 걸렸다.
  const turnMarkerPrefix = `── 턴 `;
  const recent = state.log.slice(-16);
  let inEnemySection = false;
  for (const entry of recent) {
    if (entry.ko.startsWith(turnMarkerPrefix)) inEnemySection = true;
    else if (entry.ko === '── 플레이어 턴 ──') inEnemySection = false;
    const cls = inEnemySection ? 'entry enemy-log' : 'entry';
    log.appendChild(el('div', { class: cls }, logText(entry)));
  }

  // 휴대폰에서는 적이 많으면 이 칸만 세로로 스크롤된다. 다시 그릴 때마다(카드 한 장마다) 맨 위로
  // 돌아가서 아래 적의 상태를 보려면 매번 다시 내려야 했다. 같은 전투 안에서는 자리를 지킨다.
  const top = el('div', { class: `combat-top${state.enemies.length >= 3 ? ' crowded' : ''}` }, enemiesEl, log);
  const ch = getRunOrNull()?.chapter ?? 1, region = activeRegion(getRunOrNull());
  const bg = combatBgUrl(region ? REGION_BG[region] : COMBAT_BG[ch]);
  const bgNarrow = combatBgUrl(region ? REGION_BG_NARROW[region] : COMBAT_BG_NARROW[ch]);
  if (bg) top.style.setProperty('--combat-bg', bg);
  if (bgNarrow) top.style.setProperty('--combat-bg-narrow', bgNarrow);
  top.addEventListener('scroll', () => { savedTopScroll = { state, y: top.scrollTop }; }, { passive: true });
  if (savedTopScroll?.state === state && savedTopScroll.y > 0) {
    const y = savedTopScroll.y;
    requestAnimationFrame(() => { top.scrollTop = y; });
  }
  return top;
}

function renderEnemy(state: CombatState, e: Enemy): HTMLElement {
  const dead = e.hp <= 0;
  const targetable =
    !dead &&
    ((selectedCardUid !== null && isCardEnemyTargeted(getSelectedCard(state))) ||
     (selectedPotionId !== null && POTION_DEFS[selectedPotionId]?.target === 'enemy'));

  const art = el('div', { class: 'enemy-art' });
  art.innerHTML = enemySvg(e.defId) || '👤';
  // 프레임 애니메이션 박자. 화면을 다시 그려도 처음부터 다시 돌지 않게 지금 시각만큼 앞당기고,
  // 같은 적 둘이 똑같이 움직이지 않게 자리마다 조금씩 어긋나게 한다.
  art.style.setProperty('--afo', `-${Math.round(performance.now() + state.enemies.indexOf(e) * 437)}ms`);

  const enemyHpPct = e.hp / e.maxHp;
  const hpFill = el('div', { class: 'fill', style: { width: `${enemyHpPct * 100}%` } });
  const enemyLowHp = e.hp > 0 && enemyHpPct <= 0.3;
  // HP 절반에서 강해지는 적(보스 13종 등)은 막대에 절반 눈금 — 언제 깨어나는지 미리 보인다. 깨어난 뒤엔 지운다
  const phaseDef = ENEMY_DEFS[e.defId]?.onHalfHp;
  const phaseAhead = !!phaseDef && !e.phaseTriggered && !dead;
  const enraged = !!phaseDef && !!e.phaseTriggered && !dead;
  const hpBar = el(
    'div',
    {
      class: `hp-bar ${enemyLowHp ? 'low-hp' : ''} ${phaseAhead ? 'has-phase' : ''}`,
      ...(phaseAhead ? { 'data-tooltip': t('HP 절반 아래로 떨어지면 강해집니다') } : {}),
    },
    ...(phaseAhead ? [el('div', { class: 'phase-tick' })] : []),
    ...[hpTrailEl(`e:${e.uid}`, enemyHpPct)].filter((x): x is HTMLElement => !!x),
    hpFill,
    (() => { const d = el('div', { class: 'text' }); d.innerHTML = `${e.hp}/${e.maxHp}${e.block > 0 ? ` ${ic('shield')}${e.block}` : ''}`; return d; })(),
  );

  const intent = e.intent;
  const preview = state.phase === 'player' ? previewEnemyTurn(state) : null;
  const ep = preview?.byEnemy.get(e);
  const display = buildIntentDisplay(intent, e, state.player, ep?.hits);
  // 이번 적 턴에 HP 절반을 넘어 강해진다 — 숫자는 이미 강해진 뒤로 셌다
  if (ep?.phase) display.symbol = `⚡${display.symbol}`;
  const isAttack = intent.kind === 'attack' || intent.kind === 'attack_block' || intent.kind === 'attack_buff';

  // Perfect guard(✓): 이번 턴 모든 적의 공격을 방어도로 다 막을 때만. 방어도는 적들이 나눠 깎으므로
  // 이 적 하나만 보고 판단하면 안 된다 — 9·8 공격에 방어도 11이면 둘 다 ✓인데 6이 들어왔다
  // (2026-12-02 제보). 아래 받을 피해 배지(turnIncoming)와 같은 합계를 쓴다.
  const totalIncoming = ep ? ep.hits.reduce((a, b) => a + b, 0)
    : intent.damage !== undefined ? modifiedAttackDamage(intent.damage, e as any, state.player as any) * (intent.hits ?? 1) : 0;
  // 빙결된 적은 이번 턴 행동하지 않는다(combat.ts 적 턴). 예고는 지운 줄로 남겨 다음에 뭘 할지는 보이게 한다
  // (2026-12-02 제보: 빙결인데 머리 위에 데미지가 그대로 떠 있었다). 받을 피해 합계도 이미 뺀다.
  const frozen = getStatus(e.statuses, 'freeze') > 0;
  const perfectGuard = !frozen && isAttack && totalIncoming > 0 && !!preview && preview.after === 0;

  const dangerHit = !frozen && isAttack && !perfectGuard && totalIncoming >= 20;
  const intentEl = el(
    'div',
    {
      class: `intent ${intent.kind === 'block' ? 'block' : ''} ${
        intent.kind === 'buff' ? 'buff' : ''
      } ${intent.kind === 'debuff' ? 'debuff' : ''} ${perfectGuard ? 'perfect-guard' : ''} ${dangerHit ? 'danger-hit' : ''} ${frozen ? 'frozen' : ''}`,
      'data-tooltip': frozen ? t('빙결: 이번 턴 행동하지 않습니다') : ep?.phase ? t('이번 턴에 HP 절반 아래로 떨어져 강해진 뒤 행동합니다') : perfectGuard ? t('안전: 방어도로 모두 막힘') : dangerHit ? t('큰 한방 — 대비하세요') : '',
    },
    frozen ? el('span', { class: 'frozen-mark' }, `${t('빙결')} `) : el('span'),
    isAttack
      ? el(
          'span',
          {},
          `${display.symbol} `,
          el('span', { class: `intent-dmg ${display.modClass}` }, display.damageText),
          display.totalText,
          display.suffix,
          perfectGuard ? el('span', { class: 'guard-mark' }, ' ✓') : el('span'),
        )
      : `${display.symbol} ${display.fallbackLabel}`,
  );

  const statuses = renderStatuses(e.statuses, e.uid);
  const freezeImm = e.freezeImmuneTurns ?? 0;
  if (freezeImm > 0) {
    const badge = el('div', { class: 'status buff st-freeze-immune', 'data-tooltip': `${t('빙결 면역')}: ${freezeImm}${t('턴 남음')}\n${t('빙결 해제 후 일정 턴 동안 빙결에 걸리지 않습니다.')}` });
    badge.innerHTML = `${ic('shield')} ${t('빙결 면역')} ${freezeImm}`;
    statuses.appendChild(badge);
  }

  const kbTargeted = getKeyboardTargetedEnemyUid(state) === e.uid;
  const enemyEl = el(
    'div',
    {
      class: `enemy ${dead ? 'dead' : ''} ${targetable ? 'targetable' : ''} ${kbTargeted ? 'kb-targeted' : ''} ${ENEMY_DEFS[e.defId]?.isBoss ? 'is-boss' : ''} ${e.affix ? `affix affix-${e.affix}` : ''} ${enraged ? 'enraged' : ''} ${e.defId === 'treasure_goblin' ? 'is-goblin' : ''} ${isFieldObject(e.defId) ? 'is-object' : ''}`,
      'data-enemy-uid': e.uid,
      onClick: () => {
        if (!targetable || dead) return;
        if (selectedPotionId) {
          applyPotionEnemy(state, selectedPotionId, e);
          selectedPotionId = null;
          rerender();
        } else if (selectedCardUid) {
          playSelectedCard(e);
        }
      },
    },
    intentEl,
    art,
    // 엘리트 변종 꼬리표 — 이름 위에 접두어, 누르면 무엇이 붙었나 (2026-12-18)
    ...(e.affix ? [el('div', { class: 'enemy-affix', 'data-tooltip': `${ELITE_AFFIXES[e.affix].name}\n${ELITE_AFFIXES[e.affix].desc(getRunOrNull()?.chapter ?? 1)}` }, ELITE_AFFIXES[e.affix].name)] : []),
    // 보물 고블린 — 언제 달아나나 (2026-12-21)
    ...(e.defId === 'treasure_goblin' && !dead ? [fleeTag(e)] : []),
    // 전장 물체 — 적이 아니라 놓인 것. 남겨도 이긴다 (2026-12-24)
    ...(isFieldObject(e.defId) ? [el('div', { class: 'enemy-object-tag', 'data-tooltip': `${enemyName(e.defId)}\n${fieldObjectDesc(e.defId, getRunOrNull())}\n${t('남겨 두어도 다른 적을 모두 쓰러뜨리면 이긴다.')}` }, t('전장 물체'))] : []),
    el('div', { class: 'enemy-name' }, enemyName(e.defId)),
    hpBar,
    statuses,
  );
  const bubble = dead ? null : phaseBubbleFor(e.uid);
  if (bubble) enemyEl.appendChild(bubble);

  return enemyEl;
}

function fleeTag(e: Enemy): HTMLElement {
  const left = TREASURE_GOBLIN.fleeTurn - e.turn + 1;
  const text = left <= 1 ? t('이번 턴 끝에 달아난다!') : t('달아나기까지 {n}턴').replace('{n}', String(left));
  return el('div', {
    class: `enemy-flee ${left <= 1 ? 'last' : ''}`,
    'data-tooltip': t('달아나기 전에 잡으면 골드 자루를 떨어뜨립니다. 치지는 않습니다.'),
  }, `💨 ${text}`);
}

const prevStatusKeys = new Map<string, Set<string>>();

function renderStatuses(s: Record<string, number | undefined>, ownerId = '_player'): HTMLElement {
  const row = el('div', { class: 'statuses' });
  const prev = prevStatusKeys.get(ownerId) ?? new Set();
  const cur = new Set<string>();
  for (const [k, v] of Object.entries(s)) {
    if (!v) continue;
    const info = STATUS_INFO[k as keyof typeof STATUS_INFO];
    if (!info) continue;
    cur.add(k);
    const key = k as keyof typeof STATUS_INFO;
    const isNew = !prev.has(k);
    if (isNew) noteStatusSeen(k);
    const icon = STATUS_ICON[key] ?? '';
    const statusEl = el(
      'div',
      {
        class: `status ${info.buff ? 'buff' : 'debuff'} st-${key} ${isNew ? 'status-new' : ''}`,
        'data-tooltip': getStatusTooltip(key, v),
      },
    );
    // 휴대폰에서는 아이콘과 숫자만 보인다(style.css .st-short). 이름·남은 턴·누적 합은 누르면 뜨는 설명에 있다.
    // 전부 적으면 적 2~3마리에 상태가 서너 개씩 붙었을 때 적이 세로로 쌓여 손패가 화면 밖으로 밀려났다.
    // 견고·방패 광휘는 %다. 숫자만 두면 방어도 50으로 읽혔다(2026-12-08 방패기사).
    const short = key === 'bulwark' || key === 'radiant_shield' ? getStatusValueLabel(key, v) : String(v);
    statusEl.innerHTML = `${icon} <span class="st-full">${info.name} ${getStatusValueLabel(key, v)}</span><span class="st-short">${short}</span>`;
    row.appendChild(statusEl);
  }
  prevStatusKeys.set(ownerId, cur);
  return row;
}

/**
 * 음유시인 선율 표시: 도·미·솔 세 칸에 이어 온 음은 켜고 다음 음은 깜빡인다. 음표 카드가 덱에 있을 때만.
 * 누르면 규칙과 이번 전투 화음 수.
 */
function renderMelodyBadge(state: CombatState): HTMLElement | null {
  const run = getRunOrNull();
  const hasNotes = run?.characterClass === 'bard'
    || [...state.player.hand, ...state.player.draw, ...state.player.discard].some((c) => getEffectiveDef(c).note);
  if (!hasNotes) return null;
  const at = state.flags.melody ?? 0;
  const chords = state.flags.chords ?? 0;
  const badge = el('span', {
    class: 'melody-badge',
    'data-tooltip': `${t('선율')}: ${t('음표 카드를 도→미→솔 순서로 내면 선율이 한 음씩 이어진다. 순서가 아닌 음은 선율을 끊지 않고, 턴이 넘어가도 이어진다.')}\n${t('다음 음')}: ${noteLabel(nextNote(state))} · ${t('화음')} ${chords}`,
  });
  MELODY_NOTES.forEach((n, i) => {
    badge.appendChild(el('span', { class: `melody-note note-${n} ${i < at ? 'done' : i === at ? 'next' : ''}` }, noteLabel(n)));
  });
  return badge;
}

function renderMid(state: CombatState): HTMLElement {
  const p = state.player;
  const energy = el('div', { class: 'energy-orb' }, `${p.energy}`);

  const hpPct = p.hp / p.maxHp;
  const hpFill = el('div', {
    class: 'fill',
    style: { width: `${hpPct * 100}%` },
  });
  const lowHp = p.hp > 0 && hpPct <= 0.3;
  const hpBar = el(
    'div',
    { class: `hp-bar player-hp-bar ${lowHp ? 'low-hp' : ''}`, style: { width: '180px' } },
    ...[hpTrailEl('player', hpPct)].filter((x): x is HTMLElement => !!x),
    hpFill,
    el('div', { class: 'text' }, `${p.hp}/${p.maxHp}`),
  );

  const blockBadge = p.block > 0 ? (() => { const d = el('span', { class: 'block-badge' }); d.innerHTML = `${ic('shield')} ${p.block}`; return d; })() : el('span');
  const incomingBadge = renderIncoming(state);

  const run = getRunOrNull();
  const goldBadge = (() => { const d = el('span', { class: 'gold-badge' }); d.innerHTML = `${ic('gold')} ${run?.player.gold ?? 0}`; return d; })();

  const diceBadge = run?.characterClass === 'gambler' && state.flags.diceRoll
    ? (() => {
        const cls = state.flags.diceRoll! >= 5 ? 'dice-high' : state.flags.diceRoll! <= 1 ? 'dice-low' : '';
        const badge = el('span', {
          class: `dice-badge ${cls}`,
          'data-tooltip': `${t('이번 턴 주사위')}: ${state.flags.diceRoll}${state.flags.fixedDice ? `\n${t('다음 턴 고정')}: ${state.flags.fixedDice}` : ''}${state.flags.diceBonus ? `\n${t('다음 턴 더하기')}: +${state.flags.diceBonus}` : ''}${state.flags.diceReroll ? `\n${t('리롤 활성')}` : ''}${state.flags.diceMinimum ? `\n${t('최솟값')}: ${state.flags.diceMinimum}` : ''}`,
        });
        badge.innerHTML = `🎲 ${state.flags.diceRoll}${state.flags.fixedDice ? ` <span class="dice-next">→${state.flags.fixedDice}</span>` : ''}${state.flags.diceBonus ? ` <span class="dice-next">+${state.flags.diceBonus}</span>` : ''}`;
        return badge;
      })()
    : null;

  const melodyBadge = renderMelodyBadge(state);
  // 동행 용병 (content/companions.ts) — 아이콘과 남은 전투 수, 누르면 하는 일
  const compRun = getRunOrNull();
  const compId = activeCompanion(compRun);
  const companionBadge = compId && compRun?.companion
    ? el('span', {
        class: `companion-badge comp-${compId}`,
        'data-tooltip': `${COMPANION_DEFS[compId].name} — ${COMPANION_DEFS[compId].desc}\n${t('함께할 전투')}: ${compRun.companion.left}`,
      }, el('span', { class: 'cb-icon' }, COMPANION_DEFS[compId].icon), el('span', { class: 'cb-left' }, String(compRun.companion.left)))
    : null;
  const playerStats = el(
    'div',
    { class: 'player-stats' },
    energy,
    ...(diceBadge ? [diceBadge] : []),
    ...(companionBadge ? [companionBadge] : []),
    ...(melodyBadge ? [melodyBadge] : []),
    hpBar,
    blockBadge,
    incomingBadge,
    goldBadge,
    renderStatuses(p.statuses),
  );

  const pileLink = (label: string, cards: typeof p.draw, opts: { shuffleHint?: boolean; cls?: string } = {}) =>
    el('span', {
      class: opts.cls ? `pile-link ${opts.cls}` : 'pile-link',
      onClick: () => openDeckOverlay(cards, { title: label, shuffleHint: opts.shuffleHint, emptyText: t('비어있습니다.') }),
    }, `${label}: ${cards.length}`);

  const piles = el(
    'div',
    { class: 'pile-counts' },
    pileLink(t('덱'), p.draw, { shuffleHint: true, cls: 'pile-draw' }),
    pileLink(t('버림'), p.discard),
    pileLink(t('소멸'), p.exhaust),
    el('span', {
      class: 'pile-link',
      onClick: () => openDeckOverlay(p.deck, { title: t('덱') }),
    }, t('덱')),
  );

  // 낭비 경고: 사용 가능한 카드가 있는데 턴 끝내려 하면 한 번 흔들어 알림
  const hasPlayable = state.player.hand.some((c) => {
    const def = getEffectiveDef(c);
    return state.player.energy >= playCost(def.cost) && !isCurseLike(def.id);
  });
  const endTurn = el(
    'button',
    {
      class: `end-turn-btn ${hasPlayable && state.player.energy > 0 ? 'warn' : ''}`,
      // 휴대폰에서 버튼 아래 "← 스와이프" 안내로 보인다 (style.css의 ::after). CSS에 글자를
      // 적어 두면 번역이 안 돼서 영어 모드에도 한국어가 나왔다.
      'data-hint': t('← 스와이프'),
      onClick: (ev: MouseEvent) => {
        const btn = ev.currentTarget as HTMLElement;
        // First click on a wasteful turn: shake + arm; second click within 2s: proceed
        if (hasPlayable && state.player.energy > 0 && !btn.dataset.armed) {
          btn.classList.remove('shake');
          void btn.offsetWidth;
          btn.classList.add('shake');
          btn.dataset.armed = '1';
          btn.title = t('에너지가 남았어요. 한 번 더 누르면 턴이 끝납니다.');
          setTimeout(() => {
            btn.classList.remove('shake');
            delete btn.dataset.armed;
            btn.title = '';
          }, 2000);
          return;
        }
        selectedCardUid = null;
        playSfx('turn_end');
        const before = snapshotFx(state);
        endPlayerTurn(state);
        // 새 턴의 "턴 종료" 버튼이 같은 자리에 다시 생긴다. 두 번 눌러 새 손패를 버리지 않게.
        holdTaps();
        detectEnemyTurnFx(state, before);
        rerender();
        flushEnemyTurnFx();
      },
    },
    t('턴 종료'),
    ...(isTouchOnly() ? [] : [el('span', { class: 'kbd-hint' }, '(E)')]),
  );

  const relicBar = run ? renderRelicBar(run.player.relics) : el('div');
  const potionBar = renderPotionBar(state);

  const gearBtn = el('button', {
    class: 'combat-gear',
    onClick: (e: Event) => {
      e.stopPropagation();
      const existing = document.querySelector('.combat-audio-panel');
      if (existing) { existing.remove(); return; }
      const panel = buildAudioPanel();
      document.getElementById('app')!.appendChild(panel);
    },
  });
  gearBtn.innerHTML = ic('gear');

  const helpBtn = el('button', {
    class: 'combat-help',
    title: t('도움말'),
    onClick: (e: Event) => {
      e.stopPropagation();
      setScreen('help');
    },
  }, '?');

  return el('div', { class: 'combat-mid' }, playerStats, relicBar, potionBar, piles, endTurn, helpBtn, gearBtn);
}

/** 전투 중 ⚙ 소리·진동 창 (테스트에서도 연다) */
export function buildAudioPanel(): HTMLElement {
  const overlay = el('div', { class: 'combat-audio-panel' });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });

  const box = el('div', { class: 'combat-audio-box' });

  const rebuild = () => {
    box.innerHTML = '';
    const muted = getMuted();
    box.appendChild(el('button', {
      class: 'audio-toggle',
      onClick: () => { setMuted(!getMuted()); if (!getMuted()) playSfx('click'); rebuild(); },
    }, muted ? `🔇 ${t('음소거')}` : `🔊 ${t('음향 ON')}`));
    if (!muted) {
      box.appendChild(el('input', {
        type: 'range', min: '0', max: '100',
        value: String(Math.round(getVolume() * 100)),
        class: 'volume-slider',
        onInput: (e: Event) => setVolume(parseInt((e.target as HTMLInputElement).value, 10) / 100),
      }));
    }
    const bgmM = getBgmMuted();
    box.appendChild(el('button', {
      class: 'audio-toggle',
      onClick: () => { setBgmMuted(!getBgmMuted()); rebuild(); },
    }, bgmM ? '🎵 BGM OFF' : '🎵 BGM ON'));
    if (!bgmM) {
      box.appendChild(el('input', {
        type: 'range', min: '0', max: '100',
        value: String(Math.round(getBgmVolume() * 100)),
        class: 'volume-slider',
        onInput: (e: Event) => setBgmVolume(parseInt((e.target as HTMLInputElement).value, 10) / 100),
      }));
    }
    hapticsControls(rebuild).forEach((c) => box.appendChild(c));
    box.appendChild(el('button', {
      style: { fontSize: '12px', padding: '6px 16px', marginTop: '4px' },
      onClick: () => overlay.remove(),
    }, t('닫기')));
  };

  rebuild();
  overlay.appendChild(box);
  return overlay;
}

// Preserve hand scroll position across rerenders
let savedHandScroll = 0;

// 손패 넘기기 알림 — 휴대폰에선 손패 5장 중 3장 반만 보이고 나머지는 옆으로 밀어야 나온다.
// 처음 하는 사람은 카드가 3장뿐인 줄 안다(2026-12-03 첫 실행 따라가기). 손패가 넘치는 전투의 첫 턴에
// 살짝 밀었다 되돌려 보여 준다. 한 번이라도 손으로 밀어 봤으면 그 뒤론 안 한다.
const HAND_SWIPED_KEY = 'dod_hand_swiped';
let handNudged = false;
function handSwipedBefore(): boolean {
  try { return localStorage.getItem(HAND_SWIPED_KEY) === '1'; } catch { return true; }
}
function maybeNudgeHand(hand: HTMLElement, state: CombatState): void {
  if (handNudged || state.turn !== 1 || handSwipedBefore()) return;
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch { return; }
  setTimeout(() => {
    if (handNudged || !hand.isConnected || hand.scrollWidth <= hand.clientWidth + 20 || hand.scrollLeft > 0) return;
    handNudged = true;
    hand.scrollTo({ left: 80, behavior: 'smooth' });
    setTimeout(() => { if (hand.isConnected) hand.scrollTo({ left: 0, behavior: 'smooth' }); }, 650);
  }, 900);
}
/** 적 칸 세로 스크롤 자리 (전투가 바뀌면 버린다) */
let savedTopScroll: { state: CombatState; y: number } | null = null;
// Track which card UIDs were in hand last render — newly drawn cards animate in
let previousHandUids = new Set<string>();

function renderHand(state: CombatState): HTMLElement {
  const hand = el('div', { class: 'combat-bottom' });
  hand.addEventListener('scroll', () => { savedHandScroll = hand.scrollLeft; });
  // 손가락으로 밀었으면 알림은 이제 그만
  hand.addEventListener('touchmove', () => { try { localStorage.setItem(HAND_SWIPED_KEY, '1'); } catch { /* noop */ } }, { passive: true, once: true });
  const inner = el('div', { class: 'hand-cards' });
  const newHandUids = new Set<string>();
  // 턴 중에 뽑은 카드는 맨 왼쪽에 들어온다(combat/effects.ts drawCards) — 손패를 밀어 둔 채였으면 처음으로 되돌려 보이게
  const drewToFront = !!state.flags.drawToFront && previousHandUids.size > 0 && state.player.hand.some((c) => !previousHandUids.has(c.uid));
  if (drewToFront) savedHandScroll = 0;
  state.player.hand.forEach((c, i) => {
    const isFresh = !previousHandUids.has(c.uid);
    newHandUids.add(c.uid);
    const cardEl = renderCard(state, c, i);
    if (isFresh) {
      cardEl.classList.add('card-fresh');
      cardEl.style.animationDelay = `${i * 55}ms`;
      const capturedIdx = i;
      requestAnimationFrame(() => spawnDrawFromDeck(cardEl, capturedIdx * 55));
    }
    inner.appendChild(cardEl);
  });
  // Fan spread: apply subtle rotation when 3+ cards in hand
  const count = state.player.hand.length;
  if (count >= 3) {
    const cards = inner.children;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i] as HTMLElement;
      const mid = (count - 1) / 2;
      const angle = (i - mid) * 3;
      // 가운데를 들어 올려 부채꼴을 만든다. 예전엔 바깥 카드를 내려서, 휴대폰에서 기울어진
      // 바깥 카드 아래 모서리가 화면 밖으로 3~4px 잘렸다.
      const yOff = (Math.abs(i - mid) - mid) * 4;
      card.style.transform = `rotate(${angle}deg) translateY(${yOff}px)`;
      card.style.transformOrigin = 'bottom center';
    }
  }
  hand.appendChild(inner);
  previousHandUids = newHandUids;
  // Restore on next frame so the layout is settled
  // 뽑아서 왼쪽으로 갈 땐 맨 앞으로. 새 카드가 들어오는 애니메이션 동안 휴대폰 손패의 카드 맞춤 스크롤
  // (scroll-snap)이 위치를 다시 옮겨서(375px에서 0 → 98) 들어오는 동안만 맞춤을 끈다
  if (drewToFront) hand.style.scrollSnapType = 'none';
  requestAnimationFrame(() => {
    if (drewToFront) savedHandScroll = 0;
    hand.scrollLeft = savedHandScroll;
    maybeNudgeHand(hand, state);
  });
  if (drewToFront) setTimeout(() => { hand.scrollLeft = 0; hand.style.scrollSnapType = ''; }, 700 + count * 55);
  return hand;
}

function renderDeckPile(state: CombatState): HTMLElement {
  const count = state.player.draw.length;
  const frame = getCardFrame();
  installFrameStyles();
  const pile = el('div', {
    class: `deck-pile frame-${frame}`,
    'data-tooltip': `${t('드로우 더미')}: ${count}${t('장')}`,
    onClick: () => openDeckOverlay(state.player.draw, { title: t('드로우'), shuffleHint: true, emptyText: t('비어있습니다.') }),
  });
  const stackCount = Math.min(count, 5);
  for (let i = 0; i < stackCount; i++) {
    const isTop = i === stackCount - 1;
    const card = el('div', { class: `deck-pile-card${isTop ? ' top' : ''}`, style: { bottom: `${i * 3}px`, backgroundImage: cardBackUrl(frame), backgroundSize: '100% 100%' } });
    pile.appendChild(card);
  }
  pile.appendChild(el('div', { class: 'deck-pile-count' }, String(count)));
  return pile;
}

function spawnDrawFromDeck(cardEl: HTMLElement, delay: number): void {
  const deckEl = document.querySelector('.deck-pile');
  if (!deckEl) return;
  const deckRect = deckEl.getBoundingClientRect();
  const frame = getCardFrame();
  const flyCard = document.createElement('div');
  flyCard.className = `deck-fly-card frame-${frame}`;
  flyCard.style.backgroundImage = cardBackUrl(frame);
  flyCard.style.backgroundSize = '100% 100%';
  flyCard.style.left = `${deckRect.left + deckRect.width / 2 - 40}px`;
  flyCard.style.top = `${deckRect.top + deckRect.height / 2 - 55}px`;
  flyCard.style.animationDelay = `${delay}ms`;
  document.body.appendChild(flyCard);
  setTimeout(() => {
    const targetRect = cardEl.getBoundingClientRect();
    if (targetRect.width === 0) { flyCard.remove(); return; }
    const dx = targetRect.left + targetRect.width / 2 - 40 - parseFloat(flyCard.style.left);
    const dy = targetRect.top + targetRect.height / 2 - 55 - parseFloat(flyCard.style.top);
    flyCard.style.setProperty('--fly-dx', `${dx}px`);
    flyCard.style.setProperty('--fly-dy', `${dy}px`);
    flyCard.classList.add('flying');
    const sx = parseFloat(flyCard.style.left) + 40, sy = parseFloat(flyCard.style.top) + 55;
    drawTrail(frame, { x: sx, y: sy }, { x: sx + dx, y: sy + dy });
    setTimeout(() => flyCard.remove(), 400 + delay);
  }, 10 + delay);
}

function renderCard(state: CombatState, c: CardInstance, idx: number): HTMLElement {
  const def = getEffectiveDef(c);
  const inPlayerPhase = state.phase === 'player';
  const cost = playCost(def.cost);
  const curse = isCurseLike(def.id);
  const canAfford = !curse && state.player.energy >= cost;
  const canPlay = inPlayerPhase && canAfford;
  const noEnergy = inPlayerPhase && !canAfford && !curse;
  const selected = selectedCardUid === c.uid;
  const hotkey = idx < 9 ? String(idx + 1) : '';
  // 힘/약화/취약을 반영한 실제 데미지 — 첫 생존 적 기준 (적별 정확한 값은 호버 미리보기)
  const hitsEnemy = def.target === 'enemy' || def.target === 'all_enemies' || def.target === 'random_enemy';
  const firstAlive = state.enemies.find((e) => e.hp > 0);
  const dmgVsFirst = hitsEnemy && firstAlive ? computeCardDamageVsEnemy(c, state, firstAlive) : 0;
  const live = liveDesc(def, state);
  const upLevel = c.upgraded ?? 0;
  const upgraded = upLevel >= 1;
  const upgradedPlus = upLevel >= 2;
  // 음유시인: 지금 내면 선율을 잇는 카드는 빛나고, 화음을 완성하는 카드는 더 밝게
  const melody = inPlayerPhase && !curse ? melodyOutcome(state, def.note) : { inMelody: false, chord: false };
  const melodyCls = melody.chord ? 'note-chord' : melody.inMelody ? 'note-next' : '';
  return el(
    'div',
    {
      class: `card ${def.type} rarity-${def.rarity} ${melodyCls} ${curse ? 'curse' : ''} ${canPlay ? '' : 'disabled'} ${noEnergy ? 'no-energy' : ''} ${selected ? 'selected' : ''} ${upgraded ? 'upgraded' : ''} ${upgradedPlus ? 'upgraded-plus' : ''} frame-${getCardFrame()} ${c.shiny ? 'shiny' : ''}`,
      'data-card-uid': c.uid,
      onMouseEnter: () => onCardHover(c.uid),
      onMouseLeave: () => onCardHover(null),
      onClick: (e: MouseEvent) => {
        if (!canPlay) return;
        // 더블클릭/분리된 DOM 재발동 방어: 이 카드가 아직 손패에 있고
        // 현재 에너지로 낼 수 있을 때만 진행
        const live = getCombatOrNull();
        if (!live || live.phase !== 'player') return;
        if (!live.player.hand.some((h) => h.uid === c.uid)) return;
        if (live.player.energy < cost) return;
        if (def.target === 'enemy') {
          selectedCardUid = selected ? null : c.uid;
          // Selecting an enemy-target card cancels any pending potion targeting
          if (!selected) selectedPotionId = null;
          rerender();
        } else {
          selectedCardUid = null;
          spawnCardPlayAnim(e.currentTarget as HTMLElement, { exhaust: !!def.exhaust });
          const before = snapshotFx(state);
          state.player.energy -= cost;
          playSfx(def.type === 'attack' ? 'card_attack' : def.type === 'skill' ? 'card_skill' : 'card_power');
          haptic('tap');
          playCard(state, c, null, (make) => state.log.push(logLine(make)));
          checkCombatEnd(state);
          detectFx(state, before);
          rerender();
          flushFx();
          maybeAutoEndTurn(state);
        }
      },
    },
    // 단축키 표시는 키보드가 있는 PC에서만 (2026-12-03 실시간 피드백: 앱·폰에선 쓸모없는 숫자였다.
    // 예전엔 폭 600px 이하에서만 CSS로 숨겨 큰 폰·태블릿·가로 화면에는 떴다)
    hotkey && !isTouchOnly() ? el('div', { class: 'card-hotkey' }, hotkey) : el('div'),
    el('div', { class: 'card-cost' }, cost < 0 ? 'X' : String(cost)),
    cardName(def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, live.node),
    // 합계 "↦"는 여러 번 치거나 적 취약·조건 보너스로 설명 숫자와 달라질 때만 — 같으면 설명 숫자로 충분하다
    dmgVsFirst > 0 && !(live.dmg.length === 1 && live.dmg[0] === dmgVsFirst)
      ? el('div', { class: 'card-dmg' }, `↦ ${dmgVsFirst}`)
      : el('div'),
    el('div', { class: 'card-type' }, typeLabel(def.type)),
    ...shinyBits(c.shiny), ...sealBits(c),
  );
}

let lastPotionUseAt = -Infinity;

function renderPotionBar(state: CombatState): HTMLElement {
  const run = getRunOrNull();
  if (!run) return el('div');
  const bar = el('div', { class: 'potion-bar' });
  const MAX_POTIONS = 3;
  for (let i = 0; i < MAX_POTIONS; i++) {
    const potionId = run.player.potions[i];
    if (potionId) {
      const def = POTION_DEFS[potionId];
      const isSelected = selectedPotionId === potionId;
      bar.appendChild(
        el('div', {
          class: `potion-slot filled ${isSelected ? 'selected' : ''}`,
          // 터치는 누르면 물약 창이 설명을 보여 준다 — 떠 있는 설명까지 겹쳐 뜨지 않게 마우스에서만
          ...(isTouchOnly() ? {} : { 'data-tooltip': `${def.name}\n${def.description}` }),
          onClick: () => {
            if (state.phase !== 'player') return;
            // 마신 물약이 빠지면 다음 물약이 같은 칸으로 밀려온다. 두 번 눌러서 그것까지 마시지 않게.
            if (performance.now() - lastPotionUseAt < 400) return;
            // 2026-12-03 실시간 피드백: 내 몸에 쓰는 물약은 누르자마자 마셔져서(설명을 보려던 탭까지),
            // 적에게 쓰는 물약은 골라져도 적을 누르라는 표시가 없었다. 이제 어느 물약이든 누르면 고르고,
            // 아래 물약 창에서 설명을 보고 "사용"하거나(적 물약은 적을 누른다) 취소한다.
            selectedPotionId = isSelected ? null : potionId;
            if (!isSelected) selectedCardUid = null;
            rerender();
          },
        }, (() => { const ps = POTION_SVG[potionId]; if (ps) { const d = document.createElement('span'); d.innerHTML = ps; return d; } return document.createTextNode(def.name[0]); })()),
      );
    } else {
      bar.appendChild(el('div', { class: 'potion-slot empty', 'data-tooltip': `${t('물약 슬롯')} ${i + 1} (${t('비어있음')})` }, ''));
    }
  }
  const filledCount = run.player.potions.filter(Boolean).length;
  bar.appendChild(el('span', { style: { fontSize: '10px', color: 'var(--muted)', alignSelf: 'center' } }, `${filledCount}/${MAX_POTIONS}`));
  return bar;
}

/** 적을 골라야 하는 중인가 (적에게 쓰는 물약, 대상 카드) */
function isTargeting(state: CombatState): boolean {
  if (state.phase !== 'player') return false;
  if (selectedPotionId) return POTION_DEFS[selectedPotionId]?.target === 'enemy';
  return selectedCardUid !== null && isCardEnemyTargeted(getSelectedCard(state));
}

/** 고른 물약 창 — 이름·설명, 쓰는 법, 사용·취소 */
function renderPotionPanel(state: CombatState): HTMLElement | null {
  const run = getRunOrNull();
  if (!run || !selectedPotionId || state.phase !== 'player') return null;
  const id = selectedPotionId;
  if (!run.player.potions.includes(id)) { selectedPotionId = null; return null; }
  const def = POTION_DEFS[id];
  const toEnemy = def.target === 'enemy';
  const alive = aliveEnemies(state);
  const icon = el('div', { class: 'pp-icon' });
  icon.innerHTML = POTION_SVG[id] ?? '';
  const use = (enemy: Enemy | null) => {
    lastPotionUseAt = performance.now();
    if (enemy) applyPotionEnemy(state, id, enemy); else applyPotionSelf(state, id);
    selectedPotionId = null;
    holdTaps();
    rerender();
  };
  const buttons = el('div', { class: 'pp-buttons' },
    ...(!toEnemy || alive.length === 1
      ? [el('button', { class: 'pp-use', onClick: () => use(toEnemy ? alive[0] : null) }, toEnemy ? t('던지기') : t('마시기'))]
      : []),
    el('button', { class: 'pp-cancel', onClick: () => { selectedPotionId = null; rerender(); } }, t('취소')),
  );
  const hint = toEnemy
    ? (() => { const d = el('div', { class: 'pp-hint' }); d.innerHTML = alive.length === 1 ? `🎯 ${t('적을 누르거나 던지기')}` : `🎯 ${t('쓸 적을 누르세요')}`; return d; })()
    : null;
  return el('div', { class: `potion-panel${toEnemy ? ' to-enemy' : ''}`, role: 'dialog' },
    el('div', { class: 'pp-head' }, icon,
      el('div', { class: 'pp-text' },
        el('div', { class: 'pp-name' }, def.name),
        el('div', { class: 'pp-desc' }, def.description),
      ),
    ),
    ...(hint ? [hint] : []),
    buttons,
  );
}

/** 대상 카드를 골랐을 때 — 적을 누르라는 안내 (물약은 물약 창이 알려 준다) */
function renderTargetHint(state: CombatState): HTMLElement | null {
  if (selectedPotionId || !isTargeting(state)) return null;
  const d = el('div', { class: 'target-hint' });
  d.innerHTML = `🎯 ${t('대상 적을 누르세요')}`;
  return d;
}

/** 첫 모험 과제 "물약 쓰기" (first-quests.ts) */
function noteQuestPotion(): void {
  const q = markQuest('potion');
  if (q) showQuestToast(q);
}

function applyPotionSelf(state: CombatState, potionId: string): void {
  if (!usePotion(state, getRunOrNull()!, potionId, null)) return;
  playSfx('potion');
  noteQuestPotion();
}

function applyPotionEnemy(state: CombatState, potionId: string, enemy: Enemy): void {
  if (!usePotion(state, getRunOrNull()!, potionId, enemy)) return;
  playSfx('potion');
  noteQuestPotion();
  checkCombatEnd(state);
}

function typeLabel(ty: string): string {
  if (ty === 'attack') return t('공격');
  if (ty === 'skill') return t('방어');
  return t('효과');
}

function isCardEnemyTargeted(c: CardInstance | null): boolean {
  if (!c) return false;
  return getEffectiveDef(c).target === 'enemy';
}

function getSelectedCard(state: CombatState): CardInstance | null {
  if (!selectedCardUid) return null;
  return state.player.hand.find((c) => c.uid === selectedCardUid) ?? null;
}

function playSelectedCard(target: Enemy): void {
  const state = getCombat();
  if (state.phase !== 'player') return;
  const card = getSelectedCard(state);
  if (!card) return;
  // 카드가 아직 손패에 있는지 확인 (더블클릭/stale 방어)
  if (!state.player.hand.some((h) => h.uid === card.uid)) { selectedCardUid = null; return; }
  const def = getEffectiveDef(card);
  const cost = playCost(def.cost);
  if (state.player.energy < cost) return;
  const selectedEl = document.querySelector('.card.selected') as HTMLElement | null;
  if (selectedEl) spawnCardPlayAnim(selectedEl, { exhaust: !!def.exhaust });
  const before = snapshotFx(state);
  state.player.energy -= cost;
  selectedCardUid = null;
  playSfx(def.type === 'attack' ? 'card_attack' : def.type === 'skill' ? 'card_skill' : 'card_power');
  haptic('tap');
  playCard(state, card, target, (make) => state.log.push(logLine(make)));
  checkCombatEnd(state);
  detectFx(state, before);
  rerender();
  flushFx();
  maybeAutoEndTurn(state);
}

function maybeAutoEndTurn(state: CombatState): void {
  if (!getSettings().autoEndTurn) return;
  if (state.phase !== 'player') return;
  const canPlayAny = (s: CombatState) => s.player.hand.some((c) => {
    const d = getEffectiveDef(c);
    return s.player.energy >= playCost(d.cost) && !isCurseLike(d.id);
  });
  if (canPlayAny(state)) return;
  const turn = state.turn;
  setTimeout(() => {
    const live = getCombatOrNull();
    if (!live || live.phase !== 'player' || getScreen() !== 'combat') return;
    // 0.4초 사이에 직접 턴을 끝냈으면(다음 턴이 시작됨) 또 끝내지 않는다 — 새 손패를 통째로 버렸다.
    // 그 사이 에너지 물약 등으로 낼 카드가 생겼어도 멈춘다.
    if (live !== state || live.turn !== turn || canPlayAny(live)) return;
    selectedCardUid = null;
    playSfx('turn_end');
    const before = snapshotFx(live);
    endPlayerTurn(live);
    detectEnemyTurnFx(live, before);
    rerender();
    flushEnemyTurnFx();
  }, 400);
}

function checkCombatEnd(state: CombatState): void {
  // 내 턴에 스스로 HP를 깎아(피의 일격 같은 HP 소모, 가시 반사) 0이 되면 바로 진다.
  // 예전엔 턴을 끝낼 때까지 살아 있어서, 0 HP로 계속 카드를 내거나 물약으로 되살아났다.
  if (state.player.hp <= 0) {
    state.phase = 'lost';
    return;
  }
  if (foesDown(state)) {
    state.phase = 'won';
  }
}

function checkCombatAchievements(state: CombatState): void {
  const strength = state.player.statuses.strength ?? 0;
  if (strength >= 8) checkStrength(strength);
  if (state.player.block >= 50) checkBlock(state.player.block);
  for (const e of state.enemies) {
    const fz = e.statuses.freeze ?? 0;
    if (fz >= 4) checkFreezeChain(fz);
    const poison = e.statuses.poison ?? 0;
    if (poison >= 20) checkPoison(poison);
  }
}



// ──────────────────────────────────────────────────────────────
// Keyboard shortcuts
// ──────────────────────────────────────────────────────────────
let targetedEnemyIdx = 0; // for Tab cycling

function aliveEnemies(state: CombatState): Enemy[] {
  return state.enemies.filter((e) => e.hp > 0);
}

function playCardWithFx(state: CombatState, card: CardInstance, target: Enemy | null): void {
  if (state.phase !== 'player') return;
  // 카드가 아직 손패에 있을 때만 진행 (핫키 연타/stale 방어)
  if (!state.player.hand.some((h) => h.uid === card.uid)) return;
  const def = getEffectiveDef(card);
  if (isCurseLike(def.id)) return;
  const cost = playCost(def.cost);
  if (state.player.energy < cost) return;
  playSfx(def.type === 'attack' ? 'card_attack' : def.type === 'skill' ? 'card_skill' : 'card_power');
  haptic('tap');
  const handCards = document.querySelectorAll('.hand-cards .card');
  const idxInHand = state.player.hand.findIndex((c) => c.uid === card.uid);
  if (idxInHand >= 0 && handCards[idxInHand]) {
    let targetEl: HTMLElement | undefined;
    if (def.type === 'attack' && target) {
      targetEl = document.querySelector(`[data-enemy-uid="${target.uid}"]`) as HTMLElement | undefined ?? undefined;
    }
    spawnCardPlayAnim(handCards[idxInHand] as HTMLElement, { exhaust: !!def.exhaust, targetEl });
  }
  const before = snapshotFx(state);
  state.player.energy -= cost;
  selectedCardUid = null;
  playCard(state, card, target, (make) => state.log.push(logLine(make)));
  checkCombatEnd(state);
  detectFx(state, before);
  rerender();
  flushFx();
  maybeAutoEndTurn(state); // 단축키로 낼 때만 빠져 있었다 (2026-12-30)
}

function selectOrPlayCard(card: CardInstance): void {
  const state = getCombat();
  const def = getEffectiveDef(card);
  if (isCurseLike(def.id)) return;
  if (state.player.energy < playCost(def.cost)) return;

  if (def.target === 'enemy') {
    const alive = aliveEnemies(state);
    if (alive.length === 0) return;
    if (alive.length === 1) {
      // Auto-target single enemy
      playCardWithFx(state, card, alive[0]);
    } else {
      // Toggle selection / let user click target or press number again
      const wasSelected = selectedCardUid === card.uid;
      selectedCardUid = wasSelected ? null : card.uid;
      if (!wasSelected) selectedPotionId = null; // newly selecting card cancels pending potion
      targetedEnemyIdx = 0;
      rerender();
    }
  } else {
    // self / all_enemies / random_enemy / none — play immediately
    playCardWithFx(state, card, null);
  }
}

function endTurnHotkey(): void {
  const state = getCombat();
  if (state.phase !== 'player') return;
  selectedCardUid = null;
  selectedPotionId = null;
  playSfx('turn_end');
  const before = snapshotFx(state);
  endPlayerTurn(state);
  holdTaps();
  detectEnemyTurnFx(state, before);
  rerender();
  flushEnemyTurnFx();
}

function cycleEnemyTarget(): void {
  const state = getCombat();
  if (!selectedCardUid) return;
  const alive = aliveEnemies(state);
  if (alive.length <= 1) return;
  targetedEnemyIdx = (targetedEnemyIdx + 1) % alive.length;
  rerender();
}

function confirmTargetedPlay(): void {
  const state = getCombat();
  if (!selectedCardUid) return;
  const card = state.player.hand.find((c) => c.uid === selectedCardUid);
  if (!card) return;
  const alive = aliveEnemies(state);
  if (alive.length === 0) return;
  const target = alive[Math.min(targetedEnemyIdx, alive.length - 1)];
  playCardWithFx(state, card, target);
}

function isTypingInInput(): boolean {
  const a = document.activeElement as HTMLElement | null;
  if (!a) return false;
  const tag = a.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || a.isContentEditable;
}

function handleKeydown(e: KeyboardEvent): void {
  if (isTypingInInput()) return;
  if (getScreen() !== 'combat') return;
  // 창(덱·카드 목록·유물·적 상세·종료 확인)이나 스플래시가 떠 있으면 핫키 무시
  // (오버레이 뒤의 손패가 실수로 플레이되는 것 방지 — 유물 창을 연 채 스페이스를 누르면 턴이 끝났다)
  if (document.querySelector('.card-list-overlay, .relic-list-overlay, .enemy-detail-overlay, .exit-confirm-overlay, .splash-overlay, .tutorial-overlay:not(.tutorial-passthrough)')) return;
  // 키를 누르고 있으면 자동 반복으로 턴이 연달아 끝났다(E·스페이스). 처음 눌린 것만 받는다.
  if (e.repeat) { if (e.key === ' ') e.preventDefault(); return; }
  const state = getCombatOrNull();
  if (!state || state.phase !== 'player') return;

  // Card slots 1-9
  if (e.key >= '1' && e.key <= '9') {
    const idx = parseInt(e.key, 10) - 1;
    const card = state.player.hand[idx];
    if (card) {
      selectOrPlayCard(card);
      e.preventDefault();
    }
    return;
  }

  // 한글 입력 상태에서는 E 자리가 'ㄷ'·'Process'로 온다 — 글쇠 자리(code)로 본다
  switch (e.code === 'KeyE' ? 'e' : e.key) {
    case 'e':
    case 'E':
    case ' ':
      // Space/E: confirm targeted enemy if selected, else end turn
      if (selectedCardUid) {
        confirmTargetedPlay();
      } else {
        endTurnHotkey();
      }
      e.preventDefault();
      break;
    case 'Enter':
      if (selectedCardUid) {
        confirmTargetedPlay();
        e.preventDefault();
      }
      break;
    case 'Tab':
      if (selectedCardUid) {
        cycleEnemyTarget();
        e.preventDefault();
      }
      break;
    case 'Escape':
      if (selectedCardUid || selectedPotionId) {
        selectedCardUid = null;
        selectedPotionId = null;
        rerender();
        e.preventDefault();
      }
      break;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', handleKeydown);
}


export function getKeyboardTargetedEnemyUid(state: CombatState): string | null {
  if (!selectedCardUid) return null;
  const alive = aliveEnemies(state);
  if (alive.length <= 1) return null; // auto-target case, not a manual highlight
  const e = alive[Math.min(targetedEnemyIdx, alive.length - 1)];
  return e?.uid ?? null;
}


/** 광고로 다시 일어설 수 있나 — 앱에서만, 런당 한 번. 오늘의 도전·챌린지(dailyConfig)는 안 된다 */
function canRevive(run: RunState): boolean {
  if (!adsAvailable()) return false;
  if (run.endless) return !run.endless.revived;
  return !run.revived && !run.dailyConfig && !!run.currentNodeId && !!run.combatEnemyDefIds?.length;
}

/** 쓰러졌을 때 "광고 보고 한 번 더 버티기" — 끝까지 보면 HP 절반으로 그 전투(웨이브)를 다시, 아니면 결과로 */
let reviveBusy = false;
let reviveShownFor: CombatState | null = null;
let reviveMsg = '';
export function renderReviveOffer(run: RunState): HTMLElement {
  const wave = run.endless?.wave ?? 0;
  const box = el('div', { class: `combat-screen revive-screen ch-${run.chapter ?? 1}` });
  const inner = el('div', { class: 'revive-box' });
  inner.appendChild(el('h2', { class: 'lose' }, t('쓰러졌다...')));
  inner.appendChild(el('div', { class: 'revive-desc' },
    (!run.endless ? t('광고를 보면 최대 HP의 절반으로 이 전투를 처음부터 다시 싸웁니다. 한 판에 한 번.')
      : run.endless.tower ? t('광고를 보면 최대 HP의 절반으로 {w}층을 처음부터 다시 싸웁니다. 한 판에 한 번.')
      : t('광고를 보면 최대 HP의 절반으로 웨이브 {w}을(를) 처음부터 다시 싸웁니다. 한 판에 한 번.')).replace('{w}', String(wave))));
  inner.appendChild(el('div', { class: 'revive-note' }, run.endless ? t('되살아난 판은 리더보드에 올라가지 않습니다.') : t('쓴 물약은 돌아오지 않습니다.')));
  const watch = el('button', {
    class: 'revive-btn',
    onClick: async () => {
      if (reviveBusy) return;
      reviveBusy = true; reviveMsg = ''; rerender();
      const ok = await showRewarded();
      reviveBusy = false;
      if (!ok) { reviveMsg = t('광고를 끝까지 보지 않았거나 지금은 광고가 없습니다.'); rerender(); return; }
      run.player.hp = Math.max(1, Math.ceil(run.player.maxHp / 2));
      const end = run.endless;
      if (!end) {
        run.revived = true;
        const { startNodeBattle } = await import('./map-ui');
        startNodeBattle(run, run.map.find((n) => n.id === run.currentNodeId)!, run.combatEnemyDefIds!.slice());
        return;
      }
      end.revived = true;
      end.wave = wave - 1; // startNextWave가 하나 올려 같은 웨이브를 다시 세운다(같은 적·같은 시드)
      const { startNextWave } = await import('./endless-ui');
      startNextWave();
    },
  });
  watch.innerHTML = `${ic('heart')} ${reviveBusy ? t('광고 불러오는 중...') : t('광고 보고 한 번 더 버티기')}`;
  if (reviveBusy) watch.setAttribute('disabled', '');
  inner.appendChild(watch);
  if (reviveMsg) inner.appendChild(el('div', { class: 'revive-msg' }, reviveMsg));
  inner.appendChild(el('button', { class: 'revive-skip', onClick: () => { reviveMsg = ''; setScreen(run.endless ? 'endless_result' : 'lose'); } }, t('결과 보기')));
  box.appendChild(inner);
  return box;
}

/** 방패기사 첫 전투 안내 — 숫자는 지금 견고 값과 BULWARK_MAX에서 읽는다 (적은 견고를 갖지 않는다) */
function showBardHint(): void {
  const noteCard = document.querySelector('.hand-cards .card .card-note') ? '.hand-cards .card .card-note' : '.hand-cards';
  showClassHint(BARD_HINT_KEY, [
    {
      target: noteCard,
      title: t('음표'),
      text: t('음유시인 카드에는 음표(도·미·솔, ♪는 아무 음)가 붙어 있습니다.'),
      position: 'top',
    },
    {
      target: '.melody-badge',
      title: t('선율'),
      text: t('도→미→솔 순서로 내면 선율이 이어집니다. 다음에 낼 음은 여기서 깜빡이고, 이어지는 카드는 손패에서 빛납니다.'),
      position: 'bottom',
    },
    {
      target: '.melody-badge',
      title: t('화음'),
      text: t('솔까지 이으면 화음이 완성되어 HP를 회복하고 모든 적을 칩니다. 순서가 틀린 음은 선율을 끊지 않고, 턴이 넘어가도 이어집니다.'),
      position: 'bottom',
    },
  ]);
}

function showKnightHint(state: CombatState): void {
  const chip = document.querySelector('.st-bulwark') ? '.st-bulwark' : '.player-hp-bar';
  const keep = Math.min(BULWARK_MAX, getStatus(state.player.statuses, 'bulwark'));
  showClassHint(KNIGHT_HINT_KEY, [
    {
      target: chip,
      title: t('견고'),
      text: t('방패기사는 턴이 넘어가도 방어도의 {n}%가 남습니다.').replace('{n}', String(keep)),
      position: 'bottom',
    },
    {
      target: '.player-hp-bar',
      title: t('방어도 쌓기'),
      text: t('남은 방어도에 새 방어도가 더해집니다. 견고 카드로 최대 {n}%까지 올릴 수 있습니다.').replace('{n}', String(BULWARK_MAX)),
      position: 'bottom',
    },
  ]);
}
