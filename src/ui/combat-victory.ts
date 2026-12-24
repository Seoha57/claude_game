// 전투 승리 화면 — 보상으로 넘어가기 전 한 장짜리 화면.
// 전투 위쪽 틀(.combat-top)을 빌려 쓰는데, 휴대폰 규칙이 그 틀을 왼쪽 위 정렬로 바꿔서 2026-12-03까지
// 휴대폰에선 "승리!"와 버튼이 왼쪽 위 구석에 붙어 있었다. 가운데 패널(.victory-panel)로 감싼다.
// combat-ui.ts에서 떼어냈다. 전투 로직과는 승리 보상 적용만 공유한다.
import { el } from './dom';
import { afterWaveCleared, isTowerTop } from '../run/rules';
import { getRun, setCombat, setScreen } from '../state';
import { bossDefeatFlavor } from '../content/lore';
import { applyVictoryRewards, goblinLoot } from '../run/rules';
import { POTION_DEFS } from '../content/potions';
import { relicDef } from '../content/relics';
import { goalOnEliteWin, goalOnBossWin, GOAL_DEFS, type GoalReward } from '../run/chapter-goals';
import { recordEnemyKills, recordRelic } from '../codex';
import { ic } from './art';
import { t } from '../i18n';
import type { CombatState } from '../types';
import { isFieldObject } from '../content/field-objects';
import { COMPANION_DEFS, type CompanionId } from '../content/companions';

function applyVictoryRelics(run: any, _state: any): void {
  // 달아난 보물 고블린은 잡은 게 아니다 — 도감에 안 남긴다
  const fled = (_state as CombatState).enemies?.some((e) => e.defId === 'treasure_goblin' && e.fled);
  // 달아난 고블린, 부수지 않고 남긴 전장 물체는 처치가 아니다
  const standing = new Set(((_state as CombatState).enemies ?? []).filter((e) => e.hp > 0).map((e) => e.defId));
  recordEnemyKills((run.combatEnemyDefIds ?? []).filter((id: string) => !(fled && id === 'treasure_goblin') && !(isFieldObject(id) && standing.has(id))));
  (_state as any)._goblinLoot = goblinLoot(run, _state);
  // 챕터 도전 과제 — 엘리트는 세고, 보스는 판정해 보상을 준다
  const node = run.currentNodeId ? run.map.find((n: any) => n.id === run.currentNodeId) : null;
  if (!run.endless && node?.kind === 'elite') goalOnEliteWin(run);
  if (!run.endless && node?.kind === 'boss') (_state as any)._goalReward = goalOnBossWin(run);
  const gr = (_state as any)._goalReward as GoalReward | null;
  if (gr?.relic) recordRelic(gr.relic);
  (_state as any)._goblinFled = fled;
  const cur = run.currentNodeId ? run.map.find((n: any) => n.id === run.currentNodeId) : null;
  (_state as any)._companion = applyVictoryRewards(run, cur ?? null);
}

/** 챕터 도전 과제를 이뤘으면 무엇을 받았나 */
function goalLine(state: CombatState): HTMLElement[] {
  const r = (state as any)._goalReward as GoalReward | null | undefined;
  if (!r) return [];
  const what = r.relic ? relicDef(r.relic).name : `${t('골드')} +${r.gold}`;
  return [el('div', { class: 'goal-reward' }, `🎯 ${t('챕터 과제 달성')}: ${GOAL_DEFS[r.id].name} → ${what}`)];
}

/** 보물 고블린: 잡았으면 자루에서 나온 것, 놓쳤으면 한 줄 */
function goblinLine(state: CombatState): HTMLElement[] {
  const loot = (state as any)._goblinLoot as { gold: number; potion: string | null } | null;
  if (loot) {
    const d = el('div', { class: 'goblin-loot' });
    const potion = loot.potion ? ` · ${POTION_DEFS[loot.potion]?.name ?? ''}` : '';
    d.innerHTML = `${ic('gold')} ${t('보물 고블린의 자루')}: ${t('골드')} +${loot.gold}${potion}`;
    return [d];
  }
  if ((state as any)._goblinFled) return [el('div', { class: 'goblin-fled' }, t('보물 고블린이 자루를 메고 달아났다…'))];
  return [];
}

/** 동행 용병: 약초꾼이 회복한 것, 떠났으면 한 줄 (content/companions.ts) */
function companionLine(state: CombatState): HTMLElement[] {
  const c = (state as any)._companion as { companionHealed: number; companionLeft: CompanionId | null } | undefined;
  const out: HTMLElement[] = [];
  if (c?.companionHealed) out.push(el('div', { class: 'companion-note' }, `${COMPANION_DEFS.herbalist.icon} ${COMPANION_DEFS.herbalist.name} → HP +${c.companionHealed}`));
  if (c?.companionLeft) {
    const d = COMPANION_DEFS[c.companionLeft];
    out.push(el('div', { class: 'companion-note left' }, `${d.icon} ${t('{name}이(가) 약속한 전투를 마치고 떠났다.').replace('{name}', d.name)}`));
  }
  return out;
}

export function renderCombatVictory(_state: CombatState): HTMLElement {
  const run = getRun();
  const cur = run.currentNodeId
    ? run.map.find((n) => n.id === run.currentNodeId)!
    : null;
  const isBossNode = cur?.kind === 'boss';
  const isCh3Boss = isBossNode && run.chapter === 3;
  const isCh4Boss = isBossNode && run.chapter === 4;
  const isChapterBoss = isBossNode && (run.chapter === 1 || run.chapter === 2);
  const hasAllKeys = run.player.keys.includes('will') && run.player.keys.includes('emotion') && run.player.keys.includes('body');

  // Endless mode — skip normal routing
  if (run.endless) {
    // Apply end-of-combat relics
    if (!(_state as any)._victoryAppliedRelics) {
      applyVictoryRelics(run, _state);
      (_state as any)._victoryAppliedRelics = true;
    }
    const wave = run.endless.wave;
    return el('div', { class: `combat-screen ch-${run.chapter}` },
      el('div', { class: 'combat-top victory-top' }, el('div', { class: 'victory-panel' },
        el('h2', { class: 'victory-title' }, run.endless.tower ? t('{n}층 클리어!').replace('{n}', String(wave)) : `${t('웨이브')} ${wave} ${t('클리어!')}`),
        el('div', { style: { color: 'var(--muted)' } }, `HP ${run.player.hp}/${run.player.maxHp} · ${t('점수')} ${run.endless.score + wave * 100 + run.player.hp + run.player.gold + run.player.relics.length * 25}`),
        el('button', {
          onClick: () => {
            setCombat(null);
            // 탑의 보스 층이면 회복 (rules.ts afterWaveCleared) — 다음 화면이 회복량을 보여 준다
            if (run.endless?.tower) afterWaveCleared(run);
            // 시련의 탑은 마지막 층을 깨면 끝난다
            setScreen(isTowerTop(run) ? 'endless_result' : 'endless_wave_clear');
          },
        }, isTowerTop(run) ? t('탑 정복!') : run.endless.tower ? t('다음 층') : t('다음 웨이브')),
      )),
    );
  }

  // Determine next-screen routing
  let nextScreen: 'reward' | 'chapter_clear' | 'win' | 'true_win' | 'true_ending_choice' = 'reward';
  let nextLabel = t('보상 받기');
  if (isCh4Boss) {
    nextScreen = 'true_win';
    nextLabel = t('진엔딩 클리어!');
  } else if (isCh3Boss) {
    if (hasAllKeys) {
      nextScreen = 'true_ending_choice';
      nextLabel = t('계속...');
    } else {
      nextScreen = 'win';
      nextLabel = t('최종 클리어!');
    }
  } else if (isChapterBoss) {
    nextScreen = 'chapter_clear';
    nextLabel = t('챕터 클리어!');
  }

  // Key drops — first elite of each chapter
  let droppedKey: string | null = null;
  if (cur?.kind === 'elite') {
    const keyMap: Record<number, string> = { 1: 'will', 2: 'emotion', 3: 'body' };
    const keyName: Record<string, string> = { will: t('의지의 열쇠'), emotion: t('감정의 열쇠'), body: t('육체의 열쇠') };
    const keyToGive = keyMap[run.chapter];
    if (keyToGive && !run.player.keys.includes(keyToGive)) {
      if (!(_state as any)._keyDropped) {
        run.player.keys.push(keyToGive);
        droppedKey = keyName[keyToGive];
        (_state as any)._keyDropped = true;
      } else {
        droppedKey = keyName[keyToGive];
      }
    }
  }

  if (!(_state as any)._victoryAppliedRelics) {
    applyVictoryRelics(run, _state);
    (_state as any)._victoryAppliedRelics = true;
  }

  // 보스 처치 대사
  const defeatFlavor = isBossNode ? bossDefeatFlavor(run.combatEnemyDefIds?.[0] ?? '') : null;

  return el(
    'div',
    { class: `combat-screen ch-${run.chapter}` },
    el(
      'div',
      { class: 'combat-top victory-top' },
      el('div', { class: 'victory-panel' },
      (() => { const h = el('h2', { class: 'victory-title' }); h.innerHTML = isBossNode ? `${ic('crown')} ${t('보스 처치!')}` : t('승리!'); return h; })(),
      (() => { const d = el('div', { class: 'victory-hp' }); d.innerHTML = `${ic('heart')} ${run.player.hp}/${run.player.maxHp}`; return d; })(),
      ...(defeatFlavor
        ? [el('div', {
            style: {
              color: 'var(--accent)',
              fontStyle: 'italic',
              maxWidth: '420px',
              textAlign: 'center',
              lineHeight: '1.6',
              fontSize: '14px',
            },
          }, defeatFlavor)]
        : []),
      el(
        'div',
        { style: { color: 'var(--muted)' } },
        `HP ${run.player.hp}/${run.player.maxHp}`,
      ),
      ...(droppedKey
        ? [(() => { const d = el('div', { style: { color: 'var(--accent)', fontWeight: 'bold' } }); d.innerHTML = `${ic('key')} ${droppedKey} ${t('획득!')}`; return d; })()]
        : []),
      ...goblinLine(_state),
      ...companionLine(_state),
      ...goalLine(_state),
      el(
        'button',
        {
          onClick: () => {
            setCombat(null);
            setScreen(nextScreen);
          },
        },
        nextLabel,
      ),
      ),
    ),
  );
}
