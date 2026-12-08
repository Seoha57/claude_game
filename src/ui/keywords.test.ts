// 색 낱말(취약·소멸 등)의 뜻을 볼 수 있어야 한다 (2026-12-08 테스터: 앱에서는 마우스를 올릴 수 없어서 뜻을 볼 곳이 없었다).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { keywordsIn, kwDesc } from './keywords';
import { initTooltips } from './touch-tooltip';
import { setLang } from '../i18n';

const touch = (on: boolean) => {
  (window as unknown as { matchMedia: unknown }).matchMedia = on
    ? (q: string) => ({ matches: q.includes('hover: none'), addEventListener() {}, removeEventListener() {} })
    : undefined;
};

afterEach(() => { setLang('ko'); touch(false); vi.useRealTimers(); document.body.innerHTML = ''; });

describe('색 낱말의 뜻', () => {
  it('설명에 나온 낱말을 나온 순서대로 한 번씩, 취약의 %는 상태 정의에서', () => {
    const terms = keywordsIn('6 데미지. 취약 +2. 소멸. 취약 +1.');
    expect(terms.map((k) => k.name)).toEqual(['취약', '소멸']);
    expect(terms[0].meaning).toContain('50%');
  });

  it('영어 설명도 찾고, 뜻에 한글이 없다', () => {
    setLang('en');
    const all = 'Vulnerable Weak Poison Burn Freeze Frail Strength Dexterity Regen Thorns Ritual Metallicize Exhaust Innate Retain Ethereal Bulwark';
    const terms = keywordsIn(all);
    expect(terms).toHaveLength(17);
    for (const k of terms) expect(k.meaning, k.name).not.toMatch(/[가-힣]/);
  });

  it('마우스가 있으면 낱말에 뜻이 붙고, 터치 기기는 안 붙는다(카드 고르는 탭과 겹치지 않게)', () => {
    expect(kwDesc('약화 +1.').querySelector('.kw')!.getAttribute('data-tooltip')).toContain('약화: ');
    touch(true);
    expect(kwDesc('약화 +1.').querySelector('.kw')!.hasAttribute('data-tooltip')).toBe(false);
  });

  it('휴대폰: 손패가 아닌 카드(보상 등)도 길게 누르면 설명 창에 "용어"가 뜬다', () => {
    vi.useFakeTimers();
    touch(true);
    (window as unknown as { ontouchstart: unknown }).ontouchstart = null;
    initTooltips();
    const card = document.createElement('div');
    card.className = 'card attack';
    card.innerHTML = '<div class="card-name">찌르기</div><div class="card-type">공격</div>';
    const desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.appendChild(kwDesc('8 데미지. 취약 +2. 소멸.'));
    card.appendChild(desc);
    const reward = document.createElement('div');
    reward.className = 'reward-screen';
    reward.appendChild(card);
    document.body.appendChild(reward);

    desc.dispatchEvent(new Event('touchstart', { bubbles: true }));
    vi.advanceTimersByTime(600);
    const terms = [...document.querySelectorAll('.card-detail-popup .card-detail-term')].map((e) => e.textContent);
    expect(terms).toHaveLength(2);
    expect(terms[0]).toMatch(/^취약 /);
    expect(terms[1]).toMatch(/^소멸 /);
  });
});
