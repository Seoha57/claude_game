import { el, holdTaps } from './dom';
import { cardName } from './card-name';
import { renderChronicle } from './end-ui';
import { ic, CHARACTER_SVG, artEl } from './art';
import { getRun, getRunOrNull, setScreen, setCombat, endRun, rerender } from '../state';
import { cardArt } from './art-cards';
import { kwDesc } from './keywords';
import { getAchievementTitle } from '../achievements';
import { getSelectedTitle } from '../titles';
import { startCombat } from '../combat/combat';
import {
  applyEndlessRest, endlessCombatSeed,
  applyEndlessScaling, endlessHpMult, endlessStrBonus, towerEnemyStr, isTowerRisky, chooseTowerPath, calcEndlessScore,
  endlessRewardChoices, applyEndlessReward, ENDLESS_TEMPER, ENDLESS_PLATING, temperableCards,
  waveEncounterIds, isRestWave, hasWaveReward, scalingWave, towerBossEncounter,
  towerEnemyHpMult, endlessWaveHpMult,
} from '../run/rules';
import { towerFloorKind, towerRules, towerHasBranch, towerEffectiveKind, TOWER_FLOORS, TOWER_BOSS_FLOORS, TOWER_FLOOR_TUNING } from '../tower-floors';
import { enemyName } from '../content/enemies';
import type { EndlessRewardId } from '../run/rules';
import { resetCombatUiState } from './combat-ui';
import { playSfx } from '../audio';
import type { SfxName } from '../audio';
import { POTION_DEFS } from '../content/potions';
import { shareRun } from './share-run';
import type { RunState } from '../types';
import { t } from '../i18n';
import { getEffectiveDef } from '../content/cards';
import { loadSavedDecks, TOWER_LEVELS } from '../tower';
import { startTowerRun } from '../state';
import { renderGrowthPanel } from './tower-ui';
import { cachedAccount, submitLeaderboard } from '../account';
import { missingMine, pendingSubmissions, type LbBoard } from '../lb-mine';
import { isDevChannel } from '../release';
import { openAccount } from './account-ui';
import { getScreen } from '../state';


function saveEndlessBest(wave: number): void {
  try {
    const prev = parseInt(localStorage.getItem('dod_endless_best') ?? '0', 10) || 0;
    if (wave > prev) localStorage.setItem('dod_endless_best', String(wave));
  } catch { /* ignore */ }
}

function nextWaveLabel(nextWave: number): string {
  const run = getRunOrNull();
  if (run?.endless?.tower) {
    const k = towerFloorKind(nextWave);
    return k === 'boss' ? t('보스') : k === 'elite' ? t('엘리트') : t('갈림길');
  }
  if (nextWave % 10 === 0) return t('보스');
  if (nextWave % 5 === 0) return t('엘리트');
  return t('일반');
}

function waveScalingText(wave: number): string {
  const run = getRunOrNull();
  const tower = run?.endless?.tower;
  const sw = scalingWave(run, wave);
  const strBonus = tower ? towerEnemyStr(tower.level, wave) : endlessStrBonus(sw);
  const parts: string[] = [`HP ×${(tower ? towerEnemyHpMult(tower.level, wave) : run ? endlessWaveHpMult(run, wave) : endlessHpMult(sw)).toFixed(1)}`];
  if (strBonus > 0) parts.push(`${t('힘')}+${strBonus}`);
  return parts.join(' · ');
}

/** "웨이브 N" / 탑이면 "N층" */
export function waveName(n: number): string {
  return getRunOrNull()?.endless?.tower ? t('{n}층').replace('{n}', String(n)) : `${t('웨이브')} ${n}`;
}

/** 탑 보스 층의 보스 이름 (단계로 정해진다) */
function towerBossName(level: number, floor: number): string {
  return towerBossEncounter(level, floor).map((id) => enemyName(id)).join(' · ');
}

/**
 * 탑 갈림길 (tower-floors.ts towerHasBranch) — 일반 층에 들어가기 전에 길을 고른다. 두 버튼이 곧 그 층 시작이다.
 * 적 HP·힘 배수는 길마다 정의에서 읽는다.
 */
function towerPathButtons(run: RunState, floor: number): HTMLElement {
  const tw = run.endless!.tower!;
  const box = el('div', { class: 'tower-paths' });
  for (const risky of [false, true]) {
    const str = towerEnemyStr(tw.level, floor, risky);
    const btn = el('button', {
      class: `tower-path-btn ${risky ? 'risky' : 'safe'}`,
      onClick: () => { chooseTowerPath(run, floor, risky); startNextWave(); },
    });
    btn.innerHTML = `<span class="tower-path-name">${ic(risky ? 'sword' : 'shield')} ${risky ? t('험한 길') : t('평탄한 길')}</span>`
      // 조각마다 줄바꿈을 막는다 — 320px에서 "힘" / "+8"로 갈라졌다
      + `<span class="tower-path-desc"><span>${risky ? t('엘리트') : t('일반')}</span> · <span>HP ×${towerEnemyHpMult(tw.level, floor, risky).toFixed(1)}</span>${str > 0 ? ` · <span>${t('힘')}+${str}</span>` : ''}</span>`
      + `<span class="tower-path-desc">${risky ? t('깨면 보상을 고릅니다') : t('보상 없음')}</span>`;
    box.appendChild(btn);
  }
  return box;
}

/** 다음 웨이브(층) 안내 + 시작 버튼 + 그만두기 — 휴식·보상 뒤·일반 웨이브 뒤가 같이 쓴다 */
function nextWaveBlock(run: RunState, nw: number): HTMLElement[] {
  const nt = nextWaveLabel(nw);
  const out: HTMLElement[] = [];
  const branch = !!run.endless?.tower && towerHasBranch(nw);
  out.push(el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '8px' } },
    `${t('다음')}: ${run.endless?.tower ? `${waveName(nw)} · ` : ''}${nt}${branch ? '' : ` · ${waveScalingText(nw)}`}`));
  const tw = run.endless?.tower;
  if (tw) {
    // 층 규칙·보스는 단계로 정해져 있어 미리 보여 준다 (tower-floors.ts)
    const rule = towerRules(tw.level)[nw - 1];
    const note = el('div', { class: 'tower-floor-note' });
    note.innerHTML = rule
      ? `🗼 ${t('층 규칙')}: <b>${rule.name}</b> — ${rule.desc}`
      : `${ic('crown')} ${t('보스')}: <b>${towerBossName(tw.level, nw)}</b>`;
    out.push(note);
  }
  if (branch) out.push(towerPathButtons(run, nw));
  else out.push(el('button', { onClick: () => startNextWave() },
    tw ? `${t('{n}층 시작').replace('{n}', String(nw))} (${nt})` : `${t('웨이브')} ${nw} ${t('시작')} (${nt})`));
  out.push(el('button', {
    style: { marginTop: '8px', background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' },
    onClick: () => setScreen('endless_result'),
  }, t('그만두기')));
  return out;
}

export function startNextWave(): void {
  const run = getRun();
  if (!run.endless) return;
  run.endless.wave += 1;
  const wave = run.endless.wave;

  if (isRestWave(run, wave)) {
    run.endless.lastHeal = applyEndlessRest(run);
    setScreen('endless_wave_clear');
    return;
  }

  resetCombatUiState();
  const cs = startCombat(run.player, waveEncounterIds(run, wave), endlessCombatSeed(run, wave));
  applyEndlessScaling(run, cs, wave);
  setCombat(cs);
  setScreen('combat');
}

export { calcEndlessScore };

// ── Wave clear rewards ─────────────────────────────────────────

const REWARD_LABELS: Record<EndlessRewardId, { icon: string; label: () => string; desc: () => string }> = {
  str: { icon: 'sword', label: () => t('힘 강화'), desc: () => t('힘 +1 (영구)') },
  dex: { icon: 'shield', label: () => t('민첩 강화'), desc: () => t('민첩 +1 (영구)') },
  heal: { icon: 'heart', label: () => t('치유'), desc: () => t('HP 30% 회복') },
  upgrade: { icon: 'star', label: () => t('카드 강화'), desc: () => t('랜덤 카드 1장 강화') },
  maxhp: { icon: 'heart', label: () => t('최대 HP'), desc: () => t('최대 HP +8, 즉시 회복') },
  potion: { icon: 'potion_small', label: () => t('물약'), desc: () => t('랜덤 물약 1개') },
  // 2026-12-01 새 성장 길 (rules.ts ENDLESS_TEMPER 등). 숫자는 정의에서 읽는다.
  temper: { icon: 'fire', label: () => t('단련'), desc: () => t('공격 카드 1장 영구 데미지 +{n}').replace('{n}', String(ENDLESS_TEMPER)) },
  venom: { icon: 'poison', label: () => t('독술'), desc: () => t('카드로 거는 중독·화상 +1 (영구)') },
  plating: { icon: 'gem', label: () => t('판금'), desc: () => t('전투 시작 시 금속화 +{n} (영구)').replace('{n}', String(ENDLESS_PLATING)) },
};

/** 보상을 적용하고 화면에 띄울 문구를 만든다. */
function applyRewardForUi(run: RunState, id: EndlessRewardId, temperUid?: string): string {
  const r = applyEndlessReward(run, id, temperUid);
  if (r.sfx) playSfx(r.sfx as SfxName);
  switch (r.id) {
    case 'str': return `${ic('sword')} ${t('힘')} +1 (${t('총')} +${r.amount})`;
    case 'dex': return `${ic('shield')} ${t('민첩')} +1 (${t('총')} +${r.amount})`;
    case 'heal': return `${ic('heart')} HP +${r.amount} ${t('회복')} (${run.player.hp}/${run.player.maxHp})`;
    case 'maxhp': return `${ic('heart')} ${t('최대 HP')} +${r.amount} (${run.player.hp}/${run.player.maxHp})`;
    case 'upgrade': {
      if (r.noop) return t('강화할 카드 없음');
      // 무작위라 무엇이 강화됐는지 적는다 (2026-12-03 실시간 피드백)
      const card = run.player.deck.find((c) => c.uid === r.cardUid);
      if (!card) return `${ic('star')} ${t('카드 강화 완료')}`;
      const before = getEffectiveDef({ ...card, upgraded: (card.upgraded ?? 1) - 1 }).name;
      return `${ic('star')} ${t('카드 강화 완료')}: ${before} → ${getEffectiveDef(card).name}`;
    }
    case 'potion': return r.noop
      ? t('물약 슬롯이 가득 참')
      : `${ic('potion_small')} ${POTION_DEFS[r.potionId!].name} ${t('획득')}`;
    case 'temper': {
      if (r.noop) return t('단련할 카드 없음');
      const card = run.player.deck.find((c) => c.uid === r.cardUid);
      return `${ic('fire')} ${card ? getEffectiveDef(card).name : ''} ${t('영구 데미지')} +${ENDLESS_TEMPER} (${t('총')} +${r.amount})`;
    }
    case 'venom': return `${ic('poison')} ${t('중독·화상')} +1 (${t('총')} +${r.amount})`;
    case 'plating': return `${ic('gem')} ${t('금속화')} +${ENDLESS_PLATING} (${t('총')} +${r.amount})`;
  }
}

/** 무한 던전에서 쌓은 보너스 요약 (힘·민첩·독술·판금) */
function endlessBuffText(run: RunState): string {
  const e = run.endless!;
  const parts: string[] = [];
  if ((e.bonusStr ?? 0) > 0) parts.push(`${t('힘')}+${e.bonusStr}`);
  if ((e.bonusDex ?? 0) > 0) parts.push(`${t('민첩')}+${e.bonusDex}`);
  if ((e.bonusDot ?? 0) > 0) parts.push(`${t('중독·화상')}+${e.bonusDot}`);
  if ((e.bonusPlating ?? 0) > 0) parts.push(`${t('금속화')}+${e.bonusPlating}`);
  return parts.length > 0 ? ` · ${parts.join(' ')}` : '';
}

// 런마다 다른 키(시드+웨이브). 웨이브 번호만 쓰면 같은 세션의 다음 무한 런에서 그 웨이브 보상이 이미 받은 걸로 나왔다.
let pickedRewardKey = '';

// ── Render ──────────────────────────────────────────────────────

export function renderEndlessWaveClear(): HTMLElement {
  const run = getRunOrNull();
  if (!run?.endless) return el('div', {}, t('오류'));
  const wave = run.endless.wave;
  const isRest = isRestWave(run, wave);
  const rewardKey = `${run.seed}_${wave}`;
  const alreadyPicked = pickedRewardKey === rewardKey;

  const wrapper = el('div', { class: 'end-screen' });

  if (wave === 0) {
    // Entry point — first time
    const tw0 = run.endless.tower;
    wrapper.appendChild(el('h1', { style: { color: 'var(--accent)' } },
      tw0 ? `${t('시련의 탑')} · ${t('{n}단계').replace('{n}', String(tw0.level))}` : t('무한 던전')));
    wrapper.appendChild(
      el('div', { style: { color: 'var(--muted)', maxWidth: '400px', textAlign: 'center', lineHeight: '1.7', marginBottom: '20px' } },
        tw0 ? t('{w}층을 오르면 클리어입니다. {b}층은 보스, 나머지 층에는 규칙이 하나씩 붙습니다. 일반 층은 갈림길 — 험한 길은 엘리트가 나오는 대신 깨면 보상을 고릅니다. 엘리트·보스를 잡아도 보상을 고르고, 보스를 잡으면 HP를 {h}% 회복합니다.')
            .replace('{w}', String(TOWER_FLOORS)).replace('{b}', TOWER_BOSS_FLOORS.join('·')).replace('{h}', String(Math.round(TOWER_FLOOR_TUNING.bossHeal * 100)))
          : t('끝없는 적의 물결이 밀려옵니다. 얼마나 오래 버틸 수 있을까요? 웨이브가 올라갈수록 적이 강해지지만, 매 웨이브 보상으로 성장할 수 있습니다.')),
    );
    // 무한 던전 전용 규칙(rules.ts ENDLESS_LIFESTEAL_CAP). 흡혈 카드가 있을 때만 알린다.
    const hasLifesteal = run.player.deck.some((c) =>
      getEffectiveDef(c).effects.some((e) => e.kind === 'lifesteal' || e.kind === 'lifesteal_all'));
    if (hasLifesteal) {
      wrapper.appendChild(el('div', { class: 'endless-rule-note', style: { color: 'var(--accent)', fontSize: '13px', maxWidth: '400px', textAlign: 'center', marginBottom: '16px' } },
        `🩸 ${t('무한 던전에서는 흡혈 회복이 카드에 적힌 수치까지만입니다.')}`));
    }
    // 직업별 입장 보정 (state.ts ENDLESS_ENTRY_HP, 탑은 TOWER_ENTRY_HP) — 이미 최대 HP에 들어가 있다
    const entryHp = run.endless.entryHp ?? 0;
    if (entryHp > 0) {
      const note = el('div', { class: 'endless-rule-note', style: { color: 'var(--good)', fontSize: '13px', maxWidth: '400px', textAlign: 'center', marginBottom: '16px' } });
      note.innerHTML = `${ic('heart')} ${(tw0 ? t('직업 보정: 시련의 탑 최대 HP +{n}') : t('직업 보정: 무한 던전 최대 HP +{n}')).replace('{n}', String(entryHp))} (${run.player.hp}/${run.player.maxHp})`;
      wrapper.appendChild(note);
    }
    if (tw0) {
      // 첫 층 규칙을 미리 (나머지는 층마다 다음 층 안내에)
      const r1 = towerRules(tw0.level)[0];
      if (r1) {
        const note = el('div', { class: 'tower-floor-note' });
        note.innerHTML = `🗼 ${t('{n}층').replace('{n}', '1')} ${t('층 규칙')}: <b>${r1.name}</b> — ${r1.desc}`;
        wrapper.appendChild(note);
      }
    }
    if (tw0 && towerHasBranch(1)) {
      wrapper.appendChild(towerPathButtons(run, 1));
      return wrapper;
    }
    const startBtn = el('button', {
      style: { fontSize: '16px' },
      onClick: () => startNextWave(),
    });
    startBtn.innerHTML = tw0 ? `${ic('sword')} ${t('{n}층 시작').replace('{n}', '1')}` : `${ic('sword')} ${t('웨이브')} 1 ${t('시작')}`;
    wrapper.appendChild(startBtn);
    return wrapper;
  }

  if (isRest) {
    const heal = run.endless.lastHeal ?? Math.ceil(run.player.maxHp * 0.3);
    const restH = el('h1', { style: { color: 'var(--good)' } });
    restH.innerHTML = `${ic('fire')} ${t('휴식')}`;
    wrapper.appendChild(restH);
    const healEl = el('div', { style: { color: 'var(--good)', marginBottom: '8px' } });
    healEl.innerHTML = `${ic('heart')} HP +${heal} ${t('회복')} (${run.player.hp}/${run.player.maxHp})`;
    wrapper.appendChild(healEl);
    wrapper.appendChild(
      el('div', { style: { color: 'var(--muted)', marginBottom: '20px' } },
        `${t('웨이브')} ${wave} ${t('완료')} · ${t('점수')} ${calcEndlessScore(run)}`),
    );
    for (const e of nextWaveBlock(run, wave + 1)) wrapper.appendChild(e);
    return wrapper;
  }

  // Normal / elite / boss wave clear
  // 험한 길을 고른 층은 엘리트로 친다 (제목·보상)
  const towerKind = run.endless.tower ? towerEffectiveKind(wave, isTowerRisky(run, wave)) : null;
  const isBossWave = towerKind ? towerKind === 'boss' : wave > 0 && wave % 10 === 0;
  const isEliteWave = towerKind ? towerKind === 'elite' : !isBossWave && wave > 0 && wave % 5 === 0;
  const showReward = hasWaveReward(run, wave);
  const waveH = el('h1', { style: { color: 'var(--accent)' } });
  const clearTitle = () => (isBossWave ? `${ic('crown')} ${waveName(wave)} ${t('보스 처치!')}` : isEliteWave ? `${ic('sword')} ${waveName(wave)} ${t('엘리트 처치!')}` : `${waveName(wave)} ${t('클리어!')}`);
  waveH.innerHTML = clearTitle();
  wrapper.appendChild(waveH);
  // 탑 보스 층을 깨면 회복했다 (rules.ts afterWaveCleared)
  if (towerKind === 'boss' && (run.endless.lastHeal ?? 0) > 0) {
    const healEl = el('div', { style: { color: 'var(--good)', marginBottom: '8px' } });
    healEl.innerHTML = `${ic('heart')} HP +${run.endless.lastHeal} ${t('회복')}`;
    wrapper.appendChild(healEl);
  }

  // Buff summary
  const buffText = endlessBuffText(run);

  wrapper.appendChild(
    el('div', { style: { color: 'var(--muted)', marginBottom: '16px' } },
      `HP ${run.player.hp}/${run.player.maxHp} · ${t('점수')} ${calcEndlessScore(run)}${buffText}`),
  );

  if (showReward && !alreadyPicked) {
    // Reward selection
    wrapper.appendChild(
      el('div', { style: { color: 'var(--accent)', marginBottom: '12px', fontSize: '14px' } },
        t('⬇ 보상을 선택하세요')),
    );
    const rewards = endlessRewardChoices(run);
    const rewardRow = el('div', {
      style: {
        display: 'flex', gap: '10px', justifyContent: 'center',
        flexWrap: 'wrap', marginBottom: '16px',
      },
    });
    for (const rewardId of rewards) {
      const meta = REWARD_LABELS[rewardId];
      const btn = el('button', {
        style: {
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          padding: '14px 18px', minWidth: '100px', gap: '6px',
          background: 'var(--panel)', border: '1px solid var(--border)',
          borderRadius: '10px', cursor: 'pointer',
          transition: 'border-color 0.15s, transform 0.15s',
        },
        onClick: () => {
          if (pickedRewardKey === rewardKey) return;
          if (rewardId === 'temper') { showTemperPicker(); return; }
          finish(rewardId);
        },
      },
        (() => { const s = el('span', { style: { fontSize: '24px' } }); s.innerHTML = ic(meta.icon); return s; })(),
        el('span', { style: { fontWeight: 'bold', fontSize: '13px' } }, meta.label()),
        el('span', { style: { fontSize: '12px', color: 'var(--muted)' } }, meta.desc()),
      );
      // Hover effect
      btn.addEventListener('mouseenter', () => {
        (btn as HTMLElement).style.borderColor = 'var(--accent)';
        (btn as HTMLElement).style.transform = 'translateY(-2px)';
      });
      btn.addEventListener('mouseleave', () => {
        (btn as HTMLElement).style.borderColor = 'var(--border)';
        (btn as HTMLElement).style.transform = '';
      });
      rewardRow.appendChild(btn);
    }
    wrapper.appendChild(rewardRow);

    // 단련: 키울 공격 카드를 고른다. 뒤로 가면 보상 고르기로 돌아간다(아직 받은 게 아니다).
    function showTemperPicker(): void {
      while (wrapper.firstChild) wrapper.removeChild(wrapper.firstChild);
      const h = el('h2', { style: { color: 'var(--accent)' } });
      h.innerHTML = `${ic('fire')} ${t('단련')}`;
      wrapper.appendChild(h);
      wrapper.appendChild(el('div', { style: { color: 'var(--muted)', marginBottom: '12px', fontSize: '13px' } },
        t('영구 데미지를 올릴 공격 카드를 고르세요 (+{n})').replace('{n}', String(ENDLESS_TEMPER))));
      const row = el('div', { class: 'temper-cards', style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '16px' } });
      for (const card of temperableCards(run!)) {
        const def = getEffectiveDef(card);
        row.appendChild(el('div', {
          class: `card ${def.type} rarity-${def.rarity}`,
          style: { cursor: 'pointer' },
          onClick: () => { if (pickedRewardKey !== rewardKey) finish('temper', card.uid); },
        },
        el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
        cardName(def.name),
        cardArt(def.id),
        el('div', { class: 'card-desc' }, kwDesc(def.description)),
        ));
      }
      wrapper.appendChild(row);
      wrapper.appendChild(el('button', { onClick: () => rerender() }, `← ${t('뒤로')}`));
    }

    function finish(rewardId: EndlessRewardId, temperUid?: string): void {
          pickedRewardKey = rewardKey;
          holdTaps();
          const resultMsg = applyRewardForUi(run!, rewardId, temperUid);
          // Rebuild to show result
          while (wrapper.firstChild) wrapper.removeChild(wrapper.firstChild);
          const rh = el('h1', { style: { color: 'var(--accent)' } });
          rh.innerHTML = clearTitle();
          wrapper.appendChild(rh);
          const rm = el('div', { style: { color: 'var(--good)', fontSize: '16px', marginBottom: '16px' } });
          rm.innerHTML = resultMsg;
          wrapper.appendChild(rm);
          const bt = endlessBuffText(run!);
          wrapper.appendChild(
            el('div', { style: { color: 'var(--muted)', marginBottom: '20px' } },
              `HP ${run!.player.hp}/${run!.player.maxHp} · ${t('점수')} ${calcEndlessScore(run!)}${bt}`),
          );
          for (const e of nextWaveBlock(run!, wave + 1)) wrapper.appendChild(e);
    }
  } else {
    // No reward (normal wave) or already picked — show continue
    for (const e of nextWaveBlock(run, wave + 1)) wrapper.appendChild(e);
  }

  return wrapper;
}

/**
 * 리더보드 등록 — 무한 던전 결과와 시련의 탑 결과가 같이 쓴다 (2026-12-02 계정 리더보드).
 * 닉네임은 계정에 고정된 것을 서버가 붙인다. 로그인·닉네임이 없으면 계정 화면으로 보낸다(돌아오면 이 화면).
 */
function leaderboardSubmit(body: () => Record<string, unknown>): HTMLElement {
  const box = el('div', { class: 'lb-submit' });
  // 광고로 한 번 더 버틴 판은 올리지 않는다 — 웹에는 광고가 없어 앱만 유리해진다 (2026-12-02)
  if (getRunOrNull()?.endless?.revived) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('되살아난 판은 리더보드에 올라가지 않습니다.')));
    return box;
  }
  if (isDevChannel()) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('개발 서버에서는 리더보드에 올라가지 않습니다.')));
    return box;
  }
  const acc = cachedAccount();
  const statusEl = el('div', { style: { color: 'var(--muted)', fontSize: '13px', minHeight: '20px', textAlign: 'center' } });
  if (!acc?.nickname) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('리더보드는 계정 닉네임으로 올라갑니다.')));
    box.appendChild(el('button', { class: 'lb-submit-btn', onClick: () => openAccount(getScreen()) },
      acc ? t('닉네임 정하고 등록') : t('로그인하고 등록')));
    return box;
  }
  let submitted = false;
  const row = el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center', marginBottom: '8px' } });
  row.appendChild(el('span', { class: 'lb-submit-nick' }, acc.nickname));
  const submitBtn = el('button', {
    class: 'lb-submit-btn',
    style: { fontSize: '14px' },
    onClick: async () => {
      if (submitted) return;
      submitted = true;
      statusEl.textContent = t('제출 중...');
      const res = await submitLeaderboard(body());
      if ('error' in res) {
        submitted = false;
        if (res.error === 'no_nickname' || res.error === 'unauthorized') { openAccount(getScreen()); return; }
        if (res.kept) { statusEl.textContent = t('지금은 올리지 못했습니다. 기록을 저장해 두었으니 리더보드를 열면 다시 올립니다.'); return; }
        statusEl.textContent = res.error === 'network' ? t('네트워크 오류') : t('등록 실패');
        return;
      }
      lastSubmitNickname = res.nickname ?? acc.nickname ?? '';
      statusEl.textContent = res.rank ? `${t('등록 완료!')} #${res.rank}` : t('등록 완료!');
      playSfx('upgrade');
    },
  }, t('점수 등록'));
  row.appendChild(submitBtn);
  box.appendChild(row);
  box.appendChild(statusEl);
  return box;
}

export function renderEndlessResult(): HTMLElement {
  const run = getRunOrNull();
  const wave = run?.endless?.wave ?? 0;
  const score = run ? calcEndlessScore(run) : 0;
  if (run?.endless?.tower) return renderTowerResult(run);

  // Save best wave record
  saveEndlessBest(wave);

  const wrapper = el('div', { class: 'end-screen' });
  wrapper.appendChild(el('h1', { class: 'lose' }, t('무한 던전 종료')));
  const finalWave = el('div', { style: { fontSize: '18px', color: 'var(--accent)', marginBottom: '8px' } });
  finalWave.innerHTML = `${ic('trophy')} ${t('최종 웨이브')}: ${wave}`;
  wrapper.appendChild(finalWave);
  const asc = run?.ascension ?? 0;
  const multEl = asc > 0
    ? el('div', { style: { fontSize: '13px', color: 'var(--accent)', marginBottom: '16px' } },
        `A${asc} 보너스 ×${(1 + asc * 0.1).toFixed(1)}`)
    : el('div');
  wrapper.appendChild(
    el('div', { style: { fontSize: '22px', color: 'var(--good)', marginBottom: '4px' } },
      `${t('점수')}: ${score}`),
  );
  wrapper.appendChild(multEl);

  // Nickname input + submit
  wrapper.appendChild(leaderboardSubmit(() => ({
    score, wave,
    characterClass: run?.characterClass ?? 'swordmaster',
    title: getSelectedTitle()?.name ?? getAchievementTitle()?.name ?? '',
    ascension: run?.ascension ?? 0,
  })));

  if (run) {
    // 런 기록 — 가장 많이 낸 카드·가장 아팠던 적·웨이브별 덱 변화 (2026-12-18)
    const chron = renderChronicle(run);
    if (chron) wrapper.appendChild(el('div', { class: 'run-summary' }, chron));
    wrapper.appendChild(el('button', {
      style: { background: 'transparent', border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: '13px', padding: '8px 16px', marginTop: '12px' },
      onClick: () => shareRun(run, false),
    }, t('결과 공유')));
  }

  const lbBtn = el('button', {
    style: { marginTop: '12px' },
    onClick: () => { lbBoard = 'endless'; setScreen('leaderboard'); },
  });
  lbBtn.innerHTML = `${ic('trophy')} ${t('리더보드 보기')}`;
  wrapper.appendChild(lbBtn);
  wrapper.appendChild(
    el('button', {
      style: { marginTop: '8px', background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
      onClick: () => endRun(),
    }, t('제목 화면으로')),
  );
  return wrapper;
}

let lastSubmitNickname = '';
/** 리더보드 판 — 무한 던전 / 시련의 탑 (2026-12-02) */
let lbBoard: 'endless' | 'tower' = 'endless';
/** 탑 기록은 "N단계 · W웨이브", 무한 던전은 "W웨이브 · A등반" */
function lbMeta(e: any): string {
  if (lbBoard === 'tower') return `${t('{n}단계').replace('{n}', String(e.level))} · ${t('{n}층').replace('{n}', String(e.wave))}`;
  return `W${e.wave}${e.ascension > 0 ? ` · A${e.ascension}` : ''}`;
}

const MEDAL = ['🥇', '🥈', '🥉'];

function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return t('방금');
  if (diff < 3600) return `${Math.floor(diff / 60)}${t('분')} ${t('전')}`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}${t('시간')} ${t('전')}`;
  return `${Math.floor(diff / 86400)}${t('일')} ${t('전')}`;
}

/** 올리는 중인 판 — 탭을 빨리 바꾸면 화면이 다시 그려져 같은 기록이 겹쳐 올라간다 */
const resendingBoards = new Set<LbBoard>();
function resendPending(tell: (text: string) => void): LbBoard[] {
  for (const { board, body } of pendingSubmissions(cachedAccount())) {
    if (resendingBoards.has(board)) continue;
    resendingBoards.add(board);
    void submitLeaderboard(body).then((res) => {
      if ('error' in res) return;
      const name = board === 'tower' ? t('시련의 탑') : t('무한 던전');
      tell(`${t('저장해 둔 기록을 올렸습니다')} · ${name}${res.rank ? ` #${res.rank}` : ''}`);
    }).finally(() => resendingBoards.delete(board));
  }
  return [...resendingBoards];
}

export function renderLeaderboard(): HTMLElement {
  const wrapper = el('div', { class: 'end-screen' });
  const lbTitle = el('h1', { style: { color: 'var(--accent)' } });
  lbTitle.innerHTML = `${ic('trophy')} ${t('리더보드')}`;
  wrapper.appendChild(lbTitle);
  const tabs = el('div', { class: 'lb-tabs' });
  for (const [board, label] of [['endless', t('무한 던전')], ['tower', t('시련의 탑')]] as const) {
    tabs.appendChild(el('button', {
      class: `lb-tab${lbBoard === board ? ' active' : ''}`,
      onClick: () => { if (lbBoard !== board) { lbBoard = board; setScreen('leaderboard'); } },
    }, label));
  }
  wrapper.appendChild(tabs);

  const listEl = el('div', { class: 'lb-container' });
  wrapper.appendChild(listEl);
  listEl.textContent = t('로딩 중...');

  const board = lbBoard;
  // 그때 올리지 못한 기록을 다시 올린다 (lb-mine.ts). 이 판 것을 올리는 중이면 아래 "빠진 기록"은 건너뛴다 — 같은 판에 둘을 잇달아 쓰면 하나가 막힌다
  const resending = resendPending((text) => wrapper.insertBefore(el('div', { class: 'lb-restored' }, text), listEl));
  fetch(board === 'tower' ? '/api/leaderboard/top?board=tower' : '/api/leaderboard/top')
    .then((r) => r.json())
    .then((data: any) => {
      listEl.textContent = '';
      const entries: any[] = data.entries ?? [];
      // 거의 동시에 올린 사람이 있어 내 기록이 빠졌으면 다시 올린다 (lb-mine.ts)
      const lost = resending.includes(board) ? null : missingMine(board, entries, cachedAccount());
      if (lost) void submitLeaderboard(lost).then((res) => {
        if ('error' in res) return;
        wrapper.insertBefore(el('div', { class: 'lb-restored' }, `${t('빠져 있던 내 기록을 다시 올렸습니다')}${res.rank ? ` · #${res.rank}` : ''}`), listEl);
      });
      if (entries.length === 0) {
        listEl.appendChild(el('div', { style: { color: 'var(--muted)', textAlign: 'center', padding: '24px' } }, t('아직 기록이 없습니다.')));
        return;
      }

      // Top 3 podium
      if (entries.length >= 3) {
        const podium = el('div', { class: 'lb-podium' });
        const order = [1, 0, 2];
        for (const idx of order) {
          const e = entries[idx];
          const card = el('div', { class: `lb-podium-card lb-podium-${idx + 1}` });
          card.appendChild(el('div', { class: 'lb-podium-medal' }, MEDAL[idx]));
          const charIcon = artEl(CHARACTER_SVG[e.characterClass], 28);
          charIcon.classList.add('lb-podium-char');
          card.appendChild(charIcon);
          card.appendChild(el('div', { class: 'lb-podium-name' }, e.nickname));
          if (e.title) {
            card.appendChild(el('div', { class: 'lb-podium-title' }, e.title));
          }
          if (lbBoard === 'tower') card.appendChild(el('div', { class: 'lb-podium-score' }, t('{n}단계').replace('{n}', String(e.level))));
          else card.appendChild(el('div', { class: 'lb-podium-score' }, `${e.score}`));
          card.appendChild(el('div', { class: 'lb-podium-meta' }, lbBoard === 'tower' ? t('{n}층').replace('{n}', String(e.wave)) : lbMeta(e)));
          if (e.timestamp) {
            card.appendChild(el('div', { class: 'lb-podium-time' }, relativeTime(e.timestamp)));
          }
          if (lastSubmitNickname && e.nickname === lastSubmitNickname) {
            card.classList.add('lb-me');
          }
          podium.appendChild(card);
        }
        listEl.appendChild(podium);
      }

      // Table for all entries (or 4+ if podium shown)
      const startIdx = entries.length >= 3 ? 3 : 0;
      if (startIdx < entries.length || entries.length < 3) {
        const table = el('div', { class: 'leaderboard-table' });
        if (entries.length < 3) {
          table.appendChild(el('div', { class: 'lb-row lb-header' },
            el('span', { class: 'lb-rank' }, '#'),
            el('span', { class: 'lb-name' }, t('닉네임')),
            el('span', { class: 'lb-class' }),
            el('span', { class: 'lb-wave' }, t('웨이브')),
            el('span', { class: 'lb-score' }, lbBoard === 'tower' ? t('단계') : t('점수')),
          ));
        }
        const tableStart = entries.length < 3 ? 0 : startIdx;
        for (let i = tableStart; i < entries.length; i++) {
          const e = entries[i];
          const isMe = lastSubmitNickname && e.nickname === lastSubmitNickname;
          const rowCls = `lb-row${i < 3 ? ' lb-top' : ''}${isMe ? ' lb-me' : ''}`;
          const rankText = i < 3 ? MEDAL[i] : `${i + 1}`;
          const classCell = el('span', { class: 'lb-class' });
          classCell.appendChild(artEl(CHARACTER_SVG[e.characterClass], 16));
          const nameCell = el('span', { class: 'lb-name' });
          nameCell.textContent = e.title ? `${e.nickname} · ${e.title}` : e.nickname;
          if (e.timestamp) {
            nameCell.appendChild(el('span', { class: 'lb-time' }, relativeTime(e.timestamp)));
          }
          const row = el('div', { class: rowCls },
            el('span', { class: 'lb-rank' }, rankText),
            nameCell,
            classCell,
            el('span', { class: 'lb-wave' }, lbBoard === 'tower' ? t('{n}층').replace('{n}', String(e.wave)) : `W${e.wave}${e.ascension > 0 ? ` A${e.ascension}` : ''}`),
            el('span', { class: 'lb-score' }, lbBoard === 'tower' ? t('{n}단계').replace('{n}', String(e.level)) : `${e.score}`),
          );
          table.appendChild(row);
        }
        listEl.appendChild(table);
      }

      const countEl = el('div', { class: 'lb-count' }, `${entries.length} ${t('판')}`);
      listEl.appendChild(countEl);
    })
    .catch(() => {
      listEl.textContent = t('리더보드를 불러올 수 없습니다.');
    });

  const run = getRunOrNull();
  wrapper.appendChild(
    el('button', {
      style: { marginTop: '20px' },
      onClick: () => run ? setScreen('endless_result') : setScreen('title'),
    }, t('← 돌아가기')),
  );
  return wrapper;
}

/** 시련의 탑 결과 — 무한 던전 기록(최고 웨이브·리더보드)에는 넣지 않는다. 클리어 기록은 state.ts setScreen에서 이미 했다. */
function renderTowerResult(run: RunState): HTMLElement {
  const tw = run.endless!.tower!;
  const wave = run.endless!.wave;
  const wrapper = el('div', { class: 'end-screen' });
  const h = el('h1', { class: tw.cleared ? 'win' : 'lose' });
  h.innerHTML = tw.cleared
    ? `${ic('crown')} ${t('{n}단계 클리어!').replace('{n}', String(tw.level))}`
    : `${t('시련의 탑')} · ${t('{n}단계').replace('{n}', String(tw.level))}`;
  wrapper.appendChild(h);
  wrapper.appendChild(el('div', { style: { fontSize: '18px', color: 'var(--accent)', marginBottom: '8px' } },
    t('{n} / {m}층').replace('{n}', String(Math.min(wave, TOWER_FLOORS))).replace('{m}', String(TOWER_FLOORS))));
  if (tw.unlocked) {
    const u = el('div', { style: { color: 'var(--good)', marginBottom: '12px' } });
    u.innerHTML = `${ic('unlock')} ${t('{n}단계 해금!').replace('{n}', String(tw.unlocked))}`;
    wrapper.appendChild(u);
  } else if (tw.cleared && tw.level >= TOWER_LEVELS) {
    wrapper.appendChild(el('div', { style: { color: 'var(--good)', marginBottom: '12px' } }, t('시련의 탑 정복!')));
  }
  // 덱 성장 — 이 덱으로 이 단계를 처음 깼을 때 (tower-growth.ts)
  if (tw.cleared && tw.growth) wrapper.appendChild(renderGrowthPanel(tw.deckId, tw.level, () => rerender()));
  const towerChron = renderChronicle(run);
  if (towerChron) wrapper.appendChild(el('div', { class: 'run-summary' }, towerChron));
  const deck = loadSavedDecks().find((d) => d?.id === tw.deckId);
  const nextLevel = tw.unlocked ?? tw.level;
  if (deck) {
    wrapper.appendChild(el('button', {
      onClick: () => { endRun(); startTowerRun(deck, nextLevel, Math.floor(Math.random() * 1e9)); },
    }, tw.unlocked ? t('{n}단계 오르기').replace('{n}', String(nextLevel)) : t('다시 도전')));
  }
  // 시련의 탑 리더보드 — 점수는 서버가 단계·웨이브로 계산한다 (functions/_lib/leaderboard.ts)
  if (wave >= 1) {
    wrapper.appendChild(leaderboardSubmit(() => ({
      board: 'tower', level: tw.level, wave: Math.min(wave, TOWER_FLOORS),
      characterClass: run.characterClass, title: getSelectedTitle()?.name ?? getAchievementTitle()?.name ?? '',
    })));
  }
  wrapper.appendChild(el('button', { style: { marginTop: '8px' }, onClick: () => { lbBoard = 'tower'; setScreen('leaderboard'); } }, `${t('리더보드')}`));
  wrapper.appendChild(el('button', { style: { marginTop: '8px' }, onClick: () => { endRun(); setScreen('tower'); } }, t('시련의 탑으로')));
  wrapper.appendChild(el('button', { style: { marginTop: '8px' }, onClick: () => endRun() }, t('제목 화면으로')));
  return wrapper;
}
