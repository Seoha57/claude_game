import { clear, el, holdTaps } from './dom';
import { t } from '../i18n';
import { getScreen, getCombatOrNull } from '../state';
import { hideInstallBanners } from './pwa-install';
import { renderTitle, getPendingRunParams } from './title-ui';
import { renderCharacterSelect } from './character-select-ui';
import { renderMap } from './map-ui';
import { renderCombat } from './combat-ui';
import { renderReward } from './reward-ui';
import { renderRest } from './rest-ui';
import { renderShop } from './shop-ui';
import { renderChapterClear, renderWin, renderLose, renderTrueEndingChoice, renderTrueWin } from './end-ui';
import { renderEvent } from './event-ui';
import { renderStats } from './stats-ui';
import { renderHelp } from './help-ui';
import { renderCodex } from './codex-ui';
import { renderAchievements } from './achievements-ui';
import { renderNeowBlessing } from './neow-ui';
import { renderDaily } from './daily-ui';
import { renderHistory } from './history-ui';
import { renderEndlessWaveClear, renderEndlessResult, renderLeaderboard } from './endless-ui';
import { renderTower } from './tower-ui';
import { renderAccount } from './account-ui';
import { renderSettings } from './settings-ui';
import { renderChallenge } from './challenge-ui';

type Screen = ReturnType<typeof getScreen>;
let prevScreen: Screen | null = null;

function getTransitionClass(from: Screen | null, to: Screen): string {
  if (!from || from === to) return '';
  if (to === 'combat') return 'screen-enter-combat';
  if (from === 'combat' && (to === 'reward' || to === 'win' || to === 'lose' || to === 'true_win')) return 'screen-enter-fade';
  if (to === 'lose') return 'screen-enter-fade';
  return 'screen-enter';
}

export function render(): void {
  const root = document.getElementById('app');
  if (!root) return;
  // 같은 화면을 다시 그릴 때(언어 바꾸기 등)는 보던 자리를 지킨다. 화면마다 바깥 상자가
  // 스크롤되는데, 새로 만든 상자는 맨 위에서 시작해서 누를 때마다 위로 튕겼다.
  const same = prevScreen === getScreen();
  if (!same && prevScreen !== null) holdTaps();
  const kept = same
    ? { win: window.scrollY, root: root.scrollTop, view: (root.firstElementChild as HTMLElement | null)?.scrollTop ?? 0 }
    : null;
  clear(root);

  const screen = getScreen();
  // 설치 안내는 제목 화면에서만 (전투에서 손패를 덮었다).
  if (screen !== 'title') hideInstallBanners();
  let view: HTMLElement;
  switch (screen) {
    case 'title':
      view = renderTitle();
      break;
    case 'character_select': {
      const { seed, ascension } = getPendingRunParams();
      view = renderCharacterSelect(seed, ascension);
      break;
    }
    case 'map':
      view = renderMap();
      break;
    case 'combat':
      if (getCombatOrNull()) {
        view = renderCombat();
      } else {
        view = renderMap();
      }
      break;
    case 'reward':
      view = renderReward();
      break;
    case 'rest':
      view = renderRest();
      break;
    case 'shop':
      view = renderShop();
      break;
    case 'chapter_clear':
      view = renderChapterClear();
      break;
    case 'win':
      view = renderWin();
      break;
    case 'lose':
      view = renderLose();
      break;
    case 'event':
      view = renderEvent();
      break;
    case 'true_ending_choice':
      view = renderTrueEndingChoice();
      break;
    case 'true_win':
      view = renderTrueWin();
      break;
    case 'stats':
      view = renderStats();
      break;
    case 'help':
      view = renderHelp();
      break;
    case 'codex':
      view = renderCodex();
      break;
    case 'achievements':
      view = renderAchievements();
      break;
    case 'neow_blessing':
      view = renderNeowBlessing();
      break;
    case 'sync':
      view = el('div', { class: 'rest-screen' });
      import('./sync-ui').then(({ renderSync }) => {
        if (getScreen() === 'sync') { clear(root); root.appendChild(renderSync()); }
      });
      break;
    case 'daily':
      view = renderDaily();
      break;
    case 'history':
      view = renderHistory();
      break;
    case 'tower':
      view = renderTower();
      break;
    case 'account':
      view = renderAccount();
      break;
    case 'endless_wave_clear':
      view = renderEndlessWaveClear();
      break;
    case 'endless_result':
      view = renderEndlessResult();
      break;
    case 'leaderboard':
      view = renderLeaderboard();
      break;
    case 'settings':
      view = renderSettings();
      break;
    case 'challenge':
      view = renderChallenge();
      break;
  }

  const transition = getTransitionClass(prevScreen, screen);
  if (transition) view.classList.add(transition);
  prevScreen = screen;

  root.appendChild(view);
  updateRotateHint();
  if (kept) {
    view.scrollTop = kept.view;
    root.scrollTop = kept.root;
    if (window.scrollY !== kept.win) window.scrollTo(0, kept.win);
  }
}

/** 휴대폰을 가로로 들면 덮는 안내. 가로(높이 500px 이하)에서는 전투의 손패와 턴 종료가 화면
 *  밖으로 밀려 할 수가 없었다(2026-12-01).
 *  창 모양(CSS orientation)이 아니라 기기를 든 방향으로 본다 — 안드로이드 화면 분할이나 키보드로
 *  창이 가로로 납작해져도, 폰을 세워 들었으면 덮지 않는다(그땐 돌려도 풀 수가 없다).
 *  #app은 화면마다 지워지므로 body에 따로 두고, 언어가 바뀌어도 따라오게 그릴 때마다 글을 맞춘다. */
function updateRotateHint(): void {
  let hint = document.querySelector<HTMLElement>('.rotate-hint');
  if (!hint) {
    hint = el('div', { class: 'rotate-hint', 'aria-live': 'polite' });
    document.body.appendChild(hint);
    window.addEventListener('resize', placeRotateHint);
    window.addEventListener('orientationchange', placeRotateHint);
  }
  hint.innerHTML = `<div class="rotate-hint-icon">📱↻</div><div>${t('휴대폰을 세로로 돌려 주세요')}</div>`;
  placeRotateHint();
}

function placeRotateHint(): void {
  const hint = document.querySelector<HTMLElement>('.rotate-hint');
  if (!hint) return;
  const touchOnly = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
  // screen.orientation이 없는 옛 iOS는 window.orientation(±90 = 가로)을 본다.
  const legacy = (window as { orientation?: number }).orientation;
  const heldSideways = typeof screen !== 'undefined' && screen.orientation?.type
    ? screen.orientation.type.startsWith('landscape')
    : Math.abs(legacy ?? 0) === 90;
  hint.classList.toggle('show', touchOnly && heldSideways && window.innerHeight <= 500);
}
