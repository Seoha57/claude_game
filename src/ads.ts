// 리워드 광고 (2026-12-02) — 안드로이드 앱에서만, AdMob. 웹에는 광고가 없다.
// 광고는 보고 싶을 때만 본다(리워드만 쓴다). 끝까지 보면 true.
// AdMob 앱 "Deck of Dungeon" (앱 ID는 android/app/src/main/AndroidManifest.xml). 출시 전까지 ADS_TESTING = true로
// 구글 테스트 광고를 띄운다 — 개발 중에 실제 광고를 반복해 보면 무효 트래픽으로 계정이 제재될 수 있다. 출시 직전에 false.
import { isNativeApp } from './native';

export const ADS_TESTING = true;
/** 리워드 광고 단위 "보상형" (AdMob, 2026-12-02) */
export const REWARDED_AD_UNIT = 'ca-app-pub-5439702032857712/6806091549';
/** 구글이 주는 리워드 테스트 광고 단위 — 테스트 중에만 */
const TEST_REWARDED_AD_UNIT = 'ca-app-pub-3940256099942544/5224354917';
export const REWARDED_AD_ID = ADS_TESTING ? TEST_REWARDED_AD_UNIT : REWARDED_AD_UNIT;

let ready: Promise<boolean> | null = null;

export function adsAvailable(): boolean {
  return isNativeApp();
}

/** AdMob을 켠다. 유럽 등 동의가 필요한 곳이면 동의 창(UMP)을 먼저 띄운다. 실패하면 false — 광고 없이 그대로 간다. */
export function initAds(): Promise<boolean> {
  if (!adsAvailable()) return Promise.resolve(false);
  ready ??= (async () => {
    const { AdMob } = await import('@capacitor-community/admob');
    await AdMob.initialize({ initializeForTesting: ADS_TESTING });
    try {
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && String(info.status) === 'REQUIRED') await AdMob.showConsentForm();
    } catch { /* 동의 창을 못 띄워도 광고 요청은 SDK가 알아서 비맞춤으로 */ }
    return true;
  })().catch(() => { ready = null; return false; });
  return ready;
}

/** 리워드 광고를 보여 준다. 끝까지 봐서 보상을 받을 자격이 생기면 true, 못 띄웠거나 중간에 닫으면 false. */
export async function showRewarded(): Promise<boolean> {
  if (!(await initAds())) return false;
  const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');
  let rewarded = false;
  const handle = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; });
  try {
    await AdMob.prepareRewardVideoAd({ adId: REWARDED_AD_ID, isTesting: ADS_TESTING });
    const item = await AdMob.showRewardVideoAd();
    if (item && (item.amount ?? 0) > 0) rewarded = true;
  } catch {
    // 광고가 없거나(재고 없음) 네트워크 문제 — 보상 없이 돌아간다
  } finally {
    await handle.remove();
  }
  return rewarded;
}
