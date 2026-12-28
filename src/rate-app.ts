// 별점 부탁 (2026-12-28) — 앱에서 처음 던전을 깬 뒤 제목 화면에 한 번만. 스토어 앱 화면을 여는 것이라 앱을 새로 빌드하지 않아도 된다.
// 구글 정책: 별점에 보상을 걸지 않고, "재미있었나요?"로 좋은 평가만 골라 보내지 않는다 — 문구를 바꿀 때 지킨다.
import { isNativeApp } from './native';
import { OFFICIAL_LAUNCH_AT } from './release';
import { loadStats } from './stats';

const KEY = 'dod_rate_asked';

export function shouldAskRating(now = Date.now()): boolean {
  if (!isNativeApp() || now < OFFICIAL_LAUNCH_AT) return false; // 비공개 테스트 중의 평가는 스토어에 안 보인다
  try { if (localStorage.getItem(KEY)) return false; } catch { return false; }
  return loadStats().totalWins > 0;
}

export function markRatingAsked(): void {
  try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
}
