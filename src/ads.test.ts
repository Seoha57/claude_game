// 광고 미리 받기 (2026-12-28) — 없는 걸 아는 동안에는 버튼을 감추고, 받아 두면 바로 띄운다. AdMob은 가짜로 바꿔 끼운다.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const mob = vi.hoisted(() => ({ load: true, watch: true, loads: 0, shows: 0 }));
vi.mock('@capacitor-community/admob', () => ({
  RewardAdPluginEvents: { Rewarded: 'r' },
  AdMob: {
    initialize: async () => {},
    requestConsentInfo: async () => ({ isConsentFormAvailable: false, status: 'NOT_REQUIRED' }),
    addListener: async () => ({ remove: async () => {} }),
    prepareRewardVideoAd: async () => { mob.loads++; if (!mob.load) throw new Error('no fill'); return {}; },
    showRewardVideoAd: async () => { mob.shows++; if (!mob.watch) throw new Error('dismissed'); return { type: 'x', amount: 1 }; },
  },
}));

let ads: typeof import('./ads');
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  Object.assign(mob, { load: true, watch: true, loads: 0, shows: 0 });
  (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
  vi.resetModules();
  ads = await import('./ads');
});
afterEach(() => { vi.useRealTimers(); delete (window as unknown as { Capacitor?: unknown }).Capacitor; });
const loaded = (n: number) => vi.waitFor(() => expect(mob.loads).toBe(n)).then(() => new Promise((r) => setTimeout(r, 0)));

describe('광고 미리 받기', () => {
  it('받아 둔 광고를 바로 띄우고, 다 보면 다음 것을 받아 둔다', async () => {
    ads.warmAds(); await loaded(1);
    ads.warmAds(); // 이미 있으면 또 받지 않는다
    expect(mob.loads).toBe(1);
    expect(await ads.showRewarded()).toBe(true);
    expect(mob.shows).toBe(1);
    await loaded(2);
    expect(ads.adsAvailable()).toBe(true);
  });

  it('광고가 없으면 버튼을 감추고, 1분 뒤 전투에서 다시 받아 보면 돌아온다', async () => {
    expect(ads.adsAvailable()).toBe(true); // 아직 모를 때는 보인다
    mob.load = false;
    ads.warmAds(); await loaded(1);
    expect(ads.adsAvailable()).toBe(false);
    ads.warmAds();
    expect(mob.loads).toBe(1); // 1분 안에는 다시 조르지 않는다
    mob.load = true;
    vi.setSystemTime(Date.now() + 61_000);
    ads.warmAds();
    expect(ads.adsAvailable()).toBe(false); // 받아질 때까지는 감춘 채
    await loaded(2);
    expect(ads.adsAvailable()).toBe(true);
  });

  it('중간에 닫으면 보상 없이, 다음 광고는 받아 둔다', async () => {
    mob.watch = false;
    ads.warmAds(); await loaded(1);
    expect(await ads.showRewarded()).toBe(false);
    await loaded(2);
    expect(ads.adsAvailable()).toBe(true);
  });

  it('미리 못 받았으면 누를 때 받아서 띄우고, 오래된 광고는 새로 받는다', async () => {
    expect(await ads.showRewarded()).toBe(true);
    await loaded(2);
    vi.setSystemTime(Date.now() + 51 * 60_000);
    ads.warmAds(); await loaded(3);
  });
});
