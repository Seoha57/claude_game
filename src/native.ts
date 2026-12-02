// 안드로이드 앱(Capacitor) 안에서 도는지 (2026-12-02). 앱은 운영 사이트를 그대로 띄우고, 앱만의 기능은
// 이 판정으로 켠다 — 브라우저에서는 window.Capacitor가 없어서 앱 전용 코드(광고·네이티브 로그인)를 불러오지도 않는다.
export function isNativeApp(): boolean {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return !!cap?.isNativePlatform?.();
  } catch {
    return false;
  }
}

/** 앱을 끈다 (앱에서만) */
export async function exitApp(): Promise<void> {
  const { App } = await import('@capacitor/app');
  await App.exitApp();
}
