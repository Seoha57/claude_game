import { t } from '../i18n';
import { STATUS_INFO } from '../combat/statuses';
import { STATUS_GLOSSARY, statusMeaning, STATUS_ICON } from './keywords';
import { isTouchOnly } from './dom';

// 처음 본 상태이상 안내 (2026-12-09 테스터 제보: "취약, 빙결, 독 이런 상태이상들이 어떤 효과인지 설명이 없는듯").
// 뜻은 아이콘을 누르거나(휴대폰) 올리면(웹) 뜨고 도움말에도 있었지만 아무도 몰랐다. 그래서 전투에서 어떤 상태를
// 처음 보는 순간 그 뜻을 한 번 띄운다. 본 것은 기기에 적어 두고(dod_seen_status) 다시 띄우지 않는다.
//
// 2026-12-11 "상태이상 왜 계속 보여주지? 껐다가 다시 들어갔는데 또 뜨네" — 상태마다 한 번이라 열세 가지를 처음 볼 때마다 떴고,
// 기기·주소(앱·웹·개발 서버)가 바뀌면 처음부터 다시 떴다. 이제 네 번 띄우면 그만 띄우고(그쯤이면 아이콘을 누르면
// 뜻이 나온다는 걸 안다), 창의 "그만 보기"로 바로 끌 수 있다. 끈 것은 계정으로 다른 기기에도 따라간다(sync.ts SEEN_FLAGS).
// 한 번에 셋까지만 보여 주고, 못 보여 준 것은 본 것으로 적지 않는다(예전엔 넷째부터 안 보인 채로 본 것이 됐다).
const SEEN_KEY = 'dod_seen_status';
export const STATUS_INTRO_OFF_KEY = 'dod_status_intro_off';
const SHOWN_COUNT_KEY = 'dod_status_intro_shown';
const MAX_SHOWS = 4;
const pending = new Set<string>();
let scheduled = false;

function loadSeen(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

function saveSeen(seen: Set<string>): void {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch { /* 저장 못 해도 안내만 다시 뜬다 */ }
}

/** 상태를 그릴 때 부른다. 처음 보는 것이면 이번 그리기가 끝난 뒤 안내를 띄운다. */
export function noteStatusSeen(key: string): void {
  if (!STATUS_GLOSSARY.includes(key as never)) return;
  // 자동 점검(e2e·봇·휴대폰 점검)에는 띄우지 않는다 — 화면을 가려 가림 검사가 흔들린다
  if (typeof navigator !== 'undefined' && navigator.webdriver) return;
  if (isOff()) return;
  if (loadSeen().has(key)) return;
  pending.add(key);
  if (!scheduled) {
    scheduled = true;
    setTimeout(flush, 0);
  }
}

function isOff(): boolean {
  try { return !!localStorage.getItem(STATUS_INTRO_OFF_KEY); } catch { return false; }
}

function turnOff(): void {
  try { localStorage.setItem(STATUS_INTRO_OFF_KEY, '1'); } catch { /* ignore */ }
}

function flush(): void {
  scheduled = false;
  const keys = [...pending].slice(0, 3);
  pending.clear();
  if (keys.length === 0 || isOff()) return;
  const seen = loadSeen();
  for (const k of keys) seen.add(k);
  saveSeen(seen);
  let shown = 0;
  try { shown = Number(localStorage.getItem(SHOWN_COUNT_KEY) ?? 0) + 1; localStorage.setItem(SHOWN_COUNT_KEY, String(shown)); } catch { /* ignore */ }
  if (shown >= MAX_SHOWS) turnOff();
  document.querySelector('.status-intro')?.remove();
  const box = document.createElement('div');
  box.className = 'status-intro';
  box.setAttribute('role', 'status');
  const title = document.createElement('div');
  title.className = 'status-intro-title';
  title.textContent = t('새 상태이상');
  box.appendChild(title);
  for (const key of keys) {
    const info = STATUS_INFO[key as keyof typeof STATUS_INFO];
    const row = document.createElement('div');
    row.className = 'status-intro-row';
    const name = document.createElement('b');
    name.className = `kw kw-${key}`;
    name.innerHTML = `${STATUS_ICON[key as keyof typeof STATUS_ICON] ?? ''} `;
    name.appendChild(document.createTextNode(info.name));
    row.appendChild(name);
    row.appendChild(document.createTextNode(` ${statusMeaning(key) ?? info.description}`));
    box.appendChild(row);
  }
  const hint = document.createElement('div');
  hint.className = 'status-intro-hint';
  hint.textContent = isTouchOnly()
    ? t('상태 아이콘을 누르면 언제든 다시 볼 수 있습니다. 탭하여 닫기')
    : t('상태 아이콘에 마우스를 올리면 언제든 다시 볼 수 있습니다. 눌러서 닫기');
  box.appendChild(hint);
  const stop = document.createElement('button');
  stop.className = 'status-intro-stop';
  stop.textContent = t('그만 보기');
  stop.addEventListener('click', () => turnOff());
  box.appendChild(stop);
  const close = () => {
    box.classList.add('fade-out');
    setTimeout(() => box.remove(), 350);
  };
  box.addEventListener('click', close);
  document.body.appendChild(box);
  setTimeout(close, 3500 + 2000 * keys.length);
}
