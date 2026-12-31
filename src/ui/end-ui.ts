import { REGION_DEFS, REGION_IDS, regionChoiceFor, type RegionId } from '../run/regions';
import { el, actionBar } from './dom';
import { killerNames, killerKinds } from '../combat/foes';
import { openEnemyDetail } from './codex-ui';
import { enemySvg } from './season-ui';
import { loseTip } from '../lose-tips';
import { endRun, getRun, getRunOrNull, setScreen, startNextChapter, startEndless, makeCard, getScreen, startNewRun, nextChapterMap } from '../state';
import { showChapterIntro } from './splash-overlay';
import { playSfx } from '../audio';
import { recordRelics, recordEpilogue, getEnemyKills } from '../codex';
import { epilogueText } from '../content/epilogues';
import type { EpilogueKind } from '../content/epilogues';
import { enemyName, ENEMY_DEFS } from '../content/enemies';
import { relicDef } from '../content/relics';
import { synergyHintEl, announceNewSynergies } from './synergy-hint';
import { rarityTag } from './rarity';
import { getEffectiveDef, cardDef, CARD_DEFS } from '../content/cards';
const CARD_DEFS_HAS = (id: string) => id in CARD_DEFS;
import { cardArt } from './art-cards';
import { ENEMY_SVG } from './art-enemies';
import { chronicleSummary } from '../run-chronicle';
import { isCurseLike } from './deck-overlay';
import type { RunState } from '../types';
import { CHARACTER_SVG, CHAR_NAMES, RELIC_SVG, REGION_SVG, artEl, ic } from './art';
import { saveDeckButton } from './tower-ui';
import { isModeUnlocked, modeLockText } from '../mode-unlocks';
import type { GameMode } from '../mode-unlocks';

/**
 * 직업 에필로그 (2026-12-21) — 엔딩 화면 위쪽에 큰 초상화(움직임)와 두세 문장.
 * 본 것은 도감에 남겨 캐릭터 선택에서 다시 읽는다. 무한 던전·탑 런에는 없다.
 */
export function epilogueBlock(run: RunState | null, kind: EpilogueKind): HTMLElement[] {
  if (!run || run.endless) return [];
  const text = epilogueText(run.characterClass, kind);
  if (!text) return [];
  recordEpilogue(run.characterClass, kind);
  const art = el('div', { class: 'cs-big-emoji epilogue-art' });
  art.innerHTML = CHARACTER_SVG[run.characterClass] ?? '';
  return [el('div', { class: `epilogue ${kind}` }, art, el('p', { class: 'epilogue-text' }, text))];
}

/** 잠긴 모드 버튼 — 자물쇠와 열리는 조건 (mode-unlocks.ts) */
function lockedModeButton(mode: GameMode, label: string): HTMLElement {
  const b = el('button', { class: 'mode-locked', 'aria-disabled': 'true', title: modeLockText(mode) });
  b.innerHTML = `${ic(isModeReleased(mode) ? 'lock' : 'question')} ${label} <span class="mode-lock-cond">${modeLockText(mode)}</span>`;
  return b;
}

/** 승리·진엔딩 화면의 무한 던전 버튼 — A3을 깨기 전에는 잠겨 있다 */
function endlessButton(style: Record<string, string>): HTMLElement {
  if (!isModeUnlocked('endless')) return lockedModeButton('endless', t('무한 던전 도전'));
  return el('button', { style, onClick: () => startEndless() }, t('무한 던전 도전'));
}
import { shareRun } from './share-run';
import { encounterFor, chapterClearHeal, bossRelicChoices, applyBossRelicOnPickup as applyRelicPickup } from '../run/rules';
import { t } from '../i18n';
import { isModeReleased } from '../release';
import { goalsPanel } from './goals-ui';
import { dailyRankSubmit } from './daily-rank-ui';

/** 2챕터 갈림길 (run/regions.ts) — 두 지역의 특징과 기다리는 보스를 보고 하나를 고른다 */
function regionPicker(run: RunState, picked: RegionId | null, onPick: (id: RegionId) => void): HTMLElement {
  const bossNode = nextChapterMap(run).find((n) => n.kind === 'boss');
  return el('div', { class: 'region-fork' },
    el('div', { class: 'region-fork-title' }, t('갈림길 — 어느 쪽으로 갈까?')),
    el('div', { class: 'region-picks', role: 'radiogroup' }, ...REGION_IDS.map((id) => {
      const def = REGION_DEFS[id];
      const boss = bossNode && encounterFor({ ...run, chapter: run.chapter + 1, region: id }, bossNode)[0];
      const art = el('span', { class: 'region-art' });
      art.innerHTML = REGION_SVG[id];
      const bossArt = el('span', { class: 'region-boss-art' });
      if (boss) bossArt.innerHTML = ENEMY_SVG[boss] ?? '';
      return el('button', {
        class: `region-pick${picked === id ? ' on' : ''}`, role: 'radio', 'aria-checked': String(picked === id),
        'data-region': id,
        onClick: () => { playSfx('click'); onPick(id); },
      },
        art,
        el('span', { class: 'region-body' },
          el('b', {}, def.name),
          el('span', {}, def.desc),
          ...(boss ? [el('span', { class: 'region-boss' }, bossArt, `${t('보스')}: ${enemyName(boss)}`)] : [])));
    })));
}

export function renderChapterClear(): HTMLElement {
  const run = getRunOrNull();
  if (!run) return el('div', {}, t('오류'));

  const cleared = run.chapter;
  const next = cleared + 1;

  // Auto-heal on entering this screen (once)
  if (!(run as any)._chapterHealApplied) {
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + chapterClearHeal(run));
    (run as any)._chapterHealApplied = true;
  }

  const choices = bossRelicChoices(run, cleared).map((r) => relicDef(r.id));
  recordRelics(choices.map((r) => r.id));

  // Track which chapters we've already claimed a boss relic for (explicit & robust)
  const pickedChapters: number[] = (run as any)._bossRelicPickedChapters ?? [];
  const alreadyConfirmed = pickedChapters.includes(cleared);

  // Tentative selection (not yet confirmed). Persists across rebuilds via run state.
  if (!(run as any)._tentativeBossRelicChapter || (run as any)._tentativeBossRelicChapter !== cleared) {
    (run as any)._tentativeBossRelicChapter = cleared;
    (run as any)._tentativeBossRelicId = null;
  }

  const wrapper = el('div', { class: 'end-screen' });
  const rebuild = () => { wrapper.innerHTML = ''; appendContent(); };

  const appendContent = () => {
    const healAmt = chapterClearHeal(run);
    const tentativeId: string | null = (run as any)._tentativeBossRelicId ?? null;
    const noChoices = choices.length === 0;
    const fork = regionChoiceFor(run);
    const region: RegionId | null = fork ? (run as any)._tentativeRegion ?? null : null;
    const relicDone = alreadyConfirmed || noChoices || tentativeId !== null;
    const canConfirm = relicDone && (!fork || region !== null);

    wrapper.appendChild(el('h1', { style: { color: 'var(--accent)' } }, `${t('챕터')} ${cleared} ${t('클리어!')}`));
    const healEl = el('div', { style: { color: 'var(--good)', marginBottom: '4px' } });
    healEl.innerHTML = `${ic('heart')} HP +${healAmt} ${t('회복')} (${t('현재')} ${run.player.hp}/${run.player.maxHp})`;
    wrapper.appendChild(healEl);
    wrapper.appendChild(
      el('div', { style: { color: 'var(--muted)', fontSize: '13px', marginBottom: '24px' } },
        alreadyConfirmed ? t('보스 유물 선택 완료') : t('보스 유물 1개를 선택하세요')),
    );

    const relicRow = el('div', {
      style: { display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '28px' },
    });

    for (const relic of choices) {
      const isTentative = tentativeId === relic.id;
      const isOwned = run.player.relics.includes(relic.id);
      const dimmed = alreadyConfirmed && !isOwned;
      const card = el(
        'div',
        {
          class: 'boss-relic-choice',
          style: {
            border: `2px solid ${(isTentative || isOwned) ? 'var(--good)' : 'var(--accent)'}`,
            borderRadius: '12px',
            padding: '20px 18px',
            width: '180px',
            cursor: alreadyConfirmed ? 'default' : 'pointer',
            background: (isTentative || isOwned) ? 'rgba(128,192,96,0.12)' : 'var(--card-bg)',
            opacity: dimmed ? '0.4' : '1',
            transition: 'border-color 0.15s, opacity 0.15s, background 0.15s',
          },
          onClick: () => {
            if (alreadyConfirmed) return;
            (run as any)._tentativeBossRelicId = isTentative ? null : relic.id;
            rebuild();
          },
        },
        (() => { const d = el('div', { class: 'brc-icon' }); d.innerHTML = RELIC_SVG[relic.id] ?? ic('gem'); return d; })(),
        el('div', { class: 'brc-body' },
          el('div', { style: { fontWeight: 'bold', marginBottom: '8px' } }, relic.name, rarityTag(relic.rarity)),
          el('div', { style: { fontSize: '12px', color: 'var(--muted)', lineHeight: '1.5' } }, relic.description),
          ...(isOwned ? [] : [synergyHintEl(relic.id, run.player.relics)].filter((x): x is HTMLElement => !!x)),
          isOwned
            ? el('div', { style: { color: 'var(--good)', fontSize: '12px', marginTop: '8px' } }, `✓ ${t('획득')}`)
            : isTentative
            ? el('div', { style: { color: 'var(--good)', fontSize: '12px', marginTop: '8px' } }, `◉ ${t('선택중')}`)
            : el('div'),
        ),
      );
      relicRow.appendChild(card);
    }

    if (noChoices) {
      relicRow.appendChild(el('div', { style: { color: 'var(--muted)' } }, t('보스 유물을 모두 보유 중입니다.')));
    }

    wrapper.appendChild(relicRow);
    if (fork) wrapper.appendChild(regionPicker(run, region, (id) => { (run as any)._tentativeRegion = id; rebuild(); }));

    wrapper.appendChild(
      el('button', { style: { marginTop: '8px', background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' }, onClick: () => {
        // 보스 유물을 고르기 전엔 바로 위 "챕터 N 시작"이 꺼져 있어서, 휴대폰에서 시작을 누르려다 이걸 누르면
        // 보스까지 깬 런이 확인 없이 사라졌다 (2026-12-01, 화면 자동 플레이에서 찾음).
        if (!confirm(t('이 런을 포기하고 나갈까요? 되돌릴 수 없습니다.'))) return;
        endRun();
      } }, t('포기하고 나가기')),
    );
    const startBtn = el(
      'button',
      {
        class: 'chapter-start', disabled: !canConfirm ? true : undefined,
        onClick: () => {
          // 더블클릭 방어: 이미 챕터 클리어 화면을 떠났으면 무시
          // (유물 중복 획득 + 챕터 이중 증가 방지)
          if (getScreen() !== 'chapter_clear') return;
          // Finalize tentative pick (if any) before moving on
          if (!alreadyConfirmed && tentativeId) {
            const before = run.player.relics.slice();
            run.player.relics.push(tentativeId);
            announceNewSynergies(before, run.player.relics);
            applyBossRelicOnPickup(tentativeId);
            playSfx('relic');
            const list: number[] = (run as any)._bossRelicPickedChapters ?? [];
            list.push(cleared);
            (run as any)._bossRelicPickedChapters = list;
          }
          (run as any)._tentativeBossRelicId = null;
          (run as any)._tentativeBossRelicChapter = null;
          (run as any)._chapterHealApplied = false;
          (run as any)._tentativeRegion = null;
          startNextChapter(region ?? undefined);
          showChapterIntro(next);
        },
      },
      !relicDone ? t('보스 유물을 고르세요') : fork && !region ? t('갈림길을 고르세요')
        : `${t('챕터')} ${next} ${t('시작')}${tentativeId && !alreadyConfirmed ? ` (${t('확정')})` : ''}`,
    );
    // 고를 것이 둘(유물·갈림길)이라 작은 폰에서는 시작이 한참 아래로 밀린다 — 화면 아래에 붙이고, 덜 고른 것을 버튼에 적는다
    wrapper.appendChild(actionBar(startBtn));
  };

  appendContent();
  return wrapper;

  function applyBossRelicOnPickup(id: string) {
    const r = getRun();
    applyRelicPickup(r, id, () => r.player.deck.push(makeCard('wound')));
  }
}

export function renderWin(): HTMLElement {
  const run = getRunOrNull();
  const runAscension = run?.ascension ?? 0;
  // 해금은 승리를 기록할 때 이미 했다 (state.ts) — 여기서는 보여주기만
  const newMax = run?.unlockedAscension ?? 0;
  const didUnlock = newMax > 0;

  return el(
    'div',
    { class: 'end-screen' },
    el('h1', { class: 'win' }, t('승리!')),
    ...epilogueBlock(run, 'normal'),
    ...(didUnlock && newMax > 0
      ? [(() => { const d = el('div', { style: { color: 'var(--good)', marginTop: '12px' } }); d.innerHTML = `${ic('unlock')} ${t('등반')} A${newMax} ${t('해금!')}`; return d; })()]
      : []),
    ...(runAscension >= 10
      ? [el('div', { style: { color: 'var(--accent)', marginTop: '8px' } }, t('최고 난이도 클리어! 진정한 승리!'))]
      : []),
    ...dailyRankSubmit(run),
    ...(run ? [renderRunSummary(run)] : []),
    ...(runAscension > 0
      ? [el('div', { style: { color: 'var(--accent)', fontSize: '13px', marginTop: '4px' } },
          `${t('무한 던전 점수')} ×${(1 + runAscension * 0.1).toFixed(1)} (A${runAscension} ${t('보너스')})`)]
      : []),
    ...(run ? [el('button', {
      style: { background: 'transparent', border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: '13px', padding: '8px 16px' },
      onClick: () => shareRun(run, true),
    }, t('결과 공유'))] : []),
    endlessButton({ background: 'var(--accent-2)', color: 'white' }),
    saveDeckButton(run),
    resultActions(run),
  );
}

export function renderTrueEndingChoice(): HTMLElement {
  const run = getRunOrNull();
  if (!run) return el('div', {}, t('오류'));

  return el(
    'div',
    { class: 'end-screen' },
    el('h1', { style: { color: 'var(--accent)' } }, t('균열이 열린다...')),
    el(
      'div',
      { style: { color: 'var(--muted)', maxWidth: '480px', textAlign: 'center', lineHeight: '1.7' } },
      t('공허의 심장을 쓰러뜨리자, 모아둔 세 개의 열쇠가 빛을 발한다. 더 깊은 차원의 문이 열렸다. 그 너머에는 진정한 적이 기다리고 있다.'),
    ),
    el(
      'div',
      { style: { display: 'flex', gap: '12px', marginTop: '20px', flexWrap: 'wrap', justifyContent: 'center' } },
      el(
        'button',
        {
          style: { background: 'var(--accent-2)', color: 'white', fontSize: '15px' },
          onClick: () => {
            // 더블클릭 방어: 이미 이 화면을 떠났으면 무시 (챕터 이중 증가 방지)
            if (getScreen() !== 'true_ending_choice') return;
            // Heal 30% before entering chapter 4
            const heal = Math.ceil(run.player.maxHp * 0.30);
            run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
            startNextChapter();
            showChapterIntro(4);
          },
        },
        t('차원의 문으로 (진엔딩 도전)'),
      ),
      // 세 갈래 (2026-12-02): 진엔딩에 도전하다 죽으면 무한 던전에 못 들어가서, 갈림길에서 미리 고르게 했다.
      // 진엔딩을 깨면 진엔딩 화면에서도 들어갈 수 있다.
      isModeUnlocked('endless')
        ? el(
          'button',
          {
            class: 'choice-endless-btn',
            style: { background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)' },
            onClick: () => { if (getScreen() === 'true_ending_choice') startEndless(); },
          },
          t('무한 던전으로'),
        )
        : lockedModeButton('endless', t('무한 던전으로')),
      el(
        'button',
        {
          style: { background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
          onClick: () => setScreen('win'),
        },
        t('여기서 멈춘다 (일반 엔딩)'),
      ),
    ),
    // 무한 던전·진엔딩으로 가면 이 런의 덱을 저장할 기회가 사라지므로 갈림길에서도 저장할 수 있다
    saveDeckButton(run),
    (() => { const d = el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginTop: '20px' } }); d.innerHTML = `${ic('key')} ${run.player.keys.length}/3 ${t('획득')}`; return d; })(),
  );
}

export function renderTrueWin(): HTMLElement {
  const run = getRunOrNull();
  const runAscension = run?.ascension ?? 0;
  // 해금은 승리를 기록할 때 이미 했다 (state.ts) — 여기서는 보여주기만
  const newMax = run?.unlockedAscension ?? 0;
  const didUnlock = newMax > 0;

  return el(
    'div',
    { class: 'end-screen' },
    (() => { const h = el('h1', { class: 'win', style: { color: 'var(--accent)', textShadow: '0 0 20px var(--accent)' } }); h.innerHTML = `${ic('sparkle')} ${t('진엔딩')} ${ic('sparkle')}`; return h; })(),
    el(
      'div',
      { style: { color: 'var(--accent)', fontSize: '15px', maxWidth: '500px', textAlign: 'center', lineHeight: '1.8' } },
      t('균열의 주인을 쓰러뜨렸다. 모든 균열이 닫히고, 세상은 평화를 되찾았다. 진정한 영웅으로서 그대의 이름이 영원히 기록될 것이다.'),
    ),
    ...epilogueBlock(run, 'true'),
    ...(didUnlock && newMax > 0
      ? [(() => { const d = el('div', { style: { color: 'var(--good)', marginTop: '12px' } }); d.innerHTML = `${ic('unlock')} ${t('등반')} A${newMax} ${t('해금!')}`; return d; })()]
      : []),
    ...dailyRankSubmit(run),
    ...(run ? [renderRunSummary(run)] : []),
    ...(runAscension > 0
      ? [el('div', { style: { color: 'var(--accent)', fontSize: '13px', marginTop: '4px' } },
          `${t('무한 던전 점수')} ×${(1 + runAscension * 0.1).toFixed(1)} (A${runAscension} ${t('보너스')})`)]
      : []),
    ...(run ? [el('button', {
      style: { background: 'transparent', border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: '13px', padding: '8px 16px' },
      onClick: () => shareRun(run, true),
    }, t('결과 공유'))] : []),
    endlessButton({ marginTop: '20px', background: 'var(--accent-2)', color: 'white' }),
    saveDeckButton(run),
    resultActions(run),
  );
}

/** 나를 쓰러뜨린 적의 행동 보기 (2026-12-30) — 도감의 적 상세 창을 그대로 연다. 도감에서는 잡은 적만 열리는데,
 *  다음 판에 도움이 되는 건 못 잡은 그 적이다. 처음 온 사람은 대개 1챕터 보스에서 진다 (tools/novice-sim.ts) */
function killerMoves(run: RunState): HTMLElement[] {
  const ids = killerKinds(run.combatEnemyDefIds ?? []);
  if (!ids.length) return [];
  return [el('div', { class: 'lose-foes' }, ...ids.map((id) => el('button', {
    class: 'lose-foe',
    onClick: () => { playSfx('click'); openEnemyDetail(ENEMY_DEFS[id], getEnemyKills()[id] ?? 0); },
  }, artEl(enemySvg(id), 22), el('span', {}, t('{name} 행동 보기').replace('{name}', enemyName(id))))))];
}

export function renderLose(): HTMLElement {
  const run = getRunOrNull();
  if (!run) {
    return el(
      'div',
      { class: 'end-screen' },
      el('h1', { class: 'lose' }, t('패배...')),
      resultActions(run),
    );
  }

  const curNode = run.currentNodeId ? run.map.find((n) => n.id === run.currentNodeId) : null;
  const nodeKindLabel: Record<string, string> = {
    combat: t('일반 전투'),
    elite: t('엘리트'),
    boss: t('보스'),
    rest: t('모닥불'),
    event: t('이벤트'),
    shop: t('상점'),
    reward: t('보물'),
    start: t('시작'),
  };

  const killers = killerNames(run.combatEnemyDefIds ?? [], enemyName);
  const tip = loseTip(run);

  // Death location
  const locLabel = curNode
    ? `${t('챕터')} ${run.chapter} · ${run.floor}${t('층')} (${nodeKindLabel[curNode.kind] ?? curNode.kind})`
    : `${t('챕터')} ${run.chapter} · ${run.floor}${t('층')}`;

  return el(
    'div',
    { class: 'end-screen' },
    el('h1', { class: 'lose' }, t('패배...')),
    el('div', { class: 'lose-loc' }, locLabel),
    // 3챕터를 깨고 진엔딩에 도전하다 쓰러졌어도 승리는 승리다 — 그때 연 등반을 알린다
    ...(run.unlockedAscension
      ? [(() => { const d = el('div', { style: { color: 'var(--good)', marginTop: '8px' } }); d.innerHTML = `${ic('unlock')} ${t('등반')} A${run.unlockedAscension} ${t('해금!')}`; return d; })()]
      : []),
    killers
      ? el('div', { class: 'lose-killer' }, t('{names}에게 쓰러졌다').replace('{names}', killers))
      : el('div'),
    ...killerMoves(run),
    ...(tip ? [(() => { const d = el('div', { class: 'lose-tip' }); d.innerHTML = ic('tip'); d.appendChild(el('span', {}, tip)); return d; })()] : []),
    ...dailyRankSubmit(run),
    ...goalsPanel(run),
    // Run summary
    el(
      'div',
      { class: 'lose-summary' },
      (() => { const s = el('div', { class: 'lose-stat', style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }); s.appendChild(artEl(CHARACTER_SVG[run.characterClass], 18)); s.appendChild(document.createTextNode(CHAR_NAMES[run.characterClass] ?? run.characterClass)); return s; })(),
      (() => { const d = el('div', { class: 'lose-stat' }); d.innerHTML = `${ic('skull')} ${t('최대 HP')} ${run.player.maxHp}`; return d; })(),
      (() => { const d = el('div', { class: 'lose-stat' }); d.innerHTML = `${ic('card')} ${run.player.deck.length}${t('장')}`; return d; })(),
      (() => { const d = el('div', { class: 'lose-stat' }); d.innerHTML = `${ic('gold')} ${run.player.gold}`; return d; })(),
      (() => { const d = el('div', { class: 'lose-stat' }); d.innerHTML = `${ic('gem')} ${run.player.relics.length} ${t('유물')}`; return d; })(),
      (() => { const d = el('div', { class: 'lose-stat' }); d.innerHTML = `${ic('sword')} ${run.map.filter((n) => n.visited && (n.kind === 'combat' || n.kind === 'elite' || n.kind === 'boss')).length} ${t('전투')}`; return d; })(),
      run.ascension > 0 ? el('div', { class: 'lose-stat' }, `A${run.ascension}`) : el('div'),
    ),
    renderRunSummary(run),
    el('button', {
      style: { background: 'transparent', border: '1px solid var(--accent)', color: 'var(--accent)', fontSize: '13px', padding: '8px 16px' },
      onClick: () => shareRun(run, false),
    }, t('결과 공유')),
    saveDeckButton(run),
    resultActions(run),
  );
}

/**
 * 런 기록 (2026-12-18) — 가장 많이 낸 카드·가장 아팠던 적, 그리고 층마다 덱이 어떻게 바뀌었나.
 * 기록이 없는 예전 저장이면 아무것도 그리지 않는다.
 */
export function renderChronicle(run: RunState): HTMLElement | null {
  const sum = chronicleSummary(run);
  if (!sum.mostPlayed && !sum.cruelest && !sum.best && sum.log.length === 0) return null;
  const wrap = el('div', { class: 'run-chronicle' });

  const tiles = el('div', { class: 'chron-tiles' });
  if (sum.mostPlayed) {
    const def = cardDef(sum.mostPlayed.id);
    tiles.appendChild(el('div', { class: 'chron-tile played' },
      el('div', { class: 'chron-tile-label' }, t('가장 많이 낸 카드')),
      el('div', { class: 'chron-tile-art' }, cardArt(sum.mostPlayed.id)),
      el('div', { class: 'chron-tile-name' }, def.name),
      el('div', { class: 'chron-tile-num' }, t('{n}번').replace('{n}', String(sum.mostPlayed.n))),
    ));
  }
  if (sum.cruelest) {
    const art = el('div', { class: 'chron-tile-art enemy' });
    art.innerHTML = ENEMY_SVG[sum.cruelest.id] ?? '';
    tiles.appendChild(el('div', { class: 'chron-tile hurt' },
      el('div', { class: 'chron-tile-label' }, t('가장 아팠던 적')),
      art,
      el('div', { class: 'chron-tile-name' }, enemyName(sum.cruelest.id)),
      el('div', { class: 'chron-tile-num' }, t('피해 {n}').replace('{n}', String(sum.cruelest.n))),
    ));
  }
  if (sum.best) {
    // 가장 큰 한방 (2026-12-21) — 어느 카드로 냈는지 모르면(예전 기록) 숫자만
    const card = sum.best.card && CARD_DEFS_HAS(sum.best.card) ? sum.best.card : null;
    tiles.appendChild(el('div', { class: 'chron-tile hit' },
      el('div', { class: 'chron-tile-label' }, t('가장 큰 한방')),
      card ? el('div', { class: 'chron-tile-art' }, cardArt(card)) : el('div', { class: 'chron-tile-art chron-hit-num' }, String(sum.best.n)),
      ...(card ? [el('div', { class: 'chron-tile-name' }, cardDef(card).name)] : []),
      el('div', { class: 'chron-tile-num' }, t('데미지 {n}').replace('{n}', String(sum.best.n))),
    ));
  }
  if (tiles.childNodes.length) wrap.appendChild(tiles);
  // 챕터 도전 과제 — 몇 개를 이뤘나 (2026-12-21). 과제가 붙기 전 저장이면 안 그린다
  if (run.goal && !run.endless) {
    const tried = Math.min(3, run.chapter);
    wrap.appendChild(el('div', { class: 'chron-goals' }, `🎯 ${t('챕터 과제')} ${run.goalsDone ?? 0}/${tried}`));
  }

  if (sum.log.length) {
    const list = el('div', { class: 'chron-log' });
    const toggle = el('span', {}, '▶');
    const head = el('div', {
      class: 'run-summary-label clickable',
      onClick: () => {
        const open = list.classList.toggle('open');
        toggle.textContent = open ? '▼' : '▶';
      },
    }, toggle, ` ${t('덱의 변화')} · ${t('얻음 {a} · 버림 {r} · 강화 {u}').replace('{a}', String(sum.added)).replace('{r}', String(sum.removed)).replace('{u}', String(sum.upgraded))}`);
    let lastCh = -1;
    for (const e of sum.log) {
      if (e.ch !== lastCh && !run.endless) {
        list.appendChild(el('div', { class: 'chron-chapter' }, `${t('챕터')} ${e.ch}`));
        lastCh = e.ch;
      }
      const row = el('div', { class: 'chron-row' },
        el('span', { class: 'chron-floor' }, run.endless ? `W${e.fl}` : e.fl === 0 ? t('시작') : `${e.fl}${t('층')}`));
      const chips = el('span', { class: 'chron-chips' });
      // 같은 카드가 여럿이면 한 칸에 "×N"으로
      const put = (ids: string[] | undefined, cls: string, mark: string) => {
        const n = new Map<string, number>();
        for (const id of ids ?? []) n.set(id, (n.get(id) ?? 0) + 1);
        for (const [id, k] of n) chips.appendChild(el('span', { class: `chron-chip ${cls}` }, `${mark}${cardDef(id).name}${k > 1 ? ` ×${k}` : ''}`));
      };
      put(e.add, 'add', '+');
      put(e.remove, 'remove', '−');
      put(e.up, 'up', '★');
      row.appendChild(chips);
      list.appendChild(row);
    }
    wrap.append(head, list);
  }
  return wrap;
}

function renderRunSummary(run: RunState): HTMLElement {
  const wrapper = el('div', { class: 'run-summary' });
  const chron = renderChronicle(run);
  if (chron) wrapper.appendChild(chron);

  // Relics
  if (run.player.relics.length > 0) {
    const relicSection = el('div', { class: 'run-summary-section' });
    relicSection.appendChild(el('div', { class: 'run-summary-label' }, `${t('유물')} (${run.player.relics.length})`));
    const relicGrid = el('div', { class: 'run-summary-relics' });
    for (const id of run.player.relics) {
      const def = relicDef(id);
      if (!def) continue;
      relicGrid.appendChild(
        el('div', { class: 'run-summary-relic', 'data-tooltip': def.description }, def.name),
      );
    }
    relicSection.appendChild(relicGrid);
    wrapper.appendChild(relicSection);
  }

  // Deck
  const deckSection = el('div', { class: 'run-summary-section' });
  const deckGrid = el('div', { class: 'run-summary-deck', style: { display: 'none' } });
  const toggle = el('span', {}, '▶');
  const deckHeader = el('div', {
    class: 'run-summary-label clickable',
    onClick: () => {
      const visible = deckGrid.style.display !== 'none';
      deckGrid.style.display = visible ? 'none' : 'flex';
      toggle.textContent = visible ? '▶' : '▼';
    },
  });
  deckHeader.appendChild(toggle);
  deckHeader.appendChild(document.createTextNode(` ${t('최종 덱')} (${run.player.deck.length}${t('장')})`));
  deckSection.appendChild(deckHeader);

  const attacks = run.player.deck.filter((c) => { const d = getEffectiveDef(c); return !isCurseLike(d.id) && d.type === 'attack'; }).length;
  const skills = run.player.deck.filter((c) => { const d = getEffectiveDef(c); return !isCurseLike(d.id) && d.type === 'skill'; }).length;
  const powers = run.player.deck.filter((c) => { const d = getEffectiveDef(c); return !isCurseLike(d.id) && d.type === 'power'; }).length;
  const curses = run.player.deck.filter((c) => isCurseLike(getEffectiveDef(c).id)).length;
  const typeSummary = [`${t('공격')} ${attacks}`, `${t('방어')} ${skills}`, `${t('효과')} ${powers}`];
  if (curses > 0) typeSummary.push(`${t('저주')} ${curses}`);
  const shinyN = run.player.deck.filter((c) => c.shiny).length;
  if (shinyN > 0) typeSummary.push(`✦ ${t('반짝이')} ${shinyN}`);
  deckSection.appendChild(el('div', { class: 'run-summary-type-counts' }, typeSummary.join(' · ')));

  const sorted = [...run.player.deck].sort((a, b) => {
    const da = getEffectiveDef(a);
    const db = getEffectiveDef(b);
    const ca = isCurseLike(da.id) ? 1 : 0;
    const cb = isCurseLike(db.id) ? 1 : 0;
    if (ca !== cb) return ca - cb;
    const order = { attack: 0, skill: 1, power: 2 } as const;
    const oa = order[da.type] ?? 3;
    const ob = order[db.type] ?? 3;
    if (oa !== ob) return oa - ob;
    return da.cost - db.cost;
  });

  for (const card of sorted) {
    const def = getEffectiveDef(card);
    const curse = isCurseLike(def.id);
    const lvl = card.upgraded ?? 0;
    const typeClass = curse ? 'curse' : def.type;
    const upgradeMark = lvl >= 2 ? '++' : lvl === 1 ? '+' : '';
    deckGrid.appendChild(
      el('div', {
        class: `run-summary-card ${typeClass} ${card.shiny ? 'shiny' : ''}`,
        'data-tooltip': def.description,
      },
        el('span', { class: 'rsc-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
        el('span', {}, `${card.shiny ? '✦ ' : ''}${def.name}${upgradeMark}`),
      ),
    );
  }

  deckSection.appendChild(deckGrid);
  wrapper.appendChild(deckSection);
  return wrapper;
}

/** 승리·진엔딩·패배 화면의 마지막 줄. 기록·유물·덱 목록 아래에 있어 작은 폰에서는 내려야 보였다(진엔딩 884px) —
 *  화면 아래에 붙인다 (2026-12-29) */
function resultActions(run: ReturnType<typeof getRunOrNull>): HTMLElement {
  return actionBar(el('button', { class: 'action-secondary', onClick: () => endRun() }, t('제목 화면으로')), againButton(run));
}

/** 같은 직업·같은 등반으로 바로 새 런 — 제목과 캐릭터 선택을 건너뛴다 (2026-12-01 편의 패치).
 *  오늘의 도전·챌린지(dailyConfig)와 무한 던전은 규칙이 따로라 띄우지 않는다. */
function againButton(run: ReturnType<typeof getRunOrNull>): HTMLElement {
  if (!run || run.dailyConfig || run.endless) return el('span');
  const cls = run.characterClass;
  const asc = run.ascension;
  const start = run.start;
  return el('button', {
    class: 'again-btn',
    onClick: () => {
      playSfx('click');
      endRun();
      startNewRun(Math.floor(Math.random() * 1e9), asc, cls, { goToScreen: 'neow_blessing', start });
    },
  }, asc > 0 ? `${t('같은 직업으로 다시')} (A${asc})` : t('같은 직업으로 다시'));
}
