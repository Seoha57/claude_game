// 카드 뒷면과 카드 프레임 장식 — 전투 손패 옆 카드 더미(.deck-pile-card), 뽑을 때 날아가는 카드
// (.deck-fly-card), 전투 카드 앞면(.card.frame-*)의 무늬·모서리 장식, 드로우 이펙트 조각.
//
// 2026-12-01: 예전 뒷면은 갈색 그라데이션 위에 🃏 이모지 하나였다(기종마다 모양도 달랐다).
// 쉽게 얻는 프레임(기본·은·금)은 교차한 두 검과 던전 문 메달을 색만 바꿔 쓴다. 어렵게 얻는 여덟 개는
// 색칠만 바꾸면 밋밋해서 각자 그림이 다르다 — 다이아(브릴리언트 컷), 루비(불꽃 속 하트 루비),
// 사파이어(초승달과 파도), 에메랄드(월계관), 자수정(룬 마법진과 수정), 흑요석(마그마 균열),
// 진홍(핏빛 달과 가시덩굴), 천상(태양과 별자리). 앞면에도 같은 무늬를 옅게 깔고 모서리 장식을 달고,
// 드로우할 때 프레임마다 다른 조각(반짝임·불씨·물방울·잎·룬·재·꽃잎·별)이 흩날린다.
// CSS 배경 이미지(data URI)로만 쓰여 문서마다 따로 그려지므로, 여기서는 defs·그라디언트·무늬를 써도 된다.
import type { CardFrame } from '../card-frame';

interface BackPalette {
  bg: string;    // 바탕
  bg2: string;   // 바탕 밝은 쪽
  metal: string; // 테두리·메달
  metalD: string;
  metalL: string;
  gem: string;   // 가운데 보석
  glow: string;  // 가운데 빛
}

const P: Record<CardFrame, BackPalette> = {
  default:   { bg: '#2a1e18', bg2: '#4a3428', metal: '#c8a060', metalD: '#7a5a30', metalL: '#f0d8a0', gem: '#d04030', glow: '#ffb060' },
  silver:    { bg: '#262c38', bg2: '#404854', metal: '#c8d0e0', metalD: '#707888', metalL: '#ffffff', gem: '#60a0e0', glow: '#c0d8ff' },
  gold:      { bg: '#2a2008', bg2: '#4a3818', metal: '#f0c040', metalD: '#9a7418', metalL: '#fff0a0', gem: '#e05030', glow: '#ffd060' },
  diamond:   { bg: '#0a1626', bg2: '#1c3450', metal: '#a8dcff', metalD: '#3a78a8', metalL: '#ffffff', gem: '#e0f6ff', glow: '#88ccff' },
  ruby:      { bg: '#1e0808', bg2: '#401010', metal: '#e0a868', metalD: '#8a5030', metalL: '#ffe0c0', gem: '#e81830', glow: '#ff5030' },
  sapphire:  { bg: '#06102a', bg2: '#123060', metal: '#a8c0e8', metalD: '#3a5a98', metalL: '#e8f0ff', gem: '#2a60ff', glow: '#4a90ff' },
  emerald:   { bg: '#061a10', bg2: '#104028', metal: '#d4b860', metalD: '#7a6420', metalL: '#fff0b0', gem: '#20d070', glow: '#40e090' },
  amethyst:  { bg: '#140828', bg2: '#2c1450', metal: '#c8a0f0', metalD: '#5c2c88', metalL: '#f0e0ff', gem: '#b060ff', glow: '#a050f0' },
  obsidian:  { bg: '#08060c', bg2: '#1a1620', metal: '#5a5068', metalD: '#2a2432', metalL: '#c8c0d8', gem: '#ff7a20', glow: '#ff5010' },
  crimson:   { bg: '#120406', bg2: '#2a0a0e', metal: '#a03030', metalD: '#4a1010', metalL: '#e07070', gem: '#ff2a30', glow: '#d01828' },
  celestial: { bg: '#080a20', bg2: '#1c1a4a', metal: '#e8c870', metalD: '#8a7030', metalL: '#fff8d0', gem: '#ffffff', glow: '#ffe080' },
  pathfinder: { bg: '#0f1c1a', bg2: '#28463e', metal: '#8fb8a0', metalD: '#456a58', metalL: '#dcf0e0', gem: '#e8a040', glow: '#a0d0a0' },
  bronze:    { bg: '#241810', bg2: '#45301c', metal: '#c88850', metalD: '#7a4a24', metalL: '#f0c090', gem: '#40a090', glow: '#e09050' },
  dawn:      { bg: '#1a1030', bg2: '#6a3050', metal: '#ffc878', metalD: '#b06838', metalL: '#fff0d0', gem: '#ff8a50', glow: '#ffb070' },
  abyss:     { bg: '#020a10', bg2: '#0a3440', metal: '#4ab8b0', metalD: '#165a5a', metalL: '#a8fff0', gem: '#40ffe0', glow: '#20c0b0' },
  spire:     { bg: '#0a0e18', bg2: '#22304a', metal: '#b8c4d8', metalD: '#4a5670', metalL: '#eef2ff', gem: '#ffc850', glow: '#7090c8' },
  zenith:    { bg: '#1a0e06', bg2: '#5a3410', metal: '#f0c060', metalD: '#8a5a18', metalL: '#fff4c8', gem: '#ffe070', glow: '#ffb040' },
  crown:     { bg: '#141014', bg2: '#33282c', metal: '#f0c850', metalD: '#8a6a20', metalL: '#fff4c0', gem: '#e83040', glow: '#ffd860' },
  prism:     { bg: '#0c0c14', bg2: '#26263e', metal: '#e8e8f8', metalD: '#7878a0', metalL: '#ffffff', gem: '#ffffff', glow: '#c8c8ff' },
  mythic:    { bg: '#0a0814', bg2: '#2a1c40', metal: '#f4e0a0', metalD: '#a08840', metalL: '#ffffff', gem: '#80f0ff', glow: '#fff0c0' },
  twin:      { bg: '#101226', bg2: '#2c2a4a', metal: '#e8c060', metalD: '#4a60a8', metalL: '#f4f0ff', gem: '#5a8aff', glow: '#a098ff' },
  crossroads: { bg: '#141210', bg2: '#33302e', metal: '#c8b8a0', metalD: '#6a5c50', metalL: '#fff0d8', gem: '#ff8a30', glow: '#d0a080' },
  finale:    { bg: '#07040f', bg2: '#22123a', metal: '#b8a0e8', metalD: '#4c3880', metalL: '#f6ecff', gem: '#ff5078', glow: '#9060ff' },
};

/** 어렵게 얻는 프레임 — 고유 그림·앞면 장식·드로우 이펙트가 있다. */
export const FANCY_FRAMES = ['diamond', 'ruby', 'sapphire', 'dawn', 'emerald', 'amethyst', 'obsidian', 'crimson', 'abyss', 'spire', 'zenith', 'celestial', 'crown', 'prism', 'mythic', 'twin', 'crossroads', 'finale'] as const;
const RAINBOW = ['#ff4848', '#ff9a30', '#ffe040', '#40d060', '#4088ff', '#a058ff'];
type Fancy = typeof FANCY_FRAMES[number];
const isFancy = (f: CardFrame): f is Fancy => (FANCY_FRAMES as readonly string[]).includes(f);

const r1 = (x: number) => Math.round(x * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** 오목한 네 갈래 반짝임 */
const star4 = (x: number, y: number, r: number, fill: string, op = 1) =>
  `<path d="M${x} ${r1(y - r)} Q${x} ${y} ${r1(x + r)} ${y} Q${x} ${y} ${x} ${r1(y + r)} Q${x} ${y} ${r1(x - r)} ${y} Q${x} ${y} ${x} ${r1(y - r)}Z" fill="${fill}" fill-opacity="${op}"/>`;
const star5 = (x: number, y: number, r: number, fill: string) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rad(-90 + i * 36), rr = i % 2 ? r * 0.42 : r;
    pts.push(`${r1(x + rr * Math.cos(a))} ${r1(y + rr * Math.sin(a))}`);
  }
  return `<path d="M${pts.join(' L')}Z" fill="${fill}"/>`;
};
const poly = (pts: number[][], fill: string, extra = '') =>
  `<path d="M${pts.map(p => `${r1(p[0])} ${r1(p[1])}`).join(' L')}Z" fill="${fill}"${extra}/>`;

// ── 바탕 무늬: 뒷면 <pattern>과 앞면 바둑판 타일이 같이 쓴다. 기울이지 않아야 타일로 이어진다. ──
interface Tile { w: number; h: number; body: (c: BackPalette) => string }
const TILES: Record<Fancy, Tile> = {
  diamond: { w: 10, h: 10, body: c => `<path d="M0 5 L5 0 L10 5 L5 10Z" fill="none" stroke="${c.metal}" stroke-opacity=".16" stroke-width=".7"/><path d="M5 0 L5 10 M0 5 L10 5" stroke="${c.metalL}" stroke-opacity=".06" stroke-width=".5"/>` },
  ruby: { w: 10, h: 8, body: c => `<path d="M0 8 Q5 -1 10 8 M-5 4 Q0 -5 5 4 M5 4 Q10 -5 15 4" fill="none" stroke="${c.gem}" stroke-opacity=".2" stroke-width=".7"/>` },
  sapphire: { w: 12, h: 6, body: c => `<path d="M0 6 A6 6 0 0 1 12 6 M3 6 A3 3 0 0 1 9 6 M-6 0 A6 6 0 0 1 6 0 M6 0 A6 6 0 0 1 18 0" fill="none" stroke="${c.metal}" stroke-opacity=".16" stroke-width=".6"/>` },
  emerald: { w: 12, h: 12, body: c => `<path d="M2 9 Q4 3 9 2 Q8 7 2 9Z M8 12 Q10 10 12 10" fill="${c.gem}" fill-opacity=".14" stroke="${c.gem}" stroke-opacity=".1" stroke-width=".5"/>` },
  amethyst: { w: 14, h: 14, body: c => `<circle cx="3" cy="3" r=".7" fill="${c.metalL}" fill-opacity=".35"/><circle cx="10" cy="9" r=".5" fill="${c.metalL}" fill-opacity=".25"/><path d="M10 2 L10 5 M8.5 3.5 L11.5 3.5 M3 9 L3 12 M1.5 10.5 L4.5 10.5" stroke="${c.metal}" stroke-opacity=".18" stroke-width=".5"/>` },
  obsidian: { w: 16, h: 16, body: c => `<path d="M0 0 L9 3 L6 12Z" fill="${c.metalL}" fill-opacity=".05"/><path d="M9 3 L16 0 L16 10 L6 12Z" fill="${c.metal}" fill-opacity=".07"/><path d="M0 16 L6 12 L16 10 L16 16Z" fill="${c.metalL}" fill-opacity=".03"/><path d="M0 0 L9 3 L16 0 M6 12 L0 16 M6 12 L16 10" fill="none" stroke="${c.metalL}" stroke-opacity=".07" stroke-width=".4"/>` },
  crimson: { w: 12, h: 12, body: c => `<path d="M0 12 L12 0" stroke="${c.metal}" stroke-opacity=".22" stroke-width=".6"/><path d="M4 8 L3 5.5 L5.5 6.5Z M8 4 L9 6.5 L6.5 5.5Z" fill="${c.metal}" fill-opacity=".22"/>` },
  celestial: { w: 14, h: 14, body: c => `<circle cx="2" cy="3" r=".6" fill="${c.metalL}" fill-opacity=".6"/><circle cx="9" cy="6" r=".35" fill="${c.metalL}" fill-opacity=".45"/><circle cx="5" cy="11" r=".45" fill="${c.metalL}" fill-opacity=".5"/><circle cx="12.5" cy="12" r=".3" fill="${c.metalL}" fill-opacity=".4"/>` },
  dawn: { w: 14, h: 10, body: c => `<path d="M1 7 q2 -3 4 0 q2 -3 4 0 M8 2 q1.5 -2 3 0" fill="none" stroke="${c.metal}" stroke-opacity=".2" stroke-width=".6" stroke-linecap="round"/>` },
  abyss: { w: 14, h: 14, body: c => `<circle cx="4" cy="4" r="1.6" fill="none" stroke="${c.metalL}" stroke-opacity=".16" stroke-width=".5"/><circle cx="10" cy="10" r=".9" fill="none" stroke="${c.metalL}" stroke-opacity=".14" stroke-width=".4"/><circle cx="11" cy="3" r=".5" fill="${c.metalL}" fill-opacity=".12"/>` },
  // 첨탑: 어긋나게 쌓은 벽돌 / 정점: 흩어진 햇살 조각
  spire: { w: 12, h: 8, body: c => `<path d="M0 0.5 L12 0.5 M0 4.5 L12 4.5 M3 0.5 L3 4.5 M9 4.5 L9 8.5" fill="none" stroke="${c.metal}" stroke-opacity=".08" stroke-width=".5"/>` },
  zenith: { w: 14, h: 14, body: c => `<path d="M3 1 L3 5 M1 3 L5 3 M10 8 L10 11 M8.5 9.5 L11.5 9.5" stroke="${c.metalL}" stroke-opacity=".22" stroke-width=".5" stroke-linecap="round"/><circle cx="11" cy="3" r=".5" fill="${c.gem}" fill-opacity=".3"/>` },
  crown: { w: 12, h: 14, body: c => `<path d="M3 3 l1 2.6 l-1 1.8 l-1 -1.8z M9 10 l1 2.6 l-1 1.8 l-1 -1.8z" fill="${c.metal}" fill-opacity=".2"/><circle cx="3" cy="1.6" r=".5" fill="${c.metal}" fill-opacity=".2"/><circle cx="9" cy="8.6" r=".5" fill="${c.metal}" fill-opacity=".2"/>` },
  prism: { w: 12, h: 12, body: c => `<path d="M0 12 L6 0 L12 12" fill="none" stroke="${c.metalL}" stroke-opacity=".08" stroke-width=".5"/><circle cx="6" cy="8" r=".5" fill="${RAINBOW[4]}" fill-opacity=".35"/><circle cx="1" cy="2" r=".4" fill="${RAINBOW[0]}" fill-opacity=".35"/><circle cx="11" cy="2" r=".4" fill="${RAINBOW[2]}" fill-opacity=".35"/>` },
  mythic: { w: 12, h: 8, body: c => `<path d="M0 8 Q3 1 6 8 Q9 1 12 8 M-6 4 Q-3 -3 0 4 Q3 -3 6 4 Q9 -3 12 4 Q15 -3 18 4" fill="none" stroke="${c.metal}" stroke-opacity=".13" stroke-width=".5"/>` },
  // 양면: 반씩 다른 마름모 / 두 갈래: 갈라지는 길 / 종막: 금 간 별
  twin: { w: 12, h: 12, body: c => `<path d="M6 1 L1 6 L6 11Z" fill="${c.metal}" fill-opacity=".12"/><path d="M6 1 L11 6 L6 11Z" fill="${c.gem}" fill-opacity=".14"/>` },
  crossroads: { w: 14, h: 14, body: c => `<path d="M7 14 L7 9 Q7 6 2 2 M7 9 Q7 6 12 2" fill="none" stroke="${c.metal}" stroke-opacity=".16" stroke-width=".8" stroke-linecap="round"/>` },
  finale: { w: 14, h: 14, body: c => `<path d="M7 3 L8 6 L11 7 L8 8 L7 11 L6 8 L3 7 L6 6Z" fill="none" stroke="${c.metal}" stroke-opacity=".18" stroke-width=".5"/><circle cx="1" cy="1" r=".5" fill="${c.metalL}" fill-opacity=".35"/><circle cx="13" cy="12" r=".4" fill="${c.metalL}" fill-opacity=".3"/>` },
};

// ── 가운데 그림 ──
const sword = (c: BackPalette, rot: number) => `<g transform="rotate(${rot} 35 48)">
  <path d="M33.6 14 L35 10 L36.4 14 L36.4 60 L33.6 60Z" fill="${c.metalL}"/>
  <path d="M35 10 L36.4 14 L36.4 60 L35 60Z" fill="${c.metal}"/>
  <rect x="29" y="60" width="12" height="2.6" rx="1" fill="${c.metal}"/>
  <rect x="33.8" y="62.6" width="2.4" height="9" fill="${c.metalD}"/>
  <circle cx="35" cy="73" r="2" fill="${c.metal}"/></g>`;

/** 기본·은·금 — 교차한 두 검과 던전 문 메달 */
function centerPlain(c: BackPalette): string {
  return `<circle cx="35" cy="48" r="26" fill="url(#h)"/>
${sword(c, -35)}${sword(c, 35)}
<circle cx="35" cy="48" r="13.5" fill="${c.metalD}"/>
<circle cx="35" cy="48" r="12" fill="${c.metal}"/>
<circle cx="35" cy="48" r="9.6" fill="${c.bg}"/>
<path d="M29.4 55 L29.4 47.4 Q35 40 40.6 47.4 L40.6 55Z" fill="${c.metalD}"/>
<path d="M31.2 55 L31.2 47.8 Q35 42.6 38.8 47.8 L38.8 55Z" fill="${c.bg}"/>
<path d="M35 40.6 l2.2 2.4 l-2.2 2.4 l-2.2 -2.4z" fill="${c.gem}"/>
<path d="M35 40.6 l2.2 2.4 l-2.2 0.6z" fill="#ffffff" fill-opacity=".55"/>
<path d="M28 36.6 A12 12 0 0 1 35 36" fill="none" stroke="${c.metalL}" stroke-width="1" stroke-opacity=".8"/>`;
}

const CENTER: Record<Fancy, (c: BackPalette) => string> = {
  // 브릴리언트 컷 다이아몬드와 반짝임
  diamond: c => {
    const T = [[28, 35], [42, 35]], gl = [19, 44], gr = [51, 44], k = [35, 68];
    const g1 = [27, 44], g2 = [35, 44], g3 = [43, 44];
    return `<circle cx="35" cy="48" r="28" fill="url(#h)"/>
<circle cx="35" cy="48" r="23" fill="none" stroke="${c.metal}" stroke-opacity=".45" stroke-width=".8" stroke-dasharray="1 2.6"/>
<path d="M35 18 L35 24 M35 72 L35 78 M10 48 L16 48 M54 48 L60 48" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".7"/>
${poly([T[0], gl, g1], c.metal)}${poly([T[0], g1, g2], c.metalL, ' fill-opacity=".9"')}${poly([T[0], T[1], g2], c.gem)}
${poly([T[1], g2, g3], c.metal)}${poly([T[1], g3, gr], c.metalD)}
${poly([gl, g1, k], c.metalD)}${poly([g1, g2, k], c.metal)}${poly([g2, g3, k], c.metalL, ' fill-opacity=".8"')}${poly([g3, gr, k], c.metalD, ' fill-opacity=".85"')}
<path d="M28 35 L42 35 L51 44 L35 68 L19 44Z M19 44 L51 44" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width=".6" stroke-linejoin="round"/>
${star4(53, 28, 4.5, c.metalL)}${star4(17, 62, 3.4, c.metalL)}${star4(51, 66, 2.6, c.metal)}${star4(20, 27, 2.2, c.metal)}${star4(31, 38, 2, '#ffffff')}`;
  },
  // 불꽃 속 하트 루비와 덩굴무늬
  ruby: c => `<circle cx="35" cy="50" r="27" fill="url(#h)"/>
<path d="M35 72 C20 64 20 46 29 37 C29 45 33 45 34 26 C38 40 44 41 42 32 C52 44 51 64 35 72Z" fill="${c.glow}" fill-opacity=".55"/>
<path d="M35 68 C25 62 26 50 31 44 C31 50 35 50 35 38 C38 47 41 47 40 42 C46 50 45 62 35 68Z" fill="#ffb040" fill-opacity=".55"/>
<path d="M14 50 C12 42 20 38 22 43 C23 46 19 47 18 45 M56 50 C58 42 50 38 48 43 C47 46 51 47 52 45 M14 50 C14 58 20 62 24 60 M56 50 C56 58 50 62 46 60" fill="none" stroke="${c.metal}" stroke-width="1.1" stroke-linecap="round"/>
<path d="M35 61 L24.5 50.5 C20.5 46.5 22.5 39 29 39 C32 39 34 41 35 43 C36 41 38 39 41 39 C47.5 39 49.5 46.5 45.5 50.5 Z" fill="${c.gem}" stroke="${c.metal}" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M35 43 L29 41.5 L27 47 L35 53Z" fill="#ffffff" fill-opacity=".16"/>
<path d="M35 43 L35 61 M27 47 L35 53 L43 47" fill="none" stroke="#5a0010" stroke-opacity=".45" stroke-width=".6"/>
<path d="M28.5 42.5 C26.8 43 26.4 45.4 27.6 47" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width=".9" stroke-linecap="round"/>
<circle cx="35" cy="37" r="1.6" fill="${c.metalL}"/>
<circle cx="18" cy="30" r="1" fill="#ffb040"/><circle cx="52" cy="26" r=".9" fill="#ffb040"/><circle cx="48" cy="34" r=".7" fill="${c.glow}"/><circle cx="22" cy="24" r=".6" fill="${c.glow}"/><circle cx="56" cy="70" r=".8" fill="#ffb040"/><circle cx="15" cy="72" r=".7" fill="${c.glow}"/>`,
  // 초승달, 별, 파도
  sapphire: c => {
    const wave = (y: number, w: number, col: string, op: number) =>
      `<path d="M12 ${y} q5.75 -${w} 11.5 0 t11.5 0 t11.5 0 t11.5 0" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="1.5" stroke-linecap="round"/>`;
    return `<circle cx="35" cy="40" r="24" fill="url(#h)"/>
<path d="M33 27 A13 13 0 1 0 46 47 A12.5 12.5 0 0 1 33 27Z" fill="${c.metalL}"/>
<path d="M33 27 A13 13 0 0 0 23 44" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity=".7"/>
<circle cx="27" cy="44" r="1.6" fill="${c.metal}" fill-opacity=".6"/><circle cx="30" cy="35" r="1.1" fill="${c.metal}" fill-opacity=".5"/>
${star4(47, 30, 3.6, c.metalL)}${star4(53, 40, 2.2, c.metal)}${star4(19, 24, 2, c.metal)}
<path d="M44 40 l2.4 3.6 l-2.4 4.4 l-2.4 -4.4z" fill="${c.gem}" stroke="${c.metalL}" stroke-width=".5"/>
<path d="M12 60 q5.75 -4 11.5 0 t11.5 0 t11.5 0 t11.5 0 L58 80 L12 80Z" fill="${c.gem}" fill-opacity=".22"/>
${wave(60, 4, c.metal, 1)}${wave(66, 3.4, c.gem, .9)}${wave(72, 3, c.metal, .6)}
<path d="M18 58 q2 -2 4 -1.5 M41 58 q2 -2 4 -1.5" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width=".8" stroke-linecap="round"/>`;
  },
  // 월계관과 에메랄드 컷 보석
  emerald: c => {
    const leaves: string[] = [];
    for (let i = 0; i < 7; i++) {
      const a = 100 + i * 21, x = 35 + 19 * Math.cos(rad(a)), y = 49 + 19 * Math.sin(rad(a));
      for (const side of [-1, 1]) {
        const ox = x + side * 3.2 * Math.cos(rad(a)), oy = y + side * 3.2 * Math.sin(rad(a));
        const rot = a + 90 + side * 35;
        for (const [px, rr] of [[ox, rot], [70 - ox, 180 - rot]]) {
          leaves.push(`<ellipse cx="${r1(px)}" cy="${r1(oy)}" rx="3.6" ry="1.6" transform="rotate(${r1(rr)} ${r1(px)} ${r1(oy)})" fill="${side > 0 ? c.metal : c.metalL}"/>`);
        }
      }
    }
    return `<circle cx="35" cy="48" r="27" fill="url(#h)"/>
<path d="M33.3 67.9 A19 19 0 0 1 24.1 33.4 M36.7 67.9 A19 19 0 0 0 45.9 33.4" fill="none" stroke="${c.metalD}" stroke-width="1.2"/>
${leaves.join('')}
<path d="M30 70 L35 66 L40 70 L37 72 L35 69 L33 72Z" fill="${c.gem}" stroke="${c.metalD}" stroke-width=".5"/>
<path d="M31 38.5 L39 38.5 L42.5 42 L42.5 54 L39 57.5 L31 57.5 L27.5 54 L27.5 42Z" fill="${c.gem}" stroke="${c.metal}" stroke-width="1.4"/>
<path d="M32.4 42 L37.6 42 L39 43.4 L39 52.6 L37.6 54 L32.4 54 L31 52.6 L31 43.4Z" fill="#80ffb8" fill-opacity=".45"/>
<path d="M31 38.5 L32.4 42 M39 38.5 L37.6 42 M42.5 42 L39 43.4 M42.5 54 L39 52.6 M39 57.5 L37.6 54 M31 57.5 L32.4 54 M27.5 54 L31 52.6 M27.5 42 L31 43.4" stroke="#0a5030" stroke-opacity=".5" stroke-width=".5"/>
<path d="M30 40.5 L33 40.5" stroke="#ffffff" stroke-opacity=".7" stroke-width=".8" stroke-linecap="round"/>`;
  },
  // 룬 마법진, 육각별, 자수정 수정
  amethyst: c => {
    const GLYPH = ['M0 -2 L0 2 M0 -2 L1.5 -0.5', 'M-1.4 -2 L1.4 2 M1.4 -2 L-1.4 2', 'M0 -2 L0 2 M-1.4 -0.8 L1.4 0.8', 'M-1.2 2 L0 -2 L1.2 2', 'M-1.2 -2 L-1.2 2 L1.2 0'];
    const runes: string[] = [];
    for (let i = 0; i < 12; i++) {
      const a = -90 + i * 30, x = 35 + 20.3 * Math.cos(rad(a)), y = 48 + 20.3 * Math.sin(rad(a));
      runes.push(`<path d="${GLYPH[i % GLYPH.length]}" transform="translate(${r1(x)} ${r1(y)}) rotate(${a + 90})" fill="none" stroke="${c.metalL}" stroke-width=".6" stroke-linecap="round"/>`);
    }
    const tri = (off: number) => [0, 120, 240].map(d => [35 + 18.4 * Math.cos(rad(off + d)), 48 + 18.4 * Math.sin(rad(off + d))]);
    const hexStroke = ` fill-opacity="0" stroke="${c.metal}" stroke-opacity=".65" stroke-width=".7"`;
    return `<circle cx="35" cy="48" r="28" fill="url(#h)"/>
<circle cx="35" cy="48" r="22.6" fill="none" stroke="${c.metal}" stroke-width="1"/>
<circle cx="35" cy="48" r="18.2" fill="none" stroke="${c.metal}" stroke-width=".7"/>
${runes.join('')}
${poly(tri(-90), 'none', hexStroke)}${poly(tri(90), 'none', hexStroke)}
${poly([[27, 46], [30, 41], [33, 46], [33, 60], [27, 60]], c.metalD)}${poly([[30, 41], [33, 46], [33, 60], [30, 60]], c.gem, ' fill-opacity=".7"')}
${poly([[37, 46], [40, 41], [43, 46], [43, 60], [37, 60]], c.metalD)}${poly([[40, 41], [43, 46], [43, 60], [40, 60]], c.gem, ' fill-opacity=".7"')}
${poly([[31, 40], [35, 32], [39, 40], [39, 62], [31, 62]], c.gem)}${poly([[35, 32], [39, 40], [39, 62], [35, 62]], c.metalL, ' fill-opacity=".35"')}
<path d="M35 32 L35 62" stroke="#ffffff" stroke-opacity=".5" stroke-width=".5"/>
<path d="M26 62 L44 62" stroke="${c.metal}" stroke-width="1.2" stroke-linecap="round"/>
<path d="M33 20 A5 5 0 1 0 39 26 A4 4 0 1 1 33 20Z" fill="${c.metalL}"/>
${star4(16, 72, 2.4, c.metalL)}${star4(54, 24, 2, c.metal)}`;
  },
  // 흑요석 조각과 빛나는 마그마 균열
  obsidian: c => {
    const cracks = 'M35 44 L28 36 L24 30 L17 26 L12 18 M37 42 L44 34 L47 26 L54 20 L59 13 M38 54 L46 60 L50 68 L57 76 L60 84 M32 56 L25 63 L21 72 L13 79 M35 66 L34 74 L36 82 L35 88';
    return `<circle cx="35" cy="48" r="26" fill="url(#h)" fill-opacity=".7"/>
<path d="${cracks}" fill="none" stroke="${c.glow}" stroke-width="3" stroke-opacity=".35" filter="url(#b)"/>
<path d="${cracks}" fill="none" stroke="${c.gem}" stroke-width="1" stroke-linejoin="round"/>
<path d="M24 30 L21 33 M47 26 L52 28 M46 60 L43 66 M21 72 L18 69" fill="none" stroke="${c.gem}" stroke-opacity=".7" stroke-width=".6"/>
${poly([[35, 24], [45, 42], [41, 70], [29, 70], [25, 45]], '#050308', ` stroke="${c.metal}" stroke-width=".9" stroke-linejoin="round"`)}
${poly([[35, 24], [37, 44], [29, 70], [25, 45]], c.metalL, ' fill-opacity=".1"')}
${poly([[35, 24], [45, 42], [37, 44]], c.metalL, ' fill-opacity=".18"')}
<path d="M35 30 L33 38 L37 46 L34 55 L37 64" fill="none" stroke="${c.glow}" stroke-width="2.6" stroke-opacity=".5" filter="url(#b)"/>
<path d="M35 30 L33 38 L37 46 L34 55 L37 64" fill="none" stroke="#ffd080" stroke-width=".9" stroke-linejoin="round"/>
<circle cx="37" cy="46" r="3.4" fill="${c.glow}" fill-opacity=".6" filter="url(#b)"/><circle cx="37" cy="46" r="1.5" fill="#ffe0a0"/>
<path d="M30 27 L33.5 26" stroke="#ffffff" stroke-opacity=".5" stroke-width=".6"/>`;
  },
  // 핏빛 달, 박쥐, 가시덩굴, 핏방울
  crimson: c => {
    const bez = (p: number[][], t: number) => {
      const u = 1 - t;
      return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
    };
    const vine = (p: number[][]) => {
      let s = `<path d="M${p[0].join(' ')} C${p[1].join(' ')} ${p[2].join(' ')} ${p[3].join(' ')}" fill="none" stroke="#5a1418" stroke-width="2.2" stroke-linecap="round"/>`;
      for (let i = 1; i < 8; i++) {
        const t = i / 8, [x, y] = bez(p, t), [x2, y2] = bez(p, t + 0.02);
        const len = Math.hypot(x2 - x, y2 - y) || 1, ux = (x2 - x) / len, uy = (y2 - y) / len;
        const side = i % 2 ? 1 : -1, tipX = x - side * uy * 3.2 + ux * 1.2, tipY = y + side * ux * 3.2 + uy * 1.2;
        s += poly([[x - ux * 1.3, y - uy * 1.3], [x + ux * 1.3, y + uy * 1.3], [tipX, tipY]], '#5a1418');
      }
      return s;
    };
    const bat = (x: number, y: number, s: number) =>
      `<path transform="translate(${x} ${y}) scale(${s})" d="M-5 0 Q-3 -2.6 -1 -0.6 L0 -1.6 L1 -0.6 Q3 -2.6 5 0 Q2.6 -0.4 1.6 1.4 Q0.8 0.6 0 2 Q-0.8 0.6 -1.6 1.4 Q-2.6 -0.4 -5 0Z" fill="#0a0204"/>`;
    const drop = (x: number, y: number, h: number) =>
      `<path d="M${x} ${y} Q${x + 1.6} ${y + h * 0.7} ${x} ${y + h} Q${x - 1.6} ${y + h * 0.7} ${x} ${y}Z" fill="${c.gem}"/>`;
    return `<circle cx="35" cy="42" r="26" fill="url(#h)"/>
<circle cx="35" cy="42" r="15" fill="url(#m)"/>
<circle cx="30" cy="38" r="3" fill="#000000" fill-opacity=".16"/><circle cx="40" cy="46" r="4" fill="#000000" fill-opacity=".14"/><circle cx="38" cy="34" r="1.8" fill="#000000" fill-opacity=".14"/><circle cx="29" cy="48" r="1.6" fill="#000000" fill-opacity=".12"/>
${bat(44, 30, 1)}${bat(24, 52, 0.75)}${bat(52, 47, 0.6)}
${vine([[13, 84], [9, 62], [13, 40], [26, 26]])}${vine([[57, 84], [61, 62], [57, 40], [44, 26]])}${vine([[12, 66], [24, 56], [46, 74], [58, 62]])}
<circle cx="35" cy="68" r="4.2" fill="${c.metalD}"/><circle cx="35" cy="67.6" r="3" fill="${c.gem}"/><path d="M35 66 a1.6 1.6 0 1 1 -1.4 2.2" fill="none" stroke="${c.metalD}" stroke-width=".7"/>
${drop(22, 8.5, 6)}${drop(47, 8.5, 4.5)}${drop(56, 8.5, 3)}`;
  },
  // 태양, 공전 궤도, 별자리
  celestial: c => {
    const rays: string[] = [];
    for (let i = 0; i < 16; i++) {
      const a = rad(i * 22.5), L = i % 2 ? 15 : 21, w = rad(i % 2 ? 7 : 9);
      rays.push(poly([[35 + 9 * Math.cos(a - w), 48 + 9 * Math.sin(a - w)], [35 + L * Math.cos(a), 48 + L * Math.sin(a)], [35 + 9 * Math.cos(a + w), 48 + 9 * Math.sin(a + w)]], i % 2 ? c.metalL : c.metal));
    }
    const con = (pts: number[][]) =>
      `<path d="M${pts.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${c.metalL}" stroke-opacity=".45" stroke-width=".5"/>` +
      pts.map((p, i) => (i % 2 ? `<circle cx="${p[0]}" cy="${p[1]}" r=".9" fill="${c.metalL}"/>` : star4(p[0], p[1], 2, c.metalL))).join('');
    return `<ellipse cx="24" cy="66" rx="20" ry="12" fill="#8060e0" fill-opacity=".18"/><ellipse cx="48" cy="28" rx="16" ry="10" fill="#8060e0" fill-opacity=".14"/>
<circle cx="35" cy="48" r="28" fill="url(#h)"/>
<ellipse cx="35" cy="48" rx="28" ry="8" transform="rotate(-24 35 48)" fill="none" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".6"/>
${rays.join('')}
<circle cx="35" cy="48" r="9.5" fill="${c.metalD}"/><circle cx="35" cy="48" r="8.4" fill="url(#s)"/>
<circle cx="35" cy="48" r="5.6" fill="none" stroke="${c.metalD}" stroke-opacity=".5" stroke-width=".5"/>
${star4(35, 48, 4, '#ffffff')}
<circle cx="58" cy="37.6" r="2" fill="#a090ff"/><circle cx="57.4" cy="37" r=".7" fill="#ffffff" fill-opacity=".6"/>
${con([[13, 20], [19, 14], [27, 18], [24, 26]])}${con([[46, 72], [52, 66], [58, 73], [50, 80]])}
<path d="M53 17 A5 5 0 1 0 58 23 A4 4 0 1 1 53 17Z" fill="${c.metalL}"/>`;
  },
  // 산 너머로 떠오르는 해, 구름, 새
  dawn: c => {
    const rays: string[] = [];
    for (let i = 0; i < 9; i++) {
      const a = rad(190 + i * 20), w = rad(4);
      rays.push(poly([[35, 60], [35 + 40 * Math.cos(a - w), 60 + 40 * Math.sin(a - w)], [35 + 40 * Math.cos(a + w), 60 + 40 * Math.sin(a + w)]], c.glow, ' fill-opacity=".22"'));
    }
    return `<circle cx="35" cy="58" r="30" fill="url(#h)"/>
${rays.join('')}
<path d="M19 60 A16 16 0 0 1 51 60Z" fill="url(#s)"/>
<path d="M23 60 A12 12 0 0 1 29 50" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="1"/>
<ellipse cx="19" cy="40" rx="8" ry="2.4" fill="#ffa0a8" fill-opacity=".55"/><ellipse cx="24" cy="38.4" rx="4.5" ry="2.2" fill="#ffc0b8" fill-opacity=".55"/>
<ellipse cx="50" cy="46" rx="9" ry="2.2" fill="#ffa0a8" fill-opacity=".45"/><ellipse cx="46" cy="44.6" rx="4" ry="2" fill="#ffc0b8" fill-opacity=".5"/>
<path d="M8 88 L8 66 L17 57 L23 62 L33 51 L43 63 L50 55 L62 67 L62 88Z" fill="#3a1c3c"/>
<path d="M33 51 L36 55 L33 54 L30 56Z M50 55 L52 58 L49 57Z" fill="${c.metalL}" fill-opacity=".45"/>
<path d="M8 88 L8 74 Q20 66 35 72 Q50 78 62 70 L62 88Z" fill="#1c0c22"/>
<path d="M40 28 q2 -2 4 0 q2 -2 4 0 M47 22 q1.4 -1.4 2.8 0 q1.4 -1.4 2.8 0 M15 28 q1.2 -1.2 2.4 0 q1.2 -1.2 2.4 0" fill="none" stroke="#2a1230" stroke-width=".9" stroke-linecap="round"/>
${star4(55, 16, 2.6, c.metalL)}${star4(14, 18, 1.8, c.metalL, .8)}`;
  },
  // 심해의 눈과 촉수, 거품
  abyss: c => {
    const tent = (d: string) => `<path d="${d}" fill="none" stroke="${c.metalD}" stroke-width="3.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c.metal}" stroke-width="1" stroke-linecap="round" stroke-dasharray="0.1 2.4"/>`;
    return `<circle cx="35" cy="46" r="28" fill="url(#h)"/>
${tent('M14 88 C9 74 22 68 17 58 C14 52 19 47 23 51')}${tent('M56 88 C61 74 48 68 53 58 C56 52 51 47 47 51')}
${tent('M26 88 C24 78 31 74 28 66')}${tent('M44 88 C46 78 39 74 42 66')}
<path d="M17 44 Q35 26 53 44 Q35 62 17 44Z" fill="#031216" stroke="${c.metal}" stroke-width="1.2"/>
<circle cx="35" cy="44" r="8.6" fill="${c.glow}" fill-opacity=".35" filter="url(#b)"/>
<circle cx="35" cy="44" r="7.4" fill="${c.gem}"/><circle cx="35" cy="44" r="5.2" fill="${c.metal}"/>
<ellipse cx="35" cy="44" rx="1.5" ry="5.6" fill="#000000"/>
<circle cx="32.4" cy="41" r="1.4" fill="#ffffff" fill-opacity=".85"/>
<path d="M17 44 Q35 26 53 44" fill="none" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".6"/>
<circle cx="22" cy="24" r="2" fill="none" stroke="${c.metalL}" stroke-opacity=".6" stroke-width=".6"/><circle cx="26" cy="18" r="1.1" fill="none" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".5"/>
<circle cx="50" cy="28" r="1.5" fill="none" stroke="${c.metalL}" stroke-opacity=".6" stroke-width=".5"/><circle cx="47" cy="21" r=".9" fill="none" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".5"/>
<circle cx="35" cy="68" r="1.2" fill="none" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".5"/>`;
  },
  // 첨탑 (시련의 탑 10단계): 별밤의 돌탑, 불 켜진 창, 초승달, 꼭대기 깃발
  spire: c => {
    // 위아래 가운데의 테두리 마름모(y≈20, 83)를 피해 탑을 그 사이에 세운다
    const merlons = [29, 32.4, 35.8, 39.2].map((x, i) => `<rect x="${x - 1}" y="44" width="2.4" height="3.4" fill="${i < 2 ? c.metal : c.metalD}"/>`).join('');
    return `<circle cx="35" cy="46" r="27" fill="url(#h)"/>
${star4(16, 26, 1.8, c.metalL)}${star4(19, 42, 1.1, c.metalL, .7)}${star4(56, 46, 1.4, c.metalL, .8)}
<path d="M47 23 A7.4 7.4 0 1 0 54.6 33.6 A5.6 5.6 0 1 1 47 23Z" fill="${c.metalL}" fill-opacity=".9"/>
<path d="M8 90 Q35 66 62 90Z" fill="${c.bg}"/>
<path d="M28 77 L28 50 L42 50 L42 77Z" fill="${c.metal}"/><path d="M35 50 L42 50 L42 77 L35 77Z" fill="${c.metalD}"/>
<path d="M27 50 L43 50 L43 47.4 L27 47.4Z" fill="${c.metalD}"/>${merlons}
<path d="M30.6 44 L30.6 36 L39.4 36 L39.4 44Z" fill="${c.metal}"/><path d="M35 36 L39.4 36 L39.4 44 L35 44Z" fill="${c.metalD}"/>
<path d="M29.4 36.4 L35 25 L40.6 36.4Z" fill="${c.metalD}"/><path d="M29.4 36.4 L35 25 L35 36.4Z" fill="${c.metal}"/>
<path d="M35 25.4 L35 24" stroke="${c.metalL}" stroke-width=".8"/><path d="M36 24 L43 26 L36 28Z" fill="${c.gem}"/><path d="M36 23.6 L36 29" stroke="${c.metalL}" stroke-width=".7"/>
<circle cx="35" cy="58" r="6" fill="${c.gem}" fill-opacity=".18" filter="url(#b)"/>
<rect x="33.6" y="38.4" width="2.8" height="3.6" rx="1.4" fill="${c.gem}"/><rect x="33.4" y="55" width="3.2" height="4.6" rx="1.6" fill="${c.gem}"/>
<rect x="33.4" y="63.6" width="3.2" height="4.4" rx="1.6" fill="${c.gem}" fill-opacity=".8"/>
<path d="M31.6 77 L31.6 73 A3.4 3.4 0 0 1 38.4 73 L38.4 77Z" fill="${c.bg}"/>
<path d="M28 53 L42 53 M28 61 L42 61 M28 70 L42 70" stroke="${c.bg}" stroke-opacity=".25" stroke-width=".5"/>`;
  },
  // 정점 (시련의 탑 20단계): 구름 바다 위로 솟은 탑 꼭대기와 떠오르는 해
  zenith: c => {
    const rays = Array.from({ length: 12 }, (_, i) => {
      const a = rad(i * 30), b = rad(i * 30 + 6);
      return poly([[35, 40], [35 + 30 * Math.cos(a), 40 + 30 * Math.sin(a)], [35 + 30 * Math.cos(b), 40 + 30 * Math.sin(b)]], c.metalL, ' fill-opacity=".18"');
    }).join('');
    return `<circle cx="35" cy="46" r="27" fill="url(#h)"/>${rays}
<circle cx="35" cy="40" r="13" fill="${c.glow}" fill-opacity=".45" filter="url(#b)"/>
<circle cx="35" cy="40" r="10" fill="${c.gem}"/><circle cx="35" cy="40" r="7.4" fill="${c.metalL}"/>
<path d="M30.8 74 L30.8 56 L39.2 56 L39.2 74Z" fill="${c.metalD}"/><path d="M30.8 56 L35 56 L35 74 L30.8 74Z" fill="${c.metal}"/>
<path d="M29.6 56.4 L35 41 L40.4 56.4Z" fill="${c.metalD}"/><path d="M29.6 56.4 L35 41 L35 56.4Z" fill="${c.metal}"/>
<path d="M35 41.4 L35 34" stroke="${c.metalL}" stroke-width=".8"/><path d="M35 34 L41.6 36 L35 38Z" fill="#e04030"/>
<rect x="33.8" y="60" width="2.4" height="3.6" rx="1.2" fill="${c.gem}"/>
<ellipse cx="20" cy="70" rx="13" ry="5" fill="#fff4e0" fill-opacity=".92"/><ellipse cx="50" cy="71" rx="14" ry="5.4" fill="#fff4e0" fill-opacity=".92"/>
<ellipse cx="35" cy="76" rx="22" ry="6" fill="#ffe8c8"/><ellipse cx="13" cy="76" rx="9" ry="4" fill="#ffe8c8"/><ellipse cx="58" cy="76" rx="9" ry="4" fill="#ffe8c8"/>
<ellipse cx="27" cy="68" rx="6" ry="2.4" fill="#ffffff" fill-opacity=".8"/>
${star4(14, 26, 1.6, c.metalL)}${star4(56, 24, 2, c.metalL)}`;
  },
  // 홀 두 자루 위의 왕관, 담비털 방석, 열 직업의 보석
  crown: c => {
    const CLASS_GEMS = ['#e04040', '#e0a030', '#f0e040', '#50d060', '#40c0e0', '#4070ff', '#9050ff', '#e050c0', '#ffffff', '#a02040'];
    const ring = CLASS_GEMS.map((g, i) => {
      const a = rad(-90 + i * 36), x = 35 + 25 * Math.cos(a), y = 48 + 25 * Math.sin(a);
      return poly([[x, y - 2.2], [x + 1.6, y], [x, y + 2.2], [x - 1.6, y]], g, ` stroke="${c.metalD}" stroke-width=".4"`);
    }).join('');
    const scepter = (rot: number) => `<g transform="rotate(${rot} 35 50)"><rect x="34" y="24" width="2" height="44" rx="1" fill="${c.metalD}"/><rect x="34.4" y="24" width=".8" height="44" fill="${c.metalL}" fill-opacity=".5"/><circle cx="35" cy="23" r="2.6" fill="${c.metal}"/><circle cx="35" cy="23" r="1.2" fill="${c.gem}"/></g>`;
    return `<circle cx="35" cy="46" r="27" fill="url(#h)"/>
<circle cx="35" cy="48" r="25" fill="none" stroke="${c.metal}" stroke-opacity=".35" stroke-width=".6"/>
${ring}${scepter(-32)}${scepter(32)}
<ellipse cx="35" cy="62" rx="17" ry="4.6" fill="#f4eee4"/>
<path d="M24 61 l.7 1.8 l-.7 1.2 l-.7 -1.2z M31 63 l.7 1.8 l-.7 1.2 l-.7 -1.2z M39 63 l.7 1.8 l-.7 1.2 l-.7 -1.2z M46 61 l.7 1.8 l-.7 1.2 l-.7 -1.2z" fill="#1a1416"/>
<path d="M22 58 L20 37 L28 45 L35 30 L42 45 L50 37 L48 58Z" fill="${c.metal}" stroke="${c.metalD}" stroke-width=".8" stroke-linejoin="round"/>
<path d="M35 30 L42 45 L50 37 L48 58 L35 58Z" fill="${c.metalD}" fill-opacity=".35"/>
<rect x="21.5" y="54" width="27" height="5" rx="1" fill="${c.metalD}"/>
<circle cx="20" cy="37" r="1.9" fill="${c.metalL}"/><circle cx="35" cy="30" r="2.1" fill="${c.metalL}"/><circle cx="50" cy="37" r="1.9" fill="${c.metalL}"/>
<path d="M35 45 l2.4 3.2 l-2.4 3.2 l-2.4 -3.2z" fill="${c.gem}" stroke="${c.metalL}" stroke-width=".5"/>
<circle cx="27" cy="56.5" r="1.3" fill="#4070ff"/><circle cx="35" cy="56.5" r="1.5" fill="${c.gem}"/><circle cx="43" cy="56.5" r="1.3" fill="#50d060"/>
<path d="M24 42 L26 52" stroke="#ffffff" stroke-opacity=".5" stroke-width=".7" stroke-linecap="round"/>`;
  },
  // 흰 빛이 삼각 프리즘을 지나 무지개로 갈라진다
  prism: c => {
    const bands = RAINBOW.map((col, i) => poly([[41.5, 47 + i * 0.9], [62, 38 + i * 6.6], [62, 44.6 + i * 6.6], [41.5, 47.9 + i * 0.9]], col, ' fill-opacity=".85"')).join('');
    return `<circle cx="35" cy="48" r="27" fill="url(#h)"/>
<path d="M8 36 L31 47" stroke="#ffffff" stroke-width="5" stroke-opacity=".25" filter="url(#b)"/>
<path d="M8 36 L31 47" stroke="#ffffff" stroke-width="1.8"/>
${bands}
${poly([[35, 30], [49, 62], [21, 62]], '#ffffff', ` fill-opacity=".12" stroke="${c.metalL}" stroke-width="1.3" stroke-linejoin="round"`)}
${poly([[35, 30], [49, 62], [38, 62]], '#ffffff', ' fill-opacity=".14"')}
<path d="M31 47 L41.5 47.5" stroke="#ffffff" stroke-opacity=".7" stroke-width="1"/>
<path d="M33 36 L26 54" stroke="#ffffff" stroke-opacity=".6" stroke-width=".7" stroke-linecap="round"/>
${star4(18, 22, 2.6, RAINBOW[2])}${star4(52, 22, 2.2, RAINBOW[4])}${star4(16, 72, 2.2, RAINBOW[5])}${star4(52, 78, 1.8, RAINBOW[0])}${star4(28, 78, 1.6, RAINBOW[3])}`;
  },
  // 날개 달린 검과 후광
  mythic: c => {
    const wing = (side: number) => {
      const out: string[] = [];
      for (const [L, ry, col, n] of [[23, 2.6, c.metalL, 7], [15, 2.3, c.metal, 6], [8, 2, c.metalD, 4]] as const) {
        for (let i = 0; i < n; i++) {
          // 왼쪽 날개 기준 각도: 160°(조금 아래) ~ 250°(위쪽 바깥). 오른쪽은 거울로.
          const a = 160 + i * (90 / (n - 1)), bx = 35 + side * 3, by = 46;
          const mx = bx - side * (L / 2) * Math.cos(rad(a)), my = by + (L / 2) * Math.sin(rad(a));
          const ang = side > 0 ? 180 - a : a;
          out.push(`<ellipse cx="${r1(mx)}" cy="${r1(my)}" rx="${L / 2}" ry="${ry}" transform="rotate(${r1(ang)} ${r1(mx)} ${r1(my)})" fill="${col}" stroke="${c.metalD}" stroke-width=".3"/>`);
        }
      }
      return out.join('');
    };
    const rays = Array.from({ length: 8 }, (_, i) => {
      const a = rad(i * 45 + 22.5);
      return `<path d="M35 46 L${r1(35 + 34 * Math.cos(a))} ${r1(46 + 34 * Math.sin(a))}" stroke="${c.metalL}" stroke-opacity=".18" stroke-width="1.2"/>`;
    }).join('');
    return `<circle cx="35" cy="46" r="30" fill="url(#h)"/>${rays}
${wing(-1)}${wing(1)}
<ellipse cx="35" cy="22" rx="8" ry="2.6" fill="none" stroke="${c.glow}" stroke-width="2.6" stroke-opacity=".4" filter="url(#b)"/>
<ellipse cx="35" cy="22" rx="8" ry="2.6" fill="none" stroke="${c.metal}" stroke-width="1.1"/>
${poly([[33.3, 33], [35, 26], [36.7, 33], [36.7, 64], [33.3, 64]], c.metalL, ` stroke="${c.metalD}" stroke-width=".4"`)}
${poly([[35, 26], [36.7, 33], [36.7, 64], [35, 64]], c.metal, ' fill-opacity=".6"')}
<path d="M35 34 L35 62" stroke="${c.gem}" stroke-width=".7" stroke-opacity=".8"/>
<rect x="26.5" y="63.5" width="17" height="3" rx="1.5" fill="${c.metal}" stroke="${c.metalD}" stroke-width=".4"/>
<rect x="34" y="66.5" width="2" height="9" fill="${c.metalD}"/>
<circle cx="35" cy="77" r="2.3" fill="${c.gem}" stroke="${c.metal}" stroke-width=".6"/>
<path d="M35 62.6 l1.8 2.4 l-1.8 2.4 l-1.8 -2.4z" fill="${c.gem}"/>
${star4(35, 26, 3.2, '#ffffff')}`;
  },
  // 양면 (두 번째 시작 여섯 직업) — 해와 달을 등진, 반은 웃고 반은 우는 가면
  twin: c => {
    const rays = [150, 170, 190, 210].map(a => `<path d="M${r1(35 + 23 * Math.cos(rad(a)))} ${r1(48 + 23 * Math.sin(rad(a)))} L${r1(35 + 28 * Math.cos(rad(a)))} ${r1(48 + 28 * Math.sin(rad(a)))}" stroke="${c.metal}" stroke-width="1.4" stroke-linecap="round"/>`).join('');
    return `<circle cx="35" cy="48" r="28" fill="url(#h)"/>
<path d="M35 27 A21 21 0 0 0 35 69Z" fill="${c.metal}" fill-opacity=".3"/><path d="M35 27 A21 21 0 0 1 35 69Z" fill="${c.metalD}" fill-opacity=".45"/>${rays}
${star4(60, 38, 2.4, c.metalL)}${star4(59, 58, 1.7, c.metalL, .8)}${star4(55, 28, 1.5, c.metalL, .7)}
<path d="M35 30 Q27 35 19 32 L20 50 Q23 64 35 69Z" fill="${c.metal}"/><path d="M35 30 Q43 35 51 32 L50 50 Q47 64 35 69Z" fill="${c.gem}"/>
<path d="M35 30 Q27 35 19 32 L19.4 36 Q28 38.6 35 34Z" fill="#fff0b0" fill-opacity=".8"/><path d="M35 30 Q43 35 51 32 L50.6 36 Q42 38.6 35 34Z" fill="#b8d0ff" fill-opacity=".7"/>
<path d="M23 46 Q27.4 41 32 46 Q27.4 48.6 23 46Z" fill="${c.bg}"/><path d="M38 45 Q42.6 50 47 45 Q42.6 42.6 38 45Z" fill="${c.bg}"/>
<path d="M26 56 Q30 61.6 35 61" fill="none" stroke="${c.bg}" stroke-width="1.8" stroke-linecap="round"/><path d="M35 61 Q40 56.6 44.4 59.6" fill="none" stroke="${c.bg}" stroke-width="1.8" stroke-linecap="round"/>
<path d="M43 49.6 q1.8 3 0 4.4 q-1.8 -1.4 0 -4.4Z" fill="#ffffff" fill-opacity=".85"/>
<path d="M35 30 L35 69" stroke="${c.bg}" stroke-width=".8"/>`;
  },
  // 두 갈래 (제련소와 기록고) — 갈라지는 길, 왼쪽은 불빛 용광로 오른쪽은 푸른 서가, 가운데 이정표
  crossroads: c => `<circle cx="22" cy="42" r="19" fill="#ff7a20" fill-opacity=".16"/><circle cx="48" cy="42" r="19" fill="#5a80ff" fill-opacity=".18"/>
<path d="M31 88 L33 66 Q30 56 14 48 L20 45 Q33 50 35 58 Q37 50 50 45 L56 48 Q40 56 37 66 L39 88Z" fill="${c.metal}" fill-opacity=".55"/>
<path d="M35 88 L35 62" stroke="${c.metalL}" stroke-opacity=".5" stroke-width=".8" stroke-dasharray="2 2"/>
<path d="M12 46 L12 33 Q12 26 19.5 26 Q27 26 27 33 L27 46Z" fill="#7c5a4a"/><path d="M15.4 46 L15.4 37 Q15.4 32 19.5 32 Q23.6 32 23.6 37 L23.6 46Z" fill="#2a1008"/>
<path d="M16.4 46 Q15.8 41 18.4 38 Q18.6 41 20 39 Q23 42 22.6 46Z" fill="#ff8a30"/><path d="M18 46 Q18 43.4 19.6 42 Q21.2 44 21 46Z" fill="#ffe080"/><rect x="21.4" y="19" width="3.2" height="8" fill="#5e4238"/>
<path d="M43 46 L43 31 Q43 25 50.5 25 Q58 25 58 31 L58 46Z" fill="#5a4a70"/><path d="M45.4 46 L45.4 32 Q45.4 27.6 50.5 27.6 Q55.6 27.6 55.6 32 L55.6 46Z" fill="#141430"/>
<path d="M46.6 33 h1.8 v5 h-1.8z M53 32 h1.6 v6 h-1.6z M47.4 40.4 h2 v5.6 h-2z" fill="#8a5ac0"/><path d="M49.2 31.6 h1.6 v6.4 h-1.6z M52 41 h1.8 v5 h-1.8z" fill="#5a90e0"/><path d="M45.4 38.4 L55.6 38.4" stroke="#8a78a8" stroke-width=".9"/>
<rect x="34" y="52" width="2" height="18" fill="${c.metalD}"/><path d="M34 53 L25 53 L22.6 55.5 L25 58 L34 58Z" fill="#ff9a50"/><path d="M36 53 L45 53 L47.4 55.5 L45 58 L36 58Z" fill="#7aa0ff"/><circle cx="35" cy="51" r="1.8" fill="${c.metalL}"/>
<circle cx="14" cy="18" r=".9" fill="#ffb060"/><circle cx="19" cy="14" r=".7" fill="#ffd080"/>${star4(52, 17, 1.9, '#b8ccff')}`,
  // 종막 (진엔딩 보스 넷) — 걷힌 장막 사이로 네 빛깔로 갈라진 별
  finale: c => {
    const shard = (a: number, col: string, dk: string) => `<g transform="rotate(${a} 35 48)">${poly([[35, 47], [30, 37], [35, 22], [40, 37]], col)}${poly([[35, 22], [40, 37], [35, 47]], dk)}</g>`;
    const mini = (a: number) => `<g transform="rotate(${a} 35 48)">${poly([[35, 46], [33.2, 38], [35, 32], [36.8, 38]], c.metalL, ' fill-opacity=".6"')}</g>`;
    return `<circle cx="35" cy="48" r="28" fill="url(#h)"/>
<ellipse cx="35" cy="48" rx="24" ry="24" fill="none" stroke="${c.metal}" stroke-opacity=".5" stroke-width=".7" stroke-dasharray="3 1.6"/>
${mini(45)}${mini(135)}${mini(225)}${mini(315)}
${shard(0, '#a868f8', '#7434c4')}${shard(90, '#ffd060', '#d0902a')}${shard(180, '#50d0e0', '#2490a4')}${shard(270, '#ff6078', '#b42844')}
<circle cx="35" cy="48" r="6" fill="${c.glow}" fill-opacity=".7" filter="url(#b)"/><circle cx="35" cy="48" r="4" fill="#ffffff"/><circle cx="35" cy="48" r="1.8" fill="${c.bg}"/>
<path d="M4 4 L22 4 Q20 26 9 46 Q12 66 4 90Z" fill="#5a1838"/><path d="M4 4 L14 4 Q14 26 6 44Z M4 90 L4 60 Q9 74 6 90Z" fill="#7e2650"/>
<path d="M66 4 L48 4 Q50 26 61 46 Q58 66 66 90Z" fill="#5a1838"/><path d="M66 4 L56 4 Q56 26 64 44Z M66 90 L66 60 Q61 74 64 90Z" fill="#7e2650"/>
<path d="M6 45 Q9 47.6 12 46 M64 45 Q61 47.6 58 46" fill="none" stroke="${c.metal}" stroke-width="1.6" stroke-linecap="round"/>
<path d="M22 4 Q20 26 9 46 Q12 66 4 90 M48 4 Q50 26 61 46 Q58 66 66 90" fill="none" stroke="${c.metal}" stroke-opacity=".7" stroke-width=".7"/>`;
  },
};

/** 모서리 장식 — 왼쪽 위 모서리(0,0) 기준 16×16 */
const CORNER: Record<Fancy, (c: BackPalette) => string> = {
  diamond: c => `<path d="M1 11 L1 1 L11 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/>${poly([[6, 3], [9, 6], [6, 9], [3, 6]], c.metalL)}${star4(12, 12, 2.4, c.metalL)}`,
  ruby: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M7.5 11 L4 7.5 C2.6 6 3.6 3.6 5.6 3.6 C6.6 3.6 7.2 4.2 7.5 4.8 C7.8 4.2 8.4 3.6 9.4 3.6 C11.4 3.6 12.4 6 11 7.5Z" fill="${c.gem}" stroke="${c.metal}" stroke-width=".7"/>`,
  sapphire: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M3 10 q2.5 -3 5 0 t5 0 M5 5.5 a3 3 0 1 1 3 3" fill="none" stroke="${c.metalL}" stroke-width=".9" stroke-linecap="round"/><circle cx="8" cy="5.5" r="1.4" fill="${c.gem}"/>`,
  emerald: c => `<path d="M1 13 Q1 1 13 1" fill="none" stroke="${c.metalD}" stroke-width="1.1"/><ellipse cx="4.6" cy="7.6" rx="3" ry="1.3" transform="rotate(-60 4.6 7.6)" fill="${c.metal}"/><ellipse cx="7.6" cy="4.6" rx="3" ry="1.3" transform="rotate(-30 7.6 4.6)" fill="${c.metalL}"/><circle cx="10.4" cy="10.4" r="1.6" fill="${c.gem}"/>`,
  amethyst: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M5 4 A4 4 0 1 0 10 9 A3.2 3.2 0 1 1 5 4Z" fill="${c.metalL}"/><circle cx="11.5" cy="4" r=".9" fill="${c.gem}"/><circle cx="4" cy="11.5" r=".9" fill="${c.gem}"/>`,
  obsidian: c => `${poly([[0, 0], [12, 0], [7, 4], [4, 9], [0, 12]], '#050308', ` stroke="${c.metal}" stroke-width=".8"`)}<path d="M2 2 L6 5 L9 11 M6 5 L12 6" fill="none" stroke="${c.gem}" stroke-width=".8"/>`,
  crimson: c => `<path d="M1 14 C2 8 6 3 14 1" fill="none" stroke="${c.metalL}" stroke-width="1.2"/>${poly([[3.4, 8], [1.4, 6.6], [4.2, 6.4]], c.metalL)}${poly([[7, 3.8], [6.2, 1.6], [8.6, 3]], c.metalL)}<circle cx="9" cy="9" r="2" fill="${c.gem}"/>`,
  celestial: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/>${star5(7, 7, 4.2, c.metalL)}<circle cx="13" cy="5" r=".8" fill="${c.metalL}"/><circle cx="5" cy="13" r=".8" fill="${c.metalL}"/>`,
  dawn: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><circle cx="7" cy="7" r="2.6" fill="${c.glow}"/><path d="M7 2.4 L7 3.6 M11.6 7 L10.4 7 M10.3 3.7 L9.4 4.6 M3.7 10.3 L4.6 9.4 M2.4 7 L3.6 7 M7 11.6 L7 10.4" stroke="${c.metalL}" stroke-width=".8" stroke-linecap="round"/>`,
  abyss: c => `<path d="M1 14 C1 6 6 2 12 2.6 C9 4.6 8 7.6 10.4 8.6" fill="none" stroke="${c.metal}" stroke-width="1.5" stroke-linecap="round"/><circle cx="2.6" cy="9" r=".6" fill="${c.metalL}"/><circle cx="4.6" cy="5" r=".6" fill="${c.metalL}"/><circle cx="8" cy="3" r=".6" fill="${c.metalL}"/>`,
  spire: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M4 11 L4 5.4 L5.4 5.4 L5.4 4 L6.8 4 L6.8 5.4 L8.2 5.4 L8.2 4 L9.6 4 L9.6 5.4 L11 5.4 L11 11Z" fill="${c.metal}"/><rect x="6.6" y="7" width="1.6" height="2.2" rx=".8" fill="${c.gem}"/>`,
  zenith: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><circle cx="7" cy="7" r="2.8" fill="${c.gem}"/><path d="M7 2 L7 3.2 M12 7 L10.8 7 M10.5 3.5 L9.7 4.3 M3.5 10.5 L4.3 9.7 M2 7 L3.2 7 M7 12 L7 10.8 M10.5 10.5 L9.7 9.7 M3.5 3.5 L4.3 4.3" stroke="${c.metalL}" stroke-width=".8" stroke-linecap="round"/>`,
  crown: c => `<path d="M1 13 L1 1 L13 1" fill="none" stroke="${c.metalD}" stroke-width="1.2"/><path d="M3.4 11 L2.8 4.4 L5.4 6.8 L7.4 3.2 L9.4 6.8 L12 4.4 L11.4 11Z" fill="${c.metal}"/><circle cx="7.4" cy="8.6" r="1" fill="${c.gem}"/>`,
  prism: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/>${poly([[7, 3], [11, 10], [3, 10]], '#ffffff', ` fill-opacity=".15" stroke="${c.metalL}" stroke-width=".8"`)}${RAINBOW.map((col, i) => `<path d="M9.6 ${7 + i * 0.5} L14 ${6 + i * 1.4}" stroke="${col}" stroke-width=".6"/>`).join('')}`,
  mythic: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metalD}" stroke-width="1.2"/><ellipse cx="7" cy="5" rx="4.4" ry="1.4" transform="rotate(-20 7 5)" fill="${c.metalL}"/><ellipse cx="6.4" cy="7.6" rx="3.6" ry="1.3" transform="rotate(-35 6.4 7.6)" fill="${c.metal}"/><ellipse cx="5.4" cy="10" rx="2.8" ry="1.2" transform="rotate(-50 5.4 10)" fill="${c.metalD}"/>`,
  twin: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M7.5 3 Q3.4 5 3.6 8 Q4 11.4 7.5 12.4Z" fill="${c.metal}"/><path d="M7.5 3 Q11.6 5 11.4 8 Q11 11.4 7.5 12.4Z" fill="${c.gem}"/>`,
  crossroads: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/><path d="M12 12 L8 8 L8 4 M8 8 L4 8" fill="none" stroke="${c.metalL}" stroke-width="1.3" stroke-linecap="round"/><circle cx="8" cy="3.6" r="1.3" fill="#7aa0ff"/><circle cx="3.6" cy="8" r="1.3" fill="${c.gem}"/>`,
  finale: c => `<path d="M1 12 L1 1 L12 1" fill="none" stroke="${c.metal}" stroke-width="1.2"/>${poly([[8, 8], [6.6, 5.6], [8, 2.6], [9.4, 5.6]], '#a868f8')}${poly([[8, 8], [10.4, 6.6], [13.4, 8], [10.4, 9.4]], '#ffd060')}${poly([[8, 8], [9.4, 10.4], [8, 13.4], [6.6, 10.4]], '#50d0e0')}${poly([[8, 8], [5.6, 9.4], [2.6, 8], [5.6, 6.6]], '#ff6078')}`,
};

/** 70×96 카드 뒷면 SVG */
export function cardBackSvg(frame: CardFrame): string {
  const c = P[frame] ?? P.default;
  const fancy = isFancy(frame);
  const tile = fancy ? TILES[frame] : null;
  const corner = (x: number, y: number, sx: number, sy: number) => fancy
    ? `<g transform="translate(${x - 3 * sx} ${y - 3 * sy}) scale(${sx * 0.9} ${sy * 0.9})">${CORNER[frame](c)}</g>`
    : `<path d="M${x} ${y + 10 * sy} L${x} ${y} L${x + 10 * sx} ${y}" fill="none" stroke="${c.metal}" stroke-width="1.4"/>
     <path d="M${x + 3 * sx} ${y + 3 * sy} m-2.4 0 l2.4 -2.4 l2.4 2.4 l-2.4 2.4z" fill="${c.metalL}"/>`;
  const pattern = tile
    ? `<pattern id="p" width="${tile.w}" height="${tile.h}" patternUnits="userSpaceOnUse">${tile.body(c)}</pattern>`
    : `<pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 L0 8" stroke="${c.metal}" stroke-opacity=".12" stroke-width="1"/><path d="M0 0 L8 0" stroke="${c.metal}" stroke-opacity=".12" stroke-width="1"/></pattern>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 96">
<defs>
  <radialGradient id="g" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="${c.bg2}"/><stop offset="1" stop-color="${c.bg}"/></radialGradient>
  <radialGradient id="h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${c.glow}" stop-opacity=".35"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="m" cx="40%" cy="38%" r="65%"><stop offset="0" stop-color="#ff6a50"/><stop offset=".6" stop-color="#c01020"/><stop offset="1" stop-color="#5a0610"/></radialGradient>
  <radialGradient id="s" cx="40%" cy="38%" r="65%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".55" stop-color="${c.glow}"/><stop offset="1" stop-color="${c.metal}"/></radialGradient>
  <filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2"/></filter>
  <clipPath id="c"><rect x="4" y="4" width="62" height="88" rx="4"/></clipPath>
  ${pattern}
</defs>
<rect width="70" height="96" rx="6" fill="url(#g)"/>
<rect x="4" y="4" width="62" height="88" rx="4" fill="url(#p)"/>
<rect x="4" y="4" width="62" height="88" rx="4" fill="none" stroke="${c.metal}" stroke-width="1.2" stroke-opacity=".85"/>
<rect x="7.5" y="7.5" width="55" height="81" rx="3" fill="none" stroke="${c.metalD}" stroke-width="1"/>
<g clip-path="url(#c)">${fancy ? CENTER[frame](c) : centerPlain(c)}</g>
${corner(9, 9, 1, 1)}${corner(61, 9, -1, 1)}${corner(9, 87, 1, -1)}${corner(61, 87, -1, -1)}
<path d="M35 13 l3 3 l-3 3 l-3 -3z M35 77 l3 3 l-3 3 l-3 -3z" fill="${c.metal}"/>
</svg>`;
}

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const cache = new Map<CardFrame, string>();
/** CSS background-image 값 */
export function cardBackUrl(frame: CardFrame): string {
  let u = cache.get(frame);
  if (!u) { u = svgUrl(cardBackSvg(frame)); cache.set(frame, u); }
  return u;
}

// ── 드로우 이펙트 조각 (12×12) ──
const PARTICLE: Record<Fancy, (c: BackPalette) => string> = {
  diamond: c => star4(6, 6, 6, '#ffffff') + star4(6, 6, 3, c.glow),
  ruby: c => `<circle cx="6" cy="6" r="5" fill="${c.glow}" fill-opacity=".4"/><circle cx="6" cy="6" r="2.6" fill="#ffc040"/>`,
  sapphire: c => `<path d="M6 0.5 Q10.5 7 6 11.5 Q1.5 7 6 0.5Z" fill="${c.gem}" stroke="${c.metalL}" stroke-width=".7"/><path d="M5 5 Q4.4 7 5.2 8.4" fill="none" stroke="#ffffff" stroke-width=".8" stroke-opacity=".8"/>`,
  emerald: c => `<path d="M1 11 Q1 3 11 1 Q10 9 1 11Z" fill="${c.gem}"/><path d="M1 11 L8 4" stroke="#0a5030" stroke-width=".7"/>`,
  amethyst: c => `<circle cx="6" cy="6" r="5" fill="${c.glow}" fill-opacity=".3"/><path d="M6 2 L6 10 M6 2 L9 5 M3 7 L9 7" fill="none" stroke="${c.metalL}" stroke-width="1.2" stroke-linecap="round"/>`,
  obsidian: c => `${poly([[6, 0.5], [11, 9], [2, 11]], '#140c10', ` stroke="${c.gem}" stroke-width="1"`)}<path d="M6 3 L5 9" stroke="${c.gem}" stroke-width=".8"/>`,
  crimson: c => `<path d="M6 0.5 C11 3 11 9 6 11.5 C1 9 1 3 6 0.5Z" fill="${c.gem}"/><path d="M6 2 C8 5 8 8 6 10" fill="none" stroke="#7a0010" stroke-width=".6"/>`,
  celestial: c => star5(6, 6, 6, c.glow) + `<circle cx="6" cy="6" r="1.4" fill="#ffffff"/>`,
  dawn: c => `<circle cx="6" cy="6" r="5.4" fill="${c.glow}" fill-opacity=".35"/><circle cx="6" cy="6" r="2.4" fill="#fff0d0"/>`,
  abyss: c => `<circle cx="6" cy="6" r="4.6" fill="${c.gem}" fill-opacity=".12" stroke="${c.metalL}" stroke-width="1"/><circle cx="4.4" cy="4.4" r="1" fill="#ffffff" fill-opacity=".8"/>`,
  spire: c => `<path d="M2 3 L10 2 L10.6 9 L2.6 10Z" fill="${c.metal}" stroke="${c.metalD}" stroke-width=".8"/><path d="M2.3 6 L10.3 5.5" stroke="${c.metalD}" stroke-width=".6"/>`,
  zenith: c => star4(6, 6, 5.4, c.gem) + `<circle cx="6" cy="6" r="1.4" fill="#ffffff"/>`,
  crown: c => `<path d="M1.6 10 L1 3 L4 5.6 L6 1.6 L8 5.6 L11 3 L10.4 10Z" fill="${c.metal}" stroke="${c.metalD}" stroke-width=".6"/><circle cx="6" cy="7.6" r="1" fill="${c.gem}"/>`,
  prism: () => poly([[6, 0.5], [11.5, 10], [0.5, 10]], RAINBOW[0], ' stroke="#ffffff" stroke-width=".8"'),
  mythic: c => `<path d="M2 11 Q2 4 10 1 Q9 8 2 11Z" fill="#ffffff" stroke="${c.metal}" stroke-width=".5"/><path d="M2 11 L8 4" stroke="${c.metalD}" stroke-width=".5"/>`,
  twin: c => `<path d="M6 0.8 L1.4 6 L6 11.2Z" fill="${c.metal}"/><path d="M6 0.8 L10.6 6 L6 11.2Z" fill="${c.gem}"/>`,
  crossroads: () => `<circle cx="3.8" cy="6" r="2.8" fill="#ff9a40"/><circle cx="8.6" cy="6" r="2.4" fill="#7aa0ff"/>`,
  finale: () => `${poly([[6, 6], [4.6, 3.6], [6, 0.4], [7.4, 3.6]], '#a868f8')}${poly([[6, 6], [8.4, 4.6], [11.6, 6], [8.4, 7.4]], '#ffd060')}${poly([[6, 6], [7.4, 8.4], [6, 11.6], [4.6, 8.4]], '#50d0e0')}${poly([[6, 6], [3.6, 7.4], [0.4, 6], [3.6, 4.6]], '#ff6078')}`,
};
const particleCache = new Map<string, string>();
/** 프리즘은 무지개 여섯 색 중 하나(variant). 예전엔 조각마다 hue-rotate 필터를 걸었는데, 필터는 조각을
    따로 그려야 해서 저사양 폰에서 가장 비싼 부분이었다. */
function particleUrl(frame: Fancy, variant = 0): string {
  const key = `${frame}:${variant}`;
  let u = particleCache.get(key);
  if (!u) {
    const body = frame === 'prism'
      ? poly([[6, 0.5], [11.5, 10], [0.5, 10]], RAINBOW[variant % RAINBOW.length], ' stroke="#ffffff" stroke-width=".8"')
      : PARTICLE[frame](P[frame]);
    u = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12">${body}</svg>`);
    particleCache.set(key, u);
  }
  return u;
}

/** 조각이 흩날리는 방향: 불씨·재는 위로, 물방울·잎·꽃잎은 아래로, 반짝임·별·룬은 제자리에서 퍼진다 */
const DRIFT: Record<Fancy, { dy: [number, number]; spin: number; scale: number; spread: number }> = {
  diamond:   { dy: [-10, 10], spin: 90,  scale: 0,   spread: 14 },
  ruby:      { dy: [-34, -18], spin: 0,  scale: 0.3, spread: 10 },
  sapphire:  { dy: [16, 30], spin: 0,    scale: 0.6, spread: 8 },
  emerald:   { dy: [14, 28], spin: 220,  scale: 0.7, spread: 18 },
  amethyst:  { dy: [-16, -6], spin: 120, scale: 0.4, spread: 12 },
  obsidian:  { dy: [-30, -14], spin: 160, scale: 0.4, spread: 12 },
  crimson:   { dy: [14, 28], spin: 260,  scale: 0.7, spread: 18 },
  celestial: { dy: [-12, 12], spin: 144, scale: 0,   spread: 16 },
  dawn:      { dy: [-26, -12], spin: 0,  scale: 0.3, spread: 12 },
  abyss:     { dy: [-30, -16], spin: 0,  scale: 1.3, spread: 8 },
  spire:     { dy: [14, 28], spin: 120,  scale: 0.5, spread: 12 },
  zenith:    { dy: [-28, -12], spin: 90, scale: 0.3, spread: 14 },
  crown:     { dy: [-14, 8], spin: 70,   scale: 0.3, spread: 14 },
  prism:     { dy: [-12, 12], spin: 180, scale: 0,   spread: 16 },
  mythic:    { dy: [16, 30], spin: 200,  scale: 0.8, spread: 20 },
  twin:      { dy: [-12, 12], spin: 180, scale: 0.2, spread: 16 },
  crossroads: { dy: [-24, -10], spin: 0, scale: 0.4, spread: 20 },
  finale:    { dy: [-14, 14], spin: 160, scale: 0,   spread: 20 },
};

function reducedMotion(): boolean {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// 조각은 한 번에 떠 있는 수를 제한한다. 다섯 장을 한꺼번에 뽑으면 예전엔 65개가 동시에 떴다
// (조각마다 합성 레이어 하나). 헤드리스 크롬에 CPU 6배 느리게 걸어 재면 그때도 끊기는 프레임은 없었지만,
// 그 측정은 GPU 쪽(레이어 합성) 부담을 못 본다. 저사양 기기(코어 4개 이하나 메모리 3GB 이하)는 절반만.
const LIVE_MAX = 36;
let live = 0;
function lowEnd(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3;
}

function spawnParticle(frame: Fancy, x: number, y: number, burst: boolean): void {
  if (live >= LIVE_MAX) return;
  live++;
  const d = DRIFT[frame];
  const p = document.createElement('div');
  p.className = 'draw-fx';
  const size = burst ? 14 : 10 + Math.random() * 4;
  p.style.width = p.style.height = `${size}px`;
  p.style.left = `${x - size / 2 + (Math.random() - 0.5) * 10}px`;
  p.style.top = `${y - size / 2 + (Math.random() - 0.5) * 10}px`;
  p.style.backgroundImage = particleUrl(frame, Math.floor(Math.random() * RAINBOW.length));
  let dx = (Math.random() - 0.5) * 2 * d.spread;
  let dy = d.dy[0] + Math.random() * (d.dy[1] - d.dy[0]);
  if (burst) { const a = Math.random() * Math.PI * 2; dx = Math.cos(a) * 26; dy = Math.sin(a) * 26; }
  p.style.setProperty('--dx', `${r1(dx)}px`);
  p.style.setProperty('--dy', `${r1(dy)}px`);
  p.style.setProperty('--rot', `${Math.round((Math.random() < 0.5 ? -1 : 1) * d.spin)}deg`);
  p.style.setProperty('--sc', String(d.scale));
  document.body.appendChild(p);
  setTimeout(() => { p.remove(); live--; }, 800);
}

/**
 * 뽑은 카드가 더미에서 손패로 날아가는 동안 꼬리처럼 조각을 뿌리고, 내려앉는 곳에서 한 번 터뜨린다.
 * 쉬운 프레임과 움직임 줄이기 설정에서는 아무것도 하지 않는다. 날아가는 시간은 style.css의 deck-fly(0.35초).
 */
export function drawTrail(frame: CardFrame, from: { x: number; y: number }, to: { x: number; y: number }): void {
  if (!isFancy(frame) || reducedMotion()) return;
  const light = lowEnd();
  const STEPS = light ? 3 : 5, DUR = 330, BURST = light ? 2 : 3;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, e = 1 - (1 - t) * (1 - t); // deck-fly의 ease-out에 대충 맞춘다
    setTimeout(() => {
      const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e;
      spawnParticle(frame, x, y, false);
      if (!light && i % 2 === 0) spawnParticle(frame, x, y, false);
    }, t * DUR);
  }
  setTimeout(() => { for (let k = 0; k < BURST; k++) spawnParticle(frame, to.x, to.y, true); }, DUR);
}

/**
 * 어렵게 얻는 프레임의 전투 카드 앞면 장식 규칙을 한 번 붙인다 — 바탕에 뒷면과 같은 무늬를 옅게 깔고,
 * 비용 원이 있는 왼쪽 위를 뺀 세 모서리에 장식을 단다. 날아가는 카드의 테두리·빛도 프레임 색으로.
 */
/** 앞면 무늬 진하기. 천상의 별무늬는 글자 뒤에서 자글거려 눈이 아프다는 제보가 있어 옅게 (2026-12-01). */
const FACE_TILE_OPACITY: Partial<Record<CardFrame, number>> = { celestial: 0.45 };

const NEW_FRAME_SHADOW: Partial<Record<CardFrame, string>> = {
  pathfinder: '0 0 8px rgba(143,184,160,.35)',
  bronze: '0 0 8px rgba(200,136,80,.35)',
  dawn: '0 0 14px rgba(255,160,100,.45)',
  abyss: '0 0 16px rgba(32,192,176,.45),inset 0 0 8px rgba(64,255,224,.08)',
  spire: '0 0 12px rgba(112,144,200,.45),0 0 3px rgba(255,200,80,.4)',
  zenith: '0 0 18px rgba(255,176,64,.55),0 0 6px rgba(255,244,200,.5)',
  crown: '0 0 16px rgba(240,200,80,.5),0 0 4px rgba(232,48,64,.5)',
  prism: '-3px 0 10px rgba(255,72,72,.55),3px 0 10px rgba(64,136,255,.55),0 -3px 10px rgba(255,224,64,.5),0 3px 10px rgba(64,208,96,.5)',
  mythic: '0 0 18px rgba(255,240,192,.55),0 0 34px rgba(128,240,255,.3)',
  twin: '-3px 0 12px rgba(232,192,96,.5),3px 0 12px rgba(90,138,255,.55)',
  crossroads: '-3px 0 12px rgba(255,122,32,.5),3px 0 12px rgba(90,128,255,.5)',
  finale: '0 0 16px rgba(144,96,255,.55),0 0 5px rgba(255,80,120,.5)',
};

export function installFrameStyles(): void {
  if (typeof document === 'undefined' || document.getElementById('frame-art-styles')) return;
  const rules: string[] = [];
  for (const f of FANCY_FRAMES) {
    const c = P[f], tile = TILES[f];
    const tileUrl = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile.w}" height="${tile.h}" viewBox="0 0 ${tile.w} ${tile.h}"><g opacity="${FACE_TILE_OPACITY[f] ?? 1}">${tile.body(c)}</g></svg>`);
    const corner = (sx: number, sy: number) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><g transform="translate(${sx < 0 ? 16 : 0} ${sy < 0 ? 16 : 0}) scale(${sx} ${sy})">${CORNER[f](c)}</g></svg>`);
    rules.push(`.card.frame-${f}:not(.curse){background-image:${corner(-1, 1)},${corner(1, -1)},${corner(-1, -1)},${tileUrl};` +
      `background-position:top 2px right 2px,bottom 2px left 2px,bottom 2px right 2px,0 0;` +
      `background-repeat:no-repeat,no-repeat,no-repeat,repeat;background-size:14px 14px,14px 14px,14px 14px,${tile.w * 1.4}px ${tile.h * 1.4}px;}`);
    rules.push(`.deck-fly-card.frame-${f}{border-color:${c.metal};box-shadow:0 0 14px ${c.glow},0 4px 12px rgba(0,0,0,.6);}`);
  }
  // 2026-12-01에 새로 넣은 프레임은 style.css에 테두리 규칙이 없어서 여기서 만든다.
  for (const [f, shadow] of Object.entries(NEW_FRAME_SHADOW)) {
    rules.push(`.card.frame-${f}{border-width:${f === 'bronze' || f === 'pathfinder' ? 2.5 : 3}px;border-color:${P[f as CardFrame].metal}!important;box-shadow:${shadow};}`);
    rules.push(`.deck-pile.frame-${f} .deck-pile-card{border-color:${P[f as CardFrame].metal};}`);
  }
  const style = document.createElement('style');
  style.id = 'frame-art-styles';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
}
