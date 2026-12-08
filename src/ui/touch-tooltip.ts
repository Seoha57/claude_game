import { t } from '../i18n';
import { holdTaps, isTouchOnly } from './dom';
import { getCombatOrNull } from '../state';
import { getEffectiveDef, canUpgrade } from '../content/cards';
import { kwDesc, keywordsIn } from './keywords';

const CLS = 'tooltip-active';

// data-tooltip 설명은 화면 안에 맞춰 띄우는 떠 있는 상자 하나로 보여준다.
// 예전엔 요소마다 CSS ::after로 그 요소 가운데 위에 띄워서, 화면 왼쪽 끝 유물·오른쪽 끝 물약·
// 지도 맨 위 칸의 설명이 화면 밖으로 잘렸고(휴대폰에서 거의 전부), 유물 설명은 줄바꿈 없이
// 상자 밖으로 삐져나갔다. ::after 규칙이 없는 곳(런 요약 유물, 통계 점)은 아예 안 떴다.
let tipEl: HTMLDivElement | null = null;
let tipHost: HTMLElement | null = null;
let tipWatch: MutationObserver | null = null;
let tipAt: { x: number; y: number } | null = null;

function hideTip(): void {
  tipHost = null;
  if (tipEl) tipEl.style.display = 'none';
  if (tipWatch) { tipWatch.disconnect(); tipWatch = null; }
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
  // 예전엔 매 프레임 확인해서, 휴대폰에서 설명을 띄워 둔 채 두면 계속 돌았다. 이제 화면이 바뀔 때만 본다.
  if (!tipWatch && typeof MutationObserver === 'function') {
    let queued = false;
    const check = () => {
      queued = false;
      if (tipHost && !tipHost.isConnected && tipAt) {
        const again = (document.elementFromPoint(tipAt.x, tipAt.y) as HTMLElement | null)?.closest?.('[data-tooltip]') as HTMLElement | null;
        if (again && again.getAttribute('data-tooltip') === tipEl?.textContent) {
          tipHost = again;
          again.classList.add(CLS);
        }
      }
      if (!tipHost || !tipHost.isConnected) hideTip();
    };
    tipWatch = new MutationObserver(() => {
      if (!queued) { queued = true; requestAnimationFrame(check); }
    });
    tipWatch.observe(document.body, { childList: true, subtree: true });
  }
}

function clearAll(): void {
  document.querySelectorAll(`.${CLS}`).forEach((el) => el.classList.remove(CLS));
  hideTip();
}

/** 마우스로 올리면 설명을 띄운다 (터치는 initTouchTooltip이 누를 때마다 켜고 끈다). */
export function initTooltips(): void {
  // 휴대폰은 탭 뒤에 호환용 "마우스" 포인터 이벤트도 보낸다. 탭으로 화면을 다시 그리면(물약 고르기 등)
  // 그 가짜 마우스가 설명 없는 자리로 옮겨진 것으로 잡혀 방금 띄운 설명을 닫았다. 마우스가 없는 기기는
  // 터치 쪽(initTouchTooltip)만 쓴다.
  const realMouse = (e: PointerEvent) => e.pointerType === 'mouse' && !isTouchOnly();
  document.addEventListener('pointerover', (e) => {
    if (!realMouse(e)) return;
    const host = (e.target as HTMLElement).closest?.('[data-tooltip]') as HTMLElement | null;
    if (host && host !== tipHost) showTip(host);
    else if (!host && tipHost) hideTip();
  });
  // 터치는 손을 뗄 때마다 pointerleave가 와서 방금 띄운 설명이 바로 닫혔다 — 마우스만
  document.documentElement.addEventListener('pointerleave', (e) => { if (realMouse(e)) hideTip(); });
  // 설명이 붙은 요소를 움직이는 스크롤에서만 닫는다. 전투는 다시 그릴 때마다 손패 가로 스크롤을
  // 되돌리는데 그것도 scroll이라, 손패를 조금 밀어 둔 상태에서 물약·유물 설명이 뜨자마자 닫혔다.
  window.addEventListener('scroll', (e) => {
    if (!tipHost) return;
    const src = e.target;
    if (src instanceof Element && !src.contains(tipHost)) return;
    clearAll();
  }, { capture: true, passive: true });
  window.addEventListener('resize', () => { if (tipHost) clearAll(); });
  initTouchTooltip();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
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
  // 강화하면 어떻게 바뀌는지 (2026-12-01 편의 패치) — 손패 카드만 uid로 실제 카드를 찾는다.
  const upgradeLine = (() => {
    const uid = cardEl.dataset.cardUid;
    const card = uid ? getCombatOrNull()?.player.hand.find((c) => c.uid === uid) : undefined;
    if (!card || !canUpgrade(card)) return '';
    const up = getEffectiveDef({ ...card, upgraded: (card.upgraded ?? 0) + 1 });
    const now = getEffectiveDef(card);
    const costNote = up.cost !== now.cost ? ` (${t('비용')} ${now.cost < 0 ? 'X' : now.cost} → ${up.cost < 0 ? 'X' : up.cost})` : '';
    return `<div class="card-detail-upgrade"><div class="card-detail-upgrade-title">${t('강화하면')}${costNote}</div><div>${kwDesc(up.description).innerHTML}</div></div>`;
  })();

  // 색 낱말(취약·소멸 등)의 뜻 (2026-12-08) — 휴대폰은 마우스를 올릴 수 없어서 여기서 본다. 강화 후 설명의 낱말도 같이.
  const descText = cardEl.querySelector('.card-desc')?.textContent ?? '';
  const upText = upgradeLine ? (new DOMParser().parseFromString(upgradeLine, 'text/html').body.textContent ?? '') : '';
  const terms = keywordsIn(`${descText} ${upText}`);
  const termsLine = terms.length === 0 ? '' : `<div class="card-detail-terms"><div class="card-detail-terms-title">${t('용어')}</div>${
    terms.map((k) => `<div class="card-detail-term"><b class="kw kw-${k.cls}">${escapeHtml(k.name)}</b> ${escapeHtml(k.meaning)}</div>`).join('')}</div>`;

  const popup = document.createElement('div');
  popup.className = 'card-detail-popup';
  popup.innerHTML = `
    <div class="card-detail-inner">
      <div class="card-detail-cost">${cost}</div>
      <div class="card-detail-name">${name}</div>
      <div class="card-detail-type">${type}</div>
      <div class="card-detail-desc">${desc}</div>
      ${upgradeLine}
      ${termsLine}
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
    // 손패만이 아니라 보상·상점·덱 보기·도감·휴식의 카드도 (2026-12-08) — 설명이 있는 카드면 어디서든
    const cardEl = (e.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    if (cardEl && cardEl.querySelector('.card-desc') && !cardEl.closest('.card-detail-popup')) {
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
