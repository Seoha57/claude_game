// 처음 본 상태이상 안내 (2026-12-09 테스터 제보) — 한 번만, 영어로도
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setLang } from '../i18n';
import { noteStatusSeen } from './status-intro';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; setLang('ko'); vi.useFakeTimers(); });

describe('처음 본 상태이상 안내', () => {
  it('처음 본 상태의 뜻을 한 번만 띄운다', () => {
    noteStatusSeen('vulnerable');
    noteStatusSeen('poison');
    vi.advanceTimersByTime(1);
    const box = document.querySelector('.status-intro')!;
    expect(box.textContent).toContain('취약');
    expect(box.textContent).toContain('중독');
    expect(box.textContent).toContain('턴마다 1씩 줄어든다');
    box.remove();
    noteStatusSeen('vulnerable');
    vi.advanceTimersByTime(1);
    expect(document.querySelector('.status-intro')).toBeNull();
  });

  it('뜻이 없는 내부 상태(드론 등)는 띄우지 않는다', () => {
    noteStatusSeen('drone_basic');
    vi.advanceTimersByTime(1);
    expect(document.querySelector('.status-intro')).toBeNull();
  });

  it('영어 모드에 한글이 없다', () => {
    setLang('en');
    noteStatusSeen('freeze');
    noteStatusSeen('bulwark');
    vi.advanceTimersByTime(1);
    const text = document.querySelector('.status-intro')!.textContent ?? '';
    expect(text).toContain('Freeze');
    expect(text).not.toMatch(/[가-힣]/);
  });
});
