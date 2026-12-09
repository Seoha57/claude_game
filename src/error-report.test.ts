// 오류 자동 수집·의견 메일 (2026-12-04)
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fingerprint, isNoise, report, recentErrors, setErrorContext, shortStack } from './error-report';
import { feedbackInfo, feedbackMailto, FEEDBACK_EMAIL } from './ui/feedback';
import { setLang } from './i18n';

beforeEach(() => { localStorage.clear(); setLang('ko'); setErrorContext(() => ({ screen: 'combat', run: 'engineer A3 챕터2 층7', lang: 'ko' })); });
afterEach(() => { vi.unstubAllGlobals(); setLang('ko'); });

function onProduction(): ReturnType<typeof vi.fn> {
  vi.stubGlobal('location', { ...window.location, hostname: 'deck-of-dungeon.pages.dev' });
  const fetchMock = vi.fn(() => Promise.resolve(new Response('{}')));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('오류 수집', () => {
  it('같은 오류는 숫자·줄 번호가 달라도 같은 표시', () => {
    const a = fingerprint('Cannot read properties of undefined (reading 3)', 'TypeError\n    at playCard (https://x.dev/assets/index-AB12.js:10:200)');
    const b = fingerprint('Cannot read properties of undefined (reading 7)', 'TypeError\n    at playCard (https://x.dev/assets/index-AB12.js:99:5)');
    expect(a).toBe(b);
    expect(fingerprint('other', '')).not.toBe(a);
    expect(shortStack('at f (https://deck-of-dungeon.pages.dev/assets/a.js:1:2)')).toBe('at f (/assets/a.js:1:2)');
  });

  it('내용 없는 오류·확장 프로그램·인터넷 끊김은 보내지 않는다', () => {
    expect(isNoise('Script error.', '')).toBe(true);
    expect(isNoise('x', 'at chrome-extension://abc/c.js:1:1')).toBe(true);
    expect(isNoise('(promise) TypeError: Failed to fetch', '')).toBe(true);
    expect(isNoise('(promise) TypeError: Failed to fetch dynamically imported module: /assets/x.js', '')).toBe(false);
    expect(isNoise('TypeError: x is undefined', '')).toBe(false);
  });

  it('운영 주소에서는 보내고, 같은 오류는 하루 한 번·하루 다섯 개까지', () => {
    const f = onProduction();
    report('TypeError: boom', 'at a (/assets/i.js:1:1)');
    report('TypeError: boom', 'at a (/assets/i.js:1:1)');
    expect(f).toHaveBeenCalledTimes(1);
    const sent = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ message: 'TypeError: boom', screen: 'combat', run: 'engineer A3 챕터2 층7' });
    expect(Object.keys(sent)).not.toContain('uid');
    for (let i = 0; i < 10; i++) report(`Error kind ${String.fromCharCode(97 + i)}`, '');
    expect(f).toHaveBeenCalledTimes(5);
  });

  it('내 컴퓨터·개발 서버에서는 보내지 않지만 최근 오류로는 남긴다 (의견 메일에 붙는다)', () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    report('TypeError: local', '');
    vi.stubGlobal('location', { ...window.location, hostname: 'dev.deck-of-dungeon.pages.dev' });
    report('TypeError: dev', '');
    expect(f).not.toHaveBeenCalled();
    expect(recentErrors().map((e) => e.message)).toEqual(['TypeError: dev', 'TypeError: local']);
  });
});

describe('의견 메일', () => {
  it('받는 사람·제목·본문(적은 말 + 버전·기기·화면·런·최근 오류)', () => {
    report('TypeError: seen before', '');
    const info = feedbackInfo();
    expect(info).toMatch(/버전: /);
    expect(info).toContain('engineer A3');
    expect(info).toContain('TypeError: seen before');
    const url = feedbackMailto('카드가 안 나가요', info);
    expect(url.startsWith(`mailto:${FEEDBACK_EMAIL}?subject=`)).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body.startsWith('카드가 안 나가요')).toBe(true);
    expect(body).toContain(info);
  });

  it('영어 모드 정보 줄에 한글이 없다 (런 요약은 화면 쪽이 만든다)', () => {
    setLang('en');
    setErrorContext(() => ({ screen: 'map', run: null, lang: 'en' }));
    expect(feedbackInfo()).not.toMatch(/[가-힣]/);
  });

  it('제목 메뉴와 설정에서 연다', async () => {
    const { renderTitle } = await import('./ui/title-ui');
    const title = renderTitle();
    const btn = [...title.querySelectorAll('.hb-item')].find((b) => b.textContent?.includes('의견·버그 보내기')) as HTMLElement;
    expect(btn).toBeTruthy();
    btn.click();
    const ov = document.querySelector('.feedback-overlay')!;
    expect(ov.querySelector('textarea')).toBeTruthy();
    expect(ov.querySelector('.feedback-info')?.textContent).toMatch(/버전/);
    ov.remove();
    const { renderSettings } = await import('./ui/settings-ui');
    expect(renderSettings().querySelector('.settings-feedback-btn')).toBeTruthy();
  });

  it('보내기 → 의견함으로 바로 보내고 "전달되었습니다" 창, 확인으로 닫는다 (2026-12-10)', async () => {
    const { openFeedback, setFeedbackForceSend } = await import('./ui/feedback');
    const calls: { url: string; body: any }[] = [];
    const realFetch = globalThis.fetch;
    let ok = false;
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify({ ok }), { status: ok ? 200 : 503 });
    }) as typeof fetch;
    setFeedbackForceSend(true);
    try {
      openFeedback();
      const ov = () => document.querySelector('.feedback-overlay');
      const send = ov()!.querySelector('.feedback-send') as HTMLButtonElement;
      send.click(); // 빈 글
      expect(ov()!.querySelector('.feedback-msg')?.textContent).toContain('적어 주세요');
      expect(calls).toHaveLength(0);
      (ov()!.querySelector('textarea') as HTMLTextAreaElement).value = '보스에서 멈춰요';
      send.click(); // 서버 실패 — 글은 남고 다시 보낼 수 있다
      await new Promise((r) => setTimeout(r, 0));
      expect(ov()!.querySelector('.feedback-msg')?.textContent).toContain('보내지 못했어요');
      expect(send.disabled).toBe(false);
      ok = true;
      send.click();
      await new Promise((r) => setTimeout(r, 0));
      expect(calls).toHaveLength(2);
      expect(calls[1].url).toBe('/api/feedback');
      expect(calls[1].body.message).toBe('보스에서 멈춰요');
      expect(calls[1].body.info).toMatch(/버전/);
      expect(ov()?.textContent).toContain('의견이 전달되었습니다');
      (ov()!.querySelector('.feedback-ok') as HTMLButtonElement).click();
      expect(ov()).toBeNull();
    } finally {
      setFeedbackForceSend(false);
      globalThis.fetch = realFetch;
    }
  });
});
