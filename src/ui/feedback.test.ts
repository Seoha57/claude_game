// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { openFeedback } from './feedback';

describe('의견 보내기 — 메일로 보내기 (2026-12-11 테스터)', () => {
  afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

  it('누르면 메일 앱을 열고 안내로 바뀌어 적은 글이 비워지며, "메일 다시 열기"로 몇 번이고 다시 연다', () => {
    const clicks: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicks.push(this.href); });
    openFeedback();
    const text = document.querySelector<HTMLTextAreaElement>('.feedback-text')!;
    text.value = '버그 있어요';
    document.querySelector<HTMLButtonElement>('.feedback-mail')!.click();
    expect(clicks).toHaveLength(1);
    expect(clicks[0]).toMatch(/^mailto:/);
    expect(decodeURIComponent(clicks[0])).toContain('버그 있어요');
    expect(document.querySelector('.feedback-text')).toBeNull();
    expect(document.querySelector('.feedback-box')!.textContent).toContain('메일 앱을 열었습니다');
    document.querySelector<HTMLButtonElement>('.feedback-mail')!.click();
    document.querySelector<HTMLButtonElement>('.feedback-mail')!.click();
    expect(clicks).toHaveLength(3);
    expect(clicks[2]).toBe(clicks[0]);
    document.querySelector<HTMLButtonElement>('.feedback-ok')!.click();
    expect(document.querySelector('.feedback-overlay')).toBeNull();
    // 다시 열면 빈 칸
    openFeedback();
    expect(document.querySelector<HTMLTextAreaElement>('.feedback-text')!.value).toBe('');
  });
});
