// 처음 켠 사람의 언어 (2026-12-28) — 영어 폰에서 첫 화면이 한국어로 나오던 것
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { detectLang } from './i18n';

const phone = (...langs: string[]) => Object.defineProperty(navigator, 'languages', { configurable: true, value: langs });
beforeEach(() => localStorage.clear());
afterEach(() => { phone('ko-KR'); });

describe('처음 켠 사람은 폰 언어를 따라간다', () => {
  it('영어·일본어 폰은 영어, 한국어가 하나라도 있으면 한국어 — 다음에 켜도 같다', () => {
    phone('en-US', 'en'); expect(detectLang()).toBe('en');
    localStorage.setItem('dod_account_seen', '1');
    expect(detectLang()).toBe('en');
    localStorage.clear(); phone('ja-JP'); expect(detectLang()).toBe('en');
    localStorage.clear(); phone('en-US', 'ko-KR'); expect(detectLang()).toBe('ko');
    localStorage.clear(); phone('ko'); expect(detectLang()).toBe('ko');
    localStorage.clear(); phone('kok-IN'); expect(detectLang()).toBe('en'); // 콘칸어는 한국어가 아니다
  });
  it('이미 하던 사람은 영어 폰이어도 보던 대로, 고른 언어가 있으면 그 언어', () => {
    phone('en-US');
    localStorage.setItem('dod_stats', '{}'); expect(detectLang()).toBe('ko');
    localStorage.setItem('dod_lang', 'en'); expect(detectLang()).toBe('en');
    localStorage.clear(); localStorage.setItem('dungeoncard_save', '{}'); expect(detectLang()).toBe('ko');
    phone('ko-KR'); localStorage.setItem('dod_lang', 'en'); expect(detectLang()).toBe('en');
  });
});
