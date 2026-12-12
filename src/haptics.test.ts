// 진동 (2026-12-09) — 끄기·세기, 설정 화면 줄
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { haptic, setHapticsOff, setHapticStrength, reloadHapticPrefs, scaledIntensity, impactStyle, webDuration, getHapticsOff } from './haptics';
import { setLang } from './i18n';
import { renderSettings } from './ui/settings-ui';

let calls: number[][] = [];

beforeEach(() => {
  localStorage.clear();
  reloadHapticPrefs();
  calls = [];
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p: number[]) => { calls.push(p); return true; } });
  window.matchMedia = ((q: string) => ({ matches: q.includes('coarse'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  setLang('ko');
});
afterEach(() => {
  vi.useRealTimers();
  delete (navigator as { vibrate?: unknown }).vibrate;
});

describe('진동', () => {
  it('켜져 있으면 떨고, 끄면 안 떤다', () => {
    haptic('hit');
    expect(calls).toHaveLength(1);
    setHapticsOff(true);
    vi.setSystemTime(2_000_000);
    haptic('hit');
    expect(calls).toHaveLength(1);
  });

  it('세기 0이면 안 떨고, 세기가 클수록 길다(브라우저)', () => {
    setHapticStrength(0);
    haptic('hit');
    expect(calls).toHaveLength(0);
    setHapticStrength(0.2);
    vi.setSystemTime(2_000_000);
    haptic('hit');
    setHapticStrength(1);
    vi.setSystemTime(3_000_000);
    haptic('hit');
    expect(calls).toHaveLength(2);
    expect(calls[1][0]).toBeGreaterThan(calls[0][0]);
  });

  it('세기 손잡이 0.5는 사건 세기 그대로, 앱 진동 단계는 약·중·강', () => {
    expect(scaledIntensity(0.4, 0.5)).toBeCloseTo(0.4);
    expect(scaledIntensity(0.8, 1)).toBe(1);
    expect(impactStyle(0.2)).toBe('LIGHT');
    expect(impactStyle(0.5)).toBe('MEDIUM');
    expect(impactStyle(0.9)).toBe('HEAVY');
    expect(webDuration(1)).toBeGreaterThan(webDuration(0.1));
  });

  it('한꺼번에 겹친 짧은 진동은 하나로, 승리·패배는 여러 박자', () => {
    haptic('kill');
    haptic('kill');
    expect(calls).toHaveLength(1);
    haptic('victory');
    expect(calls[1].length).toBeGreaterThan(1);
  });

  it('끄기·세기는 저장되어 다시 켜도 남는다', () => {
    setHapticsOff(true);
    setHapticStrength(0.8);
    reloadHapticPrefs();
    expect(getHapticsOff()).toBe(true);
  });

  it('설정 화면에 진동 줄이 있고, 끄면 세기 막대가 사라진다 — 영어에 한글 없음', () => {
    setLang('en');
    const screen = renderSettings();
    document.body.appendChild(screen);
    const btn = [...screen.querySelectorAll('.audio-toggle')].find((b) => b.textContent!.includes('Vibration')) as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.parentElement!.querySelector('.volume-slider')).toBeTruthy();
    btn.click();
    const btn2 = [...screen.querySelectorAll('.audio-toggle')].find((b) => b.textContent!.includes('Vibration'))!;
    expect(btn2.textContent).toContain('OFF');
    expect(btn2.parentElement!.querySelector('.volume-slider')).toBeNull();
    expect(/[가-힣]/.test(btn2.parentElement!.textContent!)).toBe(false);
  });

  it('전투 중 ⚙ 창에서도 진동을 끄고 켠다 (2026-12-13 — 게임 중에는 못 바꿨다)', async () => {
    const { buildAudioPanel } = await import('./ui/combat-ui');
    const panel = buildAudioPanel();
    document.body.appendChild(panel);
    const find = () => [...panel.querySelectorAll('.audio-toggle')].find((b) => b.textContent!.includes('진동')) as HTMLButtonElement;
    expect(find()).toBeTruthy();
    expect(panel.querySelector('[aria-label="진동 세기"]')).toBeTruthy();
    find().click();
    expect(getHapticsOff()).toBe(true);
    expect(find().textContent).toContain('OFF');
    expect(panel.querySelector('[aria-label="진동 세기"]')).toBeNull();
    panel.remove();
  });

  it('진동을 못 내는 기기(아이폰 사파리·데스크톱)에서는 설정 줄을 숨긴다', () => {
    delete (navigator as { vibrate?: unknown }).vibrate;
    const screen = renderSettings();
    expect(screen.textContent).not.toContain('진동');
  });
});

describe('선택 진동', () => {
  it('버튼·누를 수 있는 칸을 누르면 가볍게, 꺼져 있으면 안 떤다', async () => {
    const { installTapHaptics } = await import('./haptics');
    installTapHaptics();
    const btn = document.createElement('button');
    const span = document.createElement('span');
    btn.appendChild(span);
    const node = document.createElement('div');
    node.style.cursor = 'pointer';
    const plain = document.createElement('div');
    document.body.append(btn, node, plain);
    span.click();
    expect(calls).toHaveLength(1);
    vi.setSystemTime(2_000_000);
    node.click();
    expect(calls).toHaveLength(2);
    vi.setSystemTime(3_000_000);
    plain.click();
    expect(calls).toHaveLength(2);
    setHapticsOff(true);
    vi.setSystemTime(4_000_000);
    btn.click();
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toBeLessThan(webDuration(0.3));
  });

  it('구매·강화 같은 소리에는 조금 더 세게 — 효과음을 꺼도', async () => {
    const { playSfx, setMuted } = await import('./audio');
    setMuted(true);
    playSfx('shop_buy');
    expect(calls).toHaveLength(1);
    vi.setSystemTime(2_000_000);
    playSfx('card_draw');
    expect(calls).toHaveLength(1);
    setMuted(false);
  });
});
