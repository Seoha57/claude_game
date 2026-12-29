// Tiny DOM helper
export function el(tag: string, props?: Record<string, any>, ...children: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class' || k === 'className') e.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') {
        e.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === 'dataset' && typeof v === 'object') {
        for (const [dk, dv] of Object.entries(v as object)) e.dataset[dk] = String(dv);
      } else if (v !== undefined && v !== null) {
        e.setAttribute(k, String(v));
      }
    }
  }
  for (const c of children) {
    if (c == null) continue;
    e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return e;
}

/** 화면 아래에 붙어 있는 버튼 줄 — 내용이 길어 스크롤해도 늘 보인다. 스크롤되는 화면의 마지막 자식으로 넣는다. */
export function actionBar(...buttons: HTMLElement[]): HTMLElement {
  return el('div', { class: 'action-bar' }, ...buttons);
}

export function clear(e: HTMLElement): void {
  while (e.firstChild) e.removeChild(e.firstChild);
}

// ── 이어 누르기 막기 ──
// 휴대폰에서 빠르게 두 번 누르면 첫 탭이 화면을 바꾸고, 두 번째 탭이 바뀐 화면의 같은 자리 버튼을 누른다
// (모닥불 "정화"를 두 번 누르면 카드 목록의 첫 장이 확인 없이 지워지는 식). 화면이 바뀐 직후 잠깐은
// 사람이 실제로 낸 탭(isTrusted)을 버린다. 테스트의 el.click()은 isTrusted가 false라 영향이 없다.
let tapsHeldUntil = 0;
export function holdTaps(ms = 300): void {
  tapsHeldUntil = Math.max(tapsHeldUntil, performance.now() + ms);
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    if (e.isTrusted && performance.now() < tapsHeldUntil) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
}

/** 마우스 없이 손가락만 쓰는 기기인가 (휴대폰). 문구를 "클릭"/"탭", Esc 안내 여부로 가를 때 쓴다. */
export function isTouchOnly(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
}
