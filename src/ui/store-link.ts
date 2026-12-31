// 웹 → 플레이 스토어 앱 (2026-12-31 출시와 같이). 결과 공유의 도전 링크는 웹으로 열리는데 앱이 있다는 말이 어디에도 없었다.
// 안드로이드 브라우저에서만 보인다: 앱 안·홈 화면에 설치한 웹·아이폰·PC에서는 숨긴다.
// 유럽은 스토어 출시 국가에서 뺐으므로(2026-12-28) 시간대가 유럽이면 숨기고, 예전처럼 "홈 화면에 추가"를 권한다.
import { el } from './dom';
import { t } from '../i18n';
import { STORE_URL } from '../app-update';
import { openInAppUrl, type ChallengeLink } from '../app-link';
import { isStandalone } from './standalone';
import { cachedAccount } from '../account';
import { finishedRuns } from '../class-unlocks';
import { hasSave } from '../state';

function inEurope(): boolean {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone.startsWith('Europe/'); } catch { return false; }
}

export function storeOffered(): boolean {
  return /Android/i.test(navigator.userAgent) && !isStandalone() && !inEurope();
}

/** 웹 기록은 구글·이메일로 로그인해야 앱으로 이어진다 — 기록이 있는데 그 로그인이 아니면 미리 알린다 */
function needsLoginToKeep(): boolean {
  const kind = cachedAccount()?.kind;
  return kind !== 'google.com' && kind !== 'password' && (finishedRuns() > 0 || hasSave());
}

/** "플레이 스토어에서 받기". 보일 자리가 아니면 null. 새 탭으로 열어 하던 화면은 그대로 둔다.
 *  도전 링크로 들어왔으면 "앱에서 열기" — 앱이 있으면 그 도전으로, 없으면 스토어로 간다 (app-link.ts openInAppUrl) */
export function storeLink(challenge?: ChallengeLink | null): HTMLElement | null {
  if (!storeOffered()) return null;
  const box = el('div', { class: 'store-link' });
  if (challenge) box.appendChild(el('a', { class: 'store-link-btn', href: openInAppUrl(challenge, STORE_URL) }, `▶ ${t('앱에서 열기')}`));
  else box.appendChild(el('a', { class: 'store-link-btn', href: STORE_URL, target: '_blank', rel: 'noopener' }, `▶ ${t('플레이 스토어에서 앱 받기')}`));
  if (needsLoginToKeep()) box.appendChild(el('div', { class: 'store-link-note' }, t('구글·이메일로 로그인해 두면 앱에서도 기록이 이어집니다')));
  return box;
}
