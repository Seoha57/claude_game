// 카드 프레임마다 뒷면이 있고, 데이터 URL로 넣을 수 있는 온전한 SVG인지 본다.
// 어렵게 얻는 프레임은 색만 바꾼 게 아니라 그림이 따로 있어야 하고, 앞면 장식·드로우 이펙트도 붙는다.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cardBackSvg, cardBackUrl, drawTrail, installFrameStyles, FANCY_FRAMES } from './art-cardback';
import { FRAMES } from '../card-frame';

// 기본·은·금이 쓰는 검 그림의 칼날 경로
const SWORD = 'M33.6 14 L35 10';

describe('카드 뒷면', () => {
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('모든 카드 프레임에 뒷면이 있고 프레임마다 다르다', () => {
    const svgs = FRAMES.map((f) => cardBackSvg(f.id));
    expect(new Set(svgs).size).toBe(FRAMES.length);
    for (const s of svgs) {
      expect(s).toMatch(/^<svg [^>]*viewBox="0 0 70 96"/);
      expect(s).not.toMatch(/undefined|NaN|<script/);
    }
    expect(cardBackUrl('gold')).toMatch(/^url\("data:image\/svg\+xml,/);
  });

  it('쉬운 프레임은 검 그림, 어렵게 얻는 프레임은 각자 다른 그림이다', () => {
    const fancy = new Set<string>(FANCY_FRAMES);
    for (const f of FRAMES) expect(cardBackSvg(f.id).includes(SWORD), f.id).toBe(!fancy.has(f.id));
    // 가운데 그림만 떼어 봐도 서로 다르다 (색만 바꾼 게 아니다)
    const shapes = FANCY_FRAMES.map((f) => cardBackSvg(f).replace(/#[0-9a-f]{6}/gi, ''));
    expect(new Set(shapes).size).toBe(FANCY_FRAMES.length);
  });

  it('앞면 장식 규칙이 어렵게 얻는 프레임마다 한 번만 붙는다', () => {
    installFrameStyles();
    installFrameStyles();
    const styles = document.querySelectorAll('#frame-art-styles');
    expect(styles.length).toBe(1);
    const css = styles[0].textContent!;
    for (const f of FANCY_FRAMES) expect(css).toContain(`.card.frame-${f}:not(.curse){background-image:`);
    expect(css).not.toMatch(/undefined|NaN/);
    expect(css).not.toContain('.card.frame-gold');
  });

  it('드로우 이펙트는 어렵게 얻는 프레임에서만 조각을 뿌리고 금방 치운다', () => {
    vi.useFakeTimers();
    drawTrail('gold', { x: 0, y: 0 }, { x: 100, y: 100 });
    vi.advanceTimersByTime(400);
    expect(document.querySelectorAll('.draw-fx').length).toBe(0);
    drawTrail('celestial', { x: 0, y: 0 }, { x: 100, y: 100 });
    vi.advanceTimersByTime(400);
    const fx = document.querySelectorAll<HTMLElement>('.draw-fx');
    expect(fx.length).toBeGreaterThan(5);
    expect(fx[0].style.backgroundImage).toContain('data:image/svg+xml');
    vi.advanceTimersByTime(1000);
    expect(document.querySelectorAll('.draw-fx').length).toBe(0);
  });

  it('한꺼번에 많이 뽑아도 조각은 36개까지만 떠 있고, 프리즘은 필터 없이 색만 다르다', () => {
    vi.useFakeTimers();
    for (let i = 0; i < 8; i++) drawTrail('prism', { x: i * 10, y: 0 }, { x: 100, y: 100 });
    let peak = 0;
    for (let ms = 0; ms <= 400; ms += 20) { vi.advanceTimersByTime(20); peak = Math.max(peak, document.querySelectorAll('.draw-fx').length); }
    expect(peak).toBeLessThanOrEqual(36);
    const fx = [...document.querySelectorAll<HTMLElement>('.draw-fx')];
    expect(fx.every((p) => !p.style.filter)).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(document.querySelectorAll('.draw-fx').length).toBe(0);
    // 다 치운 뒤에는 다시 뿌릴 수 있다 (떠 있는 수를 제대로 되돌렸다)
    drawTrail('prism', { x: 0, y: 0 }, { x: 100, y: 100 });
    vi.advanceTimersByTime(400);
    expect(document.querySelectorAll('.draw-fx').length).toBeGreaterThan(5);
    vi.advanceTimersByTime(1000);
  });
});
