// 앱(Capacitor)과 웹을 가르는 판정 (2026-12-02) — 웹에서는 광고·네이티브 로그인 코드를 부르지도 않는다.
import { describe, it, expect, afterEach } from 'vitest';
import { isNativeApp } from './native';
import { adsAvailable, initAds, showRewarded } from './ads';
import { isInstalledApp } from './ui/back-nav';

afterEach(() => { delete (window as unknown as { Capacitor?: unknown }).Capacitor; });

describe('앱/웹 판정', () => {
  it('브라우저: 앱 아님, 광고 없음(리워드는 바로 false)', async () => {
    expect(isNativeApp()).toBe(false);
    expect(adsAvailable()).toBe(false);
    expect(await initAds()).toBe(false);
    expect(await showRewarded()).toBe(false);
  });
  it('앱 웹뷰: Capacitor가 네이티브라고 하면 앱이고, 설치한 앱으로 친다(뒤로 가기·설치 안내)', () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
    expect(isNativeApp()).toBe(true);
    expect(adsAvailable()).toBe(true);
    expect(isInstalledApp()).toBe(true);
  });
});
