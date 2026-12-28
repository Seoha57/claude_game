// 리워드 광고 (2026-12-02) — 안드로이드 앱에서만, AdMob. 웹에는 광고가 없다.
// 광고는 보고 싶을 때만 본다(리워드만 쓴다). 끝까지 보면 true.
// AdMob 앱 "Deck of Dungeon" (앱 ID는 android/app/src/main/AndroidManifest.xml). 출시 전까지 ADS_TESTING = true로
// 구글 테스트 광고를 띄운다 — 개발 중에 실제 광고를 반복해 보면 무효 트래픽으로 계정이 제재될 수 있다.
// 정식 출시 시각(2026-12-31 0시, 한국 시간)부터 실제 광고 — 앱이 운영 사이트를 띄우므로 배포·앱 빌드 없이 그 시각에 바뀐다
// (앱을 켜 둔 채 자정을 넘기면 다음에 새로 열 때부터). 날짜는 release.ts OFFICIAL_LAUNCH_AT.
import { isNativeApp } from './native';
import { OFFICIAL_LAUNCH_AT } from './release';

export const ADS_LIVE_AT = OFFICIAL_LAUNCH_AT;
export const ADS_TESTING = Date.now() < ADS_LIVE_AT;
/** 리워드 광고 단위 "보상형" (AdMob, 2026-12-02) */
export const REWARDED_AD_UNIT = 'ca-app-pub-5439702032857712/6806091549';
/** 구글이 주는 리워드 테스트 광고 단위 — 테스트 중에만 */
const TEST_REWARDED_AD_UNIT = 'ca-app-pub-3940256099942544/5224354917';
export const REWARDED_AD_ID = ADS_TESTING ? TEST_REWARDED_AD_UNIT : REWARDED_AD_UNIT;

let ready: Promise<boolean> | null = null;

// 광고를 미리 받아 두고, 없는 걸 아는 동안에는 버튼을 감춘다 (2026-12-28). 출시 직후 AdMob 검토가 끝나기 전에는
// 광고가 안 와서, 그때그때 받으면 쓰러질 때마다 눌러도 안 되는 버튼을 보게 된다. 미리 받으면 기다리지도 않는다.
//   unknown/loading  아직 모른다 — 버튼을 보인다(누르면 기다렸다 띄운다)
//   ready            받아 뒀다
//   none             마지막으로 받아 봤더니 없었다 — 감춘다. 전투가 시작될 때마다(1분 간격) 다시 받아 본다
let slot: 'unknown' | 'loading' | 'ready' | 'none' = 'unknown';
let loading: Promise<boolean> | null = null;
let lastLoadAt = 0;
const RETRY_MS = 60_000;
/** 받아 둔 광고는 한 시간이 지나면 못 쓴다(구글 안내) — 그 전에 새로 받는다 */
const STALE_MS = 50 * 60_000;

/** 광고 버튼을 보일까 — 앱이고, 광고가 없다고 아는 때가 아니면 */
export function adsAvailable(): boolean {
  return isNativeApp() && slot !== 'none';
}

function loadAd(): Promise<boolean> {
  loading ??= (async () => {
    if (slot !== 'none') slot = 'loading'; // 없다고 아는 동안엔 받아질 때까지 감춘 채로 둔다
    try {
      if (!(await initAds())) throw new Error('admob init');
      const { AdMob } = await import('@capacitor-community/admob');
      await AdMob.prepareRewardVideoAd({ adId: REWARDED_AD_ID, isTesting: ADS_TESTING });
      slot = 'ready';
    } catch {
      slot = 'none'; // 광고가 없음(재고·검토 중) 또는 네트워크 문제
    }
    lastLoadAt = Date.now();
    loading = null;
    return slot === 'ready';
  })();
  return loading;
}

/** 광고를 미리 받아 둔다 — 앱을 켤 때와 전투가 시작될 때. 여러 번 불러도 필요할 때만 받는다. */
export function warmAds(): void {
  if (!isNativeApp() || loading) return;
  const age = Date.now() - lastLoadAt;
  if (slot === 'ready' && age < STALE_MS) return;
  if (slot === 'none' && age < RETRY_MS) return;
  void loadAd();
}

/** AdMob을 켠다. 유럽 등 동의가 필요한 곳이면 동의 창(UMP)을 먼저 띄운다. 실패하면 false — 광고 없이 그대로 간다. */
export function initAds(): Promise<boolean> {
  if (!isNativeApp()) return Promise.resolve(false);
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
  if (!isNativeApp()) return false;
  if ((loading || slot !== 'ready') && !(await loadAd())) return false;
  const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');
  let rewarded = false;
  const handle = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; });
  try {
    const item = await AdMob.showRewardVideoAd();
    if (item && (item.amount ?? 0) > 0) rewarded = true;
  } catch {
    // 중간에 닫았거나 띄우지 못했다 — 보상 없이 돌아간다
  } finally {
    await handle.remove();
  }
  slot = 'unknown'; // 한 광고는 한 번만 쓴다 — 다음 것을 받아 둔다
  void loadAd();
  return rewarded;
}
