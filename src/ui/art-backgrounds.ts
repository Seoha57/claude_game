// 전투 배경 — 챕터마다 한 장면. 전투 위쪽(.combat-top)에 챕터 그라데이션 위로 깔린다.
//
// 2026-12-01에 그렸다. 예전엔 챕터마다 색만 다른 그라데이션이었다.
// 같은 장면을 폭 두 가지로 만든다: 넓은 화면용 800×320, 휴대폰용 380×320. 휴대폰은 전투 위쪽이
// 세로로 길어서 넓은 그림을 덮으면 가운데 절반만 남고 양옆의 기둥·굴뚝이 다 잘렸다. 배치만 폭에 맞춰
// 다시 하고(모양 크기는 그대로) style.css가 600px 이하에서 휴대폰용을 고른다.
// 적 이름·HP·행동 예고가 위에 올라가므로 어둡고 채도를 낮게, 적이 서는 가운데 위쪽은 비워 둔다.
const H = 320;
const S = (w: number, parts: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}">${parts.join('')}</svg>`;
const p = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`;
const c = (x: number, y: number, r: number, f: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const r = (x: number, y: number, w: number, h: number, f: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
const e = (x: number, y: number, rx: number, ry: number, f: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const l = (d: string, s: string, w: number) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;
const n1 = (v: number) => Math.round(v * 10) / 10;

/** 800 폭 기준 꺾은선을 w 폭에 맞춰 늘이거나 줄인다 (산·지붕·땅의 윤곽) */
const ridge = (w: number, pts: [number, number][], fill: string) =>
  p(`M${pts.map(([x, y]) => `${n1((x * w) / 800)} ${y}`).join(' L')} L${w} ${H} L0 ${H}Z`, fill);

/** 고정 난수 — 재·별 위치가 그릴 때마다 같게 */
function dots(n: number, seed: number, x0: number, x1: number, y0: number, y1: number, rMax: number, f: string): string {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let out = '';
  for (let i = 0; i < n; i++) out += c(Math.round(x0 + rnd() * (x1 - x0)), Math.round(y0 + rnd() * (y1 - y0)), n1(0.6 + rnd() * rMax), f);
  return out;
}

/** 돌기둥 (꼭대기가 부서질 수 있다) */
function pillar(x: number, w: number, top: number, broken: boolean, f: string, shade: string): string {
  const body = broken
    ? p(`M${x} ${H} L${x} ${top + 18} L${n1(x + w * 0.3)} ${top + 6} L${n1(x + w * 0.55)} ${top + 22} L${x + w} ${top + 10} L${x + w} ${H}Z`, f)
    : r(x - 6, top, w + 12, 10, f) + r(x, top + 10, w, H - top, f);
  return body + l(`M${n1(x + w * 0.35)} ${top + 26} L${n1(x + w * 0.35)} ${H} M${n1(x + w * 0.7)} ${top + 26} L${n1(x + w * 0.7)} ${H}`, shade, 2);
}

/** 톱니 */
function gear(cx: number, cy: number, R: number, teeth: number, tooth: number, f: string, hole: string, rot = 0): string {
  let out = c(cx, cy, R, f) + c(cx, cy, R * 0.37, hole);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2 + rot;
    const x = cx + Math.cos(a) * (R + tooth * 0.4), y = cy + Math.sin(a) * (R + tooth * 0.4);
    out += `<rect x="${n1(x - tooth / 2)}" y="${n1(y - tooth / 2)}" width="${tooth}" height="${tooth}" fill="${f}" transform="rotate(${n1((a * 180) / Math.PI)} ${n1(x)} ${n1(y)})"/>`;
  }
  return out;
}

// ── 챕터별 장면 (w = 그림 폭) ──

/** 1 잿빛 사원 — 무너진 돌기둥과 아치, 돌계단, 흩날리는 재 */
function temple(w: number): string {
  const m = w / 2, wide = w >= 600;
  return S(w, [
    ridge(w, [[0, 210], [80, 150], [160, 190], [240, 130], [330, 180], [400, 150], [470, 185], [560, 125], [650, 180], [730, 140], [800, 190]], '#1e281e'),
    p(`M${m - 100} ${H} L${m - 100} 170 Q${m} 70 ${m + 100} 170 L${m + 100} ${H} L${m + 70} ${H} L${m + 70} 180 Q${m} 112 ${m - 70} 180 L${m - 70} ${H}Z`, '#223022'),
    pillar(wide ? 40 : 8, 44, 90, false, '#2a382a', '#1e281e'),
    pillar(w - (wide ? 84 : 52), 44, 84, false, '#2a382a', '#1e281e'),
    wide ? pillar(150, 40, 130, true, '#263226', '#1e281e') + pillar(610, 40, 120, true, '#263226', '#1e281e') : '',
    p(`M${m - 190} 300 L${m - 110} 286 L${m - 106} 304 L${m - 186} 318Z`, '#2a362a'), e(m - 188, 309, 8, 9, '#324032'),
    r(0, 296, w, 24, '#1c241c'), r(w * 0.1, 288, w * 0.8, 10, '#212b21'), r(w * 0.2, 280, w * 0.6, 10, '#252f25'),
    l(`M${wide ? 60 : 28} 92 Q${wide ? 50 : 18} 140 ${wide ? 66 : 34} 180 Q${wide ? 76 : 44} 210 ${wide ? 62 : 30} 250 M${w - (wide ? 66 : 34)} 86 Q${w - (wide ? 54 : 22)} 130 ${w - (wide ? 70 : 38)} 170`, '#3a5a3a', 3),
    dots(Math.round(w / 20), 7, 0, w, 10, 290, 1.4, '#b8c0b055'),
  ]);
}

/** 2 기계 혁명의 폐허 — 굴뚝과 연기, 공장 지붕, 반쯤 묻힌 톱니, 파이프 */
function ruins(w: number): string {
  const wide = w >= 600;
  const chL = wide ? 90 : 22, chR = w - (wide ? 120 : 52);
  return S(w, [
    r(chL, 70, 34, 250, '#1e2236'), r(chL - 6, 62, 46, 14, '#242a40'),
    r(chR, 90, 30, 230, '#1e2236'), r(chR - 6, 82, 42, 12, '#242a40'),
    e(chL + 20, 52, 34, 16, '#8890a81a'), e(chL + 46, 34, 40, 16, '#8890a812'), e(chR + 20, 70, 32, 14, '#8890a81a'), e(chR - 6, 50, 38, 15, '#8890a812'),
    ridge(w, [[0, 230], [40, 230], [40, 190], [80, 210], [80, 190], [130, 210], [130, 200], [200, 200], [200, 230], [600, 230], [600, 196], [650, 212], [650, 196], [720, 214], [760, 200], [800, 212]], '#1a1e30'),
    gear(wide ? 210 : 70, 300, 70, 12, 20, '#222840', '#1a1e30'),
    gear(w - (wide ? 210 : 64), 290, 44, 10, 14, '#262c46', '#1a1e30', 0.3),
    l(`M0 268 L${chL + 30} 268 Q${chL + 50} 268 ${chL + 50} 248 L${chL + 50} 236`, '#2c3450', 12), c(chL + 50, 236, 9, '#36406a'),
    l(`M${w} 258 L${chR + 20} 258 Q${chR} 258 ${chR} 278 L${chR} ${H}`, '#2c3450', 12), c(chR + 20, 258, 9, '#36406a'),
    r(0, 304, w, 16, '#161a28'),
    dots(Math.round(w / 45), 11, w * 0.32, w * 0.7, 296, 312, 2, '#3a4466'),
    dots(Math.round(w / 55), 5, w * 0.08, w * 0.95, 40, 220, 1.2, '#ffb06044'),
  ]);
}

/** 3 심연의 균열 — 보랏빛으로 갈라진 땅, 떠 있는 바위, 아래에서 올라오는 빛 */
function abyss(w: number): string {
  const m = w / 2, wide = w >= 600;
  return S(w, [
    e(m, H, w * 0.48, 120, '#b040e014'),
    p(`M0 140 L${wide ? 60 : 30} 120 L${wide ? 90 : 50} 160 L${wide ? 140 : 70} 130 L${wide ? 180 : 90} 175 L${wide ? 180 : 90} ${H} L0 ${H}Z`, '#20162a'),
    p(`M${w} 130 L${w - (wide ? 60 : 30)} 116 L${w - (wide ? 100 : 50)} 158 L${w - (wide ? 150 : 74)} 136 L${w - (wide ? 180 : 92)} 180 L${w - (wide ? 180 : 92)} ${H} L${w} ${H}Z`, '#20162a'),
    p(`M${wide ? 70 : 16} 70 L${wide ? 140 : 86} 64 L${wide ? 150 : 96} 82 L${wide ? 128 : 74} 106 L${wide ? 104 : 50} 128 L${wide ? 90 : 36} 104 L${wide ? 66 : 12} 86Z`, '#2a1e36'),
    p(`M${w - (wide ? 150 : 100)} 50 L${w - (wide ? 80 : 30)} 46 L${w - (wide ? 64 : 14)} 64 L${w - (wide ? 88 : 38)} 86 L${w - (wide ? 110 : 60)} 104 L${w - (wide ? 124 : 74)} 80 L${w - (wide ? 152 : 102)} 64Z`, '#2a1e36'),
    wide ? p('M250 40 L282 38 L288 48 L270 60 L256 52Z', '#261a32') + p('M540 30 L568 28 L574 38 L558 50 L544 42Z', '#261a32') : '',
    ridge(w, [[0, 250], [180, 240], [260, 262], [340, 248], [400, 266], [470, 246], [560, 262], [640, 242], [800, 254]], '#1a1222'),
    p(`M${m - 100} ${H} L${m - 70} 290 L${m - 80} 276 L${m - 48} 262 L${m - 28} 270 L${m} 250 L${m + 28} 268 L${m + 52} 262 L${m + 80} 276 L${m + 70} 292 L${m + 100} ${H}Z`, '#3a1a50'),
    l(`M${m - 70} 290 L${m - 48} 262 L${m - 28} 270 L${m} 250 L${m + 28} 268 L${m + 52} 262 L${m + 70} 292`, '#c060ff88', 3),
    l(`M${m - 200} 262 L${m - 160} 286 L${m - 168} 300 M${m + 200} 254 L${m + 170} 280 L${m + 184} 300`, '#9040d066', 2),
    dots(Math.round(w / 30), 3, m - 100, m + 100, 120, 260, 1.6, '#d080ff55'),
    dots(Math.round(w / 40), 9, 0, w, 20, 220, 1, '#a070d033'),
  ]);
}

/** 4 차원의 문 너머 — 별과 성운, 떠 있는 섬, 멀리 열린 문, 부서진 다리 */
function beyond(w: number): string {
  const m = w / 2, wide = w >= 600;
  const isl = (x: number, y: number, s: number) =>
    p(`M${x} ${y} L${x + 150 * s} ${y - 10} L${x + 136 * s} ${y + 12} L${x + 110 * s} ${y + 34} L${x + 78 * s} ${y + 52} L${x + 52 * s} ${y + 30} L${x + 20 * s} ${y + 18}Z`, '#2a1a22') + r(x, y - 8, 150 * s, 8, '#3a2430');
  return S(w, [
    // 성운 — 그림 위쪽 가장자리에 닿으면 휴대폰에서 잘린 자국이 보여서 안쪽에 둔다
    e(w * 0.2, 120, w * 0.22, 46, '#c0406018'), e(w * 0.78, 110, w * 0.24, 50, '#6040c018'), e(m + 20, 150, w * 0.2, 36, '#e0806010'),
    dots(Math.round(w / 11), 17, 0, w, 0, 230, 1.3, '#ffffff66'),
    dots(Math.round(w / 80), 23, 0, w, 0, 200, 2, '#ffe0c088'),
    p(`M${m - 30} 120 L${m - 30} 60 Q${m} 30 ${m + 30} 60 L${m + 30} 120Z`, '#3a1a2a'), p(`M${m - 20} 120 L${m - 20} 64 Q${m} 44 ${m + 20} 64 L${m + 20} 120Z`, '#e0605022'),
    isl(wide ? 40 : -20, 210, wide ? 1 : 0.8), isl(w - (wide ? 190 : 100), 190, wide ? 1.07 : 0.8),
    wide ? isl(240, 150, 0.4) + isl(500, 136, 0.4) : '',
    r(wide ? 80 : 20, 170, 10, 34, '#3a2430'), r(w - (wide ? 100 : 60), 150, 10, 36, '#3a2430'),
    p(`M0 290 L${m - 70} 280 L${m - 60} 300 L${m - 100} ${H} L0 ${H}Z`, '#22141c'), p(`M${w} 286 L${m + 70} 280 L${m + 60} 302 L${m + 100} ${H} L${w} ${H}Z`, '#22141c'),
    p(`M${m - 50} 296 L${m + 50} 294 L${m + 46} ${H} L${m - 46} ${H}Z`, '#1c1018'),
  ]);
}

/** 2 녹슨 제련소 — 쇳물이 흐르는 용광로와 매달린 도가니 (2챕터 갈림길) */
function foundry(w: number): string {
  const m = w / 2, wide = w >= 600;
  const oL = wide ? 60 : -6, oR = w - (wide ? 170 : 84);
  const furnace = (x: number, s: number) =>
    p(`M${x} ${H} L${x} ${n1(200)} Q${x} 130 ${n1(x + 55 * s)} 130 Q${n1(x + 110 * s)} 130 ${n1(x + 110 * s)} 200 L${n1(x + 110 * s)} ${H}Z`, '#2c1e1c')
    + r(x + 34 * s, 60, 42 * s, 76, '#261a19') + r(x + 28 * s, 54, 54 * s, 10, '#32221f')
    + p(`M${n1(x + 28 * s)} 286 L${n1(x + 28 * s)} 226 Q${n1(x + 28 * s)} 196 ${n1(x + 55 * s)} 196 Q${n1(x + 82 * s)} 196 ${n1(x + 82 * s)} 226 L${n1(x + 82 * s)} 286Z`, '#120a09')
    + e(x + 55 * s, 274, 24 * s, 18, '#c0501844') + e(x + 55 * s, 280, 15 * s, 10, '#ff9a4055');
  return S(w, [
    ridge(w, [[0, 170], [120, 170], [120, 150], [260, 150], [260, 176], [540, 176], [540, 150], [680, 150], [680, 170], [800, 170]], '#1e1516'),
    r(0, 26, w, 8, '#2a1d1c'), l(`M${m - 96} 34 L${m - 96} 74 M${m + 100} 34 L${m + 100} 60`, '#3a2a28', 4),
    p(`M${m - 118} 74 L${m - 74} 74 L${m - 80} 104 L${m - 112} 104Z`, '#30221f'), e(m - 96, 75, 21, 4, '#d0602055'),
    furnace(oL, wide ? 1 : 0.82), furnace(oR, wide ? 1.05 : 0.82),
    gear(wide ? 250 : m - 40, 316, 40, 10, 13, '#2a1e1d', '#1a1213'), gear(w - (wide ? 250 : 130), 320, 30, 9, 11, '#2e201f', '#1a1213', 0.2),
    r(0, 304, w, 16, '#170f10'), p(`M${m - 150} 304 L${m + 150} 304 L${m + 130} 311 L${m - 130} 311Z`, '#b0481c55'), p(`M${m - 110} 305 L${m + 110} 305 L${m + 96} 308 L${m - 96} 308Z`, '#ffa04055'),
    dots(Math.round(w / 26), 7, w * 0.05, w * 0.95, 60, 290, 1.4, '#ff9a4044'),
  ]);
}

/** 2 잠긴 기록고 — 끝없이 높은 책장과 아치 창, 떨어지는 책장 (2챕터 갈림길) */
function archive(w: number): string {
  const m = w / 2, wide = w >= 600;
  const shelf = (x: number, sw: number) => {
    let out = r(x, 30, sw, 290, '#1f1c2c');
    let s = Math.abs(Math.round(x)) + 7; // 휴대폰용은 책장이 화면 밖(음수)에서 시작한다
    for (let y = 44; y < 300; y += 44) {
      out += r(x + 6, y, sw - 12, 36, '#12101a');
      for (let bx = x + 9; bx < x + sw - 14; bx += 9) {
        s = (s * 16807 + 11) % 2147483647;
        if (s % 6 === 0) continue;
        const h = 20 + (s % 13);
        out += r(n1(bx), y + 36 - h, 7, h, ['#2a2a44', '#33283c', '#26343c', '#3a2c30', '#2c3040'][s % 5]);
      }
    }
    return out;
  };
  const candle = (x: number, y: number) => r(x - 3, y, 6, 18, '#5a5468') + e(x, y - 6, 3, 6, '#ffc87088') + c(x, y - 4, 18, '#ffb85014');
  return S(w, [
    p(`M${m - 74} ${H} L${m - 74} 120 Q${m} 24 ${m + 74} 120 L${m + 74} ${H}Z`, '#1c2036'), p(`M${m - 58} 290 L${m - 58} 128 Q${m} 52 ${m + 58} 128 L${m + 58} 290Z`, '#262c4a'),
    l(`M${m} 90 L${m} 290 M${m - 58} 170 L${m + 58} 170 M${m - 58} 230 L${m + 58} 230`, '#1c2036', 5), p(`M${m - 40} 290 L${m + 40} 290 L${m + 110} ${H} L${m - 110} ${H}Z`, '#5a70b016'),
    shelf(wide ? 20 : -26, wide ? 130 : 88), shelf(w - (wide ? 150 : 62), wide ? 130 : 88),
    wide ? shelf(170, 96) + shelf(w - 266, 96) : '',
    l(`M0 70 Q${m * 0.5} 130 ${m - 70} 96 M${w} 70 Q${w - m * 0.5} 130 ${m + 70} 96`, '#3c405a', 4),
    r(0, 304, w, 16, '#15131e'), candle(wide ? 160 : 74, 286), candle(w - (wide ? 160 : 76), 286),
    ...[[0.36, 120, 12], [0.63, 92, -14], [0.58, 214, 20], [0.41, 246, -8]].map(([fx, y, a]) => `<rect x="${n1(w * fx)}" y="${y}" width="11" height="14" fill="#8a86a044" transform="rotate(${a} ${n1(w * fx)} ${y})"/>`),
    dots(Math.round(w / 40), 13, w * 0.25, w * 0.75, 70, 290, 1.1, '#c8d0ff33'),
  ]);
}

const REGION_SCENES = { foundry, archive };
const SCENES: Record<number, (w: number) => string> = { 1: temple, 2: ruins, 3: abyss, 4: beyond };

/** 넓은 화면용 (800×320) */
export const COMBAT_BG: Record<number, string> = Object.fromEntries(Object.entries(SCENES).map(([k, f]) => [k, f(800)]));
/** 휴대폰용 (380×320) — 같은 장면을 좁은 폭에 맞춰 다시 배치 */
export const COMBAT_BG_NARROW: Record<number, string> = Object.fromEntries(Object.entries(SCENES).map(([k, f]) => [k, f(380)]));

/** 2챕터 갈림길의 지역 배경 (run/regions.ts) */
export const REGION_BG = { foundry: REGION_SCENES.foundry(800), archive: REGION_SCENES.archive(800) };
export const REGION_BG_NARROW = { foundry: REGION_SCENES.foundry(380), archive: REGION_SCENES.archive(380) };
