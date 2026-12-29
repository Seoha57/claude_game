import { isNativeApp } from '../native';

/** 앱(Capacitor·TWA)이거나 홈 화면에 설치한 웹으로 떠 있는지 — 설치를 권할 필요가 없다 */
export function isStandalone(): boolean {
  return isNativeApp()
    || window.matchMedia('(display-mode: standalone)').matches
    || (navigator as { standalone?: boolean }).standalone === true
    || document.referrer.startsWith('android-app://');
}
