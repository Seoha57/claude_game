import { clear, el, holdTaps } from './dom';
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
  if (kept) {
    view.scrollTop = kept.view;
    root.scrollTop = kept.root;
    if (window.scrollY !== kept.win) window.scrollTo(0, kept.win);
  }
}
