import { el } from './dom';
import { t } from '../i18n';
import { playSfx } from '../audio';

const COMBAT_KEY = 'dod_tut_combat';

export interface TutorialStep {
  target: string;
  title: string;
  text: string;
  position: 'top' | 'bottom';
  action?: string;
}

function isNarrow(): boolean {
  try { return matchMedia('(max-width: 600px)').matches; } catch { return false; }
}

function combatSteps(): TutorialStep[] {
  return [
    {
      target: '.energy-orb',
      title: t('에너지'),
      text: t('카드를 사용하려면 에너지가 필요합니다. 매 턴 시작 시 회복됩니다.'),
      position: 'bottom',
    },
    {
      target: '.hand-cards',
      title: t('카드 사용'),
      text: t('카드를 누르면 사용합니다. 주황색은 공격, 파란색은 방어, 보라색은 효과 카드입니다.'),
      position: 'top',
    },
    // 휴대폰은 손패가 화면보다 넓어 옆으로 밀어 넘긴다 (2026-12-03)
    ...(isNarrow() ? [{
      target: '.hand-cards',
      title: t('손패 넘기기'),
      text: t('카드가 화면보다 많으면 손패를 옆으로 밀어 나머지 카드를 볼 수 있습니다.'),
      position: 'top' as const,
    }] : []),
    {
      target: '.hand-cards',
      title: t('카드 타게팅'),
      text: t('공격 카드를 누르면 카드가 위로 떠오릅니다. 그 다음 공격할 적을 누르세요! 적이 1마리면 바로 사용됩니다.'),
      position: 'top',
    },
    {
      target: '.enemies',
      title: t('적 의도 & 데미지 미리보기'),
      text: t('적 머리 위의 아이콘이 다음 행동 예고입니다. 카드 선택 시 적에게 들어갈 데미지가 숫자로 표시됩니다!'),
      position: 'bottom',
    },
    {
      // 적 체력 막대도 .hp-bar라 첫 번째(적)를 가리켰다 (2026-12-08 고침)
      target: '.player-hp-bar',
      title: t('체력과 방어도'),
      text: t('방어도는 적의 공격을 먼저 흡수합니다. 단, 매 턴 시작 시 0으로 초기화됩니다.'),
      position: 'bottom',
    },
    {
      target: '.end-turn-btn',
      title: t('턴 종료'),
      text: t('카드를 다 사용했으면 턴 종료를 눌러보세요!'),
      position: 'top',
      action: '.end-turn-btn',
    },
  ];
}

export function isTutorialDone(): boolean {
  return isKeyDone(COMBAT_KEY);
}

/** 런을 한 판이라도 끝낸 사람은 처음이 아니다. 동기화로 기록만 넘어오고 안내 표시는 아직 없을 때
 *  (예전 저장, 첫 동기화 전) 새 기기에서 튜토리얼을 다시 띄우지 않으려고 본다.
 *  끝낸 판(승리·패배)으로 센다. totalRuns는 런을 시작할 때 오르므로, 그걸 보던 2026-12-01~03에는
 *  첫 런의 첫 전투에서 이미 "해 본 사람"이 되어 새 플레이어에게 튜토리얼이 하나도 안 떴다. */
function hasPlayedBefore(): boolean {
  try {
    const s = JSON.parse(localStorage.getItem('dod_stats') ?? '{}');
    return (s.totalWins ?? 0) + (s.totalTrueWins ?? 0) + (s.totalLosses ?? 0) > 0;
  } catch { return false; }
}

function isKeyDone(key: string): boolean {
  try { return localStorage.getItem(key) === '1' || hasPlayedBefore(); } catch { return true; }
}

function markKey(key: string): void {
  try { localStorage.setItem(key, '1'); } catch { /* noop */ }
}

export function showTutorialOverlay(): void {
  if (isTutorialDone()) return;
  showGuide(combatSteps(), COMBAT_KEY);
}

export function showMiniTutorial(key: string, steps: TutorialStep[]): void {
  if (isKeyDone(key)) return;
  showGuide(steps, key);
}

/** 직업 안내 (2026-12-08, 방패기사 견고). 직업 고유 규칙은 해 본 사람에게도 처음이라 hasPlayedBefore를 보지 않는다 —
 *  방패기사는 9주차에 열리니 이걸 처음 보는 사람은 대개 다른 직업으로 여러 판 해 본 사람이다. */
export const KNIGHT_HINT_KEY = 'dod_tut_knight';
export const BARD_HINT_KEY = 'dod_tut_bard';
export function isClassHintDone(key: string): boolean {
  try { return localStorage.getItem(key) === '1'; } catch { return true; }
}
export function showClassHint(key: string, steps: TutorialStep[]): void {
  if (isClassHintDone(key) || !isTutorialDone()) return;
  showGuide(steps, key);
}

// 안내는 #app 안에 붙어서 화면을 다시 그리면(카드 한 장 내기, 동기화) 같이 지워진다.
// 다시 띄울 때 보던 단계부터 잇는다. 예전엔 마지막 단계("턴 종료를 눌러보세요")에서 카드를 내면 1단계부터 다시 시작했다.
const resumeStep: Record<string, number> = {};

function showGuide(steps: TutorialStep[], storageKey: string): void {
  if (document.querySelector('.tutorial-overlay')) return;
  let step = Math.min(resumeStep[storageKey] ?? 0, steps.length - 1);
  let actionCleanup: (() => void) | null = null;

  const overlay = el('div', { class: 'tutorial-overlay' });
  const tooltip = el('div', { class: 'tutorial-tooltip' });
  const titleEl = el('div', { class: 'tutorial-title' });
  const textEl = el('div', { class: 'tutorial-text' });
  const dotsEl = el('div', { class: 'tutorial-dots' });
  const actionHint = el('div', { class: 'tutorial-action-hint' }, t('직접 눌러 보세요!'));
  const nextBtn = el('button', { class: 'tutorial-next' });
  const skipBtn = el('button', {
    class: 'tutorial-skip',
    onClick: () => finish(),
  }, t('건너뛰기'));
  const btnRow = el('div', { class: 'tutorial-btn-row' }, skipBtn, nextBtn);

  tooltip.appendChild(titleEl);
  tooltip.appendChild(textEl);
  tooltip.appendChild(dotsEl);
  tooltip.appendChild(btnRow);
  tooltip.appendChild(actionHint);
  // 말풍선은 어두운 막(overlay) 밖, 그 옆에 붙인다. 막 안에 두면 막의 z-index(9000) 안에 갇혀서
  // 강조된 요소(9002)가 말풍선을 덮었다 — 모닥불처럼 강조 대상이 화면 전체면 버튼이 안 눌렸다.

  function finish(): void {
    if (actionCleanup) { actionCleanup(); actionCleanup = null; }
    markKey(storageKey);
    document.querySelectorAll('.tutorial-highlight').forEach((e) => e.classList.remove('tutorial-highlight'));
    overlay.remove();
    tooltip.remove();
  }

  function render(): void {
    if (actionCleanup) { actionCleanup(); actionCleanup = null; }
    resumeStep[storageKey] = step;
    const s = steps[step];
    titleEl.textContent = s.title;
    textEl.textContent = s.text;

    // Dot indicators
    dotsEl.innerHTML = '';
    if (steps.length > 1) {
      for (let i = 0; i < steps.length; i++) {
        dotsEl.appendChild(el('span', { class: `tutorial-dot${i === step ? ' active' : ''}` }));
      }
    }

    // Arrow direction
    tooltip.setAttribute('data-pos', s.position);

    // Interactive vs next button
    const isAction = !!s.action;
    btnRow.style.display = isAction ? 'none' : '';
    actionHint.style.display = isAction ? '' : 'none';

    if (isAction) {
      overlay.classList.add('tutorial-passthrough');
      const actionTarget = document.querySelector(s.action!);
      if (actionTarget) {
        const handler = () => { playSfx('click'); finish(); };
        actionTarget.addEventListener('click', handler, { once: true });
        actionCleanup = () => actionTarget.removeEventListener('click', handler);
      }
    } else {
      overlay.classList.remove('tutorial-passthrough');
      nextBtn.textContent = step < steps.length - 1 ? t('다음') : t('시작하기');
      nextBtn.onclick = () => {
        playSfx('click');
        if (step < steps.length - 1) { step++; render(); }
        else finish();
      };
    }

    // Remove previous highlight
    document.querySelectorAll('.tutorial-highlight').forEach((e) => e.classList.remove('tutorial-highlight'));

    // Highlight and position
    const targetEl = document.querySelector(s.target);
    if (targetEl) {
      targetEl.classList.add('tutorial-highlight');
      const rect = targetEl.getBoundingClientRect();
      const tooltipLeft = Math.max(8, Math.min(rect.left + rect.width / 2 - 140, window.innerWidth - 296));
      tooltip.style.left = `${tooltipLeft}px`;

      // Arrow horizontal position
      const arrowLeft = rect.left + rect.width / 2 - tooltipLeft;
      tooltip.style.setProperty('--arrow-left', `${Math.max(16, Math.min(arrowLeft, 264))}px`);

      // 정한 쪽에 자리가 없으면 반대쪽, 양쪽 다 없으면 화면 안에 붙인다. 휴대폰 모닥불 튜토리얼은
      // 화면 전체를 가리키고 아래에 띄워서 상자가 화면 밖에 나갔고, 어두운 화면에서 넘길 버튼이 안 보였다.
      const vh = window.innerHeight;
      const h = tooltip.offsetHeight;
      const M = 8;
      const fitsBelow = rect.bottom + 16 + h <= vh - M;
      const fitsAbove = rect.top - 16 - h >= M;
      const below = s.position === 'bottom' ? (fitsBelow || !fitsAbove) : (!fitsAbove && fitsBelow);
      let top = below ? rect.bottom + 16 : rect.top - 16 - h;
      if (!fitsBelow && !fitsAbove) top = vh - h - M;
      tooltip.style.top = `${Math.max(M, Math.min(top, vh - h - M))}px`;
      tooltip.style.bottom = '';
      tooltip.setAttribute('data-pos', below ? 'bottom' : 'top');
    }

    // Re-trigger entrance animation
    tooltip.style.animation = 'none';
    requestAnimationFrame(() => { tooltip.style.animation = ''; });
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) { /* backdrop click ignored */ }
  });

  document.getElementById('app')!.appendChild(overlay);
  document.getElementById('app')!.appendChild(tooltip);
  requestAnimationFrame(render);
}
