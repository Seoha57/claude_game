import { t } from '../i18n';
import { holdTaps } from './dom';

const CLS = 'tooltip-active';

// data-tooltip 설명은 화면 안에 맞춰 띄우는 떠 있는 상자 하나로 보여준다.
// 예전엔 요소마다 CSS ::after로 그 요소 가운데 위에 띄워서, 화면 왼쪽 끝 유물·오른쪽 끝 물약·
// 지도 맨 위 칸의 설명이 화면 밖으로 잘렸고(휴대폰에서 거의 전부), 유물 설명은 줄바꿈 없이
// 상자 밖으로 삐져나갔다. ::after 규칙이 없는 곳(런 요약 유물, 통계 점)은 아예 안 떴다.
let tipEl: HTMLDivElement | null = null;
let tipHost: HTMLElement | null = null;
let tipWatch = 0;
let tipAt: { x: number; y: number } | null = null;

function hideTip(): void {
  tipHost = null;
  if (tipEl) tipEl.style.display = 'none';
  if (tipWatch) { cancelAnimationFrame(tipWatch); tipWatch = 0; }
}

function showTip(host: HTMLElement): void {
  const text = host.getAttribute('data-tooltip');
  if (!text) { hideTip(); return; }
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'float-tip';
    tipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tipEl);
  } else if (!tipEl.isConnected) {
    document.body.appendChild(tipEl);
  }
  tipHost = host;
  tipEl.textContent = text;
  tipEl.style.display = 'block';
  tipEl.style.visibility = 'hidden';
  tipEl.style.left = '0px';
  tipEl.style.top = '0px';
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const hr = host.getBoundingClientRect();
  const tr = tipEl.getBoundingClientRect();
  const M = 8;
  let top = hr.top - tr.height - 6;
  if (top < M) top = Math.min(hr.bottom + 6, vh - tr.height - M);
  const left = Math.max(M, Math.min(hr.left + hr.width / 2 - tr.width / 2, vw - tr.width - M));
  tipEl.style.left = `${Math.round(left)}px`;
  tipEl.style.top = `${Math.round(Math.max(M, top))}px`;
  tipEl.style.visibility = 'visible';
  // 화면을 다시 그리면 원래 요소가 새 요소로 바뀐다 (전투는 탭 한 번에도 다시 그린다).
  // 같은 자리에 같은 설명을 가진 요소가 다시 생겼으면 그걸 따라가고, 없으면 닫는다.
  tipAt = { x: hr.left + hr.width / 2, y: hr.top + hr.height / 2 };
  if (!tipWatch) {
    const watch = () => {
      if (tipHost && !tipHost.isConnected && tipAt) {
        const again = (document.elementFromPoint(tipAt.x, tipAt.y) as HTMLElement | null)?.closest?.('[data-tooltip]') as HTMLElement | null;
        if (again && again.getAttribute('data-tooltip') === tipEl?.textContent) {
          tipHost = again;
          again.classList.add(CLS);
        }
      }
      if (!tipHost || !tipHost.isConnected) { hideTip(); return; }
      tipWatch = requestAnimationFrame(watch);
    };
    tipWatch = requestAnimationFrame(watch);
  }
}

function clearAll(): void {
  document.querySelectorAll(`.${CLS}`).forEach((el) => el.classList.remove(CLS));
  hideTip();
}

/** 마우스로 올리면 설명을 띄운다 (터치는 initTouchTooltip이 누를 때마다 켜고 끈다). */
export function initTooltips(): void {
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const host = (e.target as HTMLElement).closest?.('[data-tooltip]') as HTMLElement | null;
    if (host && host !== tipHost) showTip(host);
    else if (!host && tipHost) hideTip();
  });
  // 터치는 손을 뗄 때마다 pointerleave가 와서 방금 띄운 설명이 바로 닫혔다 — 마우스만
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
  window.addEventListener('scroll', () => { if (tipHost) clearAll(); }, { capture: true, passive: true });
  window.addEventListener('resize', () => { if (tipHost) clearAll(); });
  initTouchTooltip();
}

function dismissCardDetail(): void {
  document.querySelector('.card-detail-popup')?.remove();
}

function showCardDetail(cardEl: HTMLElement): void {
  dismissCardDetail();
  const name = cardEl.querySelector('.card-name')?.textContent ?? '';
  const desc = cardEl.querySelector('.card-desc')?.innerHTML ?? '';
  const type = cardEl.querySelector('.card-type')?.textContent ?? '';
  const cost = cardEl.querySelector('.card-cost')?.textContent ?? '';

  const popup = document.createElement('div');
  popup.className = 'card-detail-popup';
  popup.innerHTML = `
    <div class="card-detail-inner">
      <div class="card-detail-cost">${cost}</div>
      <div class="card-detail-name">${name}</div>
      <div class="card-detail-type">${type}</div>
      <div class="card-detail-desc">${desc}</div>
      <div class="card-detail-hint">${t('탭하여 닫기')}</div>
    </div>
  `;
  popup.addEventListener('click', dismissCardDetail);
  document.body.appendChild(popup);
}

function initTouchTooltip(): void {
  if (!('ontouchstart' in window)) return;

  let longPressTimer: number | null = null;
  let longPressTarget: HTMLElement | null = null;
  let longPressFired = false;

  document.addEventListener('touchstart', (e) => {
    const target = (e.target as HTMLElement).closest?.('[data-tooltip]');
    if (target) {
      const wasActive = target.classList.contains(CLS);
      clearAll();
      if (!wasActive) { target.classList.add(CLS); showTip(target as HTMLElement); }
    } else {
      clearAll();
    }

    // Card long-press detection
    const cardEl = (e.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    if (cardEl && cardEl.closest('.hand-cards')) {
      longPressTarget = cardEl;
      longPressTimer = window.setTimeout(() => {
        if (longPressTarget === cardEl) {
          longPressFired = true;
          showCardDetail(cardEl);
          longPressTarget = null;
        }
      }, 500);
    }
  }, { passive: true });

  document.addEventListener('touchmove', () => {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; longPressTarget = null; }
  }, { passive: true });

  document.addEventListener('touchend', () => {
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; longPressTarget = null; }
    // 길게 눌러 카드 설명을 띄운 손을 떼면 브라우저가 click도 보낸다. 그게 카드를 고르거나
    // 방금 뜬 설명 창을 닫지 않게 바로 뒤 탭 하나를 버린다.
    if (longPressFired) { longPressFired = false; holdTaps(350); }
  }, { passive: true });
}
