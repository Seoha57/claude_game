import { describe, it, expect, beforeEach } from 'vitest';
import { setScreen } from './state';
import { maybeReloadForUpdate, _setUpdatePendingForTest } from './sw-update';

describe('새 버전 받기 — 안전한 화면에서만 새로 고친다', () => {
  let reloads = 0;
  beforeEach(() => { reloads = 0; sessionStorage.clear(); _setUpdatePendingForTest(false, () => { reloads++; }); });

  it('새 버전이 없으면 아무것도 안 한다', () => {
    setScreen('title');
    expect(maybeReloadForUpdate()).toBe(false);
    expect(reloads).toBe(0);
  });

  it('전투 중에 새 버전이 오면 기다렸다가 지도로 나가면 새로 고친다', () => {
    setScreen('combat');
    _setUpdatePendingForTest(true);
    expect(maybeReloadForUpdate()).toBe(false);
    setScreen('reward');
    expect(maybeReloadForUpdate()).toBe(false);
    setScreen('map');
    expect(maybeReloadForUpdate()).toBe(true);
    expect(reloads).toBe(1);
  });

  it('30초 안에 다시 오면 건너뛰고(무한 새로 고침 방지), 그 뒤엔 같은 세션에서도 또 받는다', () => {
    setScreen('title');
    _setUpdatePendingForTest(true);
    expect(maybeReloadForUpdate()).toBe(true);
    _setUpdatePendingForTest(true);
    expect(maybeReloadForUpdate()).toBe(false);
    sessionStorage.setItem('sw_reloaded_at', String(Date.now() - 60_000));
    expect(maybeReloadForUpdate()).toBe(true);
    expect(reloads).toBe(2);
  });
});
