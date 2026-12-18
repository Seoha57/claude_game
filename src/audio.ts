// Lightweight Web Audio synth-based SFX + procedural BGM engine.

import { markDirty } from './sync/sync';
import { hapticForSfx } from './haptics';

const STORAGE_KEY = 'dod_audio';

interface AudioPrefs {
  muted: boolean;
  volume: number;     // master volume 0..1
  bgmMuted: boolean;
  bgmVolume: number;  // bgm sub-mix 0..1
  /** 배경음악을 직접 켜거나 끈 적이 있나. 없으면 기본(켜짐)을 따른다 (2026-12-18 기본 꺼짐 → 켜짐) */
  bgmChosen?: boolean;
}

function loadPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<AudioPrefs>;
      return {
        muted: typeof p.muted === 'boolean' ? p.muted : false,
        volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.5,
        // 배경음악은 2026-12-18부터 기본으로 켠다. 예전엔 기본이 꺼짐이라 효과음 크기만 바꿔도 bgmMuted:true가
        // 같이 저장됐다 — 직접 고른 적(bgmChosen)이 없으면 그 값은 기본이었던 것이니 켠다.
        bgmMuted: p.bgmChosen && typeof p.bgmMuted === 'boolean' ? p.bgmMuted : false,
        bgmVolume: typeof p.bgmVolume === 'number' ? Math.max(0, Math.min(1, p.bgmVolume)) : 0.35,
        bgmChosen: !!p.bgmChosen,
      };
    }
  } catch { /* ignore */ }
  return { muted: false, volume: 0.5, bgmMuted: false, bgmVolume: 0.35, bgmChosen: false };
}

function savePrefs(): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted, volume, bgmMuted, bgmVolume, bgmChosen })); } catch { /* ignore */ }
  markDirty();
}

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let bgmGain: GainNode | null = null;
let { muted, volume, bgmMuted, bgmVolume, bgmChosen } = loadPrefs();

function ensureCtx(): boolean {
  if (typeof window === 'undefined') return false;
  if (ctx) return true;
  try {
    const Ctor = (window as any).AudioContext ?? (window as any).webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor() as AudioContext;
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : volume;
    masterGain.connect(ctx.destination);
    // BGM sub-mix routed through master
    bgmGain = ctx.createGain();
    bgmGain.gain.value = bgmMuted ? 0 : bgmVolume;
    bgmGain.connect(masterGain);
    return true;
  } catch { return false; }
}

// Resume audio on first user gesture (browser autoplay policy)
if (typeof window !== 'undefined') {
  const onGesture = () => {
    if (ensureCtx() && ctx?.state === 'suspended') {
      ctx.resume().catch(() => { /* ignore */ });
    }
    // If BGM enabled but not playing yet (deferred from before interaction), start it
    if (!bgmMuted && intendedTrack && !activeTrack) {
      actuallyStartBgm(intendedTrack);
    }
  };
  window.addEventListener('pointerdown', onGesture, { once: false });
  window.addEventListener('keydown', onGesture, { once: false });
  // 배경음악이 기본으로 켜지면서(2026-12-18): 앱을 내리거나 탭을 바꾸면 소리를 멈추고, 돌아오면 다시 낸다
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => { /* ignore */ });
    else ctx.resume().catch(() => { /* ignore */ });
  });
}

export function setMuted(m: boolean): void {
  muted = m;
  if (masterGain) masterGain.gain.value = muted ? 0 : volume;
  savePrefs();
}
export function getMuted(): boolean { return muted; }

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  if (masterGain && !muted) masterGain.gain.value = volume;
  savePrefs();
}
export function getVolume(): number { return volume; }

// ── Synth primitives ──
type Wave = OscillatorType;

function playTone(opts: { freq: number; duration: number; type?: Wave; gain?: number; freqEnd?: number; attack?: number }): void {
  if (!ensureCtx() || !ctx || !masterGain) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
  }
  const peak = opts.gain ?? 0.3;
  const att = opts.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(peak, now + att);
  g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + opts.duration + 0.05);
  osc.onended = () => {
    try { osc.disconnect(); } catch { /* ignore */ }
    try { g.disconnect(); } catch { /* ignore */ }
  };
}

function playNoise(opts: { duration: number; filterFreq: number; q?: number; gain?: number }): void {
  if (!ensureCtx() || !ctx || !masterGain) return;
  const now = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * opts.duration));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = opts.filterFreq;
  filter.Q.value = opts.q ?? 1;
  const g = ctx.createGain();
  const peak = opts.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(peak, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
  src.connect(filter); filter.connect(g); g.connect(masterGain);
  src.start(now);
  src.stop(now + opts.duration + 0.02);
  src.onended = () => {
    try { src.disconnect(); } catch { /* ignore */ }
    try { filter.disconnect(); } catch { /* ignore */ }
    try { g.disconnect(); } catch { /* ignore */ }
  };
}

function playArpeggio(freqs: number[], stepDur: number, type: Wave = 'triangle', gain = 0.25): void {
  for (let i = 0; i < freqs.length; i++) {
    setTimeout(() => playTone({ freq: freqs[i], duration: stepDur * 1.2, type, gain }), i * stepDur * 1000);
  }
}

// ── SFX library ──
export type SfxName =
  | 'card_attack'
  | 'card_skill'
  | 'card_power'
  | 'damage_hit'
  | 'block_gain'
  | 'card_draw'
  | 'turn_end'
  | 'enemy_attack'
  | 'victory'
  | 'defeat'
  | 'click'
  | 'relic'
  | 'potion'
  | 'upgrade'
  | 'gold'
  | 'boss_phase'
  | 'burn_apply'
  | 'freeze_apply'
  | 'poison_apply'
  | 'buff_apply'
  | 'debuff_apply'
  | 'heal'
  | 'shop_buy'
  | 'map_node'
  | 'rest_select'
  | 'block_hit'
  /** 2026-12-18 전투 손맛 */
  | 'heavy_hit'
  | 'enemy_death'
  | 'shield_break';

export function playSfx(name: SfxName): void {
  hapticForSfx(name);
  if (muted) return;
  switch (name) {
    case 'card_attack':
      playNoise({ duration: 0.12, filterFreq: 1800, q: 4, gain: 0.35 });
      playTone({ freq: 280, freqEnd: 120, duration: 0.12, type: 'square', gain: 0.18 });
      break;
    case 'card_skill':
      playNoise({ duration: 0.18, filterFreq: 900, q: 6, gain: 0.22 });
      playTone({ freq: 600, freqEnd: 1100, duration: 0.18, type: 'triangle', gain: 0.18 });
      break;
    case 'card_power':
      playArpeggio([300, 450, 600], 0.08, 'triangle', 0.25);
      break;
    case 'damage_hit':
      playNoise({ duration: 0.15, filterFreq: 400, q: 1, gain: 0.4 });
      playTone({ freq: 160, freqEnd: 60, duration: 0.13, type: 'sawtooth', gain: 0.25 });
      break;
    case 'block_hit':
      // 방패에 막히는 쇳소리 — 맞는 소리(enemy_attack)보다 높고 짧다
      playNoise({ duration: 0.07, filterFreq: 3200, q: 8, gain: 0.22 });
      playTone({ freq: 1500, freqEnd: 900, duration: 0.09, type: 'square', gain: 0.1 });
      playTone({ freq: 2300, duration: 0.14, type: 'sine', gain: 0.08 });
      break;
    case 'heavy_hit':
      // 큰 피해 — 낮게 울리는 쿵
      playNoise({ duration: 0.22, filterFreq: 260, q: 1, gain: 0.5 });
      playTone({ freq: 95, freqEnd: 38, duration: 0.28, type: 'sine', gain: 0.45 });
      playTone({ freq: 190, freqEnd: 70, duration: 0.12, type: 'sawtooth', gain: 0.16 });
      break;
    case 'enemy_death':
      // 쓰러짐 — 무너지는 잡음과 내려가는 소리, 위로 빠져나가는 가는 소리(넋)
      playNoise({ duration: 0.38, filterFreq: 700, q: 1, gain: 0.32 });
      playTone({ freq: 260, freqEnd: 55, duration: 0.42, type: 'sawtooth', gain: 0.18 });
      playTone({ freq: 880, freqEnd: 1760, duration: 0.35, type: 'sine', gain: 0.06, attack: 0.08 });
      break;
    case 'shield_break':
      // 방어도가 깨질 때 — 유리처럼 갈라지는 소리
      playNoise({ duration: 0.16, filterFreq: 4200, q: 2, gain: 0.3 });
      playTone({ freq: 1900, freqEnd: 600, duration: 0.13, type: 'square', gain: 0.09 });
      playTone({ freq: 2700, freqEnd: 1300, duration: 0.2, type: 'triangle', gain: 0.08 });
      break;
    case 'block_gain':
      playTone({ freq: 800, freqEnd: 1100, duration: 0.18, type: 'triangle', gain: 0.25 });
      playTone({ freq: 1200, duration: 0.12, type: 'sine', gain: 0.18 });
      break;
    case 'card_draw':
      playTone({ freq: 1400, freqEnd: 1700, duration: 0.05, type: 'triangle', gain: 0.18 });
      break;
    case 'turn_end':
      playTone({ freq: 500, freqEnd: 200, duration: 0.25, type: 'triangle', gain: 0.2 });
      break;
    case 'enemy_attack':
      playNoise({ duration: 0.2, filterFreq: 250, q: 0.8, gain: 0.5 });
      playTone({ freq: 120, freqEnd: 50, duration: 0.18, type: 'sawtooth', gain: 0.32 });
      break;
    case 'victory':
      playArpeggio([523, 659, 784, 1047], 0.09, 'triangle', 0.3);
      break;
    case 'defeat':
      playTone({ freq: 320, freqEnd: 90, duration: 0.7, type: 'sawtooth', gain: 0.3 });
      break;
    case 'click':
      playTone({ freq: 1000, duration: 0.03, type: 'square', gain: 0.12 });
      break;
    case 'relic':
      playArpeggio([880, 1175, 1568], 0.12, 'triangle', 0.32);
      break;
    case 'potion':
      playTone({ freq: 600, freqEnd: 900, duration: 0.18, type: 'sine', gain: 0.22 });
      playNoise({ duration: 0.1, filterFreq: 2400, q: 8, gain: 0.12 });
      break;
    case 'upgrade':
      playArpeggio([523, 784, 1047, 1568], 0.08, 'triangle', 0.32);
      break;
    case 'gold':
      playArpeggio([1200, 1500], 0.05, 'sine', 0.2);
      break;
    case 'boss_phase':
      // 깊은 베이스 + 디센딩 아르페지오 — 보스 절반 HP 도달 시 극적 트리거
      playTone({ freq: 90,  freqEnd: 50,  duration: 0.8,  type: 'sawtooth', gain: 0.4 });
      playTone({ freq: 220, freqEnd: 110, duration: 0.6,  type: 'square',   gain: 0.18 });
      playArpeggio([880, 740, 587, 440], 0.13, 'sawtooth', 0.22);
      break;
    case 'burn_apply':
      // 치직 — 화염 크랙
      playNoise({ duration: 0.35, filterFreq: 3200, q: 1.2, gain: 0.22 });
      playTone({ freq: 700, freqEnd: 360, duration: 0.25, type: 'triangle', gain: 0.12 });
      break;
    case 'freeze_apply':
      // 챙 — 유리/얼음 같은 고음 차임
      playArpeggio([1600, 2100, 2400], 0.06, 'sine', 0.22);
      playNoise({ duration: 0.12, filterFreq: 6000, q: 4, gain: 0.1 });
      break;
    case 'poison_apply':
      // 부글 — 낮은 버블링
      playNoise({ duration: 0.22, filterFreq: 600, q: 2, gain: 0.18 });
      playTone({ freq: 320, freqEnd: 240, duration: 0.18, type: 'sine', gain: 0.14 });
      break;
    case 'buff_apply':
      // 짧은 상승 차임
      playTone({ freq: 800, freqEnd: 1300, duration: 0.16, type: 'triangle', gain: 0.18 });
      break;
    case 'debuff_apply':
      playTone({ freq: 500, freqEnd: 280, duration: 0.16, type: 'sawtooth', gain: 0.18 });
      break;
    case 'heal':
      playTone({ freq: 520, freqEnd: 780, duration: 0.22, type: 'sine', gain: 0.2 });
      playTone({ freq: 780, freqEnd: 1040, duration: 0.15, type: 'triangle', gain: 0.12 });
      break;
    case 'shop_buy':
      playArpeggio([1100, 1400, 1760], 0.04, 'sine', 0.18);
      playNoise({ duration: 0.06, filterFreq: 4000, q: 6, gain: 0.08 });
      break;
    case 'map_node':
      playTone({ freq: 700, freqEnd: 900, duration: 0.08, type: 'triangle', gain: 0.15 });
      break;
    case 'rest_select':
      playTone({ freq: 400, freqEnd: 600, duration: 0.3, type: 'sine', gain: 0.15 });
      playTone({ freq: 600, freqEnd: 800, duration: 0.2, type: 'sine', gain: 0.1 });
      break;
  }
}

// ─────────────────────────────────────────────────────────────
// Procedural BGM
// ─────────────────────────────────────────────────────────────

export type BgmTrack = 'title' | 'map' | 'combat' | 'boss' | 'shop' | 'rest' | 'event';
/** 챕터마다 따로 둔 곡 (없으면 기본 곡) — 2026-12-18. 키는 '곡:챕터' */
type ChapterTrack = 'combat:2' | 'combat:3' | 'combat:4' | 'map:2' | 'map:3' | 'map:4' | 'boss:3' | 'boss:4';

interface TrackDef {
  pads: number[];      // chord drone frequencies (low Hz)
  arp: number[];       // arpeggio note sequence (mid Hz)
  bpm: number;         // arpeggio tempo
  filterHz: number;    // pad lowpass cutoff
  padWave: OscillatorType;
  arpWave: OscillatorType;
  padGain: number;
  arpGain: number;
  /** 베이스 — 4분음표마다 한 음(0이면 쉼). 챕터별 전투곡에 무게를 싣는다 (2026-12-18) */
  bass?: number[];
  bassWave?: OscillatorType;
  bassGain?: number;
  /** 타악 — 8분음표 한 칸에 한 글자: k 킥 · s 스네어 · h 하이햇 · . 쉼 */
  perc?: string;
  percGain?: number;
}

const TRACKS: Record<BgmTrack | ChapterTrack, TrackDef> = {
  // Atmospheric, slow, mysterious
  title: {
    pads: [110, 138.6, 164.8],          // A2 dim chord (A C# E)... actually A C E = A minor
    arp:  [440, 523.3, 659.3, 880, 659.3, 523.3],
    bpm: 80,
    filterHz: 700,
    padWave: 'sine',
    arpWave: 'triangle',
    padGain: 0.09,
    arpGain: 0.04,
  },
  // Exploring, mid-tempo, adventurous
  map: {
    pads: [146.8, 174.6, 220],          // D3 minor (D F A)
    arp:  [293.7, 349.2, 440, 587.3, 440, 349.2],
    bpm: 100,
    filterHz: 1100,
    padWave: 'triangle',
    arpWave: 'triangle',
    padGain: 0.08,
    arpGain: 0.04,
  },
  // Tense, faster, combat — 챕터 1 잿빛 사원
  combat: {
    pads: [82.4, 103.8, 123.5],         // E2 minor (E G B)
    arp:  [329.6, 392, 493.9, 659.3, 493.9, 392, 329.6, 246.9],
    bpm: 130,
    filterHz: 1400,
    padWave: 'sawtooth',
    arpWave: 'square',
    padGain: 0.06,
    arpGain: 0.04,
    bass: [82.4, 0, 82.4, 98, 82.4, 0, 73.4, 61.7],
    bassWave: 'triangle', bassGain: 0.09,
    perc: 'k.h.s.h.k.h.s.hh',
    percGain: 0.05,
  },
  // 챕터 2 기계 폐허 — 딱딱 끊기는 사각파, 쉼 없는 16비트 같은 하이햇, D 프리지안
  'combat:2': {
    pads: [73.4, 77.8, 110],            // D2 · Eb2 · A2 (프리지안 b2의 긴장)
    arp:  [293.7, 311.1, 440, 293.7, 587.3, 440, 311.1, 293.7],
    bpm: 140,
    filterHz: 1600,
    padWave: 'square',
    arpWave: 'square',
    padGain: 0.035,
    arpGain: 0.035,
    bass: [73.4, 73.4, 0, 73.4, 77.8, 0, 73.4, 110],
    bassWave: 'square', bassGain: 0.05,
    perc: 'khhhshhhkhkhshhh',
    percGain: 0.045,
  },
  // 챕터 3 심연 — 낮고 성긴, 감7 화음이 떠다닌다
  'combat:3': {
    pads: [61.7, 73.4, 87.3, 103.8],    // B1 감7 (B D F Ab)
    arp:  [246.9, 349.2, 293.7, 415.3, 246.9, 0, 349.2, 0],
    bpm: 112,
    filterHz: 900,
    padWave: 'sawtooth',
    arpWave: 'sine',
    padGain: 0.055,
    arpGain: 0.05,
    bass: [61.7, 0, 0, 58.3, 61.7, 0, 87.3, 0],
    bassWave: 'sine', bassGain: 0.12,
    perc: 'k...s...k.k.s..h',
    percGain: 0.05,
  },
  // 챕터 4 차원의 끝 — 빠르고 무거운 A 단조, 옥타브로 뛰는 아르페지오
  'combat:4': {
    pads: [55, 65.4, 82.4],             // A1 minor
    arp:  [440, 523.3, 659.3, 880, 784, 659.3, 523.3, 493.9],
    bpm: 150,
    filterHz: 1800,
    padWave: 'sawtooth',
    arpWave: 'sawtooth',
    padGain: 0.05,
    arpGain: 0.03,
    bass: [55, 55, 65.4, 55, 82.4, 55, 73.4, 61.7],
    bassWave: 'sawtooth', bassGain: 0.05,
    perc: 'khskkhshkhskkhsh',
    percGain: 0.05,
  },
  // Heavy, slower, ominous
  boss: {
    pads: [65.4, 82.4, 98],
    arp:  [261.6, 311.1, 392, 523.3, 392, 311.1],
    bpm: 95,
    filterHz: 600,
    padWave: 'sawtooth',
    arpWave: 'triangle',
    padGain: 0.07,
    arpGain: 0.05,
    bass: [65.4, 0, 65.4, 0, 61.7, 0, 58.3, 0],
    bassWave: 'triangle', bassGain: 0.1,
    perc: 'k...k.s.k...k.ss',
    percGain: 0.055,
  },
  'boss:3': {
    pads: [49, 58.3, 69.3],             // G1 · Bb1 · Db2 (감화음)
    arp:  [196, 233.1, 277.2, 392, 277.2, 233.1],
    bpm: 88,
    filterHz: 700,
    padWave: 'sawtooth',
    arpWave: 'triangle',
    padGain: 0.07,
    arpGain: 0.05,
    bass: [49, 0, 0, 49, 46.2, 0, 0, 0],
    bassWave: 'sine', bassGain: 0.13,
    perc: 'k.....s.k.k...s.',
    percGain: 0.06,
  },
  'boss:4': {
    pads: [55, 65.4, 77.8, 92.5],       // A1 · C2 · Eb2 · Gb2
    arp:  [440, 622.3, 523.3, 740, 440, 880, 740, 622.3],
    bpm: 120,
    filterHz: 1200,
    padWave: 'sawtooth',
    arpWave: 'square',
    padGain: 0.06,
    arpGain: 0.03,
    bass: [55, 55, 0, 55, 51.9, 0, 49, 0],
    bassWave: 'sawtooth', bassGain: 0.06,
    perc: 'kks.kks.kks.k.ss',
    percGain: 0.06,
  },
  // 챕터별 지도 — 같은 걷는 박자에 화음만 챕터 분위기로
  'map:2': {
    pads: [146.8, 155.6, 220],
    arp:  [293.7, 311.1, 440, 587.3, 440, 311.1],
    bpm: 104, filterHz: 1200, padWave: 'triangle', arpWave: 'square', padGain: 0.06, arpGain: 0.025,
    perc: 'h.h.h.h.', percGain: 0.025,
  },
  'map:3': {
    pads: [123.5, 146.8, 174.6],
    arp:  [246.9, 293.7, 349.2, 415.3, 349.2, 293.7],
    bpm: 84, filterHz: 800, padWave: 'sine', arpWave: 'sine', padGain: 0.08, arpGain: 0.04,
  },
  'map:4': {
    pads: [110, 130.8, 164.8],
    arp:  [440, 523.3, 659.3, 880, 784, 659.3],
    bpm: 112, filterHz: 1300, padWave: 'triangle', arpWave: 'triangle', padGain: 0.07, arpGain: 0.04,
    perc: 'k.h.k.h.', percGain: 0.03,
  },
  // Warm, relaxed — browsing wares
  shop: {
    pads: [174.6, 220, 261.6],          // F3 major (F A C)
    arp:  [349.2, 440, 523.3, 659.3, 523.3, 440],
    bpm: 85,
    filterHz: 900,
    padWave: 'sine',
    arpWave: 'triangle',
    padGain: 0.07,
    arpGain: 0.035,
  },
  // Quiet, peaceful — campfire
  rest: {
    pads: [98, 123.5, 146.8],           // G2 major (G B D)
    arp:  [392, 493.9, 587.3, 493.9],
    bpm: 60,
    filterHz: 600,
    padWave: 'sine',
    arpWave: 'sine',
    padGain: 0.06,
    arpGain: 0.025,
  },
  // Mysterious, uncertain — what lies ahead?
  event: {
    pads: [130.8, 155.6, 196],          // C3 aug (C E G#)
    arp:  [523.3, 622.3, 784, 622.3, 523.3, 392],
    bpm: 75,
    filterHz: 800,
    padWave: 'triangle',
    arpWave: 'sine',
    padGain: 0.07,
    arpGain: 0.03,
  },
};

type TrackKey = BgmTrack | ChapterTrack;
let activeTrack: TrackKey | null = null;
let intendedTrack: TrackKey | null = null;

/** 챕터 곡이 있으면 그것, 없으면 기본 곡 */
export function trackKeyFor(name: BgmTrack, chapter?: number): TrackKey {
  const k = `${name}:${chapter}` as ChapterTrack;
  return chapter && chapter > 1 && k in TRACKS ? k : name;
}

let noiseBuf: AudioBuffer | null = null;
function noise(): AudioBuffer | null {
  if (!ctx) return null;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** 타악 한 번 — 킥은 떨어지는 사인, 스네어·하이햇은 걸러 낸 잡음 */
function percHit(kind: string, gain: number, at: number): void {
  if (!ctx || !bgmGain) return;
  const g = ctx.createGain();
  g.connect(bgmGain);
  if (kind === 'k') {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, at);
    o.frequency.exponentialRampToValueAtTime(40, at + 0.12);
    g.gain.setValueAtTime(gain * 2.2, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g); o.start(at); o.stop(at + 0.18);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* ignore */ } };
    return;
  }
  const buf = noise();
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = kind === 'h' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'h' ? 7000 : 1800;
  const len = kind === 'h' ? 0.05 : 0.12;
  g.gain.setValueAtTime(kind === 'h' ? gain * 0.5 : gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(f); f.connect(g); src.start(at); src.stop(at + len + 0.02);
  src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch { /* ignore */ } };
}
let activeNodes: AudioNode[] = [];
let arpTimer: number | null = null;

function clearActiveNodes(): void {
  if (arpTimer !== null) { clearInterval(arpTimer); arpTimer = null; }
  if (ctx) {
    const fadeEnd = ctx.currentTime + 0.25;
    for (const n of activeNodes) {
      try {
        if ((n as OscillatorNode).stop) {
          (n as OscillatorNode).stop(fadeEnd + 0.05);
        }
      } catch { /* ignore */ }
    }
  }
  // Disconnect after fade
  const toCleanup = activeNodes;
  activeNodes = [];
  setTimeout(() => {
    for (const n of toCleanup) try { (n as any).disconnect(); } catch { /* ignore */ }
  }, 400);
}

function actuallyStartBgm(name: TrackKey): void {
  if (!ensureCtx() || !ctx || !bgmGain) return;
  const t = TRACKS[name];
  if (!t) return;

  activeTrack = name;
  const now = ctx.currentTime;

  // Start pad drones
  for (const freq of t.pads) {
    const osc = ctx.createOscillator();
    osc.type = t.padWave;
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 6;  // mild detune for warmth

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = t.filterHz;
    filter.Q.value = 0.7;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(t.padGain, now + 0.5);

    osc.connect(filter); filter.connect(g); g.connect(bgmGain);
    osc.start(now);
    activeNodes.push(osc, filter, g);
  }

  // Arpeggio loop
  const stepMs = (60 / t.bpm / 2) * 1000;  // 8th notes
  let step = 0;
  arpTimer = window.setInterval(() => {
    if (!ctx || !bgmGain || activeTrack !== name) return;
    const noteFreq = t.arp[step % t.arp.length];
    const nt = ctx.currentTime;
    // 타악은 8분음표마다, 베이스는 4분음표(짝수 칸)마다
    if (t.perc) {
      const ch = t.perc[step % t.perc.length];
      if (ch !== '.') percHit(ch, t.percGain ?? 0.04, nt);
    }
    if (t.bass && step % 2 === 0) {
      const bf = t.bass[(step / 2) % t.bass.length];
      if (bf > 0) {
        const bo = ctx.createOscillator();
        bo.type = t.bassWave ?? 'triangle';
        bo.frequency.value = bf;
        const bg = ctx.createGain();
        const len = (60 / t.bpm) * 0.9;
        bg.gain.setValueAtTime(0.0001, nt);
        bg.gain.exponentialRampToValueAtTime(t.bassGain ?? 0.08, nt + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.0001, nt + len);
        bo.connect(bg); bg.connect(bgmGain);
        bo.start(nt); bo.stop(nt + len + 0.05);
        bo.onended = () => { try { bo.disconnect(); bg.disconnect(); } catch { /* ignore */ } };
      }
    }
    step++;
    if (!noteFreq) return; // 0은 쉼표
    const osc = ctx.createOscillator();
    osc.type = t.arpWave;
    osc.frequency.value = noteFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, nt);
    g.gain.exponentialRampToValueAtTime(t.arpGain, nt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, nt + 0.4);
    osc.connect(g); g.connect(bgmGain);
    osc.start(nt);
    osc.stop(nt + 0.45);
    // 음이 끝나면 노드를 명시적으로 분리해 누적(누수)을 막는다
    osc.onended = () => {
      try { osc.disconnect(); } catch { /* ignore */ }
      try { g.disconnect(); } catch { /* ignore */ }
    };
  }, stepMs);
}

export function playBgm(track: BgmTrack, chapter?: number): void {
  const name = trackKeyFor(track, chapter);
  intendedTrack = name;
  if (bgmMuted) return;
  if (activeTrack === name) return;
  if (activeTrack) {
    clearActiveNodes();
    setTimeout(() => actuallyStartBgm(name), 300);
  } else {
    actuallyStartBgm(name);
  }
}

export function stopBgm(): void {
  intendedTrack = null;
  if (activeTrack) {
    clearActiveNodes();
    activeTrack = null;
  }
}

export function setBgmMuted(m: boolean): void {
  bgmMuted = m;
  bgmChosen = true;
  if (bgmGain) bgmGain.gain.value = m ? 0 : bgmVolume;
  if (m && activeTrack) {
    clearActiveNodes();
    activeTrack = null;
  } else if (!m && intendedTrack && !activeTrack) {
    actuallyStartBgm(intendedTrack);
  }
  savePrefs();
}
export function getBgmMuted(): boolean { return bgmMuted; }

export function setBgmVolume(v: number): void {
  bgmVolume = Math.max(0, Math.min(1, v));
  if (bgmGain && !bgmMuted) bgmGain.gain.value = bgmVolume;
  savePrefs();
}
export function getBgmVolume(): number { return bgmVolume; }
