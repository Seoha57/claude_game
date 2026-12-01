import { t } from '../i18n';
import { C, p, ci, rc } from './art-shapes';

// 덩치 큰 데이터는 따로 둔다 — 불러 쓰는 쪽은 예전처럼 './art' 하나만 본다.
export * from './art-enemies';
export * from './art-relics';
export * from './art-events';
export * from './art-achievements';
export * from './art-characters';
export * from './art-map';
export * from './art-potions';

// 캐릭터 그림은 art-characters.ts (2026-12-01에 다시 그림).


// ── Enemy Art (compact icons for combat screen) ──

export const CHAR_NAMES: Record<string, string> = {
  get swordmaster() { return t('검사'); },
  get gunner() { return t('총잡이'); },
  get fighter() { return t('격투가'); },
  get magician() { return t('마법사'); },
  get priest() { return t('성직자'); },
  get thief() { return t('도적'); },
  get summoner() { return t('정령술사'); },
  get engineer() { return t('공학자'); },
  get gambler() { return t('갬블러'); },
  get blood_mage() { return t('혈술사'); },
};

export function artEl(svg: string | undefined, size = 64): HTMLElement {
  const d = document.createElement('span');
  d.style.display = 'inline-block';
  d.style.width = `${size}px`;
  d.style.height = `${size}px`;
  d.style.verticalAlign = 'middle';
  if (svg) d.innerHTML = svg;
  return d;
}
// 지도 칸 아이콘은 art-map.ts (2026-12-01에 다시 그림).

// 물약 아이콘은 art-potions.ts (2026-12-01에 다시 그림).

// ─── NEOW ICONS ──────────────────────────────────────────────

export const NEOW_SVG: Record<string, string> = {
  neow: C(
    // Body glow
    ci(32, 32, 22, '#1a1a3e') +
    ci(32, 32, 16, '#2a2a5e') +
    // Star body
    p('M32 6 L36 24 L54 24 L40 36 L44 54 L32 44 L20 54 L24 36 L10 24 L28 24Z', '#ffcc44') +
    // Star inner
    p('M32 12 L35 26 L48 26 L38 34 L42 48 L32 40 L22 48 L26 34 L16 26 L29 26Z', '#ffee88') +
    // Center glow
    ci(32, 30, 6, '#ffffff') +
    ci(32, 30, 3, '#ffffcc') +
    // Sparkles
    ci(18, 14, 2, '#ffdd66') +
    ci(48, 14, 2, '#ffdd66') +
    ci(14, 46, 1.5, '#ffdd66') +
    ci(50, 46, 1.5, '#ffdd66')
  ),

  heal: C(
    // Outer glow
    ci(32, 32, 22, '#3a1a1a') +
    // Heart body
    p('M32 16 Q24 6 14 16 Q4 26 16 40 Q24 50 32 58 Q40 50 48 40 Q60 26 50 16 Q40 6 32 16Z', '#ee3344') +
    // Heart inner
    p('M32 20 Q26 12 18 20 Q10 28 20 38 Q26 46 32 52 Q38 46 44 38 Q54 28 46 20 Q38 12 32 20Z', '#ff4455') +
    // Highlight
    p('M22 18 Q26 12 32 18 Q28 14 24 16Z', '#ff8899') +
    // Bright spot
    ci(24, 22, 3, '#ff8899') +
    ci(23, 20, 1.5, '#ffccdd') +
    // Pulse lines
    p('M8 32 L14 32 L16 28 L18 36 L20 30 L22 32', '#ff6677') +
    // Glow
    ci(32, 34, 6, '#ff556644')
  ),

  gold: C(
    // Bottom coins
    ci(22, 50, 7, '#b8942a') +
    ci(42, 50, 7, '#b8942a') +
    ci(32, 48, 7, '#c8a432') +
    // Middle coins
    ci(22, 42, 7, '#d4af37') +
    ci(42, 42, 7, '#d4af37') +
    ci(32, 40, 7, '#e8cc66') +
    // Top coins
    ci(27, 32, 7, '#d4af37') +
    ci(37, 32, 7, '#d4af37') +
    ci(32, 28, 7, '#f0d866') +
    // Coin details
    ci(32, 28, 4, '#d4af37') +
    ci(32, 28, 2, '#f0d866') +
    // Shine
    ci(30, 26, 1.5, '#fff8cc')
  ),

  relic: C(
    // Outer glow
    ci(32, 32, 22, '#1a1a3a') +
    // Diamond shape
    p('M32 6 L52 32 L32 58 L12 32Z', '#44aadd') +
    // Diamond facet left
    p('M32 6 L12 32 L32 36Z', '#55ccee') +
    // Diamond facet right
    p('M32 6 L52 32 L32 36Z', '#3388bb') +
    // Diamond facet bottom
    p('M12 32 L32 58 L52 32 L32 36Z', '#2277aa') +
    // Inner glow
    ci(32, 28, 6, '#88eeff') +
    ci(32, 26, 3, '#ccffff') +
    ci(31, 24, 1.5, '#ffffff') +
    // Sparkles
    ci(20, 18, 2, '#88ccee') +
    ci(46, 20, 1.5, '#88ccee') +
    ci(18, 44, 1.5, '#88ccee')
  ),

  power: C(
    // Outer glow
    ci(32, 32, 22, '#2a2a1a') +
    // Star 8-point
    p('M32 6 L36 22 L52 18 L40 30 L56 32 L40 34 L52 46 L36 42 L32 58 L28 42 L12 46 L24 34 L8 32 L24 30 L12 18 L28 22Z', '#ffcc22') +
    // Inner star
    p('M32 14 L35 26 L46 24 L38 31 L48 32 L38 33 L46 40 L35 38 L32 50 L29 38 L18 40 L26 33 L16 32 L26 31 L18 24 L29 26Z', '#ffee66') +
    // Center glow
    ci(32, 32, 6, '#ffffff') +
    ci(32, 32, 3, '#ffffcc') +
    // Rays
    ci(32, 8, 1.5, '#ffee88') +
    ci(32, 56, 1.5, '#ffee88')
  ),

  potion: C(
    // Flask body
    p('M24 28 L24 48 Q24 54 32 54 Q40 54 40 48 L40 28Z', '#88ddaa') +
    // Flask liquid
    p('M25 34 L25 48 Q25 53 32 53 Q39 53 39 48 L39 34Z', '#44bb66') +
    // Flask neck
    rc(28, 20, 8, 10, '#aaeebb') +
    // Cork
    rc(27, 16, 10, 6, '#8b6914') +
    // Glass shine
    p('M26 30 L27 30 L27 48 L26 48Z', '#aaffcc') +
    // Bubbles
    ci(30, 44, 2, '#66dd88') +
    ci(36, 46, 1.5, '#88ffaa') +
    ci(33, 42, 1, '#88ffaa') +
    // Test tube symbol
    p('M30 36 L34 36 L34 48 Q32 50 30 48Z', '#ffffff44')
  ),

  energy: C(
    // Glow
    ci(32, 32, 22, '#2a2a0a') +
    ci(32, 32, 16, '#3a3a1a') +
    // Lightning bolt
    p('M36 4 L22 30 L30 30 L18 60 L42 32 L34 32 L44 6Z', '#ffcc00') +
    // Inner bolt
    p('M35 8 L24 30 L30 30 L22 54 L40 34 L34 34 L42 10Z', '#ffee44') +
    // Bright core
    p('M34 12 L28 30 L32 30 L26 48 L38 34 L34 34 L40 14Z', '#ffff88') +
    // Sparks
    ci(16, 22, 2, '#ffdd44') +
    ci(48, 40, 2, '#ffdd44') +
    ci(44, 16, 1.5, '#ffee66')
  ),

  curse: C(
    // Dark glow
    ci(32, 32, 22, '#1a0a1a') +
    ci(32, 32, 16, '#2a102a') +
    // Skull
    p('M22 18 Q22 8 32 6 Q42 8 42 18 Q42 26 38 30 L26 30 Q22 26 22 18Z', '#ccbbaa') +
    // Skull jaw
    p('M26 30 L26 36 Q30 40 32 40 Q34 40 38 36 L38 30Z', '#c0b0a0') +
    // Eyes
    p('M26 18 Q28 16 30 18 Q28 22 26 20Z', '#1a001a') +
    p('M38 18 Q36 16 34 18 Q36 22 38 20Z', '#1a001a') +
    // Eye glow
    ci(28, 19, 1.5, '#cc22ff') +
    ci(36, 19, 1.5, '#cc22ff') +
    // Teeth
    rc(28, 34, 2, 4, '#e0d8cc') +
    rc(32, 34, 2, 4, '#e0d8cc') +
    rc(36, 34, 2, 4, '#e0d8cc') +
    // Dark energy wisps
    p('M18 12 Q14 6 16 2', '#8822aa') +
    p('M46 12 Q50 6 48 2', '#8822aa') +
    p('M16 40 Q10 44 12 50', '#6622aa') +
    p('M48 40 Q54 44 52 50', '#6622aa')
  ),
};

// ─── CARD TYPE ICONS ─────────────────────────────────────────

export const CARD_TYPE_SVG: Record<string, string> = {
  attack: C(
    // Blade
    p('M32 4 L38 6 L36 42 L32 48 L28 42 L26 6Z', '#c0d0e0') +
    // Blade highlight
    p('M32 6 L36 8 L35 40 L32 44 L29 40 L28 8Z', '#dde8f0') +
    // Blade edge
    p('M32 4 L33 6 L32 44 L31 6Z', '#eef4ff') +
    // Guard
    p('M20 42 L44 42 L42 46 L22 46Z', '#d4af37') +
    // Guard gem
    ci(32, 44, 2.5, '#ff4444') +
    // Handle
    rc(29, 46, 6, 10, '#8b4513') +
    // Handle wrap
    rc(29, 48, 6, 2, '#a05a1e') +
    rc(29, 52, 6, 2, '#a05a1e') +
    // Pommel
    ci(32, 58, 3, '#d4af37') +
    // Slash effect
    p('M14 12 Q20 8 26 12 Q22 10 18 12Z', '#ffffff44') +
    p('M42 8 Q48 12 52 10 Q48 10 44 8Z', '#ffffff44')
  ),

  skill: C(
    // Shield body
    p('M12 10 L52 10 L50 40 L32 56 L14 40Z', '#4477bb') +
    // Shield inner
    p('M16 14 L48 14 L46 38 L32 50 L18 38Z', '#5588cc') +
    // Shield highlight
    p('M18 16 L32 16 L32 48 L20 36Z', '#6699dd') +
    // Center emblem
    ci(32, 28, 8, '#d4af37') +
    ci(32, 28, 6, '#f0d866') +
    // Cross on emblem
    rc(30, 22, 4, 12, '#d4af37') +
    rc(26, 26, 12, 4, '#d4af37') +
    // Rim
    p('M12 10 L52 10 L52 14 L12 14Z', '#667788') +
    // Rivets
    ci(16, 12, 1.5, '#aabbcc') +
    ci(48, 12, 1.5, '#aabbcc') +
    ci(14, 38, 1.5, '#aabbcc')
  ),

  power: C(
    // Outer glow
    ci(32, 32, 24, '#1a1a2e') +
    ci(32, 32, 18, '#2a2a4e') +
    // Gem body
    p('M32 8 L46 24 L46 40 L32 56 L18 40 L18 24Z', '#8844cc') +
    // Gem facet left
    p('M32 8 L18 24 L18 40 L32 34Z', '#9955dd') +
    // Gem facet right
    p('M32 8 L46 24 L46 40 L32 34Z', '#7733bb') +
    // Inner glow
    ci(32, 28, 6, '#bb88ff') +
    ci(32, 26, 3, '#ddbbff') +
    ci(31, 24, 1.5, '#ffffff') +
    // Energy rays
    p('M32 2 L34 8 L30 8Z', '#aa66ee') +
    p('M52 20 L46 22 L48 18Z', '#aa66ee') +
    p('M52 44 L46 42 L48 46Z', '#aa66ee') +
    p('M12 20 L18 22 L16 18Z', '#aa66ee') +
    p('M12 44 L18 42 L16 46Z', '#aa66ee')
  ),
};

// ─── CHAPTER ICONS ───────────────────────────────────────────

export const CHAPTER_SVG: Record<number, string> = {
  1: C(
    // Temple columns
    rc(12, 20, 6, 32, '#888888') +
    rc(46, 20, 6, 32, '#888888') +
    // Temple roof
    p('M8 20 L32 6 L56 20Z', '#999999') +
    p('M10 20 L32 8 L54 20Z', '#aaaaaa') +
    // Temple base
    rc(8, 52, 48, 4, '#777777') +
    // Inner dark
    rc(20, 22, 24, 30, '#333333') +
    // Altar inside
    rc(26, 40, 12, 8, '#666666') +
    // Ash/gray tint
    ci(32, 34, 3, '#aaaaaa') +
    // Column details
    rc(12, 20, 6, 3, '#999999') +
    rc(46, 20, 6, 3, '#999999')
  ),
  2: C(
    // Gear large
    p('M32 8 L36 14 L44 12 L42 20 L50 22 L46 28 L52 34 L46 36 L50 42 L42 44 L44 52 L36 50 L32 56 L28 50 L20 52 L22 44 L14 42 L18 36 L12 34 L18 28 L14 22 L22 20 L20 12 L28 14Z', '#888888') +
    // Gear inner
    ci(32, 32, 12, '#666666') +
    ci(32, 32, 8, '#555555') +
    // Gear teeth highlights
    ci(32, 32, 4, '#777777') +
    // Broken section
    p('M44 12 Q48 8 50 4 L52 6 L46 14Z', '#aa6644') +
    // Rust
    ci(24, 24, 3, '#aa6644') +
    ci(40, 40, 2, '#996644') +
    // Sparks
    ci(48, 16, 1.5, '#ffcc44') +
    ci(52, 10, 1, '#ffee66')
  ),
  3: C(
    // Void background
    ci(32, 32, 26, '#0a0a2a') +
    ci(32, 32, 20, '#101040') +
    // Rift crack
    p('M32 4 Q28 16 24 24 Q20 32 24 40 Q28 48 32 60', '#4422aa') +
    p('M32 4 Q36 16 40 24 Q44 32 40 40 Q36 48 32 60', '#4422aa') +
    // Rift inner
    p('M32 8 Q30 20 28 28 Q26 36 28 44 Q30 50 32 56', '#6644cc') +
    p('M32 8 Q34 20 36 28 Q38 36 36 44 Q34 50 32 56', '#6644cc') +
    // Stars
    ci(14, 12, 1.5, '#ffffff') +
    ci(50, 16, 1, '#ffffff') +
    ci(10, 44, 1, '#ffffff') +
    ci(52, 48, 1.5, '#ffffff') +
    ci(22, 54, 1, '#aaaaff') +
    // Core glow
    ci(32, 32, 4, '#8866ff') +
    ci(32, 32, 2, '#ccaaff')
  ),
  4: C(
    // Void
    ci(32, 32, 26, '#050510') +
    // Portal ring
    ci(32, 32, 20, '#3322aa') +
    ci(32, 32, 16, '#050510') +
    // Swirl
    p('M12 32 Q16 20 32 16 Q48 20 52 32', '#5544cc') +
    p('M52 32 Q48 44 32 48 Q16 44 12 32', '#5544cc') +
    // Inner swirl
    p('M20 32 Q22 24 32 22 Q42 24 44 32', '#7766dd') +
    p('M44 32 Q42 40 32 42 Q22 40 20 32', '#7766dd') +
    // Center eye
    ci(32, 32, 6, '#8844ff') +
    ci(32, 32, 3, '#cc88ff') +
    ci(32, 31, 1.5, '#ffffff') +
    // Star points
    p('M32 6 L34 12 L30 12Z', '#aa88ff') +
    p('M32 58 L34 52 L30 52Z', '#aa88ff')
  ),
};

export const TITLE_SVG: Record<string, string> = {

  // 🌱 초보 모험가 — sprouting seedling
  beginner: C(
    rc(4, 50, 56, 8, '#6B4226') +
    rc(8, 48, 48, 4, '#8B5A2B') +
    p('M30 48 L30 30 Q30 24 32 20 Q34 24 34 30 L34 48', '#228B22') +
    p('M32 28 Q38 18 44 20 Q40 26 34 28', '#32CD32') +
    p('M32 32 Q24 22 18 24 Q22 30 30 32', '#32CD32') +
    p('M32 20 Q34 14 38 16', '#44DD44') +
    ci(40, 18, 2, '#44DD44') +
    ci(22, 22, 2, '#44DD44') +
    ci(32, 16, 3, '#228B22') +
    ci(32, 16, 1.5, '#44DD44') +
    rc(26, 50, 12, 2, '#5A3A1A')
  ),

  // ⚔️ 숙련된 전사 — battle-worn sword
  veteran: C(
    p('M30 4 L34 4 L36 40 L28 40 Z', '#AAAAAA') +
    p('M30 4 L32 2 L34 4', '#CCCCCC') +
    p('M31 6 L31 38', '#CCCCCC') +
    p('M33 8 L33 36', '#DDDDDD') +
    rc(20, 38, 24, 5, '#8B6914') +
    rc(18, 40, 28, 3, '#6B4914') +
    rc(26, 43, 12, 14, '#5A3A1A') +
    rc(28, 43, 8, 14, '#6B4A2A') +
    p('M26 57 Q32 62 38 57', '#FFD700') +
    ci(32, 40, 2.5, '#CC0000') +
    ci(32, 40, 1.5, '#FF2222') +
    p('M22 10 L18 8 L20 14', '#CC4444') +
    p('M36 16 L40 14 L38 20', '#CC4444')
  ),

  // 🔥 던전 정복자 — flaming crown
  conqueror: C(
    p('M12 32 L18 16 L26 28 L32 12 L38 28 L46 16 L52 32 Z', '#FFD700') +
    rc(12, 32, 40, 12, '#FFD700') +
    rc(14, 34, 36, 8, '#FFE44D') +
    p('M18 16 Q20 6 24 12', '#FF4400') +
    p('M32 12 Q34 2 38 8', '#FF6600') +
    p('M46 16 Q48 6 52 12', '#FF4400') +
    ci(22, 38, 3, '#FF4400') +
    ci(32, 38, 3, '#FF6600') +
    ci(42, 38, 3, '#FF4400') +
    ci(22, 38, 1.5, '#FFCC00') +
    ci(32, 38, 1.5, '#FFCC00') +
    ci(42, 38, 1.5, '#FFCC00') +
    rc(12, 44, 40, 4, '#DAA520') +
    p('M14 8 Q16 2 20 6', '#FF9900')
  ),

  // 👑 전설의 영웅 — legendary golden crown with aura
  legend: C(
    ci(32, 32, 28, '#FFF8B0') +
    ci(32, 32, 24, '#FFE860') +
    p('M10 34 L16 14 L24 28 L32 8 L40 28 L48 14 L54 34 Z', '#FFD700') +
    rc(10, 34, 44, 14, '#FFD700') +
    rc(12, 36, 40, 10, '#FFE44D') +
    ci(20, 40, 3, '#FF0044') +
    ci(32, 40, 3, '#0066FF') +
    ci(44, 40, 3, '#00CC44') +
    ci(16, 18, 3, '#FFFFFF') +
    ci(32, 10, 3, '#FFFFFF') +
    ci(48, 18, 3, '#FFFFFF') +
    ci(20, 40, 1.5, '#FF4488') +
    ci(32, 40, 1.5, '#4488FF') +
    ci(44, 40, 1.5, '#44FF88') +
    rc(10, 48, 44, 4, '#DAA520')
  ),
};

// ── Inline UI Icons (16×16, currentColor, for text-inline use) ──

const I = (d: string) =>
  `<svg viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" style="vertical-align:-0.125em" xmlns="http://www.w3.org/2000/svg">${d}</svg>`;
const Ic = (d: string, color: string) =>
  `<svg viewBox="0 0 16 16" width="1em" height="1em" style="vertical-align:-0.125em" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="${color}"/></svg>`;

export const UI_ICON: Record<string, string> = {
  heart: Ic('M8 14s-5.5-3.5-6-7C1.5 4 3 2 5 2c1.2 0 2.3.7 3 1.8C8.7 2.7 9.8 2 11 2c2 0 3.5 2 3 5-.5 3.5-6 7-6 7z', '#e05050'),
  heart_broken: Ic('M8 14s-5.5-3.5-6-7C1.5 4 3 2 5 2c1.2 0 2.3.7 3 1.8C8.7 2.7 9.8 2 11 2c2 0 3.5 2 3 5-.5 3.5-6 7-6 7z', '#a04060'),
  gold: Ic('M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zm0 2a4 4 0 1 1 0 8A4 4 0 0 1 8 4zm-1 2v4h2V6z', '#f0c040'),
  shield: Ic('M8 1L2 4v4c0 3.5 2.5 6 6 7 3.5-1 6-3.5 6-7V4z', '#5090d0'),
  sword: Ic('M13 1l-1.5 1.5L8 6 6.5 4.5 5 6l1.5 1.5L3 11l-1 3 3-1 3.5-3.5L10 11l1.5-1.5L10 8l3.5-3.5L15 3z', '#d05060'),
  skull: Ic('M8 1C5 1 3 3 3 6c0 2 1 3.5 2.5 4.5L5 12h2v1h2v-1h2l-.5-1.5C12 9.5 13 8 13 6c0-3-2-5-5-5zM6 6a1 1 0 1 1 0 2A1 1 0 0 1 6 6zm4 0a1 1 0 1 1 0 2A1 1 0 0 1 10 6zM7 9h2v1H7z', '#c0c0c0'),
  fire: Ic('M8 1C6 4 4 5 4 8a4 4 0 0 0 8 0c0-1.5-.5-3-1-4-.5 1-1.5 2-3 2C9 4 8 1 8 1z', '#f08030'),
  key: Ic('M10 0a4 4 0 0 0-3.8 5.2L1 10.5V14h2v-2h2v-2l3.2-.8A4 4 0 1 0 10 0zm1 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z', '#e0b860'),
  lock: I('<path d="M5 7V5a3 3 0 0 1 6 0v2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm1 0h4V5a2 2 0 0 0-4 0zm2 2a1.5 1.5 0 0 0-.5 2.9V13h1v-1.1A1.5 1.5 0 0 0 8 9z"/>'),
  unlock: Ic('M5 7h6V5a2 2 0 0 0-3.4-1.4L6.2 2.2A3 3 0 0 1 11 5v2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z', '#80c060'),
  trophy: Ic('M4 2h8v2h2c0 2-1 3.5-3 4l.5 3H11l-.5-2.5c-.8.3-1.6.5-2.5.5s-1.7-.2-2.5-.5L5 11H4.5L5 8C3 7 2 5.5 2 4h2zm0 2H3c0 1 .5 2 1.5 2.5L4 4zm8 0v2.5C13 5.5 13 5 13 4z', '#f0c040'),
  medal: Ic('M8 0L6 4H2l3.5 3-1 4L8 9l3.5 2-1-4L14 4h-4z', '#f0c040'),
  star: Ic('M8 1l2.2 4.5L15 6l-3.5 3.4.8 4.6L8 11.5 3.7 14l.8-4.6L1 6l4.8-.5z', '#f0c040'),
  sparkle: Ic('M8 0l1 5 5 1-5 1-1 5-1-5-5-1 5-1z', '#f0d060'),
  lightning: Ic('M9 0L4 9h4l-1 7 6-9H9z', '#f0c040'),
  crown: Ic('M2 11l2-7 2 4 2-5 2 5 2-4 2 7H2zm0 1h12v2H2z', '#f0c040'),
  card: I('<path d="M4 1a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zm1 2h6v2H5zm0 8h1v1H5zm5 0h1v1h-1z"/>'),
  gem: Ic('M4 5l4-4 4 4-4 10z', '#60b0e0'),
  potion_small: Ic('M6 1h4v2l1.5 3v6a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V6L6 3z', '#80d080'),
  cart: I('<path d="M1 1h2l1 2h10l-2 6H5L4 7 3 3H1zm4 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>'),
  trash: I('<path d="M5 2V1h6v1h3v2H2V2zm1 4h1v6H6zm3 0h1v6H9zM3 4h10l-1 10H4z"/>'),
  gear: I('<path d="M6.5 1l-.5 2-.8.3L3.5 2 2 3.5l1.3 1.7-.3.8-2 .5v2l2 .5.3.8L2 12.5 3.5 14l1.7-1.3.8.3.5 2h2l.5-2 .8-.3 1.7 1.3L14 12.5l-1.3-1.7.3-.8 2-.5v-2l-2-.5-.3-.8L14 3.5 12.5 2l-1.7 1.3-.8-.3L9.5 1zM8 5.5A2.5 2.5 0 1 1 8 10.5 2.5 2.5 0 0 1 8 5.5z"/>'),
  mountain: Ic('M1 14L5 4l2 4 1-2 1 2 2-4 4 10z', '#8090a0'),
  mask: I('<path d="M8 1C4.5 1 2 3.5 2 6c0 2 1 4 2.5 5L6 15l2-2 2 2 1.5-4C13 10 14 8 14 6c0-2.5-2.5-5-6-5zM5 6a1.5 1.5 0 1 1 0 3A1.5 1.5 0 0 1 5 6zm6 0a1.5 1.5 0 1 1 0 3A1.5 1.5 0 0 1 11 6z"/>'),
  box: I('<path d="M1 4l7-3 7 3v8l-7 3-7-3zm1 1v6.5L7 14V7.5zm6 2.5V14l5-2.1V5zm-.5-3L3 6.3 8 8.5l5-2.2z"/>'),
  warning: Ic('M8 1L1 14h14zM7 6h2v4H7zm0 5h2v2H7z', '#f0a030'),
  tip: Ic('M8 1a4 4 0 0 0-2 7.5V11h4V8.5A4 4 0 0 0 8 1zm-1 11h4v1H7zm.5 2h3v1h-3z', '#f0c040'),
  question: I('<path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 2a3 3 0 0 1 2.4 4.8L9 9H7l-.3-1.5 1.8-1.3A1 1 0 0 0 8 5a1 1 0 0 0-1 1H5a3 3 0 0 1 3-3zm-1 8h2v2H7z"/>'),
  poison: Ic('M8 1C6 1 5 2.5 5 4c0 1 .5 1.8 1 2.3-.8.4-2 1.5-2 3.2C4 12 6 14 8 14s4-2 4-4.5c0-1.7-1.2-2.8-2-3.2.5-.5 1-1.3 1-2.3 0-1.5-1-3-3-3zM6.5 7a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm3 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM7 10h2l-.3 2h-1.4z', '#80c060'),
  daily: `<svg viewBox="0 0 16 16" width="1em" height="1em" style="vertical-align:-0.125em" xmlns="http://www.w3.org/2000/svg"><path d="M8 2v2m4.2.8l-1.4 1.4M15 9h-2M3 9H1m3.2-3.8L5.6 7.6" fill="none" stroke="#f0a030" stroke-width="1.5" stroke-linecap="round"/><path d="M8 6a3 3 0 0 0-3 3h6a3 3 0 0 0-3-3z" fill="#f0a030"/><rect x="1" y="11" width="14" height="2" rx="1" fill="#f0a030"/></svg>`,
  progress: Ic('M8 1l2.2 4.5L15 6l-3.5 3.4.8 4.6L8 11.5 3.7 14l.8-4.6L1 6l4.8-.5z', '#c0a0e0'),
};

export function ic(name: string): string {
  return UI_ICON[name] ?? '';
}
