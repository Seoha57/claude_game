import { el, holdTaps } from './dom';
import { announceNewSynergies } from './synergy-hint';
import { t } from '../i18n';
import { rarityLabel, rarityTag } from './rarity';
import { getRun, setScreen } from '../state';
import type { EventEffect, EventChoice, EventCondition } from '../content/events';
import { isRevealCondition } from '../content/events';
import type { RunState } from '../types';
import { applyEventEffects, canPickEventChoice, closeThreadFor, eventFor, isEventChoiceVisible, type EventGains } from '../run/rules';
import { getEffectiveDef, cardDef } from '../content/cards';
import { relicDef } from '../content/relics';
import { playSfx } from '../audio';
import { recordCard, recordRelic, recordEvent } from '../codex';
import { EVENT_SVG, ic } from './art';
import { cardFace } from './card-face';
import { SEAL_DEFS } from '../content/seals';
import { COMPANION_DEFS, COMPANION_TUNING } from '../content/companions';

// 이벤트 해결 상태를 모듈 레벨에 보존. 선택 도중 외부 render()
// (예: 백그라운드 sync) 가 발생해도 선택지가 다시 떠서 효과가
// 중복 적용되는 것을 방지한다. 노드별로 고유 키 사용.
let resolvedEventKey: string | null = null;
let resolvedEventText: string | null = null;
/** 고른 선택지로 실제로 얻은 것 — 결과 화면에 "무엇이 강화됐나·무엇을 얻었나"를 적는다 */
let resolvedEventGains: EventGains | null = null;

export function renderEvent(): HTMLElement {
  const run = getRun();
  const eventDef = eventFor(run);

  const eventKey = `${run.seed}_${run.chapter}_${run.currentNodeId}`;
  recordEvent(eventDef.id); // 도감 이벤트 칸 (2026-12-22)
  // 이미 해결된 이벤트면 결과 화면부터 시작
  let resultText: string | null = resolvedEventKey === eventKey ? resolvedEventText : null;

  const wrapper = el('div', { class: `event-screen mood-${eventDef.mood ?? 'mystic'}` });
  const rebuild = () => {
    holdTaps(); // 선택지를 두 번 누르면 결과를 읽기도 전에 "지도로 돌아가기"가 눌렸다
    while (wrapper.firstChild) wrapper.removeChild(wrapper.firstChild);
    appendContent();
  };

  const appendContent = () => {
    // Hero section with SVG art + title
    const hero = el('div', { class: 'event-hero' });
    const eventIcon = el('div', { class: 'event-emoji' });
    const eventSvg = EVENT_SVG[eventDef.id];
    if (eventSvg) eventIcon.innerHTML = eventSvg;
    else eventIcon.textContent = eventDef.emoji;
    hero.appendChild(eventIcon);
    // 이어지는 이야기의 뒷이벤트 — 예전 선택이 돌아왔다는 걸 알린다 (2026-12-18)
    if (eventDef.thread) hero.appendChild(el('div', { class: 'event-thread-tag' }, `📜 ${t('이어지는 이야기')}`));
    hero.appendChild(el('h2', { class: 'event-title' }, t(eventDef.title)));
    wrapper.appendChild(hero);

    // Description in a flavor panel
    wrapper.appendChild(
      el('div', { class: 'event-description' }, t(eventDef.description)),
    );

    if (resultText !== null) {
      wrapper.appendChild(
        el('div', { class: 'event-result' }, resultText),
      );
      const gainsEl = resolvedEventKey === eventKey && resolvedEventGains ? renderGains(resolvedEventGains) : null;
      if (gainsEl) wrapper.appendChild(gainsEl);
      wrapper.appendChild(
        el('button', {
          class: 'event-continue',
          onClick: () => setScreen('map'),
        }, t('지도로 돌아가기')),
      );
      return;
    }

    const choicesEl = el('div', { class: 'event-choices' });
    // 덱·유물에 반응해 열린 선택지는 맨 위에 (2026-12-18)
    const visible = eventDef.choices.filter((c) => isEventChoiceVisible(run, c));
    const ordered = [...visible.filter((c) => isRevealCondition(c.condition)), ...visible.filter((c) => !isRevealCondition(c.condition))];
    for (const choice of ordered) {
      choicesEl.appendChild(buildChoiceButton(choice));
    }
    wrapper.appendChild(choicesEl);
  };

  function buildChoiceButton(choice: EventChoice): HTMLElement {
    const disabled = isChoiceDisabled(choice);
    const tone = choiceTone(choice);
    const btn = el(
      'button',
      {
        class: `event-choice tone-${tone} ${disabled ? 'disabled' : ''} ${isRevealCondition(choice.condition) ? 'unlocked' : ''}`,
        disabled: disabled ? true : undefined,
        onClick: () => {
          if (disabled) return;
          // 이미 해결된 이벤트면 재적용 방지
          if (resolvedEventKey === eventKey) return;
          recordEvent(eventDef.id, eventDef.choices.indexOf(choice));
          resolvedEventGains = applyEffects(choice.effects);
          closeThreadFor(run, eventDef);
          resultText = t(choice.result);
          resolvedEventKey = eventKey;
          resolvedEventText = t(choice.result);
          rebuild();
        },
      },
      el('div', { class: 'choice-label' }, t(choice.label)),
    );
    // 무엇 덕에 열렸나 — "🔓 숫돌", "🔓 공격 카드 9장 이상"
    if (isRevealCondition(choice.condition)) {
      btn.insertBefore(el('div', { class: 'choice-unlock' }, `🔓 ${conditionReason(run, choice.condition!)}`), btn.firstChild);
    }

    // Effect preview chips
    const chips = renderEffectChips(choice.effects);
    if (chips) btn.appendChild(chips);

    return btn;
  }

  function isChoiceDisabled(choice: EventChoice): boolean {
    return !canPickEventChoice(run, choice);
  }

  function applyEffects(effects: EventEffect[]): EventGains {
    const relicsBefore = run.player.relics.slice();
    const gains = applyEventEffects(run, effects);
    announceNewSynergies(relicsBefore, run.player.relics);
    for (const name of gains.sfx) playSfx(name as Parameters<typeof playSfx>[0]);
    if (gains.relicId) recordRelic(gains.relicId);
    for (const id of gains.cardIds) recordCard(id);
    for (const tr of gains.transformed ?? []) recordCard(tr.to.defId);
    return gains;
  }

  appendContent();
  return wrapper;
}

/**
 * 얻은 것 목록 (2026-12-03 실시간 피드백 — 무작위 강화가 무엇을 강화했는지 알 수 없었다).
 * 강화: "강타 → 강타+", 얻은 카드·유물은 이름과 설명.
 */
function renderGains(g: EventGains): HTMLElement | null {
  const rows: HTMLElement[] = [];
  // 얻은 카드·강화된 카드는 카드 모양으로 (2026-12-11 — 이름과 설명 글만 줄줄이 나왔다)
  const faces: HTMLElement[] = [];
  for (const u of g.upgraded) {
    const before = getEffectiveDef({ uid: '', defId: u.defId, upgraded: u.level - 1 });
    const after = getEffectiveDef({ uid: '', defId: u.defId, upgraded: u.level });
    const row = el('div', { class: 'event-gain upgrade' });
    row.innerHTML = `${ic('star')} `;
    row.append(el('b', {}, `${before.name} → ${after.name}`));
    rows.push(row);
    faces.push(cardFace({ uid: '', defId: u.defId, upgraded: u.level }));
  }
  // 얻은 카드는 글 줄 없이 카드만. 예전 줄은 class가 'event-gain card'라 .card(140×190) 모양을 입고
  // 이름만 든 빈 카드 상자처럼 보였다.
  for (const id of g.cardIds) faces.push(cardFace({ uid: '', defId: id }));
  for (const c of g.sealed ?? []) {
    const seal = SEAL_DEFS[c.seal!];
    const row = el('div', { class: 'event-gain upgrade' });
    row.append(el('b', {}, `${seal.icon} ${seal.name} → ${getEffectiveDef({ ...c, seal: undefined }).name}`));
    rows.push(row);
    faces.push(cardFace(c));
  }
  for (const tr of g.transformed ?? []) {
    const row = el('div', { class: 'event-gain upgrade' });
    row.append(el('b', {}, `🔄 ${cardDef(tr.from).name} → ${getEffectiveDef(tr.to).name}`));
    rows.push(row);
    faces.push(cardFace(tr.to));
  }
  if (faces.length) rows.push(el('div', { class: 'event-gain-cards' }, ...faces));
  for (const id of g.removed) {
    const row = el('div', { class: 'event-gain removed' });
    row.append(el('b', {}, `${t('덱에서 없앰')}: ${cardDef(id).name}`));
    rows.push(row);
  }
  if (g.relicId) {
    const def = relicDef(g.relicId);
    const row = el('div', { class: 'event-gain relic' });
    row.innerHTML = `${ic('gem')} `;
    row.append(el('b', {}, def.name), rarityTag(def.rarity), el('span', { class: 'eg-desc' }, def.description));
    rows.push(row);
  }
  return rows.length ? el('div', { class: 'event-gains' }, ...rows) : null;
}

// ── Choice helpers ──────────────────────────────────────────────

const TYPE_LABEL = { attack: '공격', skill: '스킬', power: '능력' } as const;

/** 조건이 열린 까닭 — 유물이면 가진 유물 이름, 아니면 덱 조건 */
export function conditionReason(run: RunState, c: EventCondition): string {
  switch (c.kind) {
    case 'relic': {
      const id = c.ids.find((r) => run.player.relics.includes(r)) ?? c.ids[0];
      return relicDef(id).name;
    }
    case 'cards': return t('{type} 카드 {n}장 이상').replace('{type}', t(TYPE_LABEL[c.type])).replace('{n}', String(c.min));
    case 'curse': return t('덱의 저주');
    case 'upgraded': return t('강화한 카드 {n}장 이상').replace('{n}', String(c.min));
    case 'potion': return t('가진 물약');
    case 'min_gold': return `${c.amount}G`;
  }
}

type ChoiceTone = 'positive' | 'risky' | 'neutral';

function choiceTone(choice: EventChoice): ChoiceTone {
  if (choice.effects.length === 0) return 'neutral';
  let hasCost = false;
  let hasGain = false;
  for (const e of choice.effects) {
    if (e.kind === 'lose_hp' || e.kind === 'lose_gold' || e.kind === 'lose_all_gold' || e.kind === 'add_curse' || e.kind === 'lose_potion') hasCost = true;
    if (e.kind === 'max_hp' && e.amount < 0) hasCost = true;
    if (e.kind === 'heal' || e.kind === 'gold' || e.kind === 'add_random_relic' || e.kind === 'add_synergy_relic'
        || e.kind === 'add_card' || e.kind === 'add_potion'
        || e.kind === 'upgrade_random' || e.kind === 'upgrade_type' || e.kind === 'remove_curse' || e.kind === 'remove_starter') hasGain = true;
    if (e.kind === 'max_hp' && e.amount > 0) hasGain = true;
  }
  if (hasCost && hasGain) return 'risky';
  if (hasCost) return 'risky';
  if (hasGain) return 'positive';
  return 'neutral';
}

function renderEffectChips(effects: EventEffect[]): HTMLElement | null {
  if (effects.length === 0) return null;
  const row = el('div', { class: 'effect-chips' });
  for (const e of effects) {
    const chip = effectChip(e);
    if (chip) row.appendChild(chip);
  }
  return row;
}

function effectChip(e: EventEffect): HTMLElement | null {
  let label = '';
  let cls = 'chip';
  switch (e.kind) {
    case 'heal':           label = `${ic('heart')} +${e.amount}`;           cls += ' gain'; break;
    case 'lose_hp':        label = `${ic('heart_broken')} -${e.amount}`;    cls += ' cost'; break;
    case 'gold':           label = `${ic('gold')} +${e.amount}`;            cls += ' gain'; break;
    case 'lose_gold':      label = `${ic('gold')} -${e.amount}`;            cls += ' cost'; break;
    case 'lose_all_gold':  label = `${ic('gold')} ${t('전부')}`;             cls += ' cost'; break;
    case 'max_hp':         label = e.amount >= 0 ? `${ic('heart')} ${t('최대')} +${e.amount}` : `${ic('heart_broken')} ${t('최대')} ${e.amount}`;
                           cls += e.amount >= 0 ? ' gain' : ' cost'; break;
    case 'add_card':       label = `${ic('card')} ${t('카드')} (${rarityLabel(e.rarity)})`;      cls += ' gain'; break;
    case 'add_potion':     label = `${ic('potion_small')} ${t('물약')}`;            cls += ' gain'; break;
    case 'add_random_relic': label = `${ic('gem')} ${t('유물 ×1')}`;                   cls += ' gain'; break;
    case 'add_synergy_relic': label = `⚡ ${t('시너지 유물')}`;                 cls += ' gain'; break;
    case 'upgrade_random': label = `${ic('star')} ${t('무작위 강화')} ×${e.count}`;  cls += ' gain'; break;
    case 'add_curse':      label = `${ic('poison')} ${t('저주')} ×${e.count}`;      cls += ' cost'; break;
    case 'add_blessing':   label = `${ic('sparkle')} ${t('축복')} ×${e.count}`;     cls += ' gain'; break;
    case 'remove_curse':   label = `✂ ${t('저주 제거')} ×${e.count}`;                cls += ' gain'; break;
    case 'remove_starter': label = `✂ ${t('기본 카드 제거')} ×${e.count}`;           cls += ' gain'; break;
    case 'lose_potion':    label = `${ic('potion_small')} -${e.count}`;              cls += ' cost'; break;
    case 'upgrade_type':   label = `${ic('star')} ${t(TYPE_LABEL[e.type])} ${t('강화')} ×${e.count}`; cls += ' gain'; break;
    case 'start_thread':   label = `📜 ${t('나중에 다시 만난다')}`;                cls += ' thread'; break;
    case 'seal_random':    label = `${SEAL_DEFS[e.seal].icon} ${SEAL_DEFS[e.seal].name}`; cls += ' gain'; break;
    case 'hire':           label = `${COMPANION_DEFS[e.companion].icon} ${COMPANION_DEFS[e.companion].name} · ${t('전투 {n}번').replace('{n}', String(COMPANION_TUNING.fights))}`; cls += ' gain'; break;
    case 'transform_starter': label = `🔄 ${t('기본 카드 바꾸기')} ×${e.count}`;     cls += ' gain'; break;
    default: return null;
  }
  const chip = el('span', { class: cls });
  chip.innerHTML = label;
  return chip;
}
