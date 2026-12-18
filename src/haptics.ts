// 진동 (2026-12-09). 설정에서 소리처럼 켜고 끄고 세기를 고른다(dod_haptics, 기기마다 — 클라우드에 안 올린다).
//
// 앱: @capacitor/haptics의 impact(약·중·강 — 안드로이드에서 세기가 다른 진동, 110/180/255)를 쓴다.
//   앱은 운영 사이트를 띄우므로 이 웹 코드가 플러그인이 없는 옛 앱(1.0.1까지)에도 간다. 그때 플러그인 호출이
//   실패하면 navigator.vibrate로 넘어간다(옛 앱에는 진동 권한이 없어 대개 아무 일도 없다).
// 브라우저: navigator.vibrate(밀리초). 세기는 길이로 낸다. 아이폰 사파리는 진동 API가 없어 설정 줄도 숨긴다.
import { isNativeApp } from './native';

const STORAGE_KEY = 'dod_haptics';

export type HapticKind = 'select' | 'confirm' | 'tap' | 'block' | 'hit' | 'kill' | 'boss_phase' | 'victory' | 'defeat'
  /** 2026-12-18 전투 손맛: 큰 피해를 줬을 때·방어도가 깨질 때·엘리트/보스를 쓰러뜨렸을 때 */
  | 'big_hit' | 'shield_break' | 'big_kill';

interface HapticPrefs { off: boolean; strength: number }

function loadPrefs(): HapticPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<HapticPrefs>;
      return {
        off: typeof p.off === 'boolean' ? p.off : false,
        strength: typeof p.strength === 'number' ? Math.max(0, Math.min(1, p.strength)) : 0.5,
      };
    }
  } catch { /* ignore */ }
  return { off: false, strength: 0.5 };
}

let prefs = loadPrefs();

function savePrefs(): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

export function getHapticsOff(): boolean { return prefs.off; }
export function setHapticsOff(off: boolean): void { prefs = { ...prefs, off }; savePrefs(); }
export function getHapticStrength(): number { return prefs.strength; }
export function setHapticStrength(v: number): void { prefs = { ...prefs, strength: Math.max(0, Math.min(1, v)) }; savePrefs(); }

/** 테스트용: 저장소에서 다시 읽고 겹침 막기를 비운다 */
export function reloadHapticPrefs(): void { prefs = loadPrefs(); lastAt = 0; }

/** 이 기기에서 진동을 낼 수 있어 보이나 — 아니면 설정 줄을 숨긴다 */
export function hapticsSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (isNativeApp()) return true;
  try {
    return typeof navigator.vibrate === 'function' && window.matchMedia?.('(pointer: coarse)').matches === true;
  } catch {
    return false;
  }
}

/**
 * 사건별 진동 — 한 박자의 세기(0~1)와 그 뒤 쉼(ms)을 늘어놓는다. 세기 손잡이 0.5에서 이 값 그대로,
 * 1이면 두 배(1에서 자른다), 0이면 안 떤다. 카드 내기는 자주 나오니 가장 약하게.
 */
const PATTERNS: Record<HapticKind, [number, number][]> = {
  select: [[0.15, 0]],
  confirm: [[0.3, 0]],
  tap: [[0.2, 0]],
  block: [[0.3, 0]],
  hit: [[0.5, 0]],
  kill: [[0.45, 0]],
  big_hit: [[0.5, 0]],
  shield_break: [[0.35, 45], [0.2, 0]],
  big_kill: [[0.75, 70], [0.45, 70], [0.25, 0]],
  boss_phase: [[0.8, 90], [0.8, 0]],
  victory: [[0.3, 80], [0.3, 80], [0.6, 0]],
  defeat: [[1, 120], [0.6, 0]],
};

/** 한 박자의 세기를 손잡이로 고친 값 (0~1). 0.05 아래는 안 떤다 */
export function scaledIntensity(base: number, strength = prefs.strength): number {
  return Math.min(1, base * strength * 2);
}

/** 브라우저 진동 길이(ms) — 세기를 길이로 낸다 */
export function webDuration(intensity: number): number {
  return Math.round(8 + intensity * 42);
}

type ImpactStyle = 'LIGHT' | 'MEDIUM' | 'HEAVY';
export function impactStyle(intensity: number): ImpactStyle {
  return intensity < 0.35 ? 'LIGHT' : intensity < 0.7 ? 'MEDIUM' : 'HEAVY';
}

let nativeImpact: ((style: ImpactStyle) => Promise<void>) | null = null;
let nativeBroken = false;
let nativeLoading = false;

function loadNative(): void {
  if (nativeLoading || nativeImpact || nativeBroken || !isNativeApp()) return;
  nativeLoading = true;
  void import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle: S }) => {
      const map: Record<ImpactStyle, (typeof S)[keyof typeof S]> = { LIGHT: S.Light, MEDIUM: S.Medium, HEAVY: S.Heavy };
      nativeImpact = (style) => Haptics.impact({ style: map[style] });
    })
    .catch(() => { nativeBroken = true; })
    .finally(() => { nativeLoading = false; });
}

function webVibrate(pattern: number[]): void {
  try { navigator.vibrate?.(pattern); } catch { /* ignore */ }
}

let lastAt = 0;

/** 사건 하나에 진동을 낸다. 꺼져 있거나 못 내는 기기면 아무 일도 없다. hit는 amount(받은 피해)로 조금 더 세진다 */
export function haptic(kind: HapticKind, amount = 0): void {
  if (prefs.off || prefs.strength <= 0 || typeof window === 'undefined') return;
  const now = Date.now();
  // 한 번에 여러 사건이 겹치면(다단 공격·여럿 처치) 첫 번째만 — 짧은 진동이 이어 붙어 웅웅거리지 않게
  if (kind !== 'victory' && kind !== 'defeat' && now - lastAt < 70) return;
  lastAt = now;
  const beats = PATTERNS[kind].map(([b, gap]) => {
    const base = kind === 'hit' || kind === 'big_hit' ? Math.min(1, b + Math.min(amount, 30) / 60) : b;
    return [scaledIntensity(base), gap] as const;
  }).filter(([v]) => v >= 0.05);
  if (beats.length === 0) return;

  loadNative();
  if (nativeImpact && !nativeBroken) {
    const impact = nativeImpact;
    let delay = 0;
    for (const [v, gap] of beats) {
      setTimeout(() => {
        impact(impactStyle(v)).catch(() => {
          // 플러그인이 없는 옛 앱 — 다음부터는 브라우저 진동으로
          nativeBroken = true;
          webVibrate([webDuration(v)]);
        });
      }, delay);
      delay += 60 + gap;
    }
    return;
  }
  const pattern: number[] = [];
  beats.forEach(([v, gap], i) => {
    pattern.push(webDuration(v));
    if (i < beats.length - 1) pattern.push(gap);
  });
  webVibrate(pattern);
}

/** 얻는 소리(구매·강화·유물·골드·물약·회복)에 맞춰 조금 더 세게 — audio.playSfx가 소리를 끈 상태에서도 부른다 */
const CONFIRM_SFX = new Set(['shop_buy', 'upgrade', 'relic', 'gold', 'potion', 'heal']);
export function hapticForSfx(name: string): void {
  if (CONFIRM_SFX.has(name)) haptic('confirm');
}

/**
 * 누를 수 있는 것(버튼·맵 칸·카드·선택지 — 손가락 모양 커서가 걸린 것)을 누르면 가볍게 한 번.
 * 화면마다 따로 달지 않고 문서에 하나 건다. 전투 카드·구매처럼 먼저 더 센 진동을 낸 클릭은 겹침 막기(70ms)에 걸려 한 번만 떤다.
 */
export function installTapHaptics(): void {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', (e) => {
    if (prefs.off) return;
    let node = e.target as Element | null;
    for (let i = 0; node && i < 6; i++, node = node.parentElement) {
      if ((node as HTMLButtonElement).disabled) return;
      if (node.tagName === 'BUTTON' || node.tagName === 'A' || getComputedStyle(node).cursor === 'pointer') {
        haptic('select');
        return;
      }
    }
  });
}

// 앱이면 플러그인을 미리 불러 둔다 — 첫 진동부터 세기가 맞게
if (typeof window !== 'undefined') loadNative();
