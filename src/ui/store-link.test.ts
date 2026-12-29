// 웹 → 플레이 스토어 앱 버튼 — 보여도 되는 곳에서만 보인다
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { storeLink } from './store-link';
import { renderTitle } from './title-ui';
import { renderCharacterSelect } from './character-select-ui';
import { STORE_URL } from '../app-update';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const ua = (v: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(v);
const zone = (timeZone: string) => vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
  .mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions);
const display = (standalone: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: standalone && q.includes('standalone'), addEventListener() {}, removeEventListener() {} }));
const btn = (root: HTMLElement | null) => root?.querySelector<HTMLAnchorElement>('.store-link-btn') ?? null;

describe('플레이 스토어 버튼', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); display(false); zone('Asia/Seoul'); ua(ANDROID); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); delete (window as { Capacitor?: unknown }).Capacitor; });

  it('안드로이드 브라우저의 제목 화면에서 스토어를 새 탭으로 연다', () => {
    const a = btn(renderTitle())!;
    expect(a.href).toBe(STORE_URL);
    expect(a.target).toBe('_blank');
  });
  it('아이폰·PC·앱 안·홈 화면에 설치한 웹·출시하지 않은 유럽에서는 숨긴다', () => {
    ua(IPHONE); expect(storeLink()).toBeNull();
    ua(PC); expect(storeLink()).toBeNull();
    ua(ANDROID); expect(storeLink()).not.toBeNull();
    zone('Europe/Paris'); expect(storeLink()).toBeNull();
    zone('Asia/Seoul'); display(true); expect(storeLink()).toBeNull();
    display(false); (window as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    expect(storeLink()).toBeNull();
    expect(btn(renderTitle())).toBeNull();
  });
  it('캐릭터 선택에서는 도전 링크로 들어왔을 때만 보인다', () => {
    expect(btn(renderCharacterSelect(1, 0))).toBeNull();
    sessionStorage.setItem('dod_pending_challenge', JSON.stringify({ seed: 1, asc: 0 }));
    expect(btn(renderCharacterSelect(1, 0))).not.toBeNull();
  });
  it('기록이 있는데 구글·이메일 로그인이 아니면 기록이 이어지는 법을 알린다', () => {
    const note = () => storeLink()!.querySelector('.store-link-note');
    expect(note()).toBeNull(); // 처음 온 사람은 이어 갈 기록이 없다
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalRuns: 2, totalWins: 0, totalLosses: 2, perCharacter: {} }));
    expect(note()).not.toBeNull();
    localStorage.setItem('dod_account', JSON.stringify({ uid: 'u', kind: 'anonymous', nickname: null }));
    expect(note()).not.toBeNull();
    localStorage.setItem('dod_account', JSON.stringify({ uid: 'u', kind: 'google.com', nickname: null }));
    expect(note()).toBeNull();
  });
});
