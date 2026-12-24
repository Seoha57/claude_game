// 적 아트 데이터 — 무거워서 첫 화면 뒤에 따로 받는다(art-heavy.ts). 쓰는 쪽은 art-enemies.ts의 ENEMY_SVG를 본다.
import { C, p, ci, rc, el, st, F } from '../art-shapes';

// ── 그리기 도우미 ──
// 좌표 계산만 하고, 그리는 건 art-shapes의 p/ci/rc/el/st. 프레임마다 조금씩 다른 모양을 만드느라 함수로 뺐다.

// 공용 + 1장 적
// ── 작은 도우미 (좌표 계산만 한다. 그리는 건 p/ci/rc/el/st) ──
const n1 = (v: number) => +v.toFixed(1);
/** 원 둘레 선(채우기 없이 st로 그린다) */
const ring = (cx: number, cy: number, r: number) =>
  `M${n1(cx - r)} ${cy} A${r} ${r} 0 1 0 ${n1(cx + r)} ${cy} A${r} ${r} 0 1 0 ${n1(cx - r)} ${cy}`;
/** 위로 솟는 불꽃 하나. (x,y)=밑동, tx=끝 x, h=높이, w=반폭 */
const flame = (x: number, y: number, tx: number, h: number, w: number, f: string) =>
  p(`M${n1(x - w)} ${n1(y)} Q${n1(x - w * 1.1)} ${n1(y - h * 0.5)} ${n1(tx)} ${n1(y - h)} Q${n1(x + w * 1.1)} ${n1(y - h * 0.5)} ${n1(x + w)} ${n1(y)} Q${n1(x)} ${n1(y + w * 0.9)} ${n1(x - w)} ${n1(y)}Z`, f);
/** 각도(도) 방향으로 튀어나온 칼날. (x,y)=밑동 */
const blade = (x: number, y: number, deg: number, len: number, w: number, f: string, edge: string) => {
  const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
  const tx = x + dx * len, ty = y + dy * len, nx = -dy * w, ny = dx * w;
  return p(`M${n1(x + nx)} ${n1(y + ny)} L${n1(tx)} ${n1(ty)} L${n1(x - nx)} ${n1(y - ny)}Z`, f)
    + p(`M${n1(x + nx)} ${n1(y + ny)} L${n1(tx)} ${n1(ty)} L${n1(x)} ${n1(y)}Z`, edge);
};

// 바위턱 유충 프레임: 아가리 높이(ry), 턱집게가 오므라드는 정도(dx)
const jawMouth = (ry: number, dx: number) => {
  const cx = 24, cy = 30, rx = 8.5;
  const edge = (x: number, s: number) => cy + s * ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
  const tl = Math.min(3, ry * 0.75);
  return [
    // mandibles
    p(`M${13 + dx} 28 Q${4 + dx} 32 ${8 + dx} 43 Q${11 + dx} 36 ${16 + dx} 33Z`, '#eadcc4'),
    p(`M${35 - dx} 28 Q${44 - dx} 32 ${40 - dx} 43 Q${37 - dx} 36 ${32 - dx} 33Z`, '#eadcc4'),
    p(`M${8 + dx} 43 Q${7 + dx} 36 ${12 + dx} 31 Q${9 + dx} 36 ${10 + dx} 41Z`, '#b8a488'),
    p(`M${40 - dx} 43 Q${41 - dx} 36 ${36 - dx} 31 Q${39 - dx} 36 ${38 - dx} 41Z`, '#b8a488'),
    // maw
    el(cx, cy, rx + 1.2, ry + 1.2, '#7a3a44'),
    el(cx, cy, rx, ry, '#2a0810'),
    el(cx, cy + ry * 0.35, rx * 0.55, ry * 0.4, '#6a1a26'),
    ...[17.5, 21, 24, 27, 30.5].map((x) => { const y = edge(x, -1); return p(`M${n1(x - 1.3)} ${n1(y - 0.4)} L${n1(x + 1.3)} ${n1(y - 0.4)} L${n1(x)} ${n1(y + tl)}Z`, '#f4ecd8'); }),
    ...[19, 22.5, 25.5, 29].map((x) => { const y = edge(x, 1); return p(`M${n1(x - 1.2)} ${n1(y + 0.4)} L${n1(x + 1.2)} ${n1(y + 0.4)} L${n1(x)} ${n1(y - tl)}Z`, '#f4ecd8'); }),
  ];
};

// 검은 신도 촛불(보라 의식불)
const cultFlame = (tx: number, h: number) => [
  ci(10, 6, 5, '#d060ff22'),
  flame(10, 10, tx, h, 2.2, '#c050f0'),
  flame(10, 10, (tx + 10) / 2, h * 0.6, 1.2, '#ffd8ff'),
];

// 포자등 괴수 포자: 프레임마다 위로 떠오른다
const spores = (k: number) => {
  const base: [number, number][] = [[10, 10], [22, 4], [44, 5], [55, 12], [33, 2], [6, 20], [59, 22]];
  return base.map(([x, y], i) => {
    const t = (k + i) % 4;
    return ci(x + (i % 2 ? 1 : -1) * t * 0.6, y + 4 - t * 2, 1.3 - t * 0.2, t === 3 ? '#d8f07a66' : '#d8f07acc');
  });
};

// 유랑 검사 목도리 꼬리
const scarf = (w: number) => [
  p(`M25 30 Q16 ${29 + w} 7 ${25 + w * 2} Q11 ${30 + w} 6 ${33 - w} Q15 ${35} 26 33Z`, '#b82a32'),
  p(`M25 32 Q17 ${36 - w} 10 ${40 - w * 1.5} Q15 ${39} 14 ${43 + w} Q21 ${38} 27 34Z`, '#8a1a22'),
];

// 고블린 광전사 도끼 (side -1 = 왼쪽)
const gAxe = (hx: number, hy: number, side: number) => {
  const tx = hx + side * 2, ty = hy - 15, s = side;
  return [
    st(`M${hx - s * 0.6} ${hy + 4} L${tx} ${ty - 2}`, '#5a3418', 2.4),
    p(`M${tx} ${ty - 1.5} L${tx + s * 6} ${ty - 6} Q${tx + s * 11} ${ty + 1} ${tx + s * 6} ${ty + 9} L${tx} ${ty + 4}Z`, '#8a949e'),
    p(`M${tx} ${ty + 1} L${tx + s * 5} ${ty - 2} Q${tx + s * 8} ${ty + 2} ${tx + s * 5} ${ty + 6} L${tx} ${ty + 3}Z`, '#6a747e'),
    st(`M${tx + s * 6} ${ty - 6} Q${tx + s * 11} ${ty + 1} ${tx + s * 6} ${ty + 9}`, '#e4eaf0', 1),
    ci(tx + s * 8.5, ty + 4, 1, '#a81c1c'),
    ci(hx, hy, 3, '#7a9a36'), ci(hx - s * 0.8, hy - 0.8, 1.2, '#9aba50'),
  ];
};

// 독거미 다리
const spiderLegs = (lift: number) => {
  const L: string[][] = [
    [`M26 35 L15 ${20 - lift} L10 ${11 - lift}`],
    ['M25 38 L10 29 L3 36'],
    ['M25 41 L10 42 L5 52'],
    ['M27 44 L17 52 L14 61'],
  ].map((x) => x);
  const out: string[] = [];
  for (const [d] of L) {
    const m = d.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_s, x, y) => `${64 - +x} ${y}`);
    out.push(st(d, '#3a2c4c', 3.4), st(d, '#6a5888', 1.2), st(m, '#3a2c4c', 3.4), st(m, '#6a5888', 1.2));
  }
  return out;
};

// 광폭 임프 팔과 발톱
const fArm = (side: number, hx: number, hy: number) => {
  const sx = side < 0 ? 24 : 40;
  return [
    st(`M${sx} 41 Q${sx + side * 9} 40 ${hx} ${hy}`, '#b8541a', 4.5),
    st(`M${sx} 41 Q${sx + side * 9} 40 ${hx} ${hy}`, '#e8782a', 3),
    ci(hx, hy, 3, '#e8782a'),
    p(`M${hx - 2.6} ${hy - 1} L${hx - 3.6} ${hy - 6} L${hx - 1} ${hy - 2}Z`, '#fff0d0'),
    p(`M${hx - 0.8} ${hy - 2} L${hx} ${hy - 7.5} L${hx + 0.8} ${hy - 2}Z`, '#fff0d0'),
    p(`M${hx + 1} ${hy - 2} L${hx + 3.6} ${hy - 6} L${hx + 2.6} ${hy - 1}Z`, '#fff0d0'),
  ];
};

// 임프 두목 콧김
const snort = (k: number) => {
  const t = [1, 2, 3, 0][k];
  if (!t) return [];
  const a = ['', 'cc', '99', '66'][t];
  return [ci(28.5 - t * 2.6, 25.6 + t * 0.4, 0.8 + t * 0.6, `#f0e6e6${a}`), ci(35.5 + t * 2.6, 25.6 + t * 0.4, 0.8 + t * 0.6, `#f0e6e6${a}`)];
};

// 감시 석상 떠 있는 돌주먹
const stoneFist = (side: number, dy: number) => {
  const m = (x: number) => (side < 0 ? x : 64 - x);
  return [
    el(m(10), 50 + dy * 0.3, 5 - dy * 0.3, 1.5, '#ff5a2a33'),
    p(`M${m(4)} ${32 + dy} L${m(11)} ${27 + dy} L${m(17)} ${31 + dy} L${m(16)} ${42 + dy} L${m(6)} ${43 + dy}Z`, '#b8a07a'),
    p(`M${m(11)} ${27 + dy} L${m(17)} ${31 + dy} L${m(16)} ${42 + dy} L${m(12)} ${42 + dy}Z`, '#9a8260'),
    p(`M${m(4)} ${32 + dy} L${m(11)} ${27 + dy} L${m(12)} ${30 + dy} L${m(6)} ${34 + dy}Z`, '#d4c09a'),
    st(`M${m(6)} ${37 + dy} L${m(15)} ${37 + dy} M${m(9)} ${37 + dy} L${m(9)} ${42 + dy}`, '#7a6448', 0.9),
    ci(m(10.5), 33 + dy, 1, '#ff6a3a'),
  ];
};

// 여섯 촛불 망령 영혼불 여섯 개
const HEX = Array.from({ length: 6 }, (_, i) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return [32 + Math.cos(a) * 22, 33 + Math.sin(a) * 22] as [number, number];
});
const hexFlames = (k: number) => HEX.flatMap(([x, y], i) => {
  const v = (k + i) % 3;
  const tx = x + [-1.2, 0.4, 1.4][v], h = [11, 9.5, 12][v];
  return [
    ci(x, y, 6, '#4a8aff22'),
    flame(x, y + 3, tx, h, 4, '#3a6af0'),
    flame(x, y + 3, (tx + x) / 2, h * 0.72, 2.8, '#8ac0ff'),
    flame(x, y + 3, x, h * 0.4, 1.6, '#e8f4ff'),
    ci(x - 1, y + 1, 0.55, '#1a2a6a'), ci(x + 1, y + 1, 0.55, '#1a2a6a'),
  ];
});

// 푸른 포획꾼 사슬 + 족쇄
const chain = (x1: number, y1: number) => {
  const x0 = 46, y0 = 40, cx = (x0 + x1) / 2 + 2, cy = Math.max(y0, y1) + 6;
  const out: string[] = [];
  for (let i = 1; i <= 6; i++) {
    const t = i / 7, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    out.push(i % 2 ? el(n1(x), n1(y), 1.6, 1.1, '#a8b0ba') : el(n1(x), n1(y), 1.1, 1.6, '#7a828c'));
  }
  out.push(st(`M${x1 - 3.5} ${y1 + 2} A4 4 0 1 1 ${x1 + 3.5} ${y1 + 2}`, '#5a626c', 2.6));
  out.push(st(`M${x1 - 3.5} ${y1 + 2} A4 4 0 1 1 ${x1 + 3.5} ${y1 + 2}`, '#c0c8d0', 1));
  out.push(ci(x1 - 3.5, y1 + 2.5, 1.3, '#5a626c'), ci(x1 + 3.5, y1 + 2.5, 1.3, '#5a626c'));
  return out;
};

// 방패 임프 머리(방패 뒤에서 빼꼼)
const peek = (dy: number, px: number, blink: boolean) => {
  const y = 19 + dy;
  return [
    p(`M33 ${y - 1} L16 ${y - 9} L22 ${y - 6} L19 ${y - 4} L32 ${y + 3}Z`, '#8a7aaa'),
    p(`M47 ${y - 1} L62 ${y - 10} L57 ${y - 6} L60 ${y - 4} L48 ${y + 3}Z`, '#8a7aaa'),
    p(`M31 ${y - 1} L21 ${y - 6} L30 ${y + 1}Z`, '#e0a0b8'), p(`M49 ${y - 1} L58 ${y - 7} L50 ${y + 1}Z`, '#e0a0b8'),
    el(40, y, 9.5, 8.5, '#9a8ab8'),
    el(38, y - 3.5, 5, 3, '#b0a2cc'),
    ...(blink
      ? [st(`M33 ${y + 0.5} Q36 ${y + 2} 39 ${y + 0.5}`, '#3a2a4a', 1.4), st(`M41 ${y + 0.5} Q44 ${y + 2} 47 ${y + 0.5}`, '#3a2a4a', 1.4)]
      : [ci(36, y, 3.6, '#fff2a0'), ci(44, y, 3.6, '#fff2a0'), ci(36 + px, y + 0.3, 1.5, '#1a1020'), ci(44 + px, y + 0.3, 1.5, '#1a1020'),
        ci(36 + px - 0.6, y - 0.4, 0.5, '#ffffff'), ci(44 + px - 0.6, y - 0.4, 0.5, '#ffffff')]),
    p(`M32 ${y - 5} L38 ${y - 4} L38 ${y - 3} L32 ${y - 3.6}Z`, '#5a4a70'), p(`M48 ${y - 5} L42 ${y - 4} L42 ${y - 3} L48 ${y - 3.6}Z`, '#5a4a70'),
  ];
};

// 방패 판자: 원 안쪽만 세로 띠로 채운다
const plank = (cx: number, cy: number, r: number, x0: number, x1: number, f: string) => {
  const pts: string[] = [];
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) pts.push(`${n1(x)} ${n1(cy - Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)))}`);
  for (let x = x1; x >= x0 - 0.01; x -= (x1 - x0) / 4) pts.push(`${n1(x)} ${n1(cy + Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)))}`);
  return p(`M${pts.join(' L')}Z`, f);
};

// 채찍 감독관 채찍 꼬리와 독 방울
const scourge = (w: number, k: number) => {
  const ends: [number, number][] = [[61, 30 + w], [60, 40 + w * 1.4], [53, 48 + w]];
  return ends.flatMap(([x, y], i) => {
    const d = `M54 22 Q${58 + w} ${22 + i * 4} ${x} ${y}`;
    const drop = (k + i) % 4;
    return [
      st(d, '#2a180e', 2.2), st(d, '#9a6a3a', 1.2),
      p(`M${x - 1.6} ${y - 1} L${x} ${y + 3} L${x + 1.6} ${y - 1} L${x} ${y - 2.4}Z`, '#6ad030'),
      ...(drop < 3 ? [el(x, y + 4.5 + drop * 2.2, 0.8, 1 + drop * 0.2, drop === 2 ? '#8af04a99' : '#8af04a')] : []),
    ];
  });
};
// 모래시계(모래가 프레임마다 내려간다)
const hourglass = (k: number) => {
  const top = [3, 2.2, 1.4, 0.7][k], bot = [1, 1.7, 2.4, 3][k];
  return [
    p(`M8.6 ${40 + (3.6 - top)} L15.4 ${40 + (3.6 - top)} L12.6 43.6 L11.4 43.6Z`, '#e8c060'),
    p(`M11.6 ${48 - bot} L12.4 ${48 - bot} L15.4 48 L8.6 48Z`, '#e8c060'),
    st('M12 43.6 L12 47.6', '#e8c060aa', 0.6),
  ];
};

// 칼날 마도서 단검 (len이 프레임마다 들락날락)
const STABS: [number, number, number][] = [[22, 9.5, -105], [37, 8.6, -72], [50, 22, -12], [51, 40, 18], [12, 26, 195], [13, 45, 160], [36, 55.4, 95]];
const stabs = (k: number) => STABS.flatMap(([x, y, a], i) => {
  const len = [9, 11, 7][(k + i) % 3];
  return [el(x, y, 1.8, 1.8, '#0a1410'), blade(x, y, a, len, 1.9, '#9aa4b0', '#dfe6ee')];
});

// 2·3장 적
// ring()은 위 공용 도우미를 쓴다.
// 원호 경로. 각도는 도, 0 = 오른쪽, 시계 방향.
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const rad = (a: number) => (a * Math.PI) / 180;
  const x0 = (cx + Math.cos(rad(a0)) * r).toFixed(1), y0 = (cy + Math.sin(rad(a0)) * r).toFixed(1);
  const x1 = (cx + Math.cos(rad(a1)) * r).toFixed(1), y1 = (cy + Math.sin(rad(a1)) * r).toFixed(1);
  return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};
// 점 목록으로 다각형
const poly = (pts: number[][], f: string) => p('M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L') + 'Z', f);
// 기울어진 사각형(카드·부적 조각)
const tilted = (cx: number, cy: number, w: number, h: number, deg: number, f: string) => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  return poly(pts, f);
};
const mirrorX = (pts: number[][]) => pts.map(([x, y]) => [64 - x, y]);
const shrink = (pts: number[][], cx: number, cy: number, s: number) => pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);

// 마룡 새끼 날개 — dy만큼 끝이 내려간다
const dragonWing = (dy: number) => [
  [24, 34], [8, 6 + dy], [11, 15 + dy * 0.75], [3, 17 + dy * 0.6], [9, 24 + dy * 0.45], [3, 30 + dy * 0.3], [12, 33 + dy * 0.15], [22, 42],
];
const dragonWings = (dy: number) => {
  const L = dragonWing(dy), R = mirrorX(L);
  const bone = '#5e0e18', mem = '#c8443a', memD = '#a0302e';
  return [
    poly(L, bone), poly(R, bone),
    poly(shrink(L, 22, 40, 0.86), mem), poly(shrink(R, 42, 40, 0.86), mem),
    poly(shrink(L, 22, 40, 0.5), memD), poly(shrink(R, 42, 40, 0.5), memD),
    st(`M23 37 L${L[1][0] + 1} ${L[1][1] + 1.5} M23 38 L${L[3][0] + 1.5} ${L[3][1] + 0.5} M23 39 L${L[5][0] + 1.5} ${L[5][1]}`, bone, 1.1),
    st(`M41 37 L${R[1][0] - 1} ${R[1][1] + 1.5} M41 38 L${R[3][0] - 1.5} ${R[3][1] + 0.5} M41 39 L${R[5][0] - 1.5} ${R[5][1]}`, bone, 1.1),
  ];
};

// 불꽃령 불꽃 — 끝 다섯 개를 프레임마다 흔든다
const wispFlame = (o: string, m: string, i: string) => [
  p(`M32 60 Q11 58 12 42 Q12 32 17 27 ${o} Q53 34 52 44 Q51 58 32 60Z`, '#ff5418'),
  p(`M32 58 Q16 56 17 45 Q17 37 21 33 ${m} Q48 38 47 46 Q47 56 32 58Z`, '#ff9a2a'),
  p(`M32 56 Q21 54 21 47 Q22 41 25 38 ${i} Q43 41 43 47 Q43 54 32 56Z`, '#ffd84a'),
];

// 차원 술사 균열 고리 — 조각 여섯 개가 돈다
const riftRing = (k: number) =>
  Array.from({ length: 6 }, (_, i) => st(arc(32, 27, 23, i * 60 + k * 15, i * 60 + k * 15 + 36), i % 2 ? '#d050e0' : '#5af0ff', 2)).join('');
const riftCards = (k: number) => {
  const out: string[] = [];
  [[200, 26], [20, 27]].forEach(([a0, r0]) => {
    const a = ((a0 + k * 22) * Math.PI) / 180, r = r0 - k * 2.2;
    const x = 32 + Math.cos(a) * r, y = 27 + Math.sin(a) * r * 0.95;
    out.push(tilted(x, y, 5, 7, a0 + k * 40, '#e8dcc0'), tilted(x, y, 3.4, 5.4, a0 + k * 40, '#a030a0'));
  });
  return out;
};

// 공허의 메아리 파문
const ripples = (r: number, a: string) => [
  st(arc(32, 28, r, 140, 220), '#c8b8ff' + a, 1.4), st(arc(32, 28, r, -40, 40), '#c8b8ff' + a, 1.4),
];

// 거울 기사 방패 위 빛줄기 — 원(17,40,r11) 안에서 대각선으로 t만큼 옮긴다
const sheen = (t: number) => {
  const cx = 17 + t * 0.707, cy = 40 + t * 0.707, L = Math.sqrt(Math.max(0, 110 - t * t)) - 1.4;
  const dx = L * 0.707, dy = -L * 0.707;
  const t2 = t + 3.2, cx2 = 17 + t2 * 0.707, cy2 = 40 + t2 * 0.707, L2 = Math.sqrt(Math.max(0, 110 - t2 * t2)) - 2.4;
  return [
    st(`M${(cx - dx).toFixed(1)} ${(cy - dy).toFixed(1)} L${(cx + dx).toFixed(1)} ${(cy + dy).toFixed(1)}`, '#ffffffcc', 2.6),
    st(`M${(cx2 - L2 * 0.707).toFixed(1)} ${(cy2 + L2 * 0.707).toFixed(1)} L${(cx2 + L2 * 0.707).toFixed(1)} ${(cy2 - L2 * 0.707).toFixed(1)}`, '#ffffff88', 1),
  ];
};
// 흑의 도살자 사슬 갈고리 — 주먹(11,48)에서 각도 a로 늘어진다
const butcherHook = (a: number) => {
  const r = (a * Math.PI) / 180, x = 11 + Math.sin(r) * 10, y = 48 + Math.cos(r) * 10;
  return [
    st(`M11 48 L${x.toFixed(1)} ${y.toFixed(1)}`, '#6a6a72', 1.4),
    ...[0.3, 0.6].map(k => ci(11 + Math.sin(r) * 10 * k, 48 + Math.cos(r) * 10 * k, 0.9, '#8a8a92')),
    st(`M${x.toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + 2.4).toFixed(1)} Q${(x + 0.4).toFixed(1)} ${(y + 6.6).toFixed(1)} ${(x - 3.4).toFixed(1)} ${(y + 5.6).toFixed(1)} L${(x - 3.6).toFixed(1)} ${(y + 4).toFixed(1)}`, '#b8bcc4', 1.8),
  ];
};
// 중장 기갑병 철퇴 가시
const maceSpikes = (cx: number, cy: number) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.2, b = 0.42;
    const pt = (rr: number, aa: number) => `${(cx + Math.cos(aa) * rr).toFixed(1)} ${(cy + Math.sin(aa) * rr).toFixed(1)}`;
    return p(`M${pt(5.4, a - b)} L${pt(9.4, a)} L${pt(5.4, a + b)}Z`, '#9aa0a8');
  });
// 어둠 학자 떠오르는 룬 — k단계만큼 올라가며 옅어진다
const scholarRunes = (k: number) => {
  const al = ['ff', 'dd', '99', '55'][k];
  return [
    st(`M18 ${36 - k * 4} L20 ${32 - k * 4} L22 ${36 - k * 4} M19 ${34.6 - k * 4} L21 ${34.6 - k * 4}`, '#ffc040' + al, 1),
    st(`M44 ${33 - k * 4} L44 ${29 - k * 4} M42.4 ${30.6 - k * 4} L45.6 ${30.6 - k * 4}`, '#ffc040' + al, 1),
    st(ring(13, 30 - k * 4, 1.4), '#ffc040' + al, 0.9),
    st(`M49 ${38 - k * 4} L51.6 ${35.4 - k * 4} M49 ${35.4 - k * 4} L51.6 ${38 - k * 4}`, '#ffc040' + al, 0.9),
  ];
};

// 4장 적과 새 적
// ── batch4 전용 작은 계산 도우미 (다른 배치와 이름이 겹치지 않게 b4 접두사) ──
const PI = Math.PI;
const b4n = (v: number) => +v.toFixed(1);
/** 타원 (cx,cy,rx,ry) 위 각도 a의 점 */
const b4e = (cx: number, cy: number, rx: number, ry: number, a: number) => [b4n(cx + rx * Math.cos(a)), b4n(cy + ry * Math.sin(a))];
/** 타원 호 경로 a0→a1 (화면 기준 시계 방향) */
const b4arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => {
  const [x0, y0] = b4e(cx, cy, rx, ry, a0), [x1, y1] = b4e(cx, cy, rx, ry, a1);
  return `M${x0} ${y0} A${rx} ${ry} 0 ${a1 - a0 > PI ? 1 : 0} 1 ${x1} ${y1}`;
};
const b4poly = (pts: number[][]) => 'M' + pts.map(([x, y]) => `${b4n(x)} ${b4n(y)}`).join(' L') + 'Z';
/** 경로 안의 모든 "x y" 좌표쌍을 바꾼다 */
const b4map = (d: string, f: (x: number, y: number) => number[]) =>
  d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, x, y) => f(+x, +y).map(b4n).join(' '));
const b4move = (d: string, dx: number, dy: number) => b4map(d, (x, y) => [x + dx, y + dy]);
const b4flip = (d: string) => b4map(d, (x, y) => [64 - x, 64 - y]); // 중심 둘레 180° 회전
const b4turn = (d: string, cx: number, cy: number, a: number) =>
  b4map(d, (x, y) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);

// 2026-12 추가 적(박쥐 떼·화약 고블린·늪 마녀·사슬 간수·상자 미믹·점액 군주와 새끼·저주 인형·그림자 암살자·혈월 사냥꾼)
// ── d12 접두사 도우미 (좌표 계산만 한다. 다른 배치와 이름이 겹치지 않게) ──
/** (0,0)을 밑동으로 그린 경로를 a 라디안 돌려 (hx,hy)로 옮긴다 */
const d12rot = (d: string, hx: number, hy: number, a: number) =>
  b4map(d, (x, y) => [hx + x * Math.cos(a) - y * Math.sin(a), hy + x * Math.sin(a) + y * Math.cos(a)]);
/** 네 갈래 별(불티·반짝임) */
const d12star = (cx: number, cy: number, r: number, rot: number) =>
  b4poly([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = rot + (i * PI) / 4, rr = i % 2 ? r * 0.35 : r; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; }));
/** 2차 곡선 (x0,y0)-(cx,cy)-(x1,y1) 위 t 지점 */
const d12q = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t: number) =>
  [b4n((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1), b4n((1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1)];
/** 사슬: 곡선을 따라 고리를 늘어놓는다 */
const d12chain = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, n = 14) => {
  const out = [st(`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`, '#2a2c32', 3)];
  for (let i = 1; i < n; i++) {
    const [x, y] = d12q(x0, y0, cx, cy, x1, y1, i / n);
    out.push(i % 2 ? st(ring(x, y, 1.4), '#a4a8b2', 1) : ci(x, y, 1, '#6e727c'));
  }
  return out;
};

// 박쥐 떼 한 마리의 날개. ph = 0 위 · 1 가운데 · 2 아래 · 3 가운데
const d12batWings = (cx: number, cy: number, s: number, ph: number) => {
  const [tx, ty] = [[-13, -10], [-14, -2], [-12, 6], [-14, -2]][ph];
  const ex = tx * 0.5, ey = ty * 0.6 - 2.5;
  const p1x = tx * 0.75, p1y = ty * 0.5 + 3, p2x = tx * 0.42, p2y = ty * 0.3 + 4.5;
  // 날개 막 뒷전의 오목한 물결: 조절점을 팔꿈치 쪽으로 당긴다
  const pull = (ax: number, ay: number, bx: number, by: number) => [(ax + bx) / 2 + (ex - (ax + bx) / 2) * 0.35, (ay + by) / 2 + (ey - (ay + by) / 2) * 0.35];
  const [c1x, c1y] = pull(tx, ty, p1x, p1y), [c2x, c2y] = pull(p1x, p1y, p2x, p2y), [c3x, c3y] = pull(p2x, p2y, -1.5, 3.5);
  const wing = (sx: number) => {
    const P = (x: number, y: number) => `${b4n(cx + x * s * sx)} ${b4n(cy + y * s)}`;
    return [
      p(`M${P(-1.5, -1.5)} L${P(ex, ey)} L${P(tx, ty)} Q${P(c1x, c1y)} ${P(p1x, p1y)} Q${P(c2x, c2y)} ${P(p2x, p2y)} Q${P(c3x, c3y)} ${P(-1.5, 3.5)}Z`, '#5a4c78'),
      st(`M${P(-1.5, -1.5)} L${P(ex, ey)} L${P(tx, ty)} M${P(ex, ey)} L${P(p1x, p1y)} M${P(ex, ey)} L${P(p2x, p2y)}`, '#1e1828', b4n(1.1 * s)),
    ];
  };
  return [...wing(1), ...wing(-1)];
};
// 박쥐 떼 한 마리의 몸(귀·노란 눈·송곳니)
const d12batBody = (cx: number, cy: number, s: number) => {
  const P = (x: number, y: number) => `${b4n(cx + x * s)} ${b4n(cy + y * s)}`;
  return [
    el(cx, b4n(cy + 1.6 * s), b4n(3.3 * s), b4n(4.8 * s), '#2c2438'), el(cx, b4n(cy + 2.4 * s), b4n(1.9 * s), b4n(3.2 * s), '#3e3450'),
    p(`M${P(-3.2, -3.4)} L${P(-4.2, -9)} L${P(-0.6, -5)}Z`, '#2c2438'), p(`M${P(3.2, -3.4)} L${P(4.2, -9)} L${P(0.6, -5)}Z`, '#2c2438'),
    p(`M${P(-3, -4.4)} L${P(-3.6, -7.6)} L${P(-1.6, -5.2)}Z`, '#a05a70'), p(`M${P(3, -4.4)} L${P(3.6, -7.6)} L${P(1.6, -5.2)}Z`, '#a05a70'),
    ci(cx, b4n(cy - 2.6 * s), b4n(3.6 * s), '#2c2438'),
    el(b4n(cx - 1.5 * s), b4n(cy - 3.1 * s), b4n(1.2 * s), b4n(1 * s), '#ffd23a'), el(b4n(cx + 1.5 * s), b4n(cy - 3.1 * s), b4n(1.2 * s), b4n(1 * s), '#ffd23a'),
    ci(b4n(cx - 1.4 * s), b4n(cy - 3 * s), b4n(0.45 * s), '#2a1400'), ci(b4n(cx + 1.4 * s), b4n(cy - 3 * s), b4n(0.45 * s), '#2a1400'),
    p(`M${P(-1.2, -1)} L${P(-0.7, 0.9)} L${P(-0.2, -1)}Z M${P(1.2, -1)} L${P(0.7, 0.9)} L${P(0.2, -1)}Z`, '#f4ecd8'),
  ];
};

// 점액 덩이 하나. (cx, base)=바닥 가운데, w=폭, h=높이. 점액 군주와 새끼가 같이 쓴다
const d12blob = (cx: number, base: number, w: number, h: number) => {
  const L = cx - w / 2, R = cx + w / 2;
  return `M${b4n(L)} ${b4n(base)} Q${b4n(L - w * 0.04)} ${b4n(base - h * 0.62)} ${b4n(cx - w * 0.26)} ${b4n(base - h * 0.9)} Q${b4n(cx)} ${b4n(base - h * 1.08)} ${b4n(cx + w * 0.26)} ${b4n(base - h * 0.9)} Q${b4n(R + w * 0.04)} ${b4n(base - h * 0.62)} ${b4n(R)} ${b4n(base)} Q${b4n(cx)} ${b4n(base + 2.4)} ${b4n(L)} ${b4n(base)}Z`;
};

// 저주 인형 몸(바늘 포함). dy만큼 떠오른다
const d12doll = (dy: number) => {
  const m = (d: string) => b4move(d, 0, dy);
  const Y = (y: number) => b4n(y + dy);
  const body = 'M27 26 L15 27.5 Q9 29 10.5 34.5 Q12.5 37.5 18 35.5 L24.5 34 L22.5 47 L18 55 Q16.5 60 21 60 Q24.5 60 26.5 56 L32 47.5 L37.5 56 Q39.5 60 43 60 Q47.5 60 46 55 L41.5 47 L39.5 34 L46 35.5 Q51.5 37.5 53.5 34.5 Q55 29 49 27.5 L37 26Z';
  const pin = (x0: number, y0: number, x1: number, y1: number, head: string) =>
    [st(m(`M${x0} ${y0} L${x1} ${y1}`), '#d8dce4', 0.9), ci(x0, Y(y0), 1.9, head), ci(b4n(x0 - 0.6), Y(y0 - 0.6), 0.6, '#ffffffaa')];
  return [
    p(m(body), '#b8955a'), st(m(body), '#5a3c1e', 1.3),
    p(m('M37 26 L39.5 34 L41.5 47 L46 55 Q47.5 60 43 60 Q45 58 43.5 55 L38.5 46.5 L36.5 33Z'), '#9a7840'),
    p(m('M49 27.5 Q55 29 53.5 34.5 Q52 36.5 48 35.4 Q52 33 49 27.5Z'), '#9a7840'),
    // burlap weave
    st(m('M19 31 L21 31.4 M44 30.6 L46 31 M26 39 L28 39.4 M35 43 L37 43.4 M24 52 L25.6 52.6 M40 51 L41.6 51.6 M30 35.5 L31.6 35.8'), '#8a6a3a', 0.7),
    // seam down the chest
    st(m('M32 27 L32 46'), '#5a3c1e', 0.8), st(m('M30.8 29 L33.2 30 M30.8 33 L33.2 34 M30.8 37 L33.2 38 M30.8 41 L33.2 42'), '#5a3c1e', 0.7),
    // patch
    rc(34.6, Y(37.4), 5.6, 5.6, '#6a5a86'), st(m('M34.6 37.4 L40.2 37.4 L40.2 43 L34.6 43Z'), '#3a2a50', 0.6),
    st(m('M35.2 36.8 L35.8 38 M37.4 36.8 L38 38 M39.6 36.8 L39.6 38 M40.8 39 L39.6 39.6 M40.8 41.4 L39.6 41.8'), '#e8d8b0', 0.5),
    // head
    ci(32, Y(16.5), 11, '#c4a066'), st(ring(32, Y(16.5), 11), '#5a3c1e', 1.3),
    p(m('M37 7.6 Q43 11 43 17 Q42.6 24 36 27 Q41 21 40.4 15.6 Q40 11 37 7.6Z'), '#a8854c'),
    st(m('M24 11 L25.6 11.6 M36 21 L37.6 21.6 M27 24 L28.4 24.4'), '#8a6a3a', 0.7),
    // loose thread on top
    st(m('M32 5.5 Q30 2 33 1.5 Q35.5 1 34.6 3.6'), '#5a3c1e', 0.8),
    // button eyes: big black left, small red right
    ci(27, Y(15.6), 3.8, '#26242c'), ci(27, Y(15.6), 2.9, '#3a3842'),
    ci(26, Y(14.6), 0.55, '#c4a066'), ci(28, Y(14.6), 0.55, '#c4a066'), ci(26, Y(16.6), 0.55, '#c4a066'), ci(28, Y(16.6), 0.55, '#c4a066'),
    st(m('M24.4 13 L29.6 18.2 M29.6 13 L24.4 18.2'), '#5a3c1e', 0.6),
    ci(37.2, Y(16), 3, '#b8283a'), ci(37.2, Y(16), 2.2, '#d03a4a'), ci(36.5, Y(15.5), 0.5, '#4a0a10'), ci(37.9, Y(16.5), 0.5, '#4a0a10'),
    // stitched mouth
    st(m('M25.5 22.4 Q32 25 38.5 22.4'), '#4a2e16', 0.9),
    st(m('M27 21.4 L27.4 24 M29.5 22.2 L29.7 25 M32 22.6 L32 25.4 M34.5 22.2 L34.3 25 M37 21.4 L36.6 24'), '#4a2e16', 0.8),
    // pins
    ...pin(47, 5, 39.6, 11.6, '#d8283a'),
    ...pin(8, 44, 23.6, 40, '#a040e0'),
    ...pin(56, 46, 41.2, 44.6, '#f0e0a0'),
    ...pin(19, 2.6, 24.8, 9.8, '#40b0e0'),
  ];
};

// 혈월 사냥꾼 톱날 식칼: (0,0)이 손잡이 끝, 위로 뻗는다
const d12cleaver = (() => {
  const teeth = [6, 9, 12, 15, 18, 21, 24, 27].map((y) => `M-2.6 ${-y} L-4.6 ${-y - 1.5} L-2.6 ${-y - 3}Z`).join(' ');
  return {
    grip: 'M-1.2 6 L1.2 6 L1.2 -3 L-1.2 -3Z',
    guard: 'M-3.6 -3 L3.6 -3 L3.6 -5 L-3.6 -5Z',
    blade: 'M-2.6 -5 L3.4 -5 L4.2 -28 Q4 -32 0.6 -33 L-2.6 -31Z',
    edge: 'M2.2 -5 L3.4 -5 L4.2 -28 Q4 -32 0.6 -33 L2.6 -28Z',
    teeth,
    blood: 'M1.4 -27 Q3.6 -26 3.8 -29 L4.1 -27 Q3.6 -23 2 -22 Q1 -24 1.4 -27Z',
  };
})();

// 시계탑 파수꾼 도우미 (cw 접두사)
/** 톱니바퀴 바깥 모양(이 n개). rot 라디안만큼 돌린다 */
const cwGear = (cx: number, cy: number, rIn: number, rOut: number, n: number, rot: number) => {
  const pitch = (2 * PI) / n, pts: number[][] = [];
  for (let i = 0; i < n; i++) {
    const b = rot + i * pitch;
    pts.push(b4e(cx, cy, rIn, rIn, b - pitch * 0.3), b4e(cx, cy, rOut, rOut, b - pitch * 0.17), b4e(cx, cy, rOut, rOut, b + pitch * 0.17), b4e(cx, cy, rIn, rIn, b + pitch * 0.3));
  }
  return b4poly(pts);
};

export const ENEMY_ART_DATA: Record<string, string> = {
  // ── Ch1 Easy ──

  // 바위턱 유충 — 굴에서 솟구친 분홍 마디 몸, 노란 세 눈이 박힌 등딱지 머리, 뼈 턱집게. 아가리가 딱딱 씹는다
  jaw_worm: C([
    // burrow
    el(49, 58, 14, 4.5, '#3e2c20'), el(49, 57.5, 10, 2.6, '#1e140e'),
    // body (rising from burrow)
    st('M30 33 Q46 33 47 45 Q48 53 50 58', '#8a3e48', 16),
    st('M29 32 Q44.5 32 45.6 44 Q46.4 52 48.4 57', '#c87a7e', 12),
    st('M29 37 Q41 38 42 46 Q43 52 44.5 57', '#e8a8a0', 3.5),
    st('M38 26.5 Q41 33 38.5 40.5', '#8a3e48', 1.3), st('M38.5 44 Q46 46 52.5 38.5', '#8a3e48', 1.3), st('M40 50 Q47 54 55 50.5', '#8a3e48', 1.3),
    ci(44, 29, 1, '#e8a8a0'), ci(51, 45, 0.9, '#e8a8a0'),
    // burrow front lip + clods
    p('M35 59 Q49 54 63 59 Q49 62 35 59Z', '#5e4230'), ci(37, 57, 1.6, '#5e4230'), ci(61, 56.5, 1.4, '#5e4230'), ci(58, 54, 1, '#7a5a40'),
    // head
    ci(24, 27, 13, '#b8686e'), el(22, 31, 10, 8, '#c87a7e'),
    // carapace with three eyes
    p('M10 26 Q10 12 24 11 Q38 12 38 26 Q31 19 24 19 Q17 19 10 26Z', '#5e2632'),
    p('M13 21 Q16 14 24 13.4 Q20 16 15 22Z', '#82404c'),
    ci(17.5, 18.5, 2.4, '#1e0a10'), ci(24, 16, 2.9, '#1e0a10'), ci(30.5, 18.5, 2.4, '#1e0a10'),
    ci(17.5, 18.5, 1.8, '#ffd23a'), ci(24, 16, 2.2, '#ffd23a'), ci(30.5, 18.5, 1.8, '#ffd23a'),
    el(17.5, 18.5, 0.6, 1.3, '#1e0a10'), el(24, 16, 0.7, 1.6, '#1e0a10'), el(30.5, 18.5, 0.6, 1.3, '#1e0a10'),
    // 아가리: 쩍 → 반 → 꽉 → 반
    F([jawMouth(6.5, 0), jawMouth(4.5, 1.2), jawMouth(1.6, 3), jawMouth(4.5, 1.2)]),
  ].join('')),

  // 검은 신도 — 뾰족 두건과 하나뿐인 눈을 그린 뼈 가면, 두 팔을 치켜든 의식 자세(보라 촛불·굽은 단검), 발밑 의식진. 촛불이 일렁이고 가면 눈과 가슴 문양이 맥동한다
  cultist: C([
    // ritual circle
    el(32, 57, 24, 5, '#b040e022'),
    st('M8 57 A24 5 0 1 0 56 57 A24 5 0 1 0 8 57', '#b040e0aa', 1),
    // robe
    p('M19 59 L23 30 Q32 25 41 30 L45 59 Q32 61 19 59Z', '#2e2638'),
    p('M27 59 L29 32 L35 32 L37 59Z', '#463c58'),
    st('M19.5 58 Q32 60.5 44.5 58', '#9a30c0', 1.6),
    // sleeves (arms raised)
    p('M24 33 L11 19 L7 24 L19 41Z', '#2e2638'), p('M23 35 L12 22 L10 24 L20 39Z', '#463c58'),
    p('M40 33 L53 19 L57 24 L45 41Z', '#2e2638'), p('M41 35 L52 22 L54 24 L44 39Z', '#463c58'),
    // hands
    ci(9, 20, 2.3, '#d8ccbc'), ci(55, 20, 2.3, '#d8ccbc'),
    // candle (left)
    rc(8.4, 10, 3.2, 9, '#ece2c4'), rc(8.4, 10, 1, 9, '#fff8e4'), p('M8.4 11 Q7.6 13 8.4 14Z', '#ece2c4'),
    // curved dagger (right)
    p('M54.2 18 Q52 10 57 3 Q55.6 11 56.6 18Z', '#c8ccd6'), p('M55.4 18 Q54.4 11 57 3 Q55.8 11 56.6 18Z', '#ecf0f6'),
    rc(52.6, 17.4, 5.4, 1.6, '#8a6a2a'),
    // hood
    p('M21 31 Q20 15 32 3 Q44 15 43 31 Q32 35 21 31Z', '#2e2638'),
    p('M24 29 Q24 17 32 7 Q31 18 28 30Z', '#463c58'),
    el(32, 23, 7.5, 8.5, '#0c0812'),
    // bone mask
    p('M26 18 Q32 14 38 18 L37.5 27 Q32 32 26.5 27Z', '#e6ded0'),
    p('M32 15.5 Q38 16 38 18 L37.5 27 Q35 30 32 30.8Z', '#c8bea8'),
    st('M27 22.5 L37 22.5', '#9a30c055', 0.6),
    // mask painted drips
    st('M30 24 L30 27.5 M34 24 L34 26.5', '#9a30c0', 0.8),
    // 가면 눈·가슴 문양·입·촛불: 맥동하며 읊조린다
    F([
      [...cultFlame(10, 7.5), ci(32, 21, 2.8, '#b040e0'), ci(32, 21, 1.2, '#1a0a20'), ci(31.4, 20.4, 0.5, '#ffd8ff'),
        el(32, 28.6, 1.4, 0.6, '#2a1a2a'), ci(32, 41, 4.4, '#b040e044'), st('M27 37.5 L37 37.5 L32 46Z', '#c060f0', 1.1), ci(32, 40.4, 1.2, '#e0a0ff')],
      [...cultFlame(11.2, 6.2), ci(32, 21, 3.1, '#c050f0'), ci(32, 21, 1.2, '#1a0a20'), ci(31.4, 20.4, 0.5, '#ffd8ff'),
        el(32, 28.6, 1.4, 1.3, '#2a1a2a'), ci(32, 41, 5.6, '#b040e055'), st('M27 37.5 L37 37.5 L32 46Z', '#e090ff', 1.3), ci(32, 40.4, 1.4, '#ffffff')],
      [...cultFlame(9, 8), ci(32, 21, 2.8, '#b040e0'), ci(32, 21, 1.2, '#1a0a20'), ci(31.4, 20.4, 0.5, '#ffd8ff'),
        el(32, 28.6, 1.4, 0.6, '#2a1a2a'), ci(32, 41, 4.4, '#b040e044'), st('M27 37.5 L37 37.5 L32 46Z', '#c060f0', 1.1), ci(32, 40.4, 1.2, '#e0a0ff')],
      [...cultFlame(10.6, 6.8), ci(32, 21, 2.5, '#9a30c0'), ci(32, 21, 1.2, '#1a0a20'), ci(31.4, 20.4, 0.5, '#ffd8ff'),
        el(32, 28.6, 1.4, 1.3, '#2a1a2a'), ci(32, 41, 4, '#b040e033'), st('M27 37.5 L37 37.5 L32 46Z', '#a040d0', 1), ci(32, 40.4, 1, '#c070f0')],
    ]),
    st('M24 33 L11 19 M40 33 L53 19', '#7a40a0', 0.8),
    // floating ritual sparks
    p('M14 40 L15.5 42 L14 44 L12.5 42Z', '#c060f0'), p('M50 40 L51.5 42 L50 44 L48.5 42Z', '#c060f0'),
  ].join('')),

  // 포자등 괴수 — 흰 점박이 빨간 갓을 쓴 땅딸막한 괴수, 갓 그늘 속 성난 눈과 이빨 웃음, 주먹 쥔 팔, 발치의 새끼 버섯. 포자가 피어오르고 가끔 눈을 깜빡인다
  fungi_beast: C([
    // baby shrooms
    rc(8.6, 54, 2.4, 5, '#e8d8b8'), p('M5 55 Q10 49 15 55Z', '#c0342a'), ci(9, 53, 0.8, '#f4ead0'),
    rc(53.6, 55, 2, 4, '#e8d8b8'), p('M51 56 Q55 51 59 56Z', '#c0342a'),
    // legs
    el(24, 57.5, 5.5, 3, '#b8a07c'), el(40, 57.5, 5.5, 3, '#b8a07c'),
    // body/stalk
    p('M17 33 Q12 50 20 57 L44 57 Q52 50 47 33Z', '#e8d8b8'),
    p('M40 33 Q48 45 43 57 L37 57 Q43 46 37 33Z', '#c8b490'),
    p('M20 36 Q17 46 21 53 Q19 45 23 36Z', '#f8ecd4'),
    // arms + fists
    p('M18 39 Q9 41 8 48 Q10 52 14 50 Q14 45 19 45Z', '#d8c4a0'), ci(10.5, 50, 3.4, '#e8d8b8'),
    p('M46 39 Q55 41 56 48 Q54 52 50 50 Q50 45 45 45Z', '#c8b490'), ci(53.5, 50, 3.4, '#d8c4a0'),
    // gills + cap
    el(32, 32, 26, 4, '#d8b48a'),
    st('M12 32 L20 33.5 M18 31 L24 34 M26 31 L28 34.5 M38 31 L36 34.5 M46 31 L40 34 M52 32 L44 33.5', '#a8845e', 0.8),
    p('M3 31 Q5 7 32 5 Q59 7 61 31 Q56 30 32 29.5 Q8 30 3 31Z', '#c0342a'),
    p('M9 23 Q13 11 30 8 Q19 13 15 25Z', '#e05a44'),
    p('M3 31 Q32 26 61 31 Q58 28 32 26 Q6 28 3 31Z', '#8a1e1a'),
    ci(17, 15, 3.6, '#f4ead0'), ci(32, 10.5, 3, '#f4ead0'), ci(45.5, 16, 4.2, '#f4ead0'), ci(25.5, 21.5, 2.3, '#f4ead0'),
    ci(53, 24, 2.2, '#f4ead0'), ci(10, 25, 1.8, '#f4ead0'), ci(38, 22, 1.6, '#f4ead0'),
    // cap shadow on face
    p('M16 34 Q32 38 48 34 L47 36.5 Q32 40 17 36.5Z', '#b8a07c'),
    // brows
    p('M20 37 L29 39.5 L28.6 41 L20 39Z', '#4a2a14'), p('M44 37 L35 39.5 L35.4 41 L44 39Z', '#4a2a14'),
    // 눈: 뜸 · 뜸 · 뜸 · 깜빡
    F([
      [el(25, 42.5, 3, 2.3, '#2a1206'), ci(25.4, 42.6, 1.3, '#ff8a20'), el(39, 42.5, 3, 2.3, '#2a1206'), ci(38.6, 42.6, 1.3, '#ff8a20'), ...spores(0)],
      [el(25, 42.5, 3, 2.3, '#2a1206'), ci(25.4, 42.6, 1.3, '#ff8a20'), el(39, 42.5, 3, 2.3, '#2a1206'), ci(38.6, 42.6, 1.3, '#ff8a20'), ...spores(1)],
      [el(25, 42.5, 3, 2.3, '#2a1206'), ci(25.4, 42.6, 1.3, '#ff8a20'), el(39, 42.5, 3, 2.3, '#2a1206'), ci(38.6, 42.6, 1.3, '#ff8a20'), ...spores(2)],
      [st('M22 43 Q25 44.4 28 43', '#2a1206', 1.3), st('M36 43 Q39 44.4 42 43', '#2a1206', 1.3), ...spores(3)],
    ]),
    // grin
    p('M22 48 Q32 55 42 48 Q32 51 22 48Z', '#3a1a0e'),
    p('M24.5 49.6 L26 52 L27 50.4Z', '#fff8e4'), p('M30 50.8 L31.2 53.2 L32.4 51Z', '#fff8e4'), p('M36 50.4 L37.6 52.2 L38.6 49.8Z', '#fff8e4'),
  ].join('')),

  // 유랑 검사 — 넓은 삿갓 그늘 속 한쪽만 번뜩이는 눈, 휘날리는 붉은 목도리, 남색 도포, 비스듬히 치켜든 긴 칼. 목도리가 펄럭이고 칼날에 빛이 훑고 지나간다
  wandering_swordsman: C([
    // scarf tails (behind)
    F([scarf(0), scarf(2), scarf(4), scarf(2)]),
    // legs
    rc(24, 51, 6, 8, '#1c2234'), rc(34, 51, 6, 8, '#1c2234'), rc(23, 57, 8, 3, '#3a2a1c'), rc(33, 57, 8, 3, '#3a2a1c'),
    // coat
    p('M18 54 L21 32 Q32 27 43 32 L46 54 L40 52 L32 55 L24 52Z', '#2e3a5a'),
    p('M24 53 L25 35 Q32 31 39 35 L40 53 L32 54Z', '#3e4c72'),
    p('M28 32 L32 40 L36 32Z', '#d8c8a8'),
    rc(21, 44, 22, 3.4, '#c8a050'), rc(21, 46.4, 22, 1, '#9a7a38'),
    st('M32 40 L32 44', '#2e3a5a', 1),
    // scarf knot
    p('M24 29 Q32 34 40 29 L40 33 Q32 37 24 33Z', '#c8323a'), ci(25, 32, 2.4, '#a82830'),
    // arms + hands on hilt
    p('M21 33 Q16 40 20 48 L26 47 Q23 41 25 36Z', '#2e3a5a'),
    p('M43 33 Q46 42 30 46 L28 43 Q39 40 39 35Z', '#3e4c72'),
    st('M19.5 52 L27.5 43.5', '#2a1a10', 2.8), st('M20.5 51 L21.5 50 M22.5 49 L23.5 48 M24.5 47 L25.5 46', '#c8a050', 0.8),
    el(28.4, 42.6, 2.6, 1.6, '#c8a050'),
    // blade
    st('M29.5 41.5 Q46 27 58 6', '#9aa6b4', 2.6), st('M29.8 41.2 Q46.2 26.8 58 6', '#e4ecf4', 1.2),
    ci(24, 46, 2.3, '#d8a878'), ci(27.2, 44, 2.1, '#c8986a'),
    // face
    ci(32, 25, 6.2, '#d8a878'),
    p('M26 24 Q32 22 38 24 L38 26 Q32 24.5 26 26Z', '#3a24168c'),
    p('M27 27 Q32 32.5 37 27 Q37 31 32 31.6 Q27 31 27 27Z', '#a87a52'),
    st('M30 29.4 L34 29', '#5a3020', 0.9),
    st('M28 24.6 L30.6 25.2', '#1a1010', 1.1), st('M33.4 25.2 L36.4 24.6', '#1a1010', 1.1), ci(35.4, 24.8, 0.6, '#ffffff'),
    st('M35 26.5 L37.5 29.5', '#b84040', 0.7),
    // straw hat
    p('M7 21 L32 5 L57 21 Q32 25 7 21Z', '#d8b060'),
    p('M32 5 L57 21 Q45 23.5 34 23.6Z', '#b8903e'),
    p('M7 21 Q32 25 57 21 L57 22 Q32 26.4 7 22Z', '#8a6a2a'),
    st('M32 5 L14 21.4 M32 5 L22 22.8 M32 5 L42 22.8 M32 5 L50 21.8', '#9a7a34', 0.6),
    ci(32, 5.4, 1.4, '#8a6a2a'),
    // 칼날 빛: 끝 → 중간 → 밑동 → 없음
    F([
      [st('M55.5 6 L58.5 12 M54 9.2 L60 8.8', '#ffffff', 0.8), ci(57, 9, 1, '#ffffff')],
      [st('M45.5 23 L48.5 29 M44 26.2 L50 25.8', '#ffffffcc', 0.7), ci(47, 26, 0.8, '#ffffff')],
      [ci(37, 35.5, 0.7, '#ffffffcc')],
      [],
    ]),
  ].join('')),

  // 고블린 광전사 — 붉은 모히칸, 눈가를 가로지르는 전투 칠, 핏발 선 눈과 포효하는 입, 양손 도끼를 V자로 치켜듦. 도끼를 번갈아 들썩이며 으르렁댄다
  goblin_berserker: C([
    // legs + loincloth
    p('M23 50 L20 60 L27 60 L28 52Z', '#5a7a26'), p('M41 50 L44 60 L37 60 L36 52Z', '#5a7a26'),
    p('M21 49 L43 49 L41 56 L36 54 L32 57 L28 54 L23 56Z', '#6a4a2a'), p('M21 49 L43 49 L42.6 51 L21.4 51Z', '#4a3018'),
    // torso
    p('M20 36 Q32 30 44 36 L43 50 Q32 53 21 50Z', '#6a8a2e'),
    p('M24 38 Q32 35 40 38 L39 48 Q32 50 25 48Z', '#7ea03a'),
    st('M22 37 L42 49', '#d8ccaa', 2.2), st('M26 39.4 L27 40 M33 43.6 L34 44.2', '#a89a78', 0.8),
    st('M37 38 L40 42 M38.5 37.5 L41 41', '#a83a2a', 0.9),
    // ears (up and out)
    p('M24 22 L6 13 L12 20 L9 22 L22 28Z', '#6a8a2e'), p('M40 22 L58 13 L52 20 L55 22 L42 28Z', '#6a8a2e'),
    p('M23 23 L11 16 L21 26Z', '#c07a6a'), p('M41 23 L53 16 L43 26Z', '#c07a6a'),
    // arms
    st('M22 37 Q14 34 13 26', '#5a7a26', 4.6), st('M42 37 Q50 34 51 26', '#5a7a26', 4.6),
    // head
    el(32, 24, 10, 9, '#7a9a36'),
    el(29, 20, 5, 3, '#8aac44'),
    // mohawk
    p('M27 17 L26 6 L30 12 L32 2 L34 12 L38 6 L37 17 Q32 15 27 17Z', '#d8341a'),
    p('M30 15 L30.5 9 L32 13 L32 4 L33 14Z', '#ff6a3a'),
    // war paint band + eyes
    p('M22.5 20.5 L41.5 20.5 L41 25 L23 25Z', '#b8221a'),
    ci(28, 22.6, 2.5, '#fff4c8'), ci(36, 22.6, 2.5, '#fff4c8'),
    ci(28.3, 22.8, 1, '#b80000'), ci(35.7, 22.8, 1, '#b80000'),
    st('M26 22 L27 22.6 M38 22 L37 22.6', '#e04040', 0.5),
    p('M24 18.5 L30 20.4 L29.6 21.4 L24 19.8Z', '#2e4410'), p('M40 18.5 L34 20.4 L34.4 21.4 L40 19.8Z', '#2e4410'),
    // nose
    p('M31 24 L33 24 L33.6 26 L30.4 26Z', '#5a7a26'),
    // 도끼 들썩 + 포효
    F([
      [...gAxe(13, 26, -1), ...gAxe(51, 26, 1), el(32, 29.6, 4.6, 2.8, '#3a0a0a'), el(32, 30.8, 2.6, 1.2, '#c04050'),
        p('M28 27.4 L29 30 L30 27.6Z', '#fff8e0'), p('M34 27.6 L35 30 L36 27.4Z', '#fff8e0')],
      [...gAxe(13, 24, -1), ...gAxe(51, 27, 1), el(32, 29.8, 4.9, 3.3, '#3a0a0a'), el(32, 31.2, 2.8, 1.3, '#c04050'),
        p('M28 27.2 L29 30.2 L30 27.4Z', '#fff8e0'), p('M34 27.4 L35 30.2 L36 27.2Z', '#fff8e0')],
      [...gAxe(13, 27, -1), ...gAxe(51, 24, 1), el(32, 29.6, 4.6, 2.8, '#3a0a0a'), el(32, 30.8, 2.6, 1.2, '#c04050'),
        p('M28 27.4 L29 30 L30 27.6Z', '#fff8e0'), p('M34 27.6 L35 30 L36 27.4Z', '#fff8e0')],
      [...gAxe(13, 25, -1), ...gAxe(51, 25, 1), el(32, 29.4, 4.2, 2, '#3a0a0a'),
        p('M28 27.6 L29 29.8 L30 27.8Z', '#fff8e0'), p('M34 27.8 L35 29.8 L36 27.6Z', '#fff8e0')],
    ]),
  ].join('')),

  // 독거미 — 연두 독무늬가 새겨진 검보라 배, 빨간 여섯 눈, 독이 맺힌 엄니, 꺾인 여덟 다리. 엄니에서 독이 똑똑 떨어지고 앞다리가 꿈틀댄다
  poison_spider: C([
    // venom puddle
    el(32, 60, 8, 1.8, '#8ae02a44'),
    // legs (static back three pairs drawn by helper with lift 0 except front)
    F([spiderLegs(0), spiderLegs(2), spiderLegs(0), spiderLegs(1)]),
    // abdomen
    el(32, 20, 15, 13, '#241a2c'),
    el(30, 15, 9.5, 6, '#3a2c48'),
    p('M24 12 L32 20 L40 12 L37.5 11 L32 16 L26.5 11Z', '#9aea2a'),
    p('M26 20 L32 26 L38 20 L35.8 19.4 L32 23 L28.2 19.4Z', '#9aea2a'),
    ci(32, 29, 1.6, '#9aea2a'), ci(22, 24, 1.1, '#6ab01a'), ci(42, 24, 1.1, '#6ab01a'),
    st('M18 14 L16.5 12.5 M17 20 L15 20 M46 14 L47.5 12.5 M47 20 L49 20', '#3a2c48', 0.8),
    // cephalothorax
    el(32, 38, 10.5, 8.5, '#2e2238'), el(30.5, 35.5, 6, 3.5, '#44345a'),
    // eyes
    ci(28, 37, 2.3, '#ff2a2a'), ci(36, 37, 2.3, '#ff2a2a'), ci(30.4, 33.4, 1.5, '#ff2a2a'), ci(33.6, 33.4, 1.5, '#ff2a2a'),
    ci(25, 34, 1.1, '#c01a1a'), ci(39, 34, 1.1, '#c01a1a'),
    ci(27.3, 36.3, 0.8, '#ffd0d0'), ci(35.3, 36.3, 0.8, '#ffd0d0'), ci(30, 33, 0.5, '#ffd0d0'), ci(33.2, 33, 0.5, '#ffd0d0'),
    // fangs
    p('M27.5 42 Q26 48 29.6 51 Q29.2 47 31 43.5Z', '#e8e0d0'), p('M36.5 42 Q38 48 34.4 51 Q34.8 47 33 43.5Z', '#e8e0d0'),
    p('M28.2 44 Q27.8 48 29.6 51 Q29 47 30 44Z', '#b8ac98'), p('M35.8 44 Q36.2 48 34.4 51 Q35 47 34 44Z', '#b8ac98'),
    // 독 방울: 맺힘 → 늘어짐 → 떨어짐 → 튐
    F([
      [ci(29.6, 51.6, 1.2, '#9aea2a'), ci(34.4, 51.6, 1.2, '#9aea2a')],
      [el(29.6, 52.6, 1.1, 2, '#9aea2a'), ci(34.4, 51.8, 1.3, '#9aea2a')],
      [ci(29.6, 51.4, 0.7, '#9aea2a'), el(29.6, 56.5, 1.1, 1.5, '#9aea2a'), el(34.4, 52.8, 1.1, 2, '#9aea2a')],
      [ci(29.6, 51.4, 0.9, '#9aea2a'), ci(28, 59, 0.7, '#9aea2a'), ci(31.4, 58.6, 0.6, '#9aea2a'), el(34.4, 56.5, 1.1, 1.5, '#9aea2a')],
    ]),
  ].join('')),

  // 광폭 임프 — 주황 꼬마 임프의 발작: 입이 얼굴 반을 차지하게 비명, 짝짝이로 돌아간 눈, 박쥐 귀, 머리 위 핏대와 김. 두 팔을 마구 휘두르고 김이 뿜어진다
  frenzy_gremlin: C([
    // feet + legs (crouched)
    p('M22 50 Q18 56 14 58 L24 59 L27 52Z', '#b8541a'), p('M42 50 Q46 56 50 58 L40 59 L37 52Z', '#b8541a'),
    p('M14 58 L12 60 L16 59 L17 61 L19 59Z', '#fff0d0'), p('M50 58 L52 60 L48 59 L47 61 L45 59Z', '#fff0d0'),
    // tail
    st('M40 52 Q54 54 56 44 Q57 40 60 40', '#b8541a', 2.2), p('M58 37 L62 40 L58 42Z', '#b8541a'),
    // body
    p('M23 38 Q32 35 41 38 L43 52 Q32 56 21 52Z', '#d06a22'),
    el(32, 46, 6.5, 6, '#f0a860'),
    // 팔 휘두르기 + 김
    F([
      [...fArm(-1, 11, 22), ...fArm(1, 53, 22), ci(13, 9, 2.4, '#ffffff66'), ci(51, 8, 2, '#ffffff55')],
      [...fArm(-1, 9, 34), ...fArm(1, 54, 19), ci(11, 7, 3, '#ffffff55'), ci(53, 6, 2.6, '#ffffff44')],
      [...fArm(-1, 11, 20), ...fArm(1, 53, 24), ci(9, 5, 3.4, '#ffffff33'), ci(55, 4, 3, '#ffffff33'), ci(14, 10, 1.8, '#ffffff66')],
      [...fArm(-1, 10, 19), ...fArm(1, 55, 34), ci(12, 9, 2, '#ffffff66'), ci(50, 9, 1.8, '#ffffff66')],
    ]),
    // ears (bat-like)
    p('M23 22 L3 9 L8 17 L3 21 L9 24 L5 29 L22 30Z', '#e8782a'), p('M41 22 L61 9 L56 17 L61 21 L55 24 L59 29 L42 30Z', '#e8782a'),
    p('M21 23 L9 15 L11 21 L8 25 L20 28Z', '#ffb08a'), p('M43 23 L55 15 L53 21 L56 25 L44 28Z', '#ffb08a'),
    // head
    el(32, 26, 12.5, 11, '#e8782a'),
    el(28, 20, 6, 3.5, '#f8a050'),
    // hair tuft
    p('M27 16 L27 6 L30.5 12 L32 3 L34 12 L38 7 L37 16Z', '#5a2a10'),
    // vein mark
    st('M45 9 Q46.5 11 48.5 10 M51 9 Q49.5 11 50.5 13 M47 15 Q48.5 13 46 12.5 M52 15 Q50 14 50.5 12', '#ff2a1a', 1.2),
    // mad eyes
    ci(25.5, 21.5, 4.4, '#fff6a0'), ci(39, 22, 3.2, '#fff6a0'),
    F([
      [ci(26.5, 22.5, 1.3, '#2a0a00'), ci(38.4, 21.4, 1, '#2a0a00')],
      [ci(24.5, 20.5, 1.3, '#2a0a00'), ci(39.8, 22.8, 1, '#2a0a00')],
      [ci(26.8, 20.6, 1.3, '#2a0a00'), ci(38.2, 22.6, 1, '#2a0a00')],
      [ci(24.6, 22.8, 1.3, '#2a0a00'), ci(39.6, 21.2, 1, '#2a0a00')],
    ]),
    st(ring(25.5, 21.5, 2.6), '#e8b04066', 0.6),
    p('M20 15 L30 18 L29 19.5 L20 17Z', '#6a2a0a'), p('M44 17 L35 19 L35.5 20.2 L44 19Z', '#6a2a0a'),
    // huge screaming mouth
    p('M21 27 Q32 25 43 27 Q41 41 32 42 Q23 41 21 27Z', '#4a0e10'),
    el(32, 37.5, 5, 3, '#e04a5a'),
    ...[23.5, 27, 30.5, 34, 37.5, 41].map((x, i) => p(`M${x - 1.5} ${27 - (i === 0 || i === 5 ? 0 : 0.6)} L${x + 1.5} ${26.6} L${x} ${30.6}Z`, '#fff8e4')),
    ...[26, 32, 38].map((x) => p(`M${x - 1.4} ${41 - (x === 32 ? 0 : 1)} L${x + 1.4} ${41 - (x === 32 ? 0 : 1)} L${x} ${38}Z`, '#fff8e4')),
  ].join('')),
  // 박쥐 떼 — 노란 눈의 작은 검보라 박쥐 셋이 엉겨 난다(흡혈 박쥐보다 작고 어둡다). 셋이 박자를 어긋나게 날개를 퍼덕인다
  bat_swarm: C([
    // far-off specks
    st('M3 58 Q5 56.4 7 58 Q9 56.4 11 58', '#54476e', 1.2), st('M53 54 Q54.6 52.8 56.2 54 Q57.8 52.8 59.4 54', '#54476e', 1.1),
    F([0, 1, 2, 3].map((k) => [
      ...d12batWings(16, 18, 1.2, (k + 1) % 4),
      ...d12batWings(49, 14, 1.05, (k + 2) % 4),
      ...d12batWings(32, 40, 1.6, k),
    ])),
    ...d12batBody(16, 18, 1.2), ...d12batBody(49, 14, 1.05), ...d12batBody(32, 40, 1.6),
  ].join('')),

  // 화약 고블린 — 해골 그림이 칠해진 검은 화약통을 끌어안은 작은 초록 고블린, 이마에 올린 고글, 들뜬 눈. 통 위 도화선 끝 불똥이 파직거린다(3턴 뒤 자폭)
  powder_goblin: C([
    // feet peeking out behind the keg
    p('M10 60 Q10 56 15 56 L19 57 L19 60Z', '#4e7424'), p('M54 60 Q54 56 49 56 L46 57 L46 60Z', '#4e7424'),
    // goblin body behind keg
    p('M9 50 Q8 34 18 29 Q24 27 28 30 L28 52 L10 54Z', '#5e8a2c'), p('M12 48 Q11 36 18 32 Q14 40 15 48Z', '#6e9e36'),
    // keg
    p('M20 32 Q16 45 20 58 Q35 62 50 58 Q54 45 50 32 Q35 28 20 32Z', '#2c2a30'),
    p('M22 33 Q19 45 22 57.4 L25.4 58.4 Q22.8 45 25.4 31.6Z', '#46424c'),
    st('M30.5 30.4 Q29.4 45 30.5 60.4 M39.5 30.4 Q40.6 45 39.5 60.4 M46 31.4 Q48.6 45 46 59.4', '#18161a', 0.8),
    st('M19 37.5 Q35 33.6 51 37.5', '#74747e', 2.4), st('M19 53 Q35 57 51 53', '#74747e', 2.4),
    ci(23, 36.6, 0.6, '#b8b8c4'), ci(47, 36.6, 0.6, '#b8b8c4'), ci(23, 54, 0.6, '#b8b8c4'), ci(47, 54, 0.6, '#b8b8c4'),
    el(35, 31.4, 15, 3.6, '#3e3a44'), el(35, 31.4, 12, 2.5, '#242228'),
    // skull & crossbones paint
    st('M29.4 39.4 L40.6 50.6 M40.6 39.4 L29.4 50.6', '#e8e0d0', 1.8),
    ci(35, 43.4, 4.2, '#e8e0d0'), rc(32.6, 45.6, 4.8, 2.8, '#e8e0d0'),
    ci(33.4, 43.4, 1.2, '#2c2a30'), ci(36.6, 43.4, 1.2, '#2c2a30'), p('M35 45 L34.4 46.2 L35.6 46.2Z', '#2c2a30'),
    st('M33.8 47.6 L33.8 48.4 M35 47.6 L35 48.4 M36.2 47.6 L36.2 48.4', '#2c2a30', 0.6),
    // arms hugging the keg
    st('M14 35 Q14 47 25 48', '#5e8a2c', 4.4), ci(26, 48, 2.8, '#7aaa3e'), st('M25.6 46.4 L27.4 46 M25.6 49.4 L27.4 49.8', '#4e7424', 0.6),
    st('M26 30 Q42 27 48 38', '#5e8a2c', 3.8), ci(48.4, 39.4, 2.6, '#7aaa3e'), st('M47 40.8 L48 42 M49.6 40.6 L50.4 41.8', '#4e7424', 0.6),
    // fuse
    rc(42.4, 28.6, 3, 2.4, '#5a3a1e'),
    st('M44 29 Q44 21 50 19.5 Q55.5 18 54.5 11.5', '#c8a878', 1.5), st('M54.9 14 Q55.3 12.6 54.5 11.5', '#2a1a10', 1.6),
    // ears
    p('M15 21 L1 14 L5 20 L2 22.6 L14 26.4Z', '#6a9a36'), p('M14 22 L5.6 17.4 L13 25Z', '#c07a6a'),
    p('M26 20 L39 13.5 L36 19 L39 21.4 L27 25.4Z', '#6a9a36'), p('M27 21.4 L35.6 16.6 L28 24.6Z', '#c07a6a'),
    // head (chin resting on the keg)
    el(20.5, 24.5, 8.4, 7.4, '#7aaa3e'), el(18, 20.5, 4.6, 2.6, '#8cbc4a'),
    // goggles pushed up
    st('M12.6 18.6 Q20.5 14.6 28.4 18.6', '#5a3a1e', 1.8),
    ci(17.4, 17.4, 2.6, '#c8a040'), ci(23.6, 17.4, 2.6, '#c8a040'), ci(17.4, 17.4, 1.7, '#8ad0e0'), ci(23.6, 17.4, 1.7, '#8ad0e0'), ci(16.8, 16.8, 0.6, '#e8ffff'),
    // eyes looking up at the fuse
    ci(17.4, 23.2, 2.5, '#fff4c8'), ci(23.8, 23.2, 2.5, '#fff4c8'), ci(18.4, 22.4, 1.1, '#1a0e00'), ci(24.8, 22.4, 1.1, '#1a0e00'),
    // nose + grin
    p('M20 24.4 L23.6 26.4 L20.4 27Z', '#5e8a2c'),
    p('M15 28 Q20.5 32.4 26 28 Q20.5 29.6 15 28Z', '#3a0a0a'), p('M17.4 28.8 L18.2 30.2 L19 29.2Z', '#fff8e0'), p('M22.2 29.2 L23 30.2 L23.8 28.8Z', '#fff8e0'),
    ci(13.6, 26, 1, '#4e742488'),
    // 불똥: 크게 → 작게 → 튀고 → 작게, 땀방울이 맺혔다 흐른다
    F([
      [ci(54.5, 11, 4.4, '#ffa03044'), p(d12star(54.5, 11, 3.6, 0), '#ffb030'), p(d12star(54.5, 11, 1.8, PI / 4), '#fff6c0'), ci(58, 7, 0.6, '#ffd060'), ci(51, 8, 0.5, '#ffd060')],
      [ci(54.5, 11, 3.2, '#ffa03033'), p(d12star(54.5, 11, 2.4, PI / 4), '#ff8a20'), ci(54.5, 11, 1, '#fff6c0'), ci(59, 9, 0.5, '#ff9a30'), ci(52, 5.6, 0.6, '#ffd060'), ci(28.4, 21.4, 0.8, '#bfe8ff')],
      [ci(54.5, 11, 5, '#ffa03044'), p(d12star(54.5, 11, 4.2, PI / 8), '#ffc040'), p(d12star(54.5, 11, 2, PI / 4 + PI / 8), '#ffffff'), ci(60, 5, 0.7, '#ffd060'), ci(49, 6, 0.6, '#ff9a30'), ci(57, 15.6, 0.5, '#ffd060'), ci(28.6, 23, 0.9, '#bfe8ff')],
      [ci(54.5, 11, 3.4, '#ffa03033'), p(d12star(54.5, 11, 2.6, 0), '#ff9a28'), ci(54.5, 11, 1.1, '#fff6c0'), ci(56.4, 4.4, 0.5, '#ffd06088'), ci(28.6, 25, 0.8, '#bfe8ffaa')],
    ]),
  ].join('')),


  // ── Ch1 Elite ──

  // 임프 두목 — 어깨가 머리보다 높은 자줏빛 거구, 굽은 뿔, 아래로 튀어나온 엄니와 코뚜레, 징 박힌 가죽끈, 어깨에 멘 가시 몽둥이. 콧김을 뿜고 눈이 이글거린다
  gremlin_nob: C([
    // club over right shoulder
    p('M40 40 L44.5 42 L61 13 Q60.5 4 52.5 5.5 Q49 10 50 14Z', '#7a4a28'),
    p('M44.5 42 L61 13 Q60.5 7 57 6 Q58 12 46 41Z', '#5a3418'),
    p('M53 7 L50 3 L55 5.6Z', '#c8ccd4'), p('M60 9 L63 6 L61 11.5Z', '#c8ccd4'), p('M56 15 L60 17 L57.4 12.8Z', '#c8ccd4'), p('M51 13 L47 13 L51.4 10.6Z', '#c8ccd4'),
    st('M46 32 L50 34 M48.6 27 L52.6 29', '#3a2010', 1),
    // legs
    rc(18, 52, 10, 8, '#5a2232'), rc(36, 52, 10, 8, '#5a2232'), rc(16, 58, 13, 3, '#3a1820'), rc(35, 58, 13, 3, '#3a1820'),
    // massive torso
    p('M8 56 Q4 30 18 22 Q32 18 46 22 Q60 30 56 56 Q32 60 8 56Z', '#7a3446'),
    p('M14 52 Q12 32 22 27 Q32 25 42 27 Q52 32 50 52 Q32 55 14 52Z', '#8e4256'),
    p('M18 34 Q24 30 31 34 Q30 40 24 40 Q18 40 18 34Z', '#9a4e62'), p('M46 34 Q40 30 33 34 Q34 40 40 40 Q46 40 46 34Z', '#9a4e62'),
    p('M24 44 Q32 41 40 44 L39 51 Q32 53 25 51Z', '#6a2a3a'),
    // harness
    st('M14 28 L46 50 M50 28 L18 50', '#2e1a12', 3), ci(32, 39, 2.4, '#b8a060'),
    ci(20, 32, 0.9, '#d8d8d8'), ci(26, 36.4, 0.9, '#d8d8d8'), ci(44, 32, 0.9, '#d8d8d8'), ci(38, 36.4, 0.9, '#d8d8d8'),
    // belt + skull buckle
    rc(11, 49, 42, 4.4, '#2e1a12'), ci(32, 51.2, 3.2, '#e8dcc0'), ci(30.8, 50.8, 0.8, '#2e1a12'), ci(33.2, 50.8, 0.8, '#2e1a12'), rc(31, 53, 2, 1.2, '#e8dcc0'),
    // arms
    p('M5 28 Q0 40 3 50 L13 50 Q11 40 14 32Z', '#7a3446'), el(8, 52, 5.6, 5, '#8e4256'), st('M5 50 L5 53 M8 49.4 L8 53 M11 50 L11 53', '#5a2232', 0.8), rc(2.6, 43, 10.4, 3, '#2e1a12'), ci(7.8, 44.5, 0.8, '#d8d8d8'),
    p('M52 30 Q58 36 48 42 L42 40 Q48 36 47 31Z', '#7a3446'), ci(44, 41, 4.4, '#8e4256'),
    // shoulder humps
    el(16, 24, 9, 6, '#7a3446'), el(48, 24, 9, 6, '#7a3446'), el(15, 22.4, 5, 2.4, '#9a4e62'), el(47, 22.4, 5, 2.4, '#9a4e62'),
    // head (sunk low)
    el(32, 24.5, 11.5, 9.5, '#4a1a28'),
    el(32, 22, 9.5, 8.5, '#8e4256'),
    // horns
    p('M24.6 17 Q16 13 17 3 Q21 11 28.4 14Z', '#e8dcc0'), p('M39.4 17 Q48 13 47 3 Q43 11 35.6 14Z', '#e8dcc0'),
    p('M24.6 17 Q18 14 17 6 Q20 12 26 15Z', '#b8a888'), p('M39.4 17 Q46 14 47 6 Q44 12 38 15Z', '#b8a888'),
    // brow + eyes
    p('M23 17.5 L41 17.5 L39 21 L25 21Z', '#4a1a28'),
    F([
      [ci(28, 21.4, 1.6, '#ffd23a'), ci(36, 21.4, 1.6, '#ffd23a'), ci(28, 21.4, 2.8, '#ffd23a22'), ci(36, 21.4, 2.8, '#ffd23a22'), ...snort(0)],
      [ci(28, 21.4, 1.8, '#ffe86a'), ci(36, 21.4, 1.8, '#ffe86a'), ci(28, 21.4, 3.4, '#ffd23a33'), ci(36, 21.4, 3.4, '#ffd23a33'), ...snort(1)],
      [ci(28, 21.4, 1.6, '#ffd23a'), ci(36, 21.4, 1.6, '#ffd23a'), ci(28, 21.4, 2.8, '#ffd23a22'), ci(36, 21.4, 2.8, '#ffd23a22'), ...snort(2)],
      [ci(28, 21.4, 1.4, '#e8b020'), ci(36, 21.4, 1.4, '#e8b020'), ...snort(3)],
    ]),
    // nose + ring
    p('M29 22 L35 22 L36.4 26 L27.6 26Z', '#6a2a3a'), ci(30, 25.2, 0.8, '#2a0a12'), ci(34, 25.2, 0.8, '#2a0a12'),
    st('M30.4 26 A1.8 1.8 0 1 0 33.6 26', '#e0b030', 1.1),
    // underbite + tusks
    p('M24.5 27 Q32 31.5 39.5 27 L39 30 Q32 32.5 25 30Z', '#2a0a12'),
    p('M26 30 L24.8 23.6 L28.4 29Z', '#f0e6cc'), p('M38 30 L39.2 23.6 L35.6 29Z', '#f0e6cc'),
  ].join('')),

  // 감시 석상 — 사암을 깎은 기둥 몸, 가로 홈 속 붉은 외눈, 이끼와 금, 빛나는 룬, 양옆에 떠 있는 돌주먹. 돌주먹이 엇갈려 떠오르고 외눈이 맥동한다
  sentinel: C([
    // plinth
    rc(17, 51, 30, 4, '#a8916c'), rc(19, 55, 26, 5, '#8a7454'), rc(19, 55, 26, 1, '#6a5638'),
    // pillar
    p('M22 51 L20 18 L44 18 L42 51Z', '#b8a07a'),
    p('M36 18 L44 18 L42 51 L36 51Z', '#9a8260'),
    p('M21 19 L24 19 L25 50 L22.5 50Z', '#d4c09a'),
    // capstone
    p('M15 18.5 L20 10 L44 10 L49 18.5Z', '#a8906a'), p('M15 18.5 L49 18.5 L48 20 L16 20Z', '#7a6448'),
    p('M20 10 L44 10 L42 12 L22 12Z', '#c8b088'),
    p('M26 10 L32 2 L38 10Z', '#c8b088'), p('M32 2 L38 10 L32 10Z', '#a8906a'),
    // face slit + mouth grate
    rc(23, 22, 18, 7, '#2a2016'), rc(23, 28, 18, 1, '#d4c09a'),
    st('M26 33 L38 33 M26 35.5 L38 35.5', '#6a5638', 1.2),
    // cracks + moss
    st('M40 12 L38 15 L39.6 17 M24 40 L27 44 L26 48 M41 30 L39 34', '#5a4630', 0.7),
    p('M20 46 Q22 43 24 46 Q25 50 22 51 L20.4 51Z', '#5a7a34'), p('M42 44 Q40 46 41 50 L42.2 50Z', '#5a7a34'), p('M15 18.5 Q17 16 20 17 L21 18.5Z', '#6a8a40'),
    // 외눈·룬 맥동 + 돌주먹 오르내림
    F([
      [ci(32, 25.5, 5, '#ff4a2a33'), ci(32, 25.5, 2.8, '#ff4a2a'), ci(31.2, 24.7, 0.9, '#ffd0a0'),
        st('M27 40 L32 44 L37 40 M32 44 L32 48', '#ff6a3a', 1.2), ...stoneFist(-1, 0), ...stoneFist(1, -2)],
      [ci(32, 25.5, 6.2, '#ff4a2a44'), ci(32, 25.5, 3.1, '#ff5a3a'), ci(31.2, 24.7, 1, '#fff0c0'),
        st('M27 40 L32 44 L37 40 M32 44 L32 48', '#ff9a5a', 1.3), ...stoneFist(-1, -1), ...stoneFist(1, -1)],
      [ci(32, 25.5, 5, '#ff4a2a33'), ci(32, 25.5, 2.8, '#ff4a2a'), ci(31.2, 24.7, 0.9, '#ffd0a0'),
        st('M27 40 L32 44 L37 40 M32 44 L32 48', '#ff6a3a', 1.2), ...stoneFist(-1, -2), ...stoneFist(1, 0)],
      [ci(32, 25.5, 4.4, '#ff4a2a22'), ci(32, 25.5, 2.5, '#d83a20'), ci(31.2, 24.7, 0.8, '#ffb080'),
        st('M27 40 L32 44 L37 40 M32 44 L32 48', '#c84a2a', 1.1), ...stoneFist(-1, -1), ...stoneFist(1, -1)],
    ]),
  ].join('')),
  // 늪 마녀 — 이끼 낀 회녹색 누더기 로브로 꼬부라진 노파, 처진 고깔모자, 사마귀 박힌 매부리코와 노란 외눈, 독 솥에 국자를 담근 손. 솥에서 독 거품이 보글보글 떠오른다
  bog_witch: C([
    // swamp ground
    el(32, 60, 30, 3.4, '#24301e'), el(14, 60.4, 8, 1.6, '#3a4a2a'),
    // hunched robe
    p('M5 60 Q3 44 9 34 Q13 24 23 21 Q31 20 34 27 L37 44 Q39 54 37 60 L32.5 57.6 L28 61 L23 57.6 L18 61 L13.4 57.6 L9 61Z', '#4a5640'),
    p('M10 56 Q9 44 13 36 Q16 29 22 26 Q17 34 16 44 Q15 51 16 57Z', '#5e6c50'),
    st('M24 33 Q27 46 26 58', '#3a4432', 1),
    // moss patches
    p('M9 34 Q13 28 19 27 Q17 31 13 32 Q11 35 9 34Z', '#6e8e3a'), p('M14 27 Q18 22 24 22 Q21 25 17 27Z', '#7e9e44'),
    el(12, 46, 2.6, 1.6, '#6e8e3a'), el(31, 52, 2.4, 1.4, '#6e8e3a'), ci(20, 55, 1.4, '#7e9e44'),
    st('M8 58 L7.6 62 M17 59.6 L17.4 63 M27 59.6 L26.6 63', '#3a4432', 1),
    // skull charm on the cord
    st('M22 36 Q24 41 22.6 43', '#8a7a5a', 0.7), ci(22.4, 44.4, 1.8, '#e6dcc4'), ci(21.8, 44.2, 0.45, '#2a2a20'), ci(23, 44.2, 0.45, '#2a2a20'),
    // stringy grey hair (behind the face)
    st('M20 15 Q14 23 16.6 32 M23 16 Q19 25 21.6 33 M18 15 Q11 20 12 27', '#a8aca0', 1.2),
    // face
    p('M23 14.6 Q32 12.6 36 17 Q38 24 34 28.6 Q29 31 25 27.4 Q22 22 23 14.6Z', '#9aaa7a'),
    p('M25 26.4 Q29 30 34 28.6 Q29 28.4 27 24.4Z', '#7e8e62'),
    // hooked nose with wart
    p('M34 18.6 Q43.6 19.6 44.4 25.6 Q43.6 28 42 26.4 Q41 22.8 34.6 23.2Z', '#a8b888'), ci(40.4, 21.6, 1, '#6e7e52'),
    // eye
    ci(31, 19.4, 2.4, '#1e2416'), ci(31, 19.4, 1.7, '#f2e040'), ci(31.3, 19.4, 0.6, '#1e2416'),
    st('M28 17 L33.6 17.8', '#3a4432', 1),
    // grin with one tooth
    p('M28 25.4 Q32 28 35.4 25.2 Q32 26.6 28 25.4Z', '#2a1a14'), rc(31.6, 25.9, 1, 1.4, '#e8e0b8'),
    // droopy pointed hat
    p('M18 14.4 L26.4 2.4 L35.4 13.8Z', '#3a4432'),
    p('M26.4 2.4 Q19.6 0.2 12.4 5.4 Q19 3.4 24.6 5.6Z', '#3a4432'),
    p('M26.4 2.4 L35.4 13.8 L29.4 14Z', '#2e3628'),
    rc(19.6, 11, 14.6, 2.4, '#6a5a3a'),
    p('M8 15.4 Q27 10.8 46 14.8 Q27 19.4 8 15.4Z', '#2e3628'), p('M8 15.4 Q27 10.8 46 14.8 Q27 13.4 8 15.4Z', '#46523c'),
    el(14, 14.6, 2.6, 1.1, '#6e8e3a'), el(13, 5, 1.6, 1, '#6e8e3a'),
    // cauldron
    st('M38 60 L40 55 M54 60 L52 55', '#1e1e22', 2),
    el(46, 51, 12, 9, '#2a282e'), p('M36 49 Q37 57 46 59 Q40 55 39 48Z', '#3e3c44'),
    el(46, 43.6, 12.8, 3.2, '#4a4652'), el(46, 43.6, 10.6, 2.2, '#8ae02a'), el(43.4, 43.2, 4, 1, '#c0ff6a'),
    ci(46, 41, 9, '#8ae02a1a'),
    // arm + ladle (dipped in the brew)
    st('M36.8 32.6 L47.2 44.2', '#6a4a2a', 1.8), st('M37 33 L46.6 43.8', '#8a6a42', 0.7),
    p('M26 29 Q33 28.6 38 33 L36 36.6 Q31 33 25 34Z', '#5e6c50'), st('M26 29 Q33 28.6 38 33', '#76865e', 0.8),
    ci(37.4, 33.4, 2.3, '#9aaa7a'), st('M36.2 31.6 L35.4 30.6 M38.8 31.8 L39.6 30.8', '#9aaa7a', 0.9),
    // 거품: 솥 표면에서 부풀어 떠오르다 터진다
    F([
      [el(42, 43, 1.6, 1, '#b0f050'), ci(49.6, 41.4, 1.4, '#8ae02acc'), ci(46.6, 36.6, 1.1, '#8ae02a99'), ci(51, 31, 0.8, '#8ae02a66'), ci(43, 28.6, 0.7, '#8ae02a44')],
      [el(49, 43, 1.8, 1.1, '#b0f050'), ci(42.4, 41, 1.4, '#8ae02acc'), ci(49.8, 37, 1.3, '#8ae02aaa'), ci(46.2, 32, 1, '#8ae02a77'), ci(51.4, 26.6, 0.7, '#8ae02a44')],
      [el(45, 43.2, 1.6, 1, '#b0f050'), ci(48.6, 41.6, 1.2, '#8ae02acc'), ci(42.6, 36.4, 1.3, '#8ae02aaa'), ci(50.2, 32.4, 1.1, '#8ae02a88'), ci(46.6, 27.4, 0.9, '#8ae02a55')],
      [el(51, 43.2, 1.4, 0.9, '#b0f050'), ci(44, 41.2, 1.5, '#8ae02acc'), ci(48.2, 36.8, 1.2, '#8ae02aaa'), ci(42.8, 31.8, 1.2, '#8ae02a88'), st('M49.4 27 L48.6 25.8 M51.4 27 L52.2 25.8 M50.4 25.8 L50.4 24.6', '#8ae02a77', 0.6)],
    ]),
  ].join('')),


  // ── Ch1 Boss ──

  // 여섯 촛불 망령 — 육각으로 이어진 여섯 개의 푸른 영혼불(불마다 작은 눈), 가운데 잿빛 망령의 텅 빈 눈과 벌어진 입. 영혼불이 차례로 일렁이며 돈다
  hexaghost: C([
    // hexagon link
    st(`M${HEX.map(([x, y]) => `${n1(x)} ${n1(y)}`).join(' L')}Z`, '#6a9aff55', 1.2),
    ci(32, 33, 16, '#4a7aff1a'),
    // ash ghost core
    p('M19 34 Q19 18 32 17 Q45 18 45 34 L45 46 L41 42.5 L37 47 L32 42.5 L27 47 L23 42.5 L19 46Z', '#4a4858'),
    p('M22 32 Q22 21 32 20 Q40 20.6 42 28 Q36 23 30 24 Q24 26 22 32Z', '#6a687c'),
    p('M38 22 Q45 25 45 34 L45 46 L41 42.5 L40 34 Q40 26 38 22Z', '#2a2836'),
    // hollow eyes + maw
    p('M22.6 27 L30.6 29.6 L29.8 33.6 Q25 34.4 23.2 31Z', '#0c0c18'), p('M41.4 27 L33.4 29.6 L34.2 33.6 Q39 34.4 40.8 31Z', '#0c0c18'),
    ci(27.2, 31, 1.6, '#9ad0ff'), ci(36.8, 31, 1.6, '#9ad0ff'), ci(27.2, 31, 0.7, '#ffffff'), ci(36.8, 31, 0.7, '#ffffff'),
    p('M25.5 37 L27.5 39 L29.5 37 L32 39.4 L34.5 37 L36.5 39 L38.5 37 L37 42 Q32 44.6 27 42Z', '#0c0c18'),
    el(32, 41.6, 3.4, 1.1, '#3a6af088'),
    // ash specks
    ci(10, 6, 0.8, '#8a8898'), ci(55, 58, 0.9, '#8a8898'), ci(4, 52, 0.7, '#8a8898'), ci(60, 8, 0.7, '#8a8898'),
    // 영혼불 일렁임 (빠르게)
    F([hexFlames(0), hexFlames(1), hexFlames(2)], 660),
  ].join('')),

  // ── Ch2 ──

  // 푸른 포획꾼 — 끝이 꺾인 푸른 두건, 복면 위로 가늘게 뜬 눈, 마른 체구, 갈고리 낫과 휘두르는 쇠사슬 족쇄. 족쇄가 시계추처럼 흔들린다
  blue_slaver: C([
    // cloak
    p('M16 59 Q19 38 24 29 L40 29 Q45 38 48 59 L41 56 L33 60 L25 56Z', '#1e3a62'),
    p('M24 58 Q25 40 28 31 L36 31 Q39 40 40 58 L33 60Z', '#2c5088'),
    st('M28 38 L36 38 M27.6 44 L36.4 44', '#18304e', 1),
    rc(25, 46, 14, 2.6, '#6a4a2a'), rc(30.6, 45.6, 2.8, 3.4, '#a8b0ba'),
    // net bundle on belt
    el(22, 51, 4, 3.5, '#8a7a5a'), st('M19 49 L25 53 M19 53 L25 49 M22 47.6 L22 54.4', '#5a4a30', 0.7),
    // left arm with hooked blade
    p('M24 31 Q15 36 15 44 L19 45 Q19 38 26 35Z', '#1e3a62'), ci(16.5, 45, 2.1, '#a87a5a'),
    st('M16.5 45 L16.5 51', '#4a3020', 1.6),
    p('M16.5 50 Q8 50 6 42 Q10 47 16.5 47.6Z', '#a8b0ba'), p('M16.5 50 Q9 49.6 6 42 Q11 48 16.5 48.8Z', '#e0e6ee'),
    // right arm holding chain
    p('M40 31 Q48 34 47 40 L43.5 40.5 Q44 36 38 35Z', '#2c5088'), ci(46, 40.5, 2.1, '#a87a5a'),
    // hood (tip bent back)
    p('M20.5 31 Q19 16 28 9 Q36 3 46 6 Q40 9 42 15 Q44 23 43.5 31 Q32 35 20.5 31Z', '#2c5088'),
    p('M24 29 Q23 18 29 12 Q33 9 38 9 Q31 13 28 20 Q26 25 27 30Z', '#3a64a0'),
    p('M38 9 Q46 6 46 6 Q40 9 42 15 Q43 22 43.5 31 L39 32 Q40 22 38 16Z', '#1e3a62'),
    el(32, 22.5, 7, 7.5, '#0a1220'),
    // face strip + narrowed eyes
    el(32, 20.5, 5.8, 2.6, '#a87a5a'),
    p('M27.4 20 L31 19.6 L30.4 21.4 L27.8 21.2Z', '#f0f4f8'), p('M36.6 20 L33 19.6 L33.6 21.4 L36.2 21.2Z', '#f0f4f8'),
    ci(29.8, 20.6, 0.8, '#0a1a3a'), ci(34.2, 20.6, 0.8, '#0a1a3a'),
    p('M27 18.4 L31 19 L31 19.5 L27 19.2Z', '#1a1210'), p('M37 18.4 L33 19 L33 19.5 L37 19.2Z', '#1a1210'),
    // mask
    p('M25.6 23 Q32 26 38.4 23 L38 28 Q32 31.5 26 28Z', '#5a80b0'), st('M27 25.4 Q32 27.4 37 25.4', '#3a5a88', 0.7),
    // 족쇄 흔들림
    F([chain(53, 52), chain(57, 47), chain(53, 52), chain(48, 55)]),
  ].join('')),

  // 붉은 포획꾼 — 대머리에 검은 상투, 처진 콧수염과 금니 비웃음, 금귀걸이, 붉은 가죽조끼의 떡 벌어진 어깨, 머리 위로 휘감은 채찍과 밧줄 올가미. 채찍을 휘둘러 딱 소리를 낸다
  red_slaver: C([
    // torso (bare arms, red vest)
    p('M10 59 Q9 38 21 32 L43 32 Q55 38 54 59Z', '#c88a5a'),
    p('M14 59 Q14 42 22 36 L42 36 Q50 42 50 59Z', '#d89a6a'),
    p('M17 59 L19 35 L28 32.5 L30 59Z', '#a8242a'), p('M47 59 L45 35 L36 32.5 L34 59Z', '#a8242a'),
    p('M17 59 L19 35 L21 34.4 L21 59Z', '#7a1a1e'), p('M34 59 L36 32.5 L37.4 33 L36 59Z', '#7a1a1e'),
    ci(28.4, 42, 0.8, '#e0b030'), ci(28.6, 48, 0.8, '#e0b030'), ci(35.6, 42, 0.8, '#e0b030'), ci(35.4, 48, 0.8, '#e0b030'),
    rc(17, 50, 30, 4, '#3a2418'), rc(29.5, 49.6, 5, 4.8, '#e0b030'), rc(31, 51, 2, 2, '#3a2418'),
    st('M30 38 L33 41', '#a86a40', 0.8),
    // left arm + rope noose
    p('M12 38 Q6 46 9 54 L14 53 Q12 46 17 40Z', '#c88a5a'), ci(11.5, 54, 3, '#d89a6a'),
    st(ring(8, 50, 5), '#c8a868', 1.6), st('M8 55 L9 60', '#c8a868', 1.6),
    // right arm raised with whip handle
    st('M45 36 Q53 30 53 20', '#c88a5a', 5.6), st('M45 36 Q52 30 52 21', '#d89a6a', 3),
    ci(53, 19, 3, '#d89a6a'), st('M53 18 L55 9', '#3a2418', 2.6), rc(51.4, 18.4, 3.6, 1.4, '#e0b030'),
    // head (bald)
    el(32, 23, 9, 10, '#d89a6a'), p('M35 14 Q41 18 41 24 Q41 31 34 33 Q38 26 35 14Z', '#c08050'),
    el(29, 16, 3.4, 2, '#f0c090'),
    // topknot
    ci(32, 12, 3, '#1a1210'), p('M30 12 Q22 12 22 20 Q25 15 31 14Z', '#1a1210'), rc(30.6, 13.4, 2.8, 1.2, '#a8242a'),
    // ear + hoop
    el(23.4, 24, 1.6, 2.6, '#c08050'), st(ring(23, 28.4, 1.8), '#e0b030', 1),
    // brows + eyes
    p('M25.6 20 L31 21 L31 22.3 L25.6 21.6Z', '#1a1210'), p('M38.4 20 L33 21 L33 22.3 L38.4 21.6Z', '#1a1210'),
    el(28.5, 23.4, 1.6, 1, '#ffffff'), el(35.5, 23.4, 1.6, 1, '#ffffff'), ci(28.9, 23.5, 0.8, '#2a1206'), ci(35.1, 23.5, 0.8, '#2a1206'),
    // nose + mustache + sneer
    p('M31 23 L33 23 L34 27.4 L30 27.4Z', '#c08050'),
    p('M32 27.6 Q26 27 25 34 Q27 30 32 29.4 Q37 30 39 34 Q38 27 32 27.6Z', '#2a1a12'),
    p('M29 30.4 Q32 32.6 35.4 30Z', '#4a1010'), rc(33, 30.2, 1.2, 1.2, '#e0b030'),
    // 채찍: 감김 → 뻗음 → 딱! → 되감김
    F([
      st('M55 9 Q46 1 36 4 Q24 8 26 3 Q30 0.6 34 2.6', '#6a4428', 2),
      st('M55 9 Q48 3 38 3 Q24 3 12 8 Q6 11 4 16', '#6a4428', 2),
      [st('M55 9 Q50 6 42 7 Q30 9 18 16 Q10 21 5 28', '#6a4428', 2),
        st('M3 25 L1 22 M3 31 L1 33 M6 32 L7 35 M7 25 L10 23', '#fff0a0', 1), ci(4.5, 28.5, 1.4, '#fff8d0')],
      st('M55 9 Q52 2 44 3 Q36 4 34 9 Q33 13 37 12', '#6a4428', 2),
    ]),
  ].join('')),

  // 방패 임프 — 화살 박힌 둥근 판자 방패가 몸을 다 가리고, 위로 큰 노란 눈과 긴 귀의 연보라 머리만 빼꼼. 두리번거리다 움찔 숨고 깜빡인다
  shield_gremlin: C([
    // feet poking out
    el(21, 59.5, 4.5, 2.2, '#8a7aaa'), el(41, 59.5, 4.5, 2.2, '#8a7aaa'),
    // 머리: 왼쪽 봄 → 오른쪽 봄 → 움찔 숨음 → 깜빡
    F([peek(0, -1, false), peek(0, 1.2, false), peek(3.5, 0, false), peek(0, 0, true)]),
    // shield
    ci(30, 40, 19.5, '#5a3818'),
    plank(30, 40, 18, 12, 20, '#8a5a2e'), plank(30, 40, 18, 20.5, 29.5, '#9e6a38'), plank(30, 40, 18, 30, 39.5, '#8a5a2e'), plank(30, 40, 18, 40, 48, '#7a4e26'),
    st('M20.2 23 L20.2 57 M29.8 22 L29.8 58 M39.8 23 L39.8 57', '#5a3818', 0.8),
    st(ring(30, 40, 18.5), '#6a7078', 3), st('M15 30 A18.5 18.5 0 0 1 30 21.5', '#b8c0c8', 1),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.2; return ci(n1(30 + Math.cos(a) * 18.5), n1(40 + Math.sin(a) * 18.5), 0.9, '#d0d6dc'); }),
    // painted fang mark
    p('M18 34 L23 38 L18 42Z', '#c83a2a'), p('M42 34 L37 38 L42 42Z', '#c83a2a'),
    // boss
    ci(30, 40, 5.4, '#6a7078'), ci(30, 40, 4, '#a8b0b8'), ci(28.8, 38.8, 1.4, '#e4e8ee'),
    // dents + arrow
    st('M36 50 Q38 51 39 53 M22 48 Q23 49 23.4 51', '#3a2410', 0.9),
    st('M21 30 L9 19', '#a8844a', 1.4), p('M9 19 L5.5 18 L7 16.4Z', '#e0e0e0'), p('M9.6 19.6 L6.6 20.6 L8 22Z', '#e0e0e0'),
    el(21.4, 30.4, 1.4, 1.4, '#2a1808'),
    // fingers gripping rim
    ci(45, 27.6, 2, '#9a8ab8'), ci(47.4, 30.2, 1.9, '#9a8ab8'), st('M44 26.6 L45.6 27.4 M46.6 29.2 L48 30', '#6a5a88', 0.6),
  ].join('')),

  // 채찍 감독관 — 검은 가죽 복면에 노란 눈, 불룩한 배를 덮은 가죽 앞치마, 가시 어깨받이, 독 바늘이 달린 세 갈래 채찍, 다른 손엔 모래시계. 채찍 끝에서 독이 떨어지고 모래가 흘러내린다
  taskmaster: C([
    // body
    p('M10 59 Q8 36 20 30 L44 30 Q56 36 54 59Z', '#7a5236'),
    el(32, 47, 15, 12, '#8a603e'), el(29, 43, 8, 5, '#9a7048'),
    p('M22 36 L42 36 L44 59 L20 59Z', '#3a2a22'), p('M24 38 L40 38 L41.6 58 L22.4 58Z', '#4a362a'),
    ci(25, 40, 0.8, '#a8acb4'), ci(39, 40, 0.8, '#a8acb4'), ci(24, 56, 0.8, '#a8acb4'), ci(40, 56, 0.8, '#a8acb4'),
    st('M22 36 L26 30 M42 36 L38 30', '#2a1a12', 1.6),
    rc(25.4, 44, 3, 5, '#5ad02a'), rc(25.4, 43, 3, 1.4, '#c8b890'), rc(35.6, 44, 3, 5, '#5ad02a'), rc(35.6, 43, 3, 1.4, '#c8b890'), rc(25.4, 46.6, 3, 2.4, '#3a9a1a'), rc(35.6, 46.6, 3, 2.4, '#3a9a1a'), st('M24 45 L40 45', '#2a1a12', 1.2),
    // spiked pauldron (left)
    p('M7 36 Q8 25 22 26 L23 36 Q14 39 7 36Z', '#4a4c56'), p('M9 33 Q11 28 19 28', '#6a6c76'),
    p('M10 28 L9 20 L14 26Z', '#b8bcc4'), p('M15 26.4 L16 18 L19.6 26Z', '#b8bcc4'),
    // left arm with hourglass
    p('M9 36 Q5 42 9 48 L14 47 Q12 42 15 38Z', '#4a4c56'), rc(6.5, 46.6, 3, 2, '#5a4a30'),
    rc(8, 38.6, 8, 1.6, '#8a6a3a'), rc(8, 48, 8, 1.6, '#8a6a3a'), rc(8, 40, 0.9, 8, '#8a6a3a'), rc(15.1, 40, 0.9, 8, '#8a6a3a'),
    p('M9 40.2 L15 40.2 L12.6 44 L15 47.8 L9 47.8 L11.4 44Z', '#cfe8ff55'),
    // right arm (scourge handle)
    p('M44 31 Q53 32 53 26 L49 25 Q48 28 42 28Z', '#c08a5a'), ci(52, 25, 2.6, '#c08a5a'),
    rc(51.2, 19.6, 3, 6, '#3a2418'), ci(52.7, 19.6, 1.6, '#b8bcc4'),
    // hood
    p('M20.4 31.6 Q18.4 11.4 32 8.4 Q45.6 11.4 43.6 31.6 Q32 34.6 20.4 31.6Z', '#0e0a0c'), p('M21 31 Q19 12 32 9 Q45 12 43 31 Q32 34 21 31Z', '#3a3440'),
    p('M24 28 Q23 15 31 11.6 Q27 18 27.4 29Z', '#585260'),
    st('M32 9.6 L32 16', '#3a3438', 0.8),
    el(27.5, 20, 3, 2, '#0a0606'), el(36.5, 20, 3, 2, '#0a0606'),
    ci(27.8, 20.2, 1.2, '#ffd040'), ci(36.2, 20.2, 1.2, '#ffd040'),
    p('M24 17 L31 18.6 L30.6 19.4 L24 18Z', '#0a0606'), p('M40 17 L33 18.6 L33.4 19.4 L40 18Z', '#0a0606'),
    st('M28 27 L29.5 25.6 L31 27 L32.5 25.6 L34 27 L35.5 25.6', '#6a5a5a', 0.8),
    // 채찍 흔들림 + 독 방울 + 모래
    F([
      [...scourge(0, 0), ...hourglass(0)],
      [...scourge(1.4, 1), ...hourglass(1)],
      [...scourge(2.4, 2), ...hourglass(2)],
      [...scourge(1.2, 3), ...hourglass(3)],
    ]),
  ].join('')),

  // 칼날 마도서 — 금장식이 박힌 짙은 초록 가죽 마도서, 표지 한가운데 핏발 선 노란 눈, 표지를 뚫고 사방으로 튀어나온 단검들, 늘어진 책갈피. 단검이 번갈아 찌르고 눈이 굴러간다
  book_of_stabbing: C([
    // bookmark ribbons
    st('M30 55 Q29 59 31 62', '#a8242a', 1.6), st('M34 55 Q36 58 35 62', '#d0a030', 1.4),
    // page edge (right) + spine (left)
    p('M45 8.6 L50.4 11 L52 53 L47.6 54.6Z', '#e8dcc0'),
    st('M47 11 L49 52.6 M48.4 11.6 L50.4 52.8', '#b8a888', 0.6),
    p('M12 12 L17 9.6 L18.6 56 L13.6 55Z', '#16302a'),
    // cover
    p('M16 9.6 L46 8 L48 54.6 L18 56.4Z', '#24483e'),
    p('M19 12.4 L43.4 11.2 L45 51.8 L20.6 53.4Z', '#2e5a4c'),
    st('M20.5 14 L42 13 L43.4 50.4 L22 51.8Z', '#c8a040', 0.8),
    // gold corners
    p('M16 9.6 L23 9.2 L16.3 16Z', '#d4af37'), p('M46 8 L39 8.4 L46.4 15Z', '#d4af37'),
    p('M18 56.4 L25 56 L17.8 49.6Z', '#d4af37'), p('M48 54.6 L41 55 L47.7 47.6Z', '#d4af37'),
    // clasp
    rc(44.6, 28, 6, 5, '#d4af37'), rc(46, 29.4, 3, 2.2, '#8a6a1a'),
    // 단검 찌르기
    F([stabs(0), stabs(1), stabs(2)]),
    // eye socket (leathery lids)
    el(32, 32, 10, 8, '#16302a'),
    // 눈: 왼쪽 → 정면 → 오른쪽
    F([
      [el(32, 32, 8.4, 6.2, '#f4ecd8'), st('M24.6 31 L27 32 M25 34.4 L27.4 33.4 M39.4 30.4 L37.4 31.6 M39 34.6 L37 33.6', '#d0403a', 0.6),
        ci(29.8, 32, 4.2, '#e0a020'), ci(29.8, 32, 2.8, '#b86a10'), el(29.8, 32, 1.2, 3, '#1a0a00'), ci(28.6, 30.6, 0.9, '#ffffff')],
      [el(32, 32, 8.4, 6.2, '#f4ecd8'), st('M24.6 31 L27 32 M25 34.4 L27.4 33.4 M39.4 30.4 L37.4 31.6 M39 34.6 L37 33.6', '#d0403a', 0.6),
        ci(32, 32, 4.2, '#e0a020'), ci(32, 32, 2.8, '#b86a10'), el(32, 32, 1.2, 3, '#1a0a00'), ci(30.8, 30.6, 0.9, '#ffffff')],
      [el(32, 32, 8.4, 6.2, '#f4ecd8'), st('M24.6 31 L27 32 M25 34.4 L27.4 33.4 M39.4 30.4 L37.4 31.6 M39 34.6 L37 33.6', '#d0403a', 0.6),
        ci(34.4, 32, 4.2, '#e0a020'), ci(34.4, 32, 2.8, '#b86a10'), el(34.4, 32, 1.2, 3, '#1a0a00'), ci(33.2, 30.6, 0.9, '#ffffff')],
    ]),
    // heavy lids
    p('M22 30 Q32 21 42 30 Q32 25.6 22 30Z', '#2e5a4c'), p('M22.6 34.6 Q32 41 41.4 34.6 Q32 38.6 22.6 34.6Z', '#2e5a4c'),
  ].join('')),

  // 수집가 — 뾰족 두건 아래 외알안경 낀 웃는 가면, 영혼이 갇힌 새장 등불, 손짓하는 긴 손가락, 허리의 표본병. 새장 속 영혼이 맴돌고 떠도는 영혼이 피어오르며 외알안경이 번쩍인다
  the_collector: C([
    // drifting souls (back)
    F([
      [ci(54, 50, 2.6, '#80ffff44'), ci(54, 50, 1.3, '#c0ffffaa'), ci(6, 22, 2, '#80ffff44'), ci(6, 22, 1, '#c0ffffaa')],
      [ci(55, 48, 2.6, '#80ffff44'), ci(55, 48, 1.3, '#c0ffffaa'), ci(5, 20, 2, '#80ffff44'), ci(5, 20, 1, '#c0ffffaa')],
      [ci(54, 46, 2.6, '#80ffff44'), ci(54, 46, 1.3, '#c0ffffaa'), ci(6, 18, 2, '#80ffff44'), ci(6, 18, 1, '#c0ffffaa')],
      [ci(53, 48, 2.6, '#80ffff44'), ci(53, 48, 1.3, '#c0ffffaa'), ci(7, 20, 2, '#80ffff44'), ci(7, 20, 1, '#c0ffffaa')],
    ]),
    // long coat
    p('M12 60 L16 33 Q18 27 26 26 L38 26 Q46 27 48 33 L52 60Z', '#1f4a48'),
    p('M24 60 L26 31 Q32 28 38 31 L40 60Z', '#2a625e'),
    st('M26 31 L28 60 M38 31 L36 60', '#d4af37', 0.8),
    ci(32, 36, 0.9, '#d4af37'), ci(32, 41, 0.9, '#d4af37'),
    // belt + specimen jars
    rc(17, 44, 30, 3, '#3a2616'), rc(30.5, 44, 3, 3, '#d4af37'),
    rc(35, 47, 4, 6, '#c080ffaa'), rc(35, 46.4, 4, 1.4, '#8a6a3a'), ci(37, 50, 1, '#f0d0ff'),
    rc(41, 47, 4, 5, '#ff80a0aa'), rc(41, 46.4, 4, 1.4, '#8a6a3a'), ci(43, 49.5, 0.9, '#ffe0e8'),
    rc(20, 47, 4, 5, '#80ffc0aa'), rc(20, 46.4, 4, 1.4, '#8a6a3a'),
    // beckoning arm (right)
    p('M44 30 L52 23 L57 27 L48 36Z', '#1f4a48'), p('M51 23.5 L56.5 27 L55 28.5 L50 25Z', '#d4af37'),
    ci(55.5, 24, 2.4, '#ece4d0'),
    st('M55 22.5 L56 16 M56.5 23 L60 18 M57.5 24.5 L61.5 22.5', '#ece4d0', 1.1),
    st('M54 23 L52 19', '#ece4d0', 1),
    // hood
    p('M18 31 Q16 16 25 8 L32 1 L39 8 Q48 16 46 31 Q32 26 18 31Z', '#163836'),
    p('M22 29 Q21 17 28 10 L32 6 L36 10 Q43 17 42 29 Q32 25 22 29Z', '#0b1c1c'),
    // grinning porcelain mask
    el(32, 19, 6.8, 7.8, '#ece4d0'),
    p('M32 11.2 Q38.8 12 38.8 19 Q38.8 26 32 26.8 Q35.5 19 32 11.2Z', '#c8bea8'),
    p('M25.8 21 Q32 28.5 38.2 21 Q32 24.5 25.8 21Z', '#2a0e14'),
    st('M28 22.6 L28.4 24.4 M30.5 23.4 L30.6 25.4 M33.5 23.4 L33.4 25.4 M36 22.6 L35.6 24.4', '#ece4d0', 0.5),
    // eyes: slit + monocle
    p('M26.6 17.8 Q29 16 31 17.6 Q29 18.8 26.6 17.8Z', '#0a1a1a'), ci(29, 17.5, 0.7, '#80ffff'),
    ci(35.5, 17.4, 3.1, '#d4af37'), ci(35.5, 17.4, 2.3, '#a8e8e4'), ci(35.5, 17.4, 1, '#0a1a1a'), ci(35.7, 17.4, 0.45, '#80ffff'),
    st('M38.4 18.6 Q41 25 38.5 30', '#d4af37', 0.6),
    // monocle glint
    F([
      ci(34.4, 16.3, 0.6, '#ffffff'),
      ci(34.4, 16.3, 0.6, '#ffffff'),
      [ci(34.4, 16.3, 0.9, '#ffffff'), st('M35.5 12 L35.5 14 M35.5 20.8 L35.5 22.8 M30.4 17.4 L32.2 17.4 M38.8 17.4 L40.6 17.4', '#fff6c0', 0.7)],
      ci(34.4, 16.3, 0.6, '#ffffff'),
    ]),
    // lantern arm (left) + cage
    p('M20 30 L13 36 L17 40 L23 35Z', '#1f4a48'), ci(15, 37.5, 2.2, '#ece4d0'),
    st('M15 36 L12 33.5', '#8a6a3a', 1.2), ci(12, 34, 1.1, '#d4af37'),
    ci(12, 46, 8, '#80ffff22'),
    p('M6 40 Q12 34 18 40Z', '#d4af37'),
    rc(5, 52, 14, 2.4, '#a8841c'),
    // 갇힌 영혼이 새장 안을 맴돈다
    F([
      [ci(12, 46, 3, '#a8ffff'), ci(12, 46, 1.8, '#e8ffff'), ci(11, 45.6, 0.45, '#0a3a3a'), ci(13, 45.6, 0.45, '#0a3a3a'), el(12, 47.2, 0.5, 0.7, '#0a3a3a')],
      [ci(10.6, 45, 3, '#a8ffff'), ci(10.6, 45, 1.8, '#e8ffff'), ci(9.6, 44.6, 0.45, '#0a3a3a'), ci(11.6, 44.6, 0.45, '#0a3a3a'), el(10.6, 46.2, 0.5, 0.7, '#0a3a3a')],
      [ci(12, 44, 3, '#a8ffff'), ci(12, 44, 1.8, '#e8ffff'), ci(11, 43.6, 0.45, '#0a3a3a'), ci(13, 43.6, 0.45, '#0a3a3a'), el(12, 45.2, 0.5, 0.7, '#0a3a3a')],
      [ci(13.4, 45, 3, '#a8ffff'), ci(13.4, 45, 1.8, '#e8ffff'), ci(12.4, 44.6, 0.45, '#0a3a3a'), ci(14.4, 44.6, 0.45, '#0a3a3a'), el(13.4, 46.2, 0.5, 0.7, '#0a3a3a')],
    ]),
    st('M6.5 40 L6.5 52 M9.5 39 L9.5 52 M12 38 L12 52 M14.5 39 L14.5 52 M17.5 40 L17.5 52', '#d4af37', 0.8),
  ].join('')),

  // 소매치기 — 빨간 복면과 갈색 두건, 금화가 비어져 나온 큰 자루를 멘 채 단검을 거꾸로 쥔 자세. 눈이 이리저리 굴러가고 자루에서 금화가 떨어진다
  looter: C([
    // loot sack over shoulder (back)
    ci(48, 22, 12, '#9a7a44'), ci(46, 20, 10, '#b8965a'),
    p('M40 12 Q46 8 52 10 Q46 12 42 16Z', '#d0b078'),
    rc(50, 16, 6, 5, '#7a5a30'), st('M50.5 16.5 L55.5 20.5 M55.5 16.5 L50.5 20.5', '#5a3e1e', 0.6),
    ci(44, 11, 3, '#e8c040'), ci(49, 9.5, 2.6, '#f2d050'), ci(45, 10.5, 1.2, '#fff0a0'),
    p('M51 7 L56 9 L54 11 L50 9Z', '#c8d0e0'),
    // body (crouched)
    p('M16 58 L18 34 Q22 27 32 27 Q42 27 46 34 L48 58Z', '#5a3e28'),
    p('M22 58 L24 36 Q28 31 32 31 Q37 31 40 36 L42 58Z', '#74523a'),
    st('M26 36 L38 50 M38 36 L26 50', '#3a2616', 1.2),
    rc(18, 46, 28, 3.5, '#2e1e12'), rc(30, 46, 4, 3.5, '#c8a040'),
    p('M36 49 L40 49 L39 55 L37 55Z', '#3a2616'),
    // hood
    p('M18 32 Q16 12 32 7 Q48 12 46 32 Q40 26 32 26 Q24 26 18 32Z', '#4a3220'),
    p('M22 28 Q21 14 32 11 Q43 14 42 28 Q32 24 22 28Z', '#2a1a10'),
    // eye band (skin)
    el(32, 18.5, 8, 4, '#c89a70'),
    p('M24.5 17 L30 18.4 L29.6 19.2 L24.4 18Z', '#3a2010'), p('M39.5 17 L34 18.4 L34.4 19.2 L39.6 18Z', '#3a2010'),
    // 눈: 왼쪽 → 오른쪽 → 가운데 → 깜빡
    F([
      [el(28, 20, 2.3, 1.4, '#fff8e0'), el(36, 20, 2.3, 1.4, '#fff8e0'), ci(26.8, 20.1, 0.95, '#1a0e00'), ci(34.8, 20.1, 0.95, '#1a0e00')],
      [el(28, 20, 2.3, 1.4, '#fff8e0'), el(36, 20, 2.3, 1.4, '#fff8e0'), ci(29.2, 20.1, 0.95, '#1a0e00'), ci(37.2, 20.1, 0.95, '#1a0e00')],
      [el(28, 20, 2.3, 1.4, '#fff8e0'), el(36, 20, 2.3, 1.4, '#fff8e0'), ci(26.8, 20.1, 0.95, '#1a0e00'), ci(34.8, 20.1, 0.95, '#1a0e00')],
      [st('M25.8 20.2 L30.2 20.2', '#3a2010', 1), st('M33.8 20.2 L38.2 20.2', '#3a2010', 1)],
    ]),
    // red bandana mask
    p('M22.5 21.5 L41.5 21.5 L42 28 Q32 33 22 28Z', '#b03030'),
    p('M24 22.5 L40 22.5 L40 23.5 L24 23.5Z', '#d04848'),
    p('M28 26 Q32 30 36 26 Q32 31.5 28 26Z', '#882020'),
    ci(26, 27, 0.6, '#f0d0c0'), ci(38, 27, 0.6, '#f0d0c0'), ci(32, 29.8, 0.6, '#f0d0c0'),
    p('M22 24 L15 26 L17 28 L22 26.5Z', '#b03030'), p('M21 26 L14 31 L17 32 L22 27.5Z', '#882020'),
    // sack-holding hand on shoulder
    p('M40 30 L44 22 L47 24 L44 32Z', '#5a3e28'), ci(45.5, 22.5, 2.2, '#c89a70'),
    // dagger arm (reverse grip)
    p('M20 34 L12 42 L16 46 L23 40Z', '#5a3e28'), ci(13.5, 44, 2.5, '#c89a70'),
    rc(11.5, 45.5, 4, 2, '#4a2a14'),
    p('M12 46 L6 58 L8.5 58.5 L15 47Z', '#c8d0d8'), p('M12 46 L7 57 L8 57.2 L13.2 46.5Z', '#e8eef4'),
    rc(9.5, 44.8, 8, 1.5, '#8a8a92'),
    // boots
    p('M18 56 L14 62 L26 62 L26 56Z', '#2e1e12'), p('M38 56 L38 62 L50 62 L46 56Z', '#2e1e12'),
    // 금화가 자루에서 떨어진다
    F([
      [],
      [ci(56, 30, 1.8, '#e8c040'), rc(55.4, 29, 1.2, 2, '#fff0a0')],
      [ci(57, 39, 1.8, '#e8c040'), rc(56.4, 38, 1.2, 2, '#fff0a0')],
      [el(57.5, 48, 1.8, 0.9, '#e8c040')],
    ]),
  ].join('')),

  // 어둠 슬라임 — 윤기 나는 검보라 점액, 짝짝이 초록 눈과 침 흘리는 웃음, 몸속 독 거품. 천천히 출렁이고 입에서 독이 뚝뚝 떨어지며 거품이 올라온다
  dark_slime: C([
    // puddle
    el(32, 57, 28, 4.5, '#1a1428'), el(20, 58, 8, 2, '#8aff3a55'),
    // 몸이 천천히 출렁인다
    F([
      [p('M5 56 Q4 38 14 26 Q22 12 33 12 Q46 12 52 26 Q60 38 59 56Z', '#2a2244'),
        p('M10 52 Q10 36 19 27 Q26 17 34 17 Q44 17 49 27 Q55 38 54 52Z', '#3c3266'),
        p('M17 30 Q21 21 29 18 Q24 24 21 33Z', '#6a5aa0'), ci(26, 19.5, 1.4, '#c8c0f0')],
      [p('M4 56 Q3 40 13 28 Q22 14 33 14 Q47 14 53 28 Q61 40 60 56Z', '#2a2244'),
        p('M9 52 Q9 38 18 29 Q26 19 34 19 Q45 19 50 29 Q56 40 55 52Z', '#3c3266'),
        p('M16 32 Q20 23 29 20 Q24 26 20 35Z', '#6a5aa0'), ci(26, 21.5, 1.4, '#c8c0f0')],
      [p('M3 56 Q3 42 12 30 Q22 16 33 16 Q48 16 54 30 Q61 42 61 56Z', '#2a2244'),
        p('M8 52 Q8 40 17 31 Q26 21 34 21 Q46 21 51 31 Q56 42 56 52Z', '#3c3266'),
        p('M15 34 Q19 25 29 22 Q24 28 19 37Z', '#6a5aa0'), ci(26, 23.5, 1.4, '#c8c0f0')],
      [p('M4 56 Q3 40 13 28 Q22 14 33 14 Q47 14 53 28 Q61 40 60 56Z', '#2a2244'),
        p('M9 52 Q9 38 18 29 Q26 19 34 19 Q45 19 50 29 Q56 40 55 52Z', '#3c3266'),
        p('M16 32 Q20 23 29 20 Q24 26 20 35Z', '#6a5aa0'), ci(26, 21.5, 1.4, '#c8c0f0')],
    ], 2000),
    // side drips
    p('M8 50 Q7 56 9 60 Q11 56 10 50Z', '#2a2244'), p('M52 48 Q51 55 53 58 Q55 55 54 48Z', '#2a2244'),
    // inner poison bubbles
    ci(42, 44, 3, '#8aff3a33'), ci(18, 46, 2.2, '#8aff3a33'), ci(46, 36, 1.6, '#8aff3a44'),
    // mismatched eyes
    ci(25, 33, 6, '#0e0a18'), ci(25, 33, 4.6, '#9aff40'), ci(25, 33, 2.4, '#1a3a08'), ci(23.6, 31.6, 1, '#f0ffe0'),
    ci(40, 31, 3.8, '#0e0a18'), ci(40, 31, 2.8, '#9aff40'), ci(40, 31, 1.4, '#1a3a08'), ci(39.2, 30.2, 0.6, '#f0ffe0'),
    p('M19 26 L30 29 L29.5 30.5 L19 28Z', '#0e0a18'),
    // grin
    p('M18 41 Q32 55 47 39 Q43 47 32 48.5 Q23 47.5 18 41Z', '#0a0612'),
    p('M22 43.6 L24 47 L25.4 44.8Z', '#c8c0f0'), p('M37.6 45.6 L39.4 48.6 L40.8 44.4Z', '#c8c0f0'), p('M42.4 43.4 L43.4 45.6 L44.6 42Z', '#c8c0f0'),
    // 독 방울이 떨어지고 거품이 오른다
    F([
      [p('M29 46.5 Q30 50 29.6 52 Q28.6 50 29 46.5Z', '#8aff3a'), ci(34, 40, 1.2, '#8aff3a66')],
      [p('M29 46.5 Q30.2 52 29.6 54 Q28.4 52 29 46.5Z', '#8aff3a'), ci(34, 37.5, 1.4, '#8aff3a66')],
      [p('M29 46.5 Q29.6 48.5 29.3 49.5 Q28.8 48.5 29 46.5Z', '#8aff3a'), ci(29.5, 56, 1.3, '#8aff3a'), ci(34, 35, 1.6, '#8aff3a66')],
      [p('M29 46.5 Q29.8 49 29.4 50.5 Q28.7 49 29 46.5Z', '#8aff3a'), el(29.5, 57.5, 2.4, 0.8, '#8aff3a'), st('M32.6 32.6 L33.2 33.4 M35.4 32.6 L34.8 33.4', '#8aff3a99', 0.6)],
    ], 2000),
  ].join('')),

  // 군단 방패병 — 가로로 솟은 빨간 볏 투구, 볼가리개 사이 굳은 얼굴, 독수리 문양 큰 방패와 단검, 띠 갑옷과 붉은 망토. 볏과 망토가 바람에 흔들리고 검이 번쩍인다
  centurion: C([
    // cape (flutters)
    F([
      p('M20 26 L44 26 L52 58 L46 55 L42 60 L37 56Z', '#8a1a1a'),
      p('M20 26 L44 26 L54 56 L48 54 L43 59 L37 56Z', '#8a1a1a'),
      p('M20 26 L44 26 L53 57 L47 56 L42 61 L37 56Z', '#8a1a1a'),
      p('M20 26 L44 26 L51 58 L46 54 L41 60 L37 56Z', '#8a1a1a'),
    ]),
    // tunic skirt + pteruges
    p('M22 44 L42 44 L44 54 L20 54Z', '#a82828'),
    rc(22, 46, 3, 8, '#7a5a30'), rc(26, 46, 3, 8, '#8a6a3a'), rc(30, 46, 3, 8, '#7a5a30'), rc(34, 46, 3, 8, '#8a6a3a'), rc(38, 46, 3, 8, '#7a5a30'),
    // legs + greaves
    rc(24, 54, 5, 6, '#c89a70'), rc(35, 54, 5, 6, '#c89a70'),
    rc(23.5, 55, 6, 5, '#b8892c'), rc(34.5, 55, 6, 5, '#b8892c'),
    rc(22, 60, 8, 2.5, '#4a3420'), rc(34, 60, 8, 2.5, '#4a3420'),
    // lorica segmentata
    p('M21 28 Q32 25 43 28 L43 45 L21 45Z', '#8a929c'),
    rc(21, 31, 22, 1.4, '#5a626c'), rc(21, 35, 22, 1.4, '#5a626c'), rc(21, 39, 22, 1.4, '#5a626c'), rc(21, 43, 22, 1.4, '#5a626c'),
    rc(22, 29, 20, 1, '#b8c0c8'), rc(22, 33, 20, 1, '#b8c0c8'), rc(22, 37, 20, 1, '#b8c0c8'), rc(22, 41, 20, 1, '#b8c0c8'),
    // shoulder plates
    p('M16 34 Q16 26 24 26 L26 30 Q20 30 18 36Z', '#a8b0ba'), p('M48 34 Q48 26 40 26 L38 30 Q44 30 46 36Z', '#a8b0ba'),
    // sword arm (right) + gladius raised
    p('M44 30 L50 36 L54 32 L48 27Z', '#c89a70'), ci(53, 32, 2.6, '#c89a70'),
    rc(50, 30.5, 6, 2, '#b8892c'),
    p('M52 30 L56 10 L58 7 L58.6 11 L54.5 31Z', '#c8d0d8'), p('M53 30 L56.6 11 L57.6 9.5 L54 30.6Z', '#eef2f6'),
    ci(53.5, 34.5, 1.4, '#b8892c'),
    // 검 번쩍임
    F([
      [],
      [],
      [ci(56.6, 14, 1, '#ffffff'), st('M56.6 10.5 L56.6 17.5 M53.1 14 L60.1 14', '#ffffff', 0.7)],
      [ci(55.2, 22, 0.8, '#ffffff')],
    ]),
    // head
    el(32, 18, 7, 8, '#d8a878'),
    p('M32 10 Q39 11 39 18 Q39 25 32 26 Q36 18 32 10Z', '#b8885a'),
    // stern face
    p('M26.5 15.5 L30.5 16.3 L30.5 17.2 L26.5 16.6Z', '#4a2a14'), p('M37.5 15.5 L33.5 16.3 L33.5 17.2 L37.5 16.6Z', '#4a2a14'),
    F([
      [el(28.6, 18.4, 1.3, 1, '#1a0e00'), el(35.4, 18.4, 1.3, 1, '#1a0e00')],
      [el(28.6, 18.4, 1.3, 1, '#1a0e00'), el(35.4, 18.4, 1.3, 1, '#1a0e00')],
      [el(28.6, 18.4, 1.3, 1, '#1a0e00'), el(35.4, 18.4, 1.3, 1, '#1a0e00')],
      [st('M27.4 18.5 L29.8 18.5 M34.2 18.5 L36.6 18.5', '#4a2a14', 0.9)],
    ]),
    p('M32 18 L33.2 21.6 L31 21.8Z', '#a8784a'),
    st('M29.5 23.6 L34.5 23.6', '#5a2a14', 1),
    // galea helmet + cheek guards
    p('M23 17 Q23 7 32 6 Q41 7 41 17 L39 14 Q32 11 25 14Z', '#a8b0ba'),
    p('M25 13 Q32 10 39 13 L39 14.5 Q32 12 25 14.5Z', '#b8892c'),
    p('M23 15 L26 15 L27 25 L24 25Z', '#b8892c'), p('M41 15 L38 15 L37 25 L40 25Z', '#b8892c'),
    p('M24 16 L25.5 16 L26 23 L24.6 23Z', '#d8b04a'),
    // transverse crest (flutters)
    F([
      [p('M14 9 Q32 -2 50 9 L48 11 Q32 3 16 11Z', '#c82828'), st('M18 8 L19 5 M24 5 L24.5 2 M30 3.6 L30 0.5 M36 4 L36.5 1 M42 5.6 L43 3 M47 8 L48.5 5.5', '#e84848', 1.2)],
      [p('M14 9 Q32 -1 50 9 L48 11 Q32 3 16 11Z', '#c82828'), st('M18 8 L18 5 M24 5 L23.5 2 M30 3.6 L29 0.8 M36 4 L35.6 1 M42 5.6 L42 2.6 M47 8 L47.5 5', '#e84848', 1.2)],
      [p('M14 9 Q32 -2 50 9 L48 11 Q32 3 16 11Z', '#c82828'), st('M18 8 L19.5 5.2 M24 5 L25.2 2.2 M30 3.6 L31 0.6 M36 4 L37.2 1.2 M42 5.6 L43.8 3.2 M47 8 L49 6', '#e84848', 1.2)],
      [p('M14 9 Q32 -1.5 50 9 L48 11 Q32 3 16 11Z', '#c82828'), st('M18 8 L18.6 5 M24 5 L24 2 M30 3.6 L30 0.6 M36 4 L36 1 M42 5.6 L42.6 2.8 M47 8 L48 5.2', '#e84848', 1.2)],
    ]),
    rc(31, 5, 2, 3, '#b8892c'),
    // scutum (big curved shield, left)
    p('M3 24 Q12 21 22 24 L22 58 Q12 61 3 58Z', '#a82020'),
    p('M3 24 Q12 21 22 24 L22 26 Q12 23 3 26Z', '#d8b04a'), p('M3 56 Q12 59 22 56 L22 58 Q12 61 3 58Z', '#d8b04a'),
    rc(3, 24, 1.8, 34, '#d8b04a'), rc(20.2, 24, 1.8, 34, '#d8b04a'),
    p('M5 28 Q12 26 19 28 L19 30 Q12 28 5 30Z', '#c83838'),
    ci(12.5, 41, 4.2, '#d8b04a'), ci(12.5, 41, 2.8, '#b8892c'), ci(11.6, 40, 1, '#f8e8a0'),
    // eagle wings motif
    p('M8 41 Q5 36 6 31 Q9 35 10.5 39Z', '#d8b04a'), p('M17 41 Q20 36 19 31 Q16 35 14.5 39Z', '#d8b04a'),
    st('M12.5 45 L12.5 54 M10 52 L12.5 54 L15 52', '#d8b04a', 1.2),
  ].join('')),

  // 흡혈 박쥐 — 큰 귀와 날개뼈가 드러난 막날개, 빨간 눈, 송곳니에 맺힌 핏방울. 날개를 위아래로 퍼덕인다
  vampiric_bat: C([
    ci(32, 26, 12, '#ff303018'),
    // 날개: 펼침 → 위 → 펼침 → 아래
    F([
      [p('M27 28 L14 17 L3 9 Q9 16 3 24 Q10 27 9 36 Q18 33 28 40Z', '#7c2a42'), p('M27 30 L14 18 L9 27 Q16 29 16 34 Q22 34 28 39Z', '#a04058'),
        st('M27 28 L14 17 L3 9 M14 17 L3 24 M14 17 L9 36', '#2e1018', 1.3),
        p('M37 28 L50 17 L61 9 Q55 16 61 24 Q54 27 55 36 Q46 33 36 40Z', '#7c2a42'), p('M37 30 L50 18 L55 27 Q48 29 48 34 Q42 34 36 39Z', '#a04058'),
        st('M37 28 L50 17 L61 9 M50 17 L61 24 M50 17 L55 36', '#2e1018', 1.3)],
      [p('M27 28 L16 10 L10 2 Q12 10 4 12 Q10 18 5 25 Q17 27 28 38Z', '#7c2a42'), p('M27 30 L16 11 L9 17 Q14 21 12 26 Q20 28 28 37Z', '#a04058'),
        st('M27 28 L16 10 L10 2 M16 10 L4 12 M16 10 L5 25', '#2e1018', 1.3),
        p('M37 28 L48 10 L54 2 Q52 10 60 12 Q54 18 59 25 Q47 27 36 38Z', '#7c2a42'), p('M37 30 L48 11 L55 17 Q50 21 52 26 Q44 28 36 37Z', '#a04058'),
        st('M37 28 L48 10 L54 2 M48 10 L60 12 M48 10 L59 25', '#2e1018', 1.3)],
      [p('M27 28 L14 18 L3 11 Q9 17 3 25 Q10 28 9 37 Q18 34 28 40Z', '#7c2a42'), p('M27 30 L14 19 L9 28 Q16 30 16 35 Q22 35 28 39Z', '#a04058'),
        st('M27 28 L14 18 L3 11 M14 18 L3 25 M14 18 L9 37', '#2e1018', 1.3),
        p('M37 28 L50 18 L61 11 Q55 17 61 25 Q54 28 55 37 Q46 34 36 40Z', '#7c2a42'), p('M37 30 L50 19 L55 28 Q48 30 48 35 Q42 35 36 39Z', '#a04058'),
        st('M37 28 L50 18 L61 11 M50 18 L61 25 M50 18 L55 37', '#2e1018', 1.3)],
      [p('M27 30 L14 31 L2 27 Q9 33 4 41 Q12 41 12 49 Q20 43 28 41Z', '#7c2a42'), p('M27 32 L14 32 L9 38 Q15 39 15 44 Q21 42 28 40Z', '#a04058'),
        st('M27 30 L14 31 L2 27 M14 31 L4 41 M14 31 L12 49', '#2e1018', 1.3),
        p('M37 30 L50 31 L62 27 Q55 33 60 41 Q52 41 52 49 Q44 43 36 41Z', '#7c2a42'), p('M37 32 L50 32 L55 38 Q49 39 49 44 Q43 42 36 40Z', '#a04058'),
        st('M37 30 L50 31 L62 27 M50 31 L60 41 M50 31 L52 49', '#2e1018', 1.3)],
    ]),
    // body
    el(32, 39, 7.5, 11, '#5a2638'), el(32, 41, 4.6, 7.5, '#6e3a44'),
    st('M30 37 L31 39 M34 37 L33 39 M30 43 L31 45 M34 43 L33 45', '#5a2638', 0.7),
    // feet claws
    st('M28 49 L26 54 M28 49 L28 54.5 M36 49 L38 54 M36 49 L36 54.5', '#2e1018', 1.2),
    // ears
    p('M25.5 24 L20 6 L31 18Z', '#5a2638'), p('M38.5 24 L44 6 L33 18Z', '#5a2638'),
    p('M26 21 L22 10 L29 18Z', '#d07080'), p('M38 21 L42 10 L35 18Z', '#d07080'),
    // head
    ci(32, 25, 7.5, '#5a2638'), el(32, 28, 5, 3.6, '#5e2c3a'),
    p('M25 20 Q32 16 39 20 Q32 18.6 25 20Z', '#6e3a44'),
    // red eyes
    ci(28.4, 23.6, 2.8, '#ff303033'), ci(35.6, 23.6, 2.8, '#ff303033'),
    el(28.4, 23.6, 2, 1.7, '#ff3030'), el(35.6, 23.6, 2, 1.7, '#ff3030'),
    ci(28.4, 23.8, 0.7, '#2a0000'), ci(35.6, 23.8, 0.7, '#2a0000'), ci(27.8, 23, 0.5, '#ffd0d0'), ci(35, 23, 0.5, '#ffd0d0'),
    p('M25.6 21 L30.6 22.4 L30.4 23 L25.6 22Z', '#1e0810'), p('M38.4 21 L33.4 22.4 L33.6 23 L38.4 22Z', '#1e0810'),
    // nose leaf
    p('M32 23.6 L30.4 27 L33.6 27Z', '#2e1018'), ci(31.2, 27, 0.5, '#100006'), ci(32.8, 27, 0.5, '#100006'),
    // mouth + fangs + blood drop
    p('M27.6 28.4 Q32 34 36.4 28.4 Q32 30.4 27.6 28.4Z', '#1a0408'),
    p('M29.2 28.8 L30.2 33 L31.2 29.4Z', '#fff4f0'), p('M34.8 28.8 L33.8 33 L32.8 29.4Z', '#fff4f0'),
    p('M30.2 33 Q31 34.6 30.2 35.4 Q29.4 34.6 30.2 33Z', '#d01828'),
  ].join('')),
  // 사슬 간수 — 가죽 두건 위 리벳 박은 쇠가면, 한쪽 쇠어깨받이, 굵은 맨팔, 허리의 열쇠 꾸러미. 치켜든 주먹에서 머리 위로 휘두르는 쇠사슬 끝 가시 철구가 오락가락한다
  chain_jailer: C([
    // 사슬: 주먹에서 머리 위로 넘어가 왼쪽 철구까지 — 철구가 위아래로 휘둘린다
    F([[9, 9, 28, -6], [6, 19, 24, -4], [10, 30, 22, 0], [6, 19, 24, -4]].map(([bx, by, qx, qy]) => {
      const spikes = [0, 1, 2, 3, 4, 5].map((i) => { const a = (i * PI) / 3 + 0.3; return p(b4poly([[bx + 4 * Math.cos(a - 0.35), by + 4 * Math.sin(a - 0.35)], [bx + 6.6 * Math.cos(a), by + 6.6 * Math.sin(a)], [bx + 4 * Math.cos(a + 0.35), by + 4 * Math.sin(a + 0.35)]]), '#8a8e98'); });
      return [...d12chain(51, 12, qx, qy, bx, by, 16), ...spikes, ci(bx, by, 4.6, '#4a4c56'), ci(b4n(bx - 1.4), b4n(by - 1.4), 1.6, '#7a7e88')];
    })),
    // legs
    rc(18, 51, 10, 8, '#3a2e26'), rc(35, 51, 10, 8, '#3a2e26'), rc(16, 57.6, 13, 3.4, '#1e1814'), rc(34, 57.6, 13, 3.4, '#1e1814'),
    // leather torso
    p('M9 54 Q7 34 18 28 Q30 24 43 28 Q54 34 52 54 Q30 58 9 54Z', '#5a3e2a'),
    p('M16 52 Q15 36 22 31 Q30 28 38 31 Q46 36 45 52 Q30 55 16 52Z', '#6e4c34'),
    st('M17 31 L44 50 M43 31 L16 50', '#3a2618', 2), ci(30.5, 40.6, 1.6, '#8a8e98'),
    // belt + key ring
    rc(10, 47, 41, 4.4, '#2a1c12'), rc(27.4, 46.6, 6, 5.2, '#6e727c'), rc(29, 48, 2.8, 2.4, '#2a1c12'),
    st(ring(17, 53, 3.4), '#c8a040', 1.3),
    p('M14.6 55 L13.6 60 L15 60 L15 59 L16 59 L16 58 L15.2 58 L15.8 55.4Z', '#c8a040'),
    p('M17.6 56.4 L18 61.6 L19.4 61.4 L19.2 60.4 L20.2 60.2 L20 59.2 L19 59.4 L18.8 56.2Z', '#b89030'),
    p('M20 54.4 L22.6 58.6 L23.8 57.8 L23.2 57 L24 56.4 L23.4 55.6 L22.6 56.2 L21 53.8Z', '#d8b048'),
    // left arm (bare, hanging) + iron pauldron
    p('M8 34 Q3 42 5 50 L12 50 Q11 43 14 37Z', '#b47c5c'), p('M6 38 Q4 44 6 49 L8 49 Q7 44 9 38Z', '#c89070'),
    rc(4.4, 44, 8.6, 4, '#4a4c56'), ci(8.4, 52, 4.2, '#b47c5c'), st('M6 51 L10.6 51 M6.2 53.4 L10.4 53.4', '#8a5a40', 0.6),
    p('M4 35 Q5 25 18 26.4 L20 34.4 Q11 38.4 4 35Z', '#6e727c'), p('M6 33 Q7 28 15 28 Q10 30 8 34Z', '#8e929c'),
    ci(9, 31.6, 0.8, '#c8ccd4'), ci(14, 30, 0.8, '#c8ccd4'), ci(17.6, 32.4, 0.8, '#c8ccd4'),
    // right arm raised
    st('M44 32 Q55 28 52 15', '#8a5a40', 7.4), st('M44.6 31 Q53.4 27.6 51.4 15.6', '#b47c5c', 5.4), st('M47 29 Q51 27 51.6 22', '#c89070', 1.4),
    p('M48 19 L56 18 L55.6 22.6 L48.6 23.4Z', '#4a4c56'),
    ci(51.4, 13, 4.4, '#b47c5c'), st('M48.6 11.6 L54 11 M48.6 14 L54.2 13.6', '#8a5a40', 0.7),
    // leather cowl + iron mask
    p('M20 29 Q18 13 30 9 Q42 13 40 29 L36 31 L24 31Z', '#3a2a1e'),
    p('M23 15 Q30 10 37 15 L37 27 Q30 31 23 27Z', '#6e727c'),
    p('M31 11.4 Q35 12.4 37 15 L37 27 Q34.6 29 31 29.8Z', '#585c66'),
    p('M24.4 14.6 Q28 12.4 30 12.2 L29.6 15 Q26.6 15.4 24.6 17Z', '#9a9ea8'),
    rc(24.6, 18.4, 4.2, 2, '#0e0e12'), rc(31.4, 18.4, 4.2, 2, '#0e0e12'),
    rc(25.8, 18.9, 1.6, 1, '#ff7a3a'), rc(32.6, 18.9, 1.6, 1, '#ff7a3a'),
    st('M27.4 23.4 L27.4 27 M30 23.6 L30 28 M32.6 23.4 L32.6 27', '#0e0e12', 0.9),
    ci(24.2, 16.4, 0.6, '#c8ccd4'), ci(35.8, 16.4, 0.6, '#c8ccd4'), ci(24.2, 25.4, 0.6, '#c8ccd4'), ci(35.8, 25.4, 0.6, '#c8ccd4'),
  ].join('')),

  // 상자 미믹 — 금테 두른 나무 보물상자의 뚜껑이 아가리처럼 벌어져 위아래로 이빨이 줄지어 났고, 어둠 속 노란 눈, 늘어진 긴 혀, 밑의 짧은 발톱. 뚜껑이 쩍 벌어졌다 닫혔다 한다
  mimic_chest: C([
    // shadow + coins
    el(32, 60.4, 26, 2.4, '#00000066'),
    // claws under the chest
    p('M12 58 L9 62 L13.6 60 L15 62 L16 58Z', '#3a2418'), p('M52 58 L55 62 L50.4 60 L49 62 L48 58Z', '#3a2418'),
    ci(4.6, 59.6, 2, '#d8b038'), ci(4.6, 59.6, 1.2, '#f2d050'), ci(59.4, 58.6, 1.8, '#d8b038'), ci(59.4, 58.6, 1.1, '#f2d050'),
    // 뚜껑과 아가리: 쩍 → 반 → 거의 닫힘 → 반
    F([[14, 4], [22, 13], [31, 23.6], [22, 13]].map(([ly, lt]) => {
      const gap = 36 - ly, tl = Math.min(5.6, gap * 0.36);
      const out = [
        p(`M8.5 36.6 L8.5 ${ly} Q32 ${ly - 2} 55.5 ${ly} L55.5 36.6Z`, '#2a0810'),
        el(32, b4n(36 - gap * 0.25), 15, b4n(gap * 0.28), '#5a1420'),
        // lid
        p(`M6.6 ${ly + 0.6} Q32 ${ly + 2.6} 57.4 ${ly + 0.6} L58 ${lt} Q32 ${b4n(lt - 6)} 6 ${lt}Z`, '#7a4e26'),
        p(`M6.6 ${ly + 0.6} Q32 ${ly + 2.6} 57.4 ${ly + 0.6} L57.6 ${b4n(ly - 1.4)} Q32 ${ly + 0.4} 6.4 ${b4n(ly - 1.4)}Z`, '#c8a040'),
        p(`M12 ${b4n(ly + 1.2)} L16 ${b4n(ly + 1.6)} L16 ${b4n(lt - 2.4)} L12 ${b4n(lt - 1.6)}Z`, '#c8a040'),
        p(`M48 ${b4n(ly + 1.6)} L52 ${b4n(ly + 1.2)} L52 ${b4n(lt - 1.6)} L48 ${b4n(lt - 2.4)}Z`, '#c8a040'),
        st(`M17 ${b4n((ly + lt) / 2 + 0.4)} Q32 ${b4n((ly + lt) / 2 - 1.6)} 47 ${b4n((ly + lt) / 2 + 0.4)}`, '#5e3a1a', 0.8),
        ...[11.5, 17, 22.5, 28, 33.5, 39, 44.5, 50.5].map((x) => { const y = b4n(ly + 1.6 + 0.8 * (1 - ((x - 32) / 24) ** 2)); return p(`M${x - 2.2} ${y} L${x + 2.2} ${y} L${x} ${b4n(y + tl)}Z`, '#f4ecd8'); }),
        ...[14, 20, 26, 32, 38, 44, 50].map((x) => p(`M${x - 2} 36.4 L${x + 2} 36.4 L${x} ${b4n(36.4 - tl * 0.8)}Z`, '#e8dcc4')),
      ];
      if (gap > 12) out.push(el(25, b4n(ly + gap * 0.42), 2.2, 1.5, '#ffd23a'), el(39, b4n(ly + gap * 0.42), 2.2, 1.5, '#ffd23a'), el(25, b4n(ly + gap * 0.42), 0.6, 1.3, '#2a0810'), el(39, b4n(ly + gap * 0.42), 0.6, 1.3, '#2a0810'));
      return out;
    })),
    // chest body
    p('M8 36 L56 36 L55 59 L9 59Z', '#8a5a2e'), p('M44 36 L56 36 L55 59 L44 59Z', '#74481f'),
    st('M8.6 44 L55.4 44 M8.9 51.6 L55.1 51.6', '#5e3a1a', 0.9),
    rc(6.6, 35, 50.8, 3, '#c8a040'), rc(6.6, 37.4, 50.8, 0.8, '#8a6a20'),
    rc(12, 36, 4, 23, '#c8a040'), rc(48, 36, 4, 23, '#c8a040'), rc(15, 36, 1, 23, '#9a7a28'), rc(51, 36, 1, 23, '#9a7a28'),
    ci(14, 41, 0.7, '#fff0a0'), ci(14, 48, 0.7, '#fff0a0'), ci(14, 55, 0.7, '#fff0a0'), ci(50, 41, 0.7, '#fff0a0'), ci(50, 48, 0.7, '#fff0a0'), ci(50, 55, 0.7, '#fff0a0'),
    p('M27 39.4 L35 39.4 L35 47.4 Q31 50.4 27 47.4Z', '#d8b048'), ci(31, 43, 1.3, '#2a1a0a'), rc(30.4, 43.4, 1.2, 2.8, '#2a1a0a'),
    // long tongue lolling over the front
    p('M33 37.4 Q45 35.4 45.4 45 Q46 54 40.6 57.4 Q37 58.6 37.6 55.4 Q41 52.4 39.6 46 Q38.4 41 33 39.6Z', '#d0506a'),
    st('M36 38.4 Q42 39.4 42.4 46 Q42.6 51 40.4 54.4', '#a83850', 0.8), el(41, 41.4, 1.6, 1, '#e87a8e'),
  ].join('')),


  // ── Ch2 Elite ──

  // 들끓는 살덩이 — 울퉁불퉁한 살덩이에 크기가 제각각인 노란 눈 여섯, 뼈 가시, 이빨 난 아가리, 사방으로 뻗은 촉수. 촉수가 꿈틀대고 눈이 번갈아 깜빡인다
  writhing_mass: C([
    // 촉수가 꿈틀댄다
    F([
      [st('M18 26 Q8 22 8 12 Q8 6 13 7', '#6a2236', 5), st('M18 26 Q8 22 8 12 Q8 6 13 7', '#a04a5e', 2.2),
        st('M16 42 Q6 42 5 50 Q5 56 10 55', '#6a2236', 5), st('M16 42 Q6 42 5 50 Q5 56 10 55', '#a04a5e', 2.2),
        st('M46 24 Q56 20 57 11 Q57 5 52 6', '#6a2236', 5), st('M46 24 Q56 20 57 11 Q57 5 52 6', '#a04a5e', 2.2),
        st('M48 42 Q58 42 59 50 Q59 56 54 55', '#6a2236', 5), st('M48 42 Q58 42 59 50 Q59 56 54 55', '#a04a5e', 2.2),
        st('M28 50 Q24 56 28 60', '#6a2236', 4), st('M38 50 Q42 56 38 60', '#6a2236', 4)],
      [st('M18 26 Q6 24 6 14 Q5 8 10 6', '#6a2236', 5), st('M18 26 Q6 24 6 14 Q5 8 10 6', '#a04a5e', 2.2),
        st('M16 42 Q7 46 7 53 Q8 58 13 57', '#6a2236', 5), st('M16 42 Q7 46 7 53 Q8 58 13 57', '#a04a5e', 2.2),
        st('M46 24 Q58 22 59 13 Q60 7 55 5', '#6a2236', 5), st('M46 24 Q58 22 59 13 Q60 7 55 5', '#a04a5e', 2.2),
        st('M48 42 Q57 46 57 53 Q56 58 51 57', '#6a2236', 5), st('M48 42 Q57 46 57 53 Q56 58 51 57', '#a04a5e', 2.2),
        st('M28 50 Q26 57 30 61', '#6a2236', 4), st('M38 50 Q40 57 36 61', '#6a2236', 4)],
      [st('M18 26 Q9 20 11 11 Q13 6 17 8', '#6a2236', 5), st('M18 26 Q9 20 11 11 Q13 6 17 8', '#a04a5e', 2.2),
        st('M16 42 Q5 41 4 49 Q3 55 8 56', '#6a2236', 5), st('M16 42 Q5 41 4 49 Q3 55 8 56', '#a04a5e', 2.2),
        st('M46 24 Q55 18 53 10 Q51 5 47 7', '#6a2236', 5), st('M46 24 Q55 18 53 10 Q51 5 47 7', '#a04a5e', 2.2),
        st('M48 42 Q59 41 60 49 Q61 55 56 56', '#6a2236', 5), st('M48 42 Q59 41 60 49 Q61 55 56 56', '#a04a5e', 2.2),
        st('M28 50 Q22 55 25 60', '#6a2236', 4), st('M38 50 Q44 55 41 60', '#6a2236', 4)],
      [st('M18 26 Q7 23 7 13 Q6 7 11 6', '#6a2236', 5), st('M18 26 Q7 23 7 13 Q6 7 11 6', '#a04a5e', 2.2),
        st('M16 42 Q6 44 6 52 Q6 57 11 56', '#6a2236', 5), st('M16 42 Q6 44 6 52 Q6 57 11 56', '#a04a5e', 2.2),
        st('M46 24 Q57 21 58 12 Q58 6 53 5', '#6a2236', 5), st('M46 24 Q57 21 58 12 Q58 6 53 5', '#a04a5e', 2.2),
        st('M48 42 Q58 44 58 52 Q58 57 53 56', '#6a2236', 5), st('M48 42 Q58 44 58 52 Q58 57 53 56', '#a04a5e', 2.2),
        st('M28 50 Q25 56 29 60', '#6a2236', 4), st('M38 50 Q41 56 37 60', '#6a2236', 4)],
    ]),
    // bone spines
    p('M23 18 L17 5 L28 15Z', '#f0e0c8'), p('M33 14 L35 1 L39 14Z', '#f0e0c8'), p('M43 20 L53 10 L47 24Z', '#f0e0c8'),
    p('M14 34 L4 32 L15 39Z', '#f0e0c8'), p('M50 34 L60 31 L49 39Z', '#f0e0c8'),
    p('M23 18 L19 9 L26 16Z', '#c8b090'), p('M43 20 L50 13 L46 22Z', '#c8b090'),
    // lumpy flesh mass
    ci(32, 34, 17, '#7a2e40'), ci(21, 29, 10, '#7a2e40'), ci(43, 29, 10, '#7a2e40'), ci(32, 21, 10, '#7a2e40'),
    ci(24, 43, 9, '#7a2e40'), ci(41, 43, 9, '#7a2e40'),
    ci(31, 32, 14, '#a8485a'), ci(21, 28, 8, '#a8485a'), ci(42, 28, 8, '#a8485a'), ci(31, 21, 8, '#a8485a'),
    ci(24, 41, 7, '#a8485a'), ci(40, 41, 7, '#a8485a'),
    ci(26, 18, 3, '#c86a78'), ci(17, 25, 2.4, '#c86a78'), ci(38, 23, 2, '#c86a78'),
    st('M14 30 Q20 34 18 40 M46 30 Q42 34 46 38 M30 12 Q28 16 31 18', '#6a2236', 0.9),
    // eyes (static rims + sclera)
    ci(32, 27, 6, '#5a1a2a'), ci(32, 27, 5, '#ffd84a'),
    ci(20, 31, 3.6, '#5a1a2a'), ci(20, 31, 2.8, '#ffd84a'),
    ci(44, 26, 4, '#5a1a2a'), ci(44, 26, 3.2, '#ffd84a'),
    ci(23, 21, 2.6, '#5a1a2a'), ci(23, 21, 1.9, '#ffd84a'),
    ci(41, 37, 2.6, '#5a1a2a'), ci(41, 37, 1.9, '#ffd84a'),
    ci(36, 16, 2.2, '#5a1a2a'), ci(36, 16, 1.6, '#ffd84a'),
    // 눈동자 + 번갈아 깜빡임
    F([
      [el(32, 27, 1.4, 4, '#1a0600'), ci(30.6, 25, 1, '#fff6d0'), el(20, 31, 0.9, 2.2, '#1a0600'), el(44, 26, 1, 2.6, '#1a0600'),
        el(23, 21, 0.6, 1.5, '#1a0600'), el(41, 37, 0.6, 1.5, '#1a0600'), el(36, 16, 0.5, 1.2, '#1a0600')],
      [el(32.8, 27, 1.4, 4, '#1a0600'), ci(30.6, 25, 1, '#fff6d0'), ci(20, 31, 2.9, '#a8485a'), st('M17.4 31 L22.6 31', '#5a1a2a', 0.9), el(44.6, 26, 1, 2.6, '#1a0600'),
        el(23, 21, 0.6, 1.5, '#1a0600'), ci(41, 37, 2, '#a8485a'), st('M39.2 37 L42.8 37', '#5a1a2a', 0.8), el(36, 16, 0.5, 1.2, '#1a0600')],
      [el(31.2, 27, 1.4, 4, '#1a0600'), ci(30.6, 25, 1, '#fff6d0'), el(20.6, 31, 0.9, 2.2, '#1a0600'), ci(44, 26, 3.3, '#a8485a'), st('M41 26 L47 26', '#5a1a2a', 0.9),
        ci(23, 21, 2, '#a8485a'), st('M21.2 21 L24.8 21', '#5a1a2a', 0.8), el(41, 37, 0.6, 1.5, '#1a0600'), el(36, 16, 0.5, 1.2, '#1a0600')],
      [ci(32, 27, 5.1, '#a8485a'), st('M27.2 27 Q32 29.5 36.8 27', '#5a1a2a', 1.2), el(20, 31, 0.9, 2.2, '#1a0600'), el(44, 26, 1, 2.6, '#1a0600'),
        el(23, 21, 0.6, 1.5, '#1a0600'), el(41, 37, 0.6, 1.5, '#1a0600'), ci(36, 16, 1.7, '#a8485a')],
    ]),
    // toothy maw
    p('M21 41 Q32 54 43 41 Q32 46 21 41Z', '#2a0810'),
    p('M24 42.4 L25.5 46 L27 43.4Z', '#f0e0c8'), p('M28.5 43.6 L30 47.4 L31.4 44Z', '#f0e0c8'), p('M33 44 L34.4 47.4 L35.8 43.6Z', '#f0e0c8'), p('M37.4 43.4 L38.6 46 L40 42.4Z', '#f0e0c8'),
    p('M27 49 L28.4 46.6 L29.8 49.6Z', '#d8c8b0'), p('M34.4 49.6 L35.8 46.6 L37 49Z', '#d8c8b0'),
  ].join('')),
  // 점액 군주 — 몸속이 비치는 보라·초록 거대 점액, 정수리에 비스듬히 반쯤 가라앉은 금관, 노란 성난 눈, 몸속에 떠 있는 해골·갈비·뼈다귀. 몸이 천천히 출렁이고 왕관이 함께 오르내린다
  slime_lord: C([
    // puddle
    el(32, 57.6, 29, 4.6, '#2a1a3a'), el(46, 58.6, 8, 1.8, '#6ad04a44'),
    // bones floating inside (behind the translucent body)
    ci(20, 45, 5.4, '#e8e0d0'), rc(17, 48, 6, 3.6, '#e8e0d0'), ci(18.2, 44.8, 1.6, '#3a1a4a'), ci(22, 44.8, 1.6, '#3a1a4a'), p('M20 47 L19.4 48.2 L20.6 48.2Z', '#3a1a4a'),
    st('M18.4 50.4 L18.4 51.6 M20 50.4 L20 51.6 M21.6 50.4 L21.6 51.6', '#3a1a4a', 0.6),
    st('M38 41 Q44 40 46 44 M37.4 44.4 Q43.4 43.4 45.6 47.4 M37.4 48 Q42.6 47 44.6 50.6', '#e8e0d0', 1.4), st('M36.6 40 L36.6 50', '#e8e0d0', 1.6),
    st('M27 53 L37 50.4', '#e8e0d0', 1.6), ci(26.6, 52.4, 1.2, '#e8e0d0'), ci(27, 54, 1.2, '#e8e0d0'), ci(37.4, 49.6, 1.2, '#e8e0d0'), ci(37.6, 51.2, 1.2, '#e8e0d0'),
    // 몸이 출렁인다: 왕관·윤기·눈이 같이 움직인다
    F([[8, 0], [10, 1], [12, 2], [10, 1]].map(([T, W]) => [
      // crown (lower half sinks under the slime surface)
      p(`M21.6 ${T + 9} L20.4 ${T - 3} L25.6 ${T + 1.6} L28.6 ${T - 7.4} L32.6 ${T + 0.6} L37 ${T - 6} L39 ${T + 2.6} L44 ${T - 2.6} L43.6 ${T + 9}Z`, '#e8b830'),
      p(`M28.6 ${T - 7.4} L32.6 ${T + 0.6} L30.4 ${T + 2}Z`, '#fff0a0'), ci(28.6, T - 7.4, 1, '#fff0a0'), ci(37, T - 6, 1, '#fff0a0'), ci(20.4, T - 3, 0.9, '#fff0a0'), ci(44, T - 2.6, 0.9, '#fff0a0'),
      ci(26.6, T + 3.6, 1.5, '#d8283a'), ci(33, T + 3, 1.7, '#3aa0e0'), ci(39.4, T + 3.8, 1.4, '#d8283a'),
      // body
      p(d12blob(32, 57, 56 + W * 2, 48 - T + 2), '#7a3aa8c8'),
      p(d12blob(32, 56, 44 + W * 2, 30 - W), '#70e050a0'),
      st(d12blob(32, 57, 56 + W * 2, 48 - T + 2), '#c490f0', 1.2),
      p(`M${10 - W} ${T + 30} Q${11 - W} ${T + 16} ${21} ${T + 9} Q${15 - W * 0.5} ${T + 18} ${14 - W} ${T + 31}Z`, '#e8d0ff88'), ci(24, T + 8.6, 1.4, '#f4e8ff'),
      // eyes
      el(25, T + 18, 4.2, 3.6, '#1a0a26'), el(39.6, T + 18, 4.2, 3.6, '#1a0a26'),
      el(25, T + 18, 3.2, 2.6, '#e8ff5a'), el(39.6, T + 18, 3.2, 2.6, '#e8ff5a'), el(25.4, T + 18.2, 0.9, 2.2, '#1a0a26'), el(39.2, T + 18.2, 0.9, 2.2, '#1a0a26'),
      p(`M19.6 ${T + 13} L30 ${T + 15.6} L29.6 ${T + 16.8} L19.6 ${T + 14.6}Z`, '#2a0a3a'), p(`M45 ${T + 13} L34.6 ${T + 15.6} L35 ${T + 16.8} L45 ${T + 14.6}Z`, '#2a0a3a'),
      // grin
      p(`M24 ${T + 25} Q32 ${T + 31} 41 ${T + 25} Q32 ${T + 27.6} 24 ${T + 25}Z`, '#2a0a3a'),
    ]), 2000),
    // bubbles
    ci(48, 36, 1.6, '#c8f0a066'), ci(14, 40, 1.2, '#c8f0a066'), ci(44, 52, 1, '#c8f0a066'),
  ].join('')),

  // 점액 새끼 — 점액 군주에게서 떨어져 나온 보라·초록 작은 방울, 동그란 두 눈, 꼭지 하나. 통통 튀어 오른다
  slime_spawn: C([
    // 통통: 섬 → 움츠림 → 늘어나며 뜸 → 꼭대기 → 내려옴
    F([[56, 33, 24, 0], [56, 38, 18, 1], [49, 28, 27, 2], [43, 31, 25, 3], [49, 28, 27, 2]].map(([base, w, h, k]) => {
      const top = base - h, ey = b4n(base - h * 0.52);
      return [
        el(32, 58.6, b4n([15, 17, 11, 8.6][k]), b4n([2.6, 2.8, 2, 1.6][k]), '#2a1a3a'),
        p(d12blob(32, base, w, h), '#7a3aa8d0'),
        p(d12blob(32, base - 0.6, w * 0.74, h * 0.5), '#70e050a0'),
        st(d12blob(32, base, w, h), '#c490f0', 1.1),
        // top nub
        p(`M30 ${b4n(top + 1.4)} Q31.6 ${b4n(top - 4)} 34.4 ${b4n(top - 3.4)} Q33 ${b4n(top - 1)} 34 ${b4n(top + 1.4)}Z`, '#7a3aa8'),
        // gloss
        p(`M${b4n(32 - w * 0.36)} ${b4n(base - h * 0.4)} Q${b4n(32 - w * 0.34)} ${b4n(base - h * 0.82)} ${b4n(32 - w * 0.1)} ${b4n(base - h * 0.92)} Q${b4n(32 - w * 0.26)} ${b4n(base - h * 0.74)} ${b4n(32 - w * 0.26)} ${b4n(base - h * 0.38)}Z`, '#e8d0ff99'),
        // eyes
        el(b4n(32 - w * 0.17), ey, 3.4, 3.8, '#f4fff0'), el(b4n(32 + w * 0.17), ey, 3.4, 3.8, '#f4fff0'),
        ci(b4n(32 - w * 0.15), b4n(ey + 0.6), 1.8, '#1a0a26'), ci(b4n(32 + w * 0.19), b4n(ey + 0.6), 1.8, '#1a0a26'),
        ci(b4n(32 - w * 0.17 - 0.8), b4n(ey - 0.6), 0.7, '#ffffff'), ci(b4n(32 + w * 0.17 - 0.8), b4n(ey - 0.6), 0.7, '#ffffff'),
        p(`M29.6 ${b4n(ey + 5)} Q32 ${b4n(ey + 7)} 34.4 ${b4n(ey + 5)}Z`, '#2a0a3a'),
      ];
    })),
  ].join('')),


  // ── Ch2 Boss ──

  // 공허의 심장 — 대동맥 관이 솟은 검은 수정 심장, 갈라진 틈으로 새는 자홍빛, 가운데 세로로 찢어진 눈, 아래로 늘어진 공허 덩굴. 쿵-쿵 고동치며 빛이 번지고 눈동자가 좁아진다
  void_heart: C([
    // 고동치는 후광
    F([
      [],
      p('M32 60.9 Q7.4 45.2 6.2 27.3 Q6.2 11.6 19.7 10.5 Q27.5 10.5 32 18.3 Q36.5 10.5 44.3 10.5 Q57.8 11.6 57.8 27.3 Q56.6 45.2 32 60.9Z', '#ff40c033'),
      [],
      p('M32 59.4 Q8.7 44.6 7.6 27.6 Q7.6 12.8 19.3 11.9 Q26.7 11.9 32 19.2 Q36.2 11.9 43.7 11.9 Q56.4 12.8 56.4 27.6 Q55.3 44.6 32 59.4Z', '#ff40c022'),
    ]),
    // void tendrils (wiggle)
    F([
      [st('M24 50 Q20 56 24 62', '#4a1c52', 2.4), st('M40 50 Q44 56 40 62', '#4a1c52', 2.4), st('M32 57 Q31 60 33 63', '#4a1c52', 2)],
      [st('M24 50 Q18 55 21 62', '#4a1c52', 2.4), st('M40 50 Q46 55 43 62', '#4a1c52', 2.4), st('M32 57 Q34 60 31 63', '#4a1c52', 2)],
      [st('M24 50 Q21 57 26 62', '#4a1c52', 2.4), st('M40 50 Q43 57 38 62', '#4a1c52', 2.4), st('M32 57 Q31 60 33 63', '#4a1c52', 2)],
      [st('M24 50 Q19 56 22 62', '#4a1c52', 2.4), st('M40 50 Q45 56 42 62', '#4a1c52', 2.4), st('M32 57 Q34 60 31 63', '#4a1c52', 2)],
    ]),
    // aorta tubes
    p('M23 16 L21 5 Q21 2 24 2 L27 2 Q29 2 28.5 5 L28 16Z', '#4a1c52'), el(24.7, 2.6, 3.4, 1.4, '#120614'),
    p('M35 16 L36 8 Q37 4 41 4 L47 4 Q50 4 50 7 L49.5 9 L42 9 Q40.5 9 40.4 11 L40 18Z', '#4a1c52'), el(48.6, 6.5, 1.4, 2.6, '#120614'),
    p('M24 15 L22.5 6 L24.5 6 L25.5 15Z', '#5a2a66'), p('M37 15 L37.8 8 Q38.4 6 41 6 L42 6 Q39.5 7 39 10 L38.5 16Z', '#5a2a66'),
    // crystal heart body
    p('M32 58 Q10 44 9 28 Q9 14 21 13 Q28 13 32 20 Q36 13 43 13 Q55 14 55 28 Q54 44 32 58Z', '#2c1036'),
    p('M32 54 Q14 42 13 29 Q13 18 22 17 Q28 17 32 23 Q36 17 42 17 Q51 18 51 29 Q50 42 32 54Z', '#40184e'),
    p('M13 29 Q13 18 22 17 L24 22 L17 30Z', '#5a2a66'), p('M42 17 Q51 18 51 29 L46 26Z', '#4a1e56'),
    p('M17 30 L24 22 L26 34Z', '#3e1a4a'), p('M46 26 L51 29 Q50 42 40 48Z', '#24102c'),
    ci(19, 20, 1.2, '#c890e0'),
    // veins
    st('M22 40 Q18 44 16 40 M42 40 Q46 44 48 40 M26 28 Q22 26 20 30 M38 28 Q42 26 44 30', '#ff40c066', 1),
    // glowing crack
    p('M32 22 L30 28 L33 31 L29 38 L32 42 L30 50 L34 42 L31 38 L35 31 L32 28Z', '#ff40c0'),
    // core eye
    F([
      [el(32, 35, 7, 6, '#ff40c044'), el(32, 35, 5.4, 4.4, '#140410'), el(32, 35, 4.4, 3.6, '#ff58d0'), el(32, 35, 1.2, 3.4, '#140410'), ci(30.6, 33.6, 0.8, '#ffe0f8')],
      [el(32, 35, 9, 7.6, '#ff40c055'), el(32, 35, 5.4, 4.4, '#140410'), el(32, 35, 4.4, 3.6, '#ff90e8'), el(32, 35, 0.6, 3.4, '#140410'), ci(30.6, 33.6, 0.8, '#ffffff')],
      [el(32, 35, 7, 6, '#ff40c044'), el(32, 35, 5.4, 4.4, '#140410'), el(32, 35, 4.4, 3.6, '#ff58d0'), el(32, 35, 1.2, 3.4, '#140410'), ci(30.6, 33.6, 0.8, '#ffe0f8')],
      [el(32, 35, 8, 6.8, '#ff40c04a'), el(32, 35, 5.4, 4.4, '#140410'), el(32, 35, 4.4, 3.6, '#ff70dc'), el(32, 35, 0.9, 3.4, '#140410'), ci(30.6, 33.6, 0.8, '#ffe0f8')],
    ]),
    // orbiting shards
    p('M6 44 L9 40 L10 47Z', '#5a2a66'), p('M56 10 L60 13 L55 15Z', '#5a2a66'), p('M58 46 L61 50 L56 50Z', '#4a1e56'),
  ].join('')),

  // 차원의 지배자 — 크게 휜 두 쌍의 뿔과 이마의 셋째 눈, 가슴에 열린 차원의 균열, 손 위에 띄운 균열 구슬, 등 뒤 허공이 찢어진 틈. 틈과 가슴 균열이 일렁이고 셋째 눈이 크게 뜨인다
  abyss_lord: C([
    // 등 뒤 허공의 찢어진 틈
    F([
      [p('M5 6 L10 14 L6 20 L11 28 L7 36 L13 28 L9 20 L13 13Z', '#b080ff55'), p('M7 9 L10 14 L8 20 L11 27 L10 21 L12 14Z', '#f0e8ff'),
        p('M58 30 L54 38 L59 44 L53 52 L57 60 L51 52 L56 44 L51 37Z', '#b080ff55'), p('M57 33 L54 38 L57 44 L54 51 L55 44 L52 38Z', '#f0e8ff')],
      [p('M4 6 L11 14 L5 20 L12 28 L6 37 L14 28 L8 20 L14 13Z', '#b080ff66'), p('M7 9 L10.5 14 L7.5 20 L11.5 27 L10 21 L12.5 14Z', '#f0e8ff'),
        p('M59 30 L53 38 L60 44 L52 52 L58 61 L50 52 L57 44 L50 37Z', '#b080ff66'), p('M57 33 L53.5 38 L57.5 44 L53.5 51 L55 44 L51.5 38Z', '#f0e8ff')],
      [p('M5 5 L10 13 L6 20 L11 29 L7 37 L13 29 L9 20 L13 12Z', '#b080ff55'), p('M7.5 8 L10 13 L8 20 L11 28 L10 21 L12 13Z', '#d8c8ff'),
        p('M58 29 L54 38 L59 45 L53 53 L57 60 L51 53 L56 45 L51 37Z', '#b080ff55'), p('M57 32 L54 38 L57 45 L54 52 L55 45 L52 38Z', '#d8c8ff')],
      [p('M5 6 L10 14 L6 20 L11 28 L7 36 L13 28 L9 20 L13 13Z', '#b080ff44'), p('M7 9 L10 14 L8 20 L11 27 L10 21 L12 14Z', '#e0d4ff'),
        p('M58 30 L54 38 L59 44 L53 52 L57 60 L51 52 L56 44 L51 37Z', '#b080ff44'), p('M57 33 L54 38 L57 44 L54 51 L55 44 L52 38Z', '#e0d4ff')],
    ]),
    // tattered cape
    p('M13 62 L17 30 L47 30 L51 62 L45 57 L39 62 L32 57 L25 62 L19 57Z', '#1a1030'),
    // armored body
    p('M20 62 L21 33 Q32 27 43 33 L44 62Z', '#241c44'),
    p('M24 62 L25 36 Q32 32 39 36 L40 62Z', '#342a5c'),
    rc(20, 50, 24, 3, '#120c24'),
    // chest rift
    p('M32 33 L37 40 L34.5 44 L38 50 L32 58 L27 50 L30 44 L26.5 40Z', '#120c24'),
    F([
      [p('M32 35 L35.5 40 L33.4 44 L36.4 50 L32 56 L28 50 L31 44 L28.4 40Z', '#9a6aff'), p('M32 38 L34 41 L32 44.5 L34.2 50 L32 53 L30 49 L31.6 44 L30 41Z', '#f0e8ff'),
        ci(29.6, 42, 0.5, '#ffffff'), ci(34.4, 47, 0.5, '#ffffff')],
      [p('M32 35 L35.5 40 L33.4 44 L36.4 50 L32 56 L28 50 L31 44 L28.4 40Z', '#b890ff'), p('M32 37 L34.6 41 L32.6 44.5 L35 50 L32 54 L29.4 49 L31.2 44 L29.4 41Z', '#ffffff'),
        ci(30, 46, 0.5, '#ffffff'), ci(34.2, 42, 0.5, '#ffffff')],
      [p('M32 35 L35.5 40 L33.4 44 L36.4 50 L32 56 L28 50 L31 44 L28.4 40Z', '#9a6aff'), p('M32 38 L34 41 L32 44.5 L34.2 50 L32 53 L30 49 L31.6 44 L30 41Z', '#f0e8ff'),
        ci(29.6, 49, 0.5, '#ffffff'), ci(34.4, 44, 0.5, '#ffffff')],
      [p('M32 35 L35.5 40 L33.4 44 L36.4 50 L32 56 L28 50 L31 44 L28.4 40Z', '#8a5af0'), p('M32 38.6 L33.6 41 L32 44.5 L33.8 50 L32 52.4 L30.4 49 L31.8 44 L30.4 41Z', '#e0d4ff'),
        ci(30, 43, 0.5, '#ffffff'), ci(34, 50, 0.5, '#ffffff')],
    ]),
    // spiked pauldrons
    p('M11 36 Q11 27 22 27 L25 34 Q17 33 14 39Z', '#342a5c'), p('M53 36 Q53 27 42 27 L39 34 Q47 33 50 39Z', '#342a5c'),
    p('M13 30 L9 21 L18 27Z', '#9a90a8'), p('M51 30 L55 21 L46 27Z', '#9a90a8'),
    p('M18 28 L17 22 L22 27Z', '#7a7088'), p('M46 28 L47 22 L42 27Z', '#7a7088'),
    // left arm hanging, claws
    p('M18 34 L12 46 L17 48 L23 38Z', '#241c44'), ci(14.5, 48, 2.6, '#2a2050'),
    st('M13 49.5 L12 53 M15 50 L15 54 M17 49.5 L18 53', '#9a90a8', 1),
    // right arm raised with rift orb
    p('M43 34 L51 27 L55 31 L47 38Z', '#241c44'), ci(53.5, 27.5, 2.6, '#2a2050'),
    st('M52 25.5 L51 22.5 M54 25 L54.4 22 M56 26.5 L58 24', '#9a90a8', 1),
    F([
      [ci(54, 17, 5, '#b080ff44'), ci(54, 17, 3, '#e0d0ff'), ci(54, 17, 1.4, '#ffffff'), st('M48.5 17 Q54 13.5 59.5 17 Q54 20.5 48.5 17', '#b080ff', 0.7)],
      [ci(54, 17, 6, '#b080ff44'), ci(54, 17, 3.3, '#e0d0ff'), ci(54, 17, 1.6, '#ffffff'), st('M54 11.5 Q57.5 17 54 22.5 Q50.5 17 54 11.5', '#b080ff', 0.7)],
      [ci(54, 17, 5, '#b080ff44'), ci(54, 17, 3, '#e0d0ff'), ci(54, 17, 1.4, '#ffffff'), st('M48.5 17 Q54 13.5 59.5 17 Q54 20.5 48.5 17', '#b080ff', 0.7)],
      [ci(54, 17, 5.5, '#b080ff44'), ci(54, 17, 3.1, '#e0d0ff'), ci(54, 17, 1.5, '#ffffff'), st('M50 13 Q55 14 58 21 Q53 20 50 13', '#b080ff', 0.7)],
    ]),
    // horns (big pair)
    p('M26 12 Q15 11 10 3 Q8 0 7 3 Q9 15 25 17Z', '#9a90a8'), p('M38 12 Q49 11 54 3 Q56 0 57 3 Q55 15 39 17Z', '#9a90a8'),
    p('M25 14 Q14 13 9 5 Q10 13 25 16Z', '#6a6078'), p('M39 14 Q50 13 55 5 Q54 13 39 16Z', '#6a6078'),
    // head
    p('M25 14 Q25 7 32 6 Q39 7 39 14 L38 22 L34 27 L32 28 L30 27 L26 22Z', '#2a2050'),
    p('M32 6 Q39 7 39 14 L38 22 L34 27 L32 28Z', '#1c1638'),
    // lower horns curling down by the jaw
    p('M26 19 Q19 20 18 28 Q21 24 26.5 22.5Z', '#7a7088'), p('M38 19 Q45 20 46 28 Q43 24 37.5 22.5Z', '#7a7088'),
    // eyes (slanted, glowing)
    ci(28.4, 17.6, 2.8, '#b080ff44'), ci(35.6, 17.6, 2.8, '#b080ff44'),
    p('M25.6 16.4 L30.8 17.6 L29.8 19 L26.4 18.2Z', '#e8dcff'), p('M38.4 16.4 L33.2 17.6 L34.2 19 L37.6 18.2Z', '#e8dcff'),
    // jagged glowing mouth
    st('M28.6 23.4 L30 24.4 L31.2 23.4 L32 24.6 L32.8 23.4 L34 24.4 L35.4 23.4', '#c8a8ff', 0.8),
    // 이마의 셋째 눈
    F([
      [el(32, 11.5, 1.3, 2.4, '#e8dcff'), el(32, 11.5, 0.5, 1.6, '#3a1a6a')],
      [el(32, 11.5, 1.3, 2.4, '#e8dcff'), el(32, 11.5, 0.5, 1.6, '#3a1a6a')],
      [ci(32, 11.5, 3.4, '#b080ff55'), el(32, 11.5, 1.9, 3, '#ffffff'), el(32, 11.5, 0.7, 2.2, '#3a1a6a')],
      [st('M32 9.4 L32 13.6', '#b080ff', 0.9)],
    ]),
  ].join('')),

  // Ch3 Regular
  // 광폭한 도살자 — 꿰맨 자루 가면(짝짝이 눈구멍), 피 튄 앞치마의 거구, 머리 위로 치켜든 큰 식칼과 사슬 갈고리. 식칼이 흔들리며 피가 떨어지고, 핏발 선 눈이 실룩이며 거친 콧김을 뿜는다
  mad_butcher: C([
    // huge body
    p('M8 62 Q6 38 18 30 L46 30 Q58 38 56 62Z', '#6a3a32'),
    p('M12 62 Q11 42 20 34 L28 33 Q18 42 18 62Z', '#7e4a40'),
    // apron
    p('M18 36 L46 36 L48 62 L16 62Z', '#d8ccb0'), p('M38 36 L46 36 L48 62 L40 62Z', '#b8aa8a'),
    st('M22 36 L26 30 M42 36 L38 30', '#8a7a5a', 1.4),
    rc(16, 44, 32, 2.5, '#8a7a5a'),
    // blood splatter
    p('M24 48 Q28 44 32 49 Q36 46 38 50 Q34 54 31 52 L30 58 L28.6 52 Q25 53 24 48Z', '#a01818'),
    ci(40, 40, 1.6, '#a01818'), ci(22, 40, 1.1, '#a01818'), ci(43, 55, 1.3, '#a01818'), p('M41 55 L41.6 60 L42.4 55Z', '#a01818'),
    // left arm with meat hook
    p('M16 34 L8 46 L14 50 L22 40Z', '#c88a74'), p('M16 34 L10 43 L12 44 L19 36Z', '#d8a08a'),
    ci(11, 49, 3.4, '#c88a74'),
    st('M11 52 L11 55 M11 55.5 L11 57.5', '#7a7a84', 1.2),
    st('M11 58 Q11 63 7 62 Q4 61 5 57', '#b0b0ba', 1.8), p('M5 57 L3.6 55 L6.4 56Z', '#b0b0ba'),
    // right arm raised
    p('M44 34 L50 20 L56 22 L50 38Z', '#c88a74'), p('M47 30 L51 21 L53 22 L49 32Z', '#d8a08a'),
    // sack hood head
    p('M21 24 Q19 9 32 7 Q45 9 43 24 Q43 32 32 33 Q21 32 21 24Z', '#a88a5a'),
    p('M32 7 Q45 9 43 24 Q43 32 32 33 Q38 22 32 7Z', '#8a6e44'),
    st('M32 7 L32 12 M29 9 L35 11 M29 11 L35 9 M22 20 Q26 22 24 27', '#4a3420', 0.7),
    rc(23, 29, 18, 3, '#6a4a2a'), p('M40 30 L45 33 L43 35 L39 31Z', '#6a4a2a'),
    // mismatched eye holes
    p('M24 15 Q28 13 31 16 Q30 21 26 21 Q23 19 24 15Z', '#1a0a06'),
    ci(36.5, 17.5, 2.4, '#1a0a06'),
    st('M23.5 14 L24.5 16 M26 12.6 L26.6 14.6 M29 12.8 L28.8 14.8 M31.4 15 L30 16', '#4a3420', 0.6),
    // 핏발 선 눈이 실룩인다
    F([
      [ci(27.2, 17.2, 2.3, '#fff0e0'), ci(27.6, 17.4, 1, '#c81818'), ci(27.6, 17.4, 0.4, '#1a0000'), ci(36.6, 17.6, 1.2, '#fff0e0'), ci(36.8, 17.6, 0.5, '#c81818'),
        st('M25.4 16.4 L26.4 17 M25.6 18.6 L26.4 18', '#e04040', 0.35)],
      [ci(27.2, 17.2, 2.5, '#fff0e0'), ci(27, 17, 0.8, '#c81818'), ci(27, 17, 0.35, '#1a0000'), ci(36.6, 17.6, 1.2, '#fff0e0'), ci(36.4, 17.4, 0.5, '#c81818'),
        st('M25.4 16.4 L26.4 17 M25.6 18.6 L26.4 18', '#e04040', 0.35)],
      [ci(27.2, 17.2, 2.3, '#fff0e0'), ci(27.6, 17.4, 1, '#c81818'), ci(27.6, 17.4, 0.4, '#1a0000'), ci(36.6, 17.6, 1.2, '#fff0e0'), ci(36.8, 17.6, 0.5, '#c81818'),
        st('M25.4 16.4 L26.4 17 M25.6 18.6 L26.4 18', '#e04040', 0.35)],
      [ci(27.2, 17.2, 2.3, '#fff0e0'), ci(28, 17.6, 1.1, '#c81818'), ci(28, 17.6, 0.45, '#1a0000'), ci(36.6, 17.6, 1.2, '#fff0e0'), ci(37, 17.8, 0.5, '#c81818'),
        st('M25.4 16.4 L26.4 17 M25.6 18.6 L26.4 18', '#e04040', 0.35)],
    ]),
    // stitched grin
    p('M25 24 L39 23 L38 26 L26 26.4Z', '#1a0a06'),
    p('M27 24 L28 25.8 L29 24Z', '#e8dcc0'), p('M31 23.8 L32 25.6 L33 23.8Z', '#e8dcc0'), p('M35 23.6 L36 25.4 L37 23.5Z', '#e8dcc0'),
    st('M26 22.6 L26.6 27.4 M29 22.4 L29.4 27.4 M32 22.2 L32.2 27.4 M35 22 L35.2 27.2 M38 21.8 L38 27', '#4a3420', 0.55),
    // 콧김
    F([
      [],
      [ci(23, 27, 1.6, '#e8e0d866'), ci(20.6, 28.4, 1.2, '#e8e0d844')],
      [ci(21, 28, 2, '#e8e0d855'), ci(18, 29.6, 1.5, '#e8e0d833')],
      [],
    ]),
    // cleaver (sways) + blood drip
    F([
      [rc(50.6, 11, 3, 12, '#5a3018'), p('M50 13 L48 1 L62 0 L63 13Z', '#9aa2aa'), p('M60 0.2 L62 0 L63 13 L61 13Z', '#e0e6ec'), ci(51.6, 4, 1.4, '#3a2a2a'),
        p('M60.6 7 L63 7 L63 13 L60.6 13Z', '#a01818'), p('M61.6 13 Q62.4 15 61.8 16.2 Q61 15 61.6 13Z', '#a01818')],
      [rc(50.6, 10, 3, 13, '#5a3018'), p('M49.6 12 L47 0.4 L61 -1 L62.6 12Z', '#9aa2aa'), p('M59 -0.8 L61 -1 L62.6 12 L60.6 12Z', '#e0e6ec'), ci(51, 3, 1.4, '#3a2a2a'),
        p('M60.2 6 L62.6 6 L62.6 12 L60.4 12Z', '#a01818'), p('M61.6 13 Q62.4 16.5 61.8 18 Q61 16.5 61.6 13Z', '#a01818')],
      [rc(50.6, 11, 3, 12, '#5a3018'), p('M50 13 L48 1 L62 0 L63 13Z', '#9aa2aa'), p('M60 0.2 L62 0 L63 13 L61 13Z', '#e0e6ec'), ci(51.6, 4, 1.4, '#3a2a2a'),
        p('M60.6 7 L63 7 L63 13 L60.6 13Z', '#a01818'), ci(61.8, 21, 0.8, '#a01818')],
      [rc(50.6, 11.5, 3, 11.5, '#5a3018'), p('M50.4 13.5 L49 1.6 L63 1 L63.4 13.5Z', '#9aa2aa'), p('M61 1.1 L63 1 L63.4 13.5 L61.4 13.5Z', '#e0e6ec'), ci(52, 4.6, 1.4, '#3a2a2a'),
        p('M61 7.5 L63.4 7.5 L63.4 13.5 L61 13.5Z', '#a01818'), ci(61.8, 27, 0.8, '#a01818')],
    ]),
    ci(52.4, 22, 3.6, '#c88a74'), st('M50 21 L54.8 21 M50 23 L54.8 23', '#9a6450', 0.6),
  ].join('')),

  // 흑요암 골렘 — 웅크린 거구, 땅을 짚은 바위 주먹, 어깨 사이에 파묻힌 머리의 외눈, 유리 같은 검은 면에 흐르는 용암 균열. 균열이 맥박치듯 밝아지고 불티가 피어오른다
  obsidian_golem: C([
    // torso
    p('M17 22 L47 22 L53 44 L45 56 L19 56 L11 44Z', '#1c1c26'),
    p('M17 22 L32 27 L20 40Z', '#363648'), p('M47 22 L32 27 L44 40Z', '#262634'), p('M20 40 L32 27 L44 40 L32 52Z', '#383850'),
    st('M22 30 L28 34', '#6a6a90', 0.8),
    // legs
    p('M19 54 L29 54 L29 62 L17 62Z', '#262634'), p('M35 54 L45 54 L47 62 L35 62Z', '#1c1c26'),
    // arms
    p('M7 28 L18 32 L17 47 L5 47Z', '#1c1c26'), p('M57 28 L46 32 L47 47 L59 47Z', '#1c1c26'),
    p('M7 28 L12 30 L10 46 L5 47Z', '#363648'), p('M57 28 L52 30 L54 46 L59 47Z', '#262634'),
    // fists on ground
    p('M1 47 L17 44 L19 54 L15 61 L3 61 L0 54Z', '#2e2e3e'), p('M63 47 L47 44 L45 54 L49 61 L61 61 L64 54Z', '#2e2e3e'),
    p('M1 47 L17 44 L9 51Z', '#5a5a7c'), p('M63 47 L47 44 L55 51Z', '#4a4a66'),
    st('M5 55 L5 60 M9 54 L9 61 M13 54 L13 60 M51 54 L51 60 M55 54 L55 61 M59 55 L59 60', '#0c0c10', 0.8),
    // boulder shoulders
    p('M3 30 L8 15 L22 12 L27 23 L18 33Z', '#2e2e3e'), p('M61 30 L56 15 L42 12 L37 23 L46 33Z', '#2e2e3e'),
    p('M8 15 L22 12 L15 22Z', '#5a5a7c'), p('M56 15 L42 12 L49 22Z', '#4a4a66'),
    p('M3 30 L15 22 L18 33Z', '#1c1c24'), p('M61 30 L49 22 L46 33Z', '#1c1c26'),
    st('M10 16 L17 14', '#9a9ac8', 0.8), st('M45 14 L52 15', '#8a8ab0', 0.7),
    // sunken head
    p('M24 25 L25 13 L39 13 L40 25 L32 29Z', '#44445c'), p('M32 13 L39 13 L40 25 L32 29Z', '#30304a'), st('M26 14 L31 13.4', '#9a9ac8', 0.7), st('M28 26 L32 24.6 L36 26', '#0e0e12', 0.9),
    p('M24.5 16 L39.5 16 L38.6 19 L25.4 19Z', '#0e0e12'),
    // 용암 균열과 외눈이 맥박친다
    F([
      [ci(32, 20.5, 5, '#ff6a1a44'), ci(32, 20.5, 2.7, '#ff6a1a'), ci(32, 20.5, 1.4, '#ffe080'),
        st('M32 30 L29 35 L33 38 L30 44 M33 38 L38 41 M29 35 L24 36', '#ff6a1a', 1.6), st('M32 30 L29 35 L33 38 L30 44', '#ffc040', 0.6),
        st('M12 20 L15 24 L13 28 M52 20 L49 24 L51 28', '#ff6a1a', 1.2), st('M6 51 L10 50 L12 53 M58 51 L54 50 L52 53', '#ff6a1a', 1),
        st('M22 58 L25 60 M40 58 L42 61', '#ff6a1a', 0.9)],
      [ci(32, 20.5, 6, '#ff8a2a55'), ci(32, 20.5, 2.9, '#ff8a2a'), ci(32, 20.5, 1.6, '#fff0b0'),
        st('M32 30 L29 35 L33 38 L30 44 M33 38 L38 41 M29 35 L24 36', '#ff8a2a', 1.8), st('M32 30 L29 35 L33 38 L30 44 M33 38 L38 41', '#ffe080', 0.8),
        st('M12 20 L15 24 L13 28 M52 20 L49 24 L51 28', '#ff8a2a', 1.4), st('M6 51 L10 50 L12 53 M58 51 L54 50 L52 53', '#ff8a2a', 1.2),
        st('M22 58 L25 60 M40 58 L42 61', '#ff8a2a', 1)],
      [ci(32, 20.5, 5, '#ff6a1a44'), ci(32, 20.5, 2.7, '#ff6a1a'), ci(32, 20.5, 1.4, '#ffe080'),
        st('M32 30 L29 35 L33 38 L30 44 M33 38 L38 41 M29 35 L24 36', '#ff6a1a', 1.6), st('M32 30 L29 35 L33 38 L30 44', '#ffc040', 0.6),
        st('M12 20 L15 24 L13 28 M52 20 L49 24 L51 28', '#ff6a1a', 1.2), st('M6 51 L10 50 L12 53 M58 51 L54 50 L52 53', '#ff6a1a', 1),
        st('M22 58 L25 60 M40 58 L42 61', '#ff6a1a', 0.9)],
      [ci(32, 20.5, 4.4, '#c84a1033'), ci(32, 20.5, 2.5, '#d8501a'), ci(32, 20.5, 1.2, '#ffc040'),
        st('M32 30 L29 35 L33 38 L30 44 M33 38 L38 41 M29 35 L24 36', '#c84a10', 1.4), st('M32 30 L29 35 L33 38 L30 44', '#ff8a2a', 0.5),
        st('M12 20 L15 24 L13 28 M52 20 L49 24 L51 28', '#c84a10', 1.1), st('M6 51 L10 50 L12 53 M58 51 L54 50 L52 53', '#c84a10', 0.9),
        st('M22 58 L25 60 M40 58 L42 61', '#c84a10', 0.8)],
    ]),
    // 불티
    F([
      [ci(20, 10, 0.9, '#ffb040'), ci(46, 8, 0.7, '#ff8a2a')],
      [ci(19, 7, 0.8, '#ffb040'), ci(47, 5, 0.6, '#ff8a2a'), ci(30, 9, 0.6, '#ffc060')],
      [ci(20, 4, 0.6, '#ffb04099'), ci(46, 3, 0.5, '#ff8a2a99'), ci(31, 6, 0.6, '#ffc060')],
      [ci(32, 3, 0.5, '#ffc06099')],
    ]),
  ].join('')),

  // 고대 룬술사 — 대머리에 금 머리띠, 이마의 룬 문신, 허리까지 내려온 흰 수염, 청금석 로브와 금 깃, 고리 지팡이, 주위를 떠도는 룬 석판. 석판이 오르내리고 룬과 지팡이 보석이 번갈아 빛난다
  karnak_runemaster: C([
    // staff (left)
    rc(8.6, 12, 2.6, 50, '#6a4a2a'), rc(8.6, 12, 1, 50, '#8a6a3a'),
    st('M9.9 2.5 A5 5 0 1 0 9.91 2.5', '#d8b04a', 1.6),
    // robe
    p('M13 62 L18 32 Q32 26 46 32 L51 62Z', '#24418a'),
    p('M22 62 L24 34 Q32 30 40 34 L42 62Z', '#3a62b8'),
    rc(29.5, 44, 5, 18, '#d8b04a'), st('M32 47 L32 51 M30.5 49 L33.5 49 M32 54 L30.5 57 L33.5 57Z', '#24418a', 0.8),
    p('M13 62 L14 57 L50 57 L51 62Z', '#d8b04a'),
    // staff hand
    p('M20 34 L12 40 L14 44 L22 38Z', '#24418a'), ci(11, 41, 2.6, '#b8865a'),
    // broad gold collar
    p('M16 34 Q32 46 48 34 L46 30 Q32 39 18 30Z', '#d8b04a'), p('M18 33 Q32 42 46 33 L45.4 31.6 Q32 40 18.6 31.6Z', '#a8841c'),
    ci(24, 36.4, 1, '#3a62b8'), ci(32, 39, 1.2, '#c83a2a'), ci(40, 36.4, 1, '#3a62b8'),
    // raised right hand with floating glyph
    p('M44 34 L52 28 L55 31 L47 38Z', '#24418a'), ci(54, 28.5, 2.6, '#b8865a'),
    // head
    el(32, 17, 7.5, 8.5, '#b8865a'), p('M32 8.5 Q39.5 9 39.5 17 Q39.5 24 32 25.5 Q36 17 32 8.5Z', '#9a6a44'),
    ci(29, 11, 1.6, '#d8a878'),
    rc(24.4, 12.6, 15.2, 2, '#d8b04a'), ci(32, 13.6, 1.4, '#3a62b8'),
    // heavy white brows + glowing eyes
    p('M24.5 16 L30.5 17 L30 18.4 L24 17.6Z', '#f4f0e8'), p('M39.5 16 L33.5 17 L34 18.4 L40 17.6Z', '#f4f0e8'),
    el(28, 19.4, 1.6, 0.9, '#ffd060'), el(36, 19.4, 1.6, 0.9, '#ffd060'),
    // long beard
    p('M24 21 Q26 26 32 26 Q38 26 40 21 Q42 30 38 38 Q35 44 32 50 Q29 44 26 38 Q22 30 24 21Z', '#e8e4dc'),
    p('M32 26 Q38 26 40 21 Q42 30 38 38 Q35 44 32 50Z', '#c8c2b6'),
    st('M28 30 Q29 36 31 42 M35 30 Q35 36 33 42', '#b0a898', 0.6),
    p('M27.6 22.6 Q32 21 36.4 22.6 Q32 24.4 27.6 22.6Z', '#5a3a24'),
    // 룬이 번갈아 빛난다 (이마 · 지팡이 · 손 위 글자)
    F([
      [st('M32 9.8 L32 12 M30.8 10.4 L33.2 11.4', '#ffb040', 0.7), ci(9.9, 7.5, 2.6, '#ffb04066'), ci(9.9, 7.5, 1.5, '#ffd060'),
        ci(55, 21, 4, '#ffb04033'), st('M53 18.5 L57 18.5 L55 23.5Z M55 18.5 L55 16.5', '#ffb040', 0.9)],
      [st('M32 9.8 L32 12 M30.8 10.4 L33.2 11.4', '#ffe080', 0.9), ci(32, 11, 2.2, '#ffb04044'), ci(9.9, 7.5, 2.6, '#ffb04066'), ci(9.9, 7.5, 1.5, '#ffd060'),
        ci(55, 20, 4, '#ffb04033'), st('M53 17.5 L57 17.5 L55 22.5Z M55 17.5 L55 15.5', '#ffb040', 0.9)],
      [st('M32 9.8 L32 12 M30.8 10.4 L33.2 11.4', '#ffb040', 0.7), ci(9.9, 7.5, 3.4, '#ffb04077'), ci(9.9, 7.5, 1.9, '#fff0a0'),
        ci(55, 19, 4.6, '#ffb04044'), st('M53 16.5 L57 16.5 L55 21.5Z M55 16.5 L55 14.5', '#ffe080', 1)],
      [st('M32 9.8 L32 12 M30.8 10.4 L33.2 11.4', '#ffb040', 0.7), ci(9.9, 7.5, 2.6, '#ffb04066'), ci(9.9, 7.5, 1.5, '#ffd060'),
        ci(55, 20, 4, '#ffb04033'), st('M53 17.5 L57 17.5 L55 22.5Z M55 17.5 L55 15.5', '#ffb040', 0.9)],
    ]),
    // 떠도는 룬 석판
    F([
      [rc(44, 2, 9, 11, '#a8845a'), rc(44, 2, 9, 2, '#c8a478'), st('M48.5 4.5 L48.5 11 M48.5 7 L46.5 5 M48.5 7 L50.5 5 M46.5 11 L50.5 11', '#ffb040', 0.9),
        rc(53, 40, 9, 11, '#a8845a'), rc(53, 40, 9, 2, '#c8a478'), st('M57.5 43 L57.5 49 M57.5 45 L60 43 M57.5 47 L55 45', '#ffb040', 0.9),
        rc(1, 22, 6, 8, '#8a6a44'), st('M2.5 24.5 L5.5 27.5 M5.5 24.5 L2.5 27.5', '#ffb040', 0.8)],
      [rc(44, 1, 9, 11, '#a8845a'), rc(44, 1, 9, 2, '#c8a478'), st('M48.5 3.5 L48.5 10 M48.5 6 L46.5 4 M48.5 6 L50.5 4 M46.5 10 L50.5 10', '#ffb040', 0.9),
        rc(53, 41, 9, 11, '#a8845a'), rc(53, 41, 9, 2, '#c8a478'), st('M57.5 44 L57.5 50 M57.5 46 L60 44 M57.5 48 L55 46', '#ffe080', 1),
        rc(1, 21, 6, 8, '#8a6a44'), st('M2.5 23.5 L5.5 26.5 M5.5 23.5 L2.5 26.5', '#ffb040', 0.8)],
      [rc(44, 2, 9, 11, '#a8845a'), rc(44, 2, 9, 2, '#c8a478'), st('M48.5 4.5 L48.5 11 M48.5 7 L46.5 5 M48.5 7 L50.5 5 M46.5 11 L50.5 11', '#ffe080', 1),
        rc(53, 40, 9, 11, '#a8845a'), rc(53, 40, 9, 2, '#c8a478'), st('M57.5 43 L57.5 49 M57.5 45 L60 43 M57.5 47 L55 45', '#ffb040', 0.9),
        rc(1, 22, 6, 8, '#8a6a44'), st('M2.5 24.5 L5.5 27.5 M5.5 24.5 L2.5 27.5', '#ffe080', 0.9)],
      [rc(44, 3, 9, 11, '#a8845a'), rc(44, 3, 9, 2, '#c8a478'), st('M48.5 5.5 L48.5 12 M48.5 8 L46.5 6 M48.5 8 L50.5 6 M46.5 12 L50.5 12', '#ffb040', 0.9),
        rc(53, 39, 9, 11, '#a8845a'), rc(53, 39, 9, 2, '#c8a478'), st('M57.5 42 L57.5 48 M57.5 44 L60 42 M57.5 46 L55 44', '#ffb040', 0.9),
        rc(1, 23, 6, 8, '#8a6a44'), st('M2.5 25.5 L5.5 28.5 M5.5 25.5 L2.5 28.5', '#ffb040', 0.8)],
    ]),
  ].join('')),

  // 태고의 환영 — 회오리 모래바람에서 솟은 상반신, 옆으로 휜 뿔이 달린 고대 짐승 두개골 가면, 불타는 눈구멍, 벌린 턱의 불꽃숨결, 모래 발톱. 모래 띠가 돌고 불꽃이 일렁이며 모래알이 흩날린다
  sirocco_phantom: C([
    // whirlwind body
    p('M6 22 Q32 34 58 22 Q54 40 42 52 Q36 58 33 63 Q31 56 26 52 Q12 40 6 22Z', '#b8844a'),
    p('M12 26 Q32 34 52 26 Q48 40 38 50 Q34 55 33 59 Q30 53 27 50 Q16 40 12 26Z', '#d8a860'),
    // 모래 띠가 돈다
    F([
      [st('M10 28 Q32 38 54 27', '#f0d090', 1.4), st('M16 38 Q32 45 48 37', '#8a5a30', 1.4), st('M22 47 Q32 51 42 46', '#f0d090', 1.2), st('M28 55 Q33 57 37 54', '#8a5a30', 1)],
      [st('M12 30 Q30 39 52 30', '#8a5a30', 1.4), st('M17 41 Q34 47 47 40', '#f0d090', 1.4), st('M24 50 Q33 53 40 49', '#8a5a30', 1.2), st('M29 57 Q33 58 36 56', '#f0d090', 1)],
      [st('M11 26 Q34 37 55 25', '#8a5a30', 1.4), st('M15 35 Q30 44 49 35', '#f0d090', 1.4), st('M21 44 Q32 50 43 44', '#8a5a30', 1.2), st('M27 53 Q32 56 38 52', '#f0d090', 1)],
      [st('M10 29 Q32 38 54 28', '#f0d090', 1.4), st('M16 39 Q33 46 48 38', '#f0d090', 1.4), st('M22 48 Q32 52 42 47', '#8a5a30', 1.2), st('M28 56 Q33 57.5 37 55', '#8a5a30', 1)],
    ]),
    // sand claws
    p('M14 30 Q6 34 3 42 Q8 38 12 38 Q9 42 9 46 Q14 40 18 36Z', '#c89850'), p('M50 30 Q58 34 61 42 Q56 38 52 38 Q55 42 55 46 Q50 40 46 36Z', '#c89850'),
    st('M3 42 L1 44 M9 46 L8 49 M61 42 L63 44 M55 46 L56 49', '#f0e4c8', 1.2),
    // shoulders
    p('M16 30 Q32 22 48 30 Q40 34 32 34 Q24 34 16 30Z', '#c89850'),
    // horns (sideways, curved)
    p('M24 12 Q12 12 6 6 Q3 4 3 8 Q6 16 24 17Z', '#e8dcc0'), p('M40 12 Q52 12 58 6 Q61 4 61 8 Q58 16 40 17Z', '#e8dcc0'),
    p('M24 15 Q10 14 4 8 Q6 15 24 17Z', '#b8a888'), p('M40 15 Q54 14 60 8 Q58 15 40 17Z', '#b8a888'),
    st('M12 11 L13 14.4 M17 12 L17.6 15.6 M52 11 L51 14.4 M47 12 L46.4 15.6', '#9a8a6a', 0.7),
    // beast skull
    p('M23 10 Q23 4 32 3 Q41 4 41 10 L40 20 Q38 26 32 27 Q26 26 24 20Z', '#f0e4c8'),
    p('M32 3 Q41 4 41 10 L40 20 Q38 26 32 27 Q36 16 32 3Z', '#d0c2a0'),
    st('M32 4 L32 9', '#b8a888', 0.8),
    // eye sockets
    p('M25 12 L30.6 14 L29.8 18 L25.6 17Z', '#2a1208'), p('M39 12 L33.4 14 L34.2 18 L38.4 17Z', '#2a1208'),
    // nasal slit
    p('M31 19 L32 21.4 L33 19Z', '#5a3a1a'),
    // open jaw
    p('M26 23 Q32 34 38 23 Q35 26 32 26 Q29 26 26 23Z', '#2a1208'),
    p('M26 23 L27.4 26 L28.4 24.2Z', '#f0e4c8'), p('M38 23 L36.6 26 L35.6 24.2Z', '#f0e4c8'),
    // 불타는 눈과 불꽃숨결
    F([
      [p('M26.5 16.6 Q27.4 12.6 28.6 15.4 Q29.4 14 29.2 16.8Z', '#ff8a1a'), ci(27.8, 16, 0.9, '#ffe060'),
        p('M37.5 16.6 Q36.6 12.6 35.4 15.4 Q34.6 14 34.8 16.8Z', '#ff8a1a'), ci(36.2, 16, 0.9, '#ffe060'),
        p('M28.6 27 Q32 25.6 35.4 27 Q37 34 32 40 Q34.6 33 32 31 Q30 34 30.8 38 Q27 33 28.6 27Z', '#ff5a1a'), p('M30.6 28 Q32 27.2 33.4 28 Q34 32 32 35 Q30 32 30.6 28Z', '#ffd040')],
      [p('M26.5 16.6 Q26.6 13.2 28 14.4 Q29.6 12.6 29.2 16.8Z', '#ff8a1a'), ci(27.8, 16, 0.9, '#ffe060'),
        p('M37.5 16.6 Q37.4 13.2 36 14.4 Q34.4 12.6 34.8 16.8Z', '#ff8a1a'), ci(36.2, 16, 0.9, '#ffe060'),
        p('M28.6 27 Q32 25.6 35.4 27 Q38 36 33 42 Q35 34 32.6 32 Q30.6 36 30 40 Q26.4 34 28.6 27Z', '#ff5a1a'), p('M30.6 28 Q32 27.2 33.4 28 Q34.4 33 32.4 37 Q30 33 30.6 28Z', '#ffd040')],
      [p('M26.5 16.6 Q27.8 12.2 29 14.8 Q29.6 13.6 29.2 16.8Z', '#ffa030'), ci(27.8, 16, 1, '#fff0a0'),
        p('M37.5 16.6 Q36.2 12.2 35 14.8 Q34.4 13.6 34.8 16.8Z', '#ffa030'), ci(36.2, 16, 1, '#fff0a0'),
        p('M28.6 27 Q32 25.6 35.4 27 Q36.4 33 31.4 39 Q33.6 33 31.6 31.4 Q29.8 33 31 37 Q27.6 32 28.6 27Z', '#ff5a1a'), p('M30.6 28 Q32 27.2 33.4 28 Q33.4 31.6 31.6 34 Q30.2 31 30.6 28Z', '#ffd040')],
      [p('M26.5 16.6 Q26.8 12.8 28.2 14.6 Q29.2 13 29.2 16.8Z', '#ff8a1a'), ci(27.8, 16, 0.9, '#ffe060'),
        p('M37.5 16.6 Q37.2 12.8 35.8 14.6 Q34.8 13 34.8 16.8Z', '#ff8a1a'), ci(36.2, 16, 0.9, '#ffe060'),
        p('M28.6 27 Q32 25.6 35.4 27 Q37.6 35 32.6 41 Q34.4 34 32.2 31.6 Q30.2 35 30.4 39 Q26.8 33.6 28.6 27Z', '#ff5a1a'), p('M30.6 28 Q32 27.2 33.4 28 Q34.2 32.4 32.2 36 Q30.2 32.4 30.6 28Z', '#ffd040')],
    ]),
    // 흩날리는 모래알
    F([
      [ci(4, 52, 0.8, '#e8c888'), ci(60, 54, 0.8, '#e8c888'), ci(8, 60, 0.6, '#e8c888'), ci(52, 60, 0.6, '#e8c888')],
      [ci(6, 50, 0.8, '#e8c888'), ci(58, 56, 0.8, '#e8c888'), ci(10, 58, 0.6, '#e8c888'), ci(50, 61, 0.6, '#e8c888')],
      [ci(8, 49, 0.8, '#e8c888'), ci(56, 57, 0.8, '#e8c888'), ci(13, 57, 0.6, '#e8c888'), ci(48, 61.5, 0.6, '#e8c888')],
      [ci(3, 54, 0.8, '#e8c888'), ci(61, 52, 0.8, '#e8c888'), ci(6, 61, 0.6, '#e8c888'), ci(54, 59, 0.6, '#e8c888')],
    ]),
  ].join('')),

  // 죽음의 사도 — 흰 사제복에 붉은 영대, 검은 두건 속 미소 짓는 해골, 머리 뒤의 부서진 검은 광륜, 머리 위로 휘어진 큰 낫, 축복하듯 든 뼈 손. 눈빛이 일렁이고 낫날이 번쩍이며 영대 끝이 나부낀다
  death_apostle: C([
    // broken black halo
    ci(32, 16, 16, '#ff304022'), st('M20 8 A14 14 0 0 1 44 8', '#ff304044', 5),
    st('M20 8 A14 14 0 0 1 44 8', '#4a1a22', 3), st('M46.5 13 A14 14 0 0 1 45 23', '#4a1a22', 3), st('M19 23 A14 14 0 0 1 17.6 12', '#4a1a22', 3),
    p('M32 0 L33.6 3 L30.4 3Z', '#4a1a22'), p('M22 3.4 L24.8 5 L21.8 6.6Z', '#4a1a22'), p('M42 3.4 L39.2 5 L42.2 6.6Z', '#4a1a22'),
    // scythe shaft
    st('M52 6 L48 62', '#2a1e1a', 2.6), st('M52 6 L48 62', '#4a3a30', 0.9),
    // white robe
    p('M12 62 L18 30 Q32 24 46 30 L52 62Z', '#c8c0b0'),
    p('M18 62 L22 32 Q32 28 42 32 L46 62Z', '#ece6da'),
    st('M26 36 L24 62 M38 36 L40 62', '#b0a898', 0.8),
    rc(18, 44, 28, 2.4, '#1a1418'),
    // red stole (hem flutters)
    p('M25 30 L29 30 L28 52 L24 52Z', '#a01828'), p('M35 30 L39 30 L40 52 L36 52Z', '#a01828'),
    st('M26.6 36 L26.2 40 M37.4 36 L37.8 40', '#e8c060', 0.7), ci(26.3, 44, 1, '#e8c060'), ci(37.7, 44, 1, '#e8c060'),
    F([
      [p('M24 52 L28 52 L27.6 57 L26 55.4 L24.2 57Z', '#a01828'), p('M36 52 L40 52 L40.2 57 L38.4 55.4 L36.6 57Z', '#a01828')],
      [p('M24 52 L28 52 L28.6 56.6 L26.8 55.4 L25.2 57.2Z', '#a01828'), p('M36 52 L40 52 L41.2 56.4 L39.2 55.4 L37.6 57.2Z', '#a01828')],
      [p('M24 52 L28 52 L28 57.4 L26.4 55.8 L24.6 57.6Z', '#a01828'), p('M36 52 L40 52 L40.8 57.4 L38.8 55.8 L37 57.6Z', '#a01828')],
      [p('M24 52 L28 52 L27.2 56.8 L25.6 55.4 L23.6 56.6Z', '#a01828'), p('M36 52 L40 52 L39.8 56.8 L38 55.4 L36.2 56.6Z', '#a01828')],
    ]),
    // blessing hand (left) — two bony fingers raised
    p('M20 34 L13 42 L17 45 L23 38Z', '#ece6da'), ci(14.6, 42, 2.2, '#e8dcc0'),
    st('M13.6 40.4 L12.4 35.6 M15.2 40 L15 35', '#e8dcc0', 1.1), st('M16.4 42.6 L18 42', '#e8dcc0', 1),
    // scythe hand (right)
    p('M44 34 L50 30 L52 35 L46 38Z', '#ece6da'), ci(50.6, 33, 2.3, '#e8dcc0'), st('M48.6 33.4 L52.4 33.6', '#b8aa90', 0.6),
    // hood
    p('M20 30 Q17 14 25 7 Q32 2 39 7 Q47 14 44 30 Q32 25 20 30Z', '#ece6da'),
    p('M32 3.4 Q39 5 41.6 10 Q46 18 44 30 Q38 27 34 27 Q40 16 32 3.4Z', '#c8c0b0'),
    p('M23 28 Q22 16 27 11 Q32 7 37 11 Q42 16 41 28 Q32 25 23 28Z', '#120c10'),
    // smiling skull
    el(32, 18, 6.2, 6.6, '#f4ecd8'), p('M27.6 21 L36.4 21 L35.6 26 L28.4 26Z', '#f4ecd8'),
    p('M32 11.4 Q38.2 12 38.2 18 Q38.2 22 36.4 23 L35.6 26 L32 26Z', '#d8ccb0'),
    el(29.2, 17.6, 2, 2.2, '#1a0a0a'), el(34.8, 17.6, 2, 2.2, '#1a0a0a'),
    p('M32 20 L31 22 L33 22Z', '#1a0a0a'),
    st('M28 23.2 Q32 25.6 36 23.2', '#1a0a0a', 0.8), st('M29.4 23.6 L29.6 25.4 M31.2 24.2 L31.2 26 M32.8 24.2 L32.8 26 M34.6 23.6 L34.4 25.4', '#1a0a0a', 0.45),
    // 눈빛이 일렁인다
    F([
      [ci(29.2, 17.8, 0.9, '#ff3040'), ci(34.8, 17.8, 0.9, '#ff3040')],
      [ci(29.2, 17.8, 1.5, '#ff304066'), ci(34.8, 17.8, 1.5, '#ff304066'), ci(29.2, 17.8, 1, '#ff6070'), ci(34.8, 17.8, 1, '#ff6070')],
      [ci(29.2, 17.8, 0.9, '#ff3040'), ci(34.8, 17.8, 0.9, '#ff3040')],
      [ci(29.2, 17.8, 0.6, '#c02030'), ci(34.8, 17.8, 0.6, '#c02030')],
    ]),
    // scythe blade arching over the head
    p('M53 5 Q40 0 22 6 Q16 8 12 14 Q22 8 34 7 Q44 7 52 9Z', '#9aa2ac'),
    p('M50 6 Q40 3 26 6 Q20 8 15 12 Q22 6.8 34 5.6 Q43 5.6 51 7.4Z', '#d8dee6'),
    rc(50, 4, 4, 5, '#2a1e1a'),
    F([
      [],
      [ci(22, 6.6, 0.9, '#ffffff'), st('M22 3.6 L22 9.6 M19 6.6 L25 6.6', '#ffffff', 0.6)],
      [ci(38, 4.4, 0.7, '#ffffff')],
      [],
    ]),
  ].join('')),

  // 심연의 군림자 — 가시 돋친 검은 옥좌에 앉은 거구, 뿔 달린 금관, 그늘진 얼굴의 붉은 눈, 금테 두른 흑철 갑옷과 팔걸이에 늘어진 진홍 망토, 보석 홀. 옥좌의 홈이 붉게 맥동하고 눈이 타오르며 홀 보석이 반짝인다
  isaris_overlord: C([
    // throne back
    p('M8 54 L8 16 L13 4 L18 13 L24 2 L32 9 L40 2 L46 13 L51 4 L56 16 L56 54Z', '#2c2a3a'),
    p('M12 50 L12 18 L16 10 L20 16 L26 7 L32 13 L38 7 L44 16 L48 10 L52 18 L52 50Z', '#3c394e'),
    st('M8 16 L13 4 L18 13 L24 2 L32 9 L40 2 L46 13 L51 4 L56 16', '#c09a2a', 1),
    // 옥좌 홈이 붉게 맥동한다
    F([
      [st('M16 20 L16 44 M48 20 L48 44', '#c0203088', 1.4), ci(32, 6.4, 1.4, '#ff3040')],
      [st('M16 20 L16 44 M48 20 L48 44', '#ff3040aa', 1.8), ci(32, 6.4, 1.8, '#ff6070')],
      [st('M16 20 L16 44 M48 20 L48 44', '#c0203088', 1.4), ci(32, 6.4, 1.4, '#ff3040')],
      [st('M16 20 L16 44 M48 20 L48 44', '#90182866', 1.2), ci(32, 6.4, 1.2, '#c02030')],
    ], 1600),
    // armrests + seat
    rc(4, 40, 14, 5, '#2c2a3a'), rc(46, 40, 14, 5, '#2c2a3a'), rc(4, 40, 14, 1.4, '#c09a2a'), rc(46, 40, 14, 1.4, '#c09a2a'),
    rc(5, 45, 4, 15, '#24222e'), rc(55, 45, 4, 15, '#24222e'),
    // crimson cape draped over armrests
    p('M18 30 L10 44 L8 56 L16 52 L20 40Z', '#8a1020'), p('M46 30 L54 44 L56 56 L48 52 L44 40Z', '#8a1020'),
    p('M18 30 L12 44 L11 52 L16 49 L19 40Z', '#b01a2c'),
    // seated legs
    p('M20 46 L44 46 L46 54 L18 54Z', '#1a1820'), rc(20, 54, 8, 8, '#24222e'), rc(36, 54, 8, 8, '#24222e'),
    rc(18, 60, 11, 3, '#c09a2a'), rc(35, 60, 11, 3, '#c09a2a'),
    // armored torso
    p('M20 48 L19 30 Q32 24 45 30 L44 48Z', '#1a1820'),
    p('M24 46 L23 32 Q32 28 41 32 L40 46Z', '#2a2834'),
    st('M32 30 L32 46 M24 38 L40 38', '#c09a2a', 0.9), ci(32, 38, 2, '#c09a2a'), ci(32, 38, 1, '#ff3040'),
    // spiked pauldrons
    p('M12 34 Q12 25 22 25 L25 33 Q17 32 15 38Z', '#2a2834'), p('M52 34 Q52 25 42 25 L39 33 Q47 32 49 38Z', '#2a2834'),
    st('M13 33 Q15 27 22 26.5 M51 33 Q49 27 42 26.5', '#c09a2a', 1),
    p('M14 27 L10 19 L18 25Z', '#c09a2a'), p('M50 27 L54 19 L46 25Z', '#c09a2a'),
    // gauntlets on armrests
    rc(10, 36, 7, 5, '#2a2834'), rc(10, 36, 7, 1.2, '#c09a2a'),
    // scepter (right hand)
    rc(49.6, 18, 2, 24, '#c09a2a'), rc(47, 34, 7, 6, '#2a2834'), rc(47, 34, 7, 1.2, '#c09a2a'),
    p('M50.6 10 L54 14.6 L50.6 19 L47.2 14.6Z', '#7a1030'),
    F([
      [p('M50.6 11.6 L52.6 14.6 L50.6 17.4 L48.6 14.6Z', '#e83050'), ci(50, 13.6, 0.6, '#ffc0c8')],
      [p('M50.6 11.6 L52.6 14.6 L50.6 17.4 L48.6 14.6Z', '#e83050'), ci(50, 13.6, 0.6, '#ffc0c8')],
      [p('M50.6 11.6 L52.6 14.6 L50.6 17.4 L48.6 14.6Z', '#ff5070'), ci(50, 13.6, 0.9, '#ffffff'), st('M50.6 6.6 L50.6 8.6 M50.6 20.6 L50.6 22.6 M44.6 14.6 L46.6 14.6 M54.6 14.6 L56.6 14.6', '#fff0c0', 0.8)],
      [p('M50.6 11.6 L52.6 14.6 L50.6 17.4 L48.6 14.6Z', '#e83050'), ci(50, 13.6, 0.6, '#ffc0c8')],
    ], 1600),
    // head (shadowed face under helm-crown)
    el(32, 21, 6.4, 7, '#120e16'),
    p('M25.6 22 Q32 31 38.4 22 L38 25 Q32 30 26 25Z', '#2a2834'),
    // horned gold crown-helm
    p('M24 22 L23 12 Q32 8 41 12 L40 22 L37 17 Q32 15 27 17Z', '#c09a2a'),
    p('M24.4 14 Q32 10.4 39.6 14 L39.6 15.4 Q32 12 24.4 15.4Z', '#f0d060'),
    p('M24 13 Q18 10 16 2 Q21 7 26 10Z', '#c09a2a'), p('M40 13 Q46 10 48 2 Q43 7 38 10Z', '#c09a2a'),
    p('M28 11 L30 5 L32 10 L34 5 L36 11Z', '#f0d060'),
    // 눈이 타오른다
    F([
      [p('M27 21 L31 22 L30.4 23.4 L27.4 22.6Z', '#ff3040'), p('M37 21 L33 22 L33.6 23.4 L36.6 22.6Z', '#ff3040')],
      [ci(29, 22.2, 2.6, '#ff304044'), ci(35, 22.2, 2.6, '#ff304044'), p('M27 21 L31 22 L30.4 23.4 L27.4 22.6Z', '#ff6070'), p('M37 21 L33 22 L33.6 23.4 L36.6 22.6Z', '#ff6070')],
      [ci(29, 22.2, 3.2, '#ff304055'), ci(35, 22.2, 3.2, '#ff304055'), p('M27 21 L31 22 L30.4 23.4 L27.4 22.6Z', '#ffa0a8'), p('M37 21 L33 22 L33.6 23.4 L36.6 22.6Z', '#ffa0a8')],
      [ci(29, 22.2, 2.6, '#ff304044'), ci(35, 22.2, 2.6, '#ff304044'), p('M27 21 L31 22 L30.4 23.4 L27.4 22.6Z', '#ff6070'), p('M37 21 L33 22 L33.6 23.4 L36.6 22.6Z', '#ff6070')],
    ], 1600),
  ].join('')),

  // 암흑 기사 — 끝이 뾰족한 투구의 가로 눈틈에서 새는 푸른 빛, 둥글게 겹친 어깨갑, 해진 검은 망토, 두 손으로 비껴 든 푸른 룬 대검, 발치의 검은 연기. 눈빛이 눈틈을 훑고 룬이 맥동하며 연기가 피어오른다
  dark_knight: C([
    // tattered cape
    p('M18 26 L46 26 L54 60 L49 56 L45 62 L40 56 L34 61 L28 56 L22 62 L18 56 L10 60Z', '#14141c'),
    p('M22 28 L42 28 L48 56 L44 54 L40 58 L34 55 L28 58 L24 54 L16 56Z', '#1e1e2a'),
    // legs
    p('M23 48 L30 48 L29 60 L21 60Z', '#323850'), p('M34 48 L41 48 L43 60 L35 60Z', '#22242e'),
    p('M20 58 L30 58 L30 62 L18 62Z', '#444a62'), p('M34 58 L44 58 L46 62 L34 62Z', '#323850'),
    // fauld
    p('M21 42 L43 42 L45 50 L19 50Z', '#323850'), rc(20, 45, 24, 1.2, '#14141c'),
    // breastplate
    p('M20 44 L19 30 Q32 24 45 30 L44 44Z', '#323850'),
    p('M24 42 L23 31 Q32 27 32 27 L32 42Z', '#4e5672'),
    st('M32 28 L32 42', '#14141c', 1), st('M24 36 Q32 39 40 36', '#14141c', 0.8),
    // rounded layered pauldrons
    el(17, 31, 7, 5.5, '#444a62'), el(17, 34, 6, 4, '#323850'), el(15.4, 29.6, 3.6, 2, '#6a7490'),
    el(47, 31, 7, 5.5, '#444a62'), el(47, 34, 6, 4, '#323850'), el(45.4, 29.6, 3.6, 2, '#6a7490'),
    // greatsword held diagonally (lower-left to upper-right)
    p('M17 54 L52 9 L57 6 L55 11.6 L20.6 56.6Z', '#4a5268'), p('M18 55 L52.6 10 L56 7.2 L53.6 10.6 L19.4 55.8Z', '#7a84a0'),
    p('M14 46 L24 54 L22.4 56 L12.4 48Z', '#1a1c24'), rc(12.6, 56, 4, 4, '#1a1c24'), ci(13, 60.6, 1.8, '#4a8aff'),
    // gauntlets gripping
    el(22, 50, 3.4, 2.8, '#444a62'), el(27, 44, 3.4, 2.8, '#444a62'),
    // 룬이 맥동한다
    F([
      [st('M31 37 L33 38 M36 31 L38 32 M41 25 L43 26 M46 19 L48 20', '#4a8aff', 1)],
      [st('M31 37 L33 38 M36 31 L38 32 M41 25 L43 26 M46 19 L48 20', '#80b0ff', 1.3), st('M30 36 L49 21', '#4a8aff33', 3)],
      [st('M31 37 L33 38 M36 31 L38 32 M41 25 L43 26 M46 19 L48 20', '#4a8aff', 1)],
      [st('M31 37 L33 38 M36 31 L38 32 M41 25 L43 26 M46 19 L48 20', '#2a5ac0', 0.9)],
    ]),
    // pointed helm
    p('M23 26 L22 14 Q24 6 32 1 Q40 6 42 14 L41 26 Q32 29 23 26Z', '#444a62'),
    p('M32 1 Q40 6 42 14 L41 26 Q36 28 32 28Z', '#323850'),
    p('M26 10 Q28 5 32 2 L30 10Z', '#6a7490'),
    st('M32 4 L32 13', '#22242e', 0.9),
    rc(23.4, 15.4, 17.2, 3.2, '#08080c'),
    ci(28, 23, 0.6, '#14141c'), ci(30, 23, 0.6, '#14141c'), ci(34, 23, 0.6, '#14141c'), ci(36, 23, 0.6, '#14141c'),
    // 눈빛이 눈틈을 훑는다
    F([
      [rc(24.4, 16.4, 15.2, 1.2, '#4a8aff'), el(28.6, 17, 1.6, 0.8, '#d0e4ff'), el(35.4, 17, 1.6, 0.8, '#d0e4ff')],
      [rc(24.4, 16.4, 15.2, 1.2, '#4a8aff'), el(27.2, 17, 1.6, 0.8, '#d0e4ff'), el(34, 17, 1.6, 0.8, '#d0e4ff')],
      [rc(24.4, 16.4, 15.2, 1.2, '#4a8aff'), el(28.6, 17, 1.6, 0.8, '#d0e4ff'), el(35.4, 17, 1.6, 0.8, '#d0e4ff')],
      [rc(24.4, 16.4, 15.2, 1.2, '#4a8aff'), rc(21, 15.6, 22, 2.8, '#4a8aff33'), el(30, 17, 1.6, 0.8, '#ffffff'), el(36.8, 17, 1.6, 0.8, '#ffffff')],
    ]),
    // 발치의 검은 연기
    F([
      [ci(14, 60, 3.4, '#3a3a5a88'), ci(50, 60, 3, '#3a3a5a88'), ci(9, 56, 2, '#3a3a5a66'), ci(56, 55, 1.8, '#3a3a5a66')],
      [ci(13, 59, 3.6, '#3a3a5a88'), ci(51, 59, 3.2, '#3a3a5a88'), ci(8, 53, 1.8, '#3a3a5a55'), ci(57, 52, 1.6, '#3a3a5a55')],
      [ci(14, 59.4, 3.4, '#3a3a5a88'), ci(50, 59.4, 3, '#3a3a5a88'), ci(7, 50, 1.5, '#3a3a5a44'), ci(58, 49, 1.4, '#3a3a5a44')],
      [ci(15, 60, 3.2, '#3a3a5a88'), ci(49, 60, 2.8, '#3a3a5a88'), ci(10, 57, 2.2, '#3a3a5a66'), ci(55, 56, 2, '#3a3a5a66')],
    ]),
  ].join('')),

  // 부패한 마수 — 등뼈가 튀어나온 웅크린 늑대 짐승, 썩어 갈비가 드러난 옆구리와 독 고름. 독 침이 길게 늘어져 떨어지고 고름 거품이 올라온다
  corrupted_beast: C([
    el(32, 59, 27, 4, '#8ad02a2a'),
    // bone spikes along the back
    p('M13 28 L6 12 L19 23Z', '#d8ccb0'), p('M21 22 L19 6 L28 19Z', '#d8ccb0'), p('M43 22 L45 6 L36 19Z', '#d8ccb0'), p('M51 28 L58 12 L45 23Z', '#d8ccb0'),
    p('M13 28 L8 16 L16 25Z', '#a89c80'), p('M21 22 L20 10 L25 20Z', '#a89c80'), p('M43 22 L44 10 L39 20Z', '#a89c80'), p('M51 28 L56 16 L48 25Z', '#a89c80'),
    // hunched body
    p('M3 56 Q1 34 14 25 Q32 14 50 25 Q63 34 61 56 Q46 51 32 53 Q18 51 3 56Z', '#3a322c'),
    p('M8 51 Q8 37 18 29 Q32 21 46 29 Q56 37 56 51 Q44 47 32 49 Q20 47 8 51Z', '#4e4236'),
    st('M12 34 L16 31 M50 32 L54 36 M46 27 L49 30', '#2a241e', 1.2),
    // rotting flank with ribs
    p('M8 46 Q9 36 16 32 L20 47Z', '#7a3048'), p('M10 44 Q11 38 15 35 L18 45Z', '#5a2036'),
    st('M11 38 L17 37 M10 41 L18 40 M10 44 L18 43', '#e8dcc0', 1.1),
    // pustules
    ci(48, 36, 2.8, '#9ae02a'), ci(47.2, 35.2, 1, '#e8ffaa'), ci(53, 42, 2.1, '#9ae02a'), ci(44, 44, 1.6, '#7ac020'), ci(52.6, 41.4, 0.7, '#e8ffaa'),
    // forelegs + claws
    p('M10 46 L7 60 L20 60 L21 46Z', '#3a322c'), p('M54 46 L57 60 L44 60 L43 46Z', '#3a322c'),
    p('M12 48 L10 58 L16 58 L17 48Z', '#4e4236'), p('M52 48 L54 58 L48 58 L47 48Z', '#4e4236'),
    p('M8 60 L9 63.5 L11 60Z', '#e8dcc0'), p('M12 60 L13 63.5 L15 60Z', '#e8dcc0'), p('M16 60 L17 63.5 L19 60Z', '#e8dcc0'),
    p('M45 60 L46 63.5 L48 60Z', '#e8dcc0'), p('M49 60 L50 63.5 L52 60Z', '#e8dcc0'), p('M53 60 L54 63.5 L56 60Z', '#e8dcc0'),
    // ears (torn)
    p('M20 27 L13 11 L21 16 L27 22Z', '#3a322c'), p('M44 27 L51 11 L43 16 L37 22Z', '#3a322c'),
    p('M20 25 L16 15 L24 22Z', '#7a3048'), p('M44 25 L48 15 L40 22Z', '#7a3048'),
    // head
    p('M19 27 Q32 18 45 27 Q46 35 41 40 L38 48 Q32 52 26 48 L23 40 Q18 35 19 27Z', '#4e4236'),
    p('M25 36 Q32 33 39 36 L37 46 Q32 49 27 46Z', '#665646'),
    // brows + glowing eyes
    p('M21 28 L30 31.5 L29.4 33 L21 30Z', '#1e1814'), p('M43 28 L34 31.5 L34.6 33 L43 30Z', '#1e1814'),
    el(26.4, 33, 2.8, 1.9, '#c8ff3a'), el(37.6, 33, 2.8, 1.9, '#c8ff3a'),
    el(26.4, 33, 0.6, 1.7, '#102000'), el(37.6, 33, 0.6, 1.7, '#102000'),
    // nose + maw
    el(32, 37.2, 2.8, 1.6, '#16120e'),
    p('M26 41 Q32 39 38 41 L36.5 47 Q32 50 27.5 47Z', '#2a0a12'),
    p('M26.6 41 L28 45.5 L29.4 41.2Z', '#f0e8d0'), p('M34.6 41.2 L36 45.5 L37.4 41Z', '#f0e8d0'),
    p('M29.5 47.6 L30.5 45.4 L31.5 47.9Z', '#f0e8d0'), p('M32.5 47.9 L33.5 45.4 L34.5 47.6Z', '#f0e8d0'),
    // 독 침이 늘어지다 떨어짐 + 고름 거품
    F([
      [p('M30.6 48 Q32 47 33.4 48 L33 52 Q32 53.6 31 52Z', '#9ae02a')],
      [p('M30.8 48 Q32 47 33.2 48 L32.6 54 Q32 55 31.4 54Z', '#9ae02a'), ci(32, 55.4, 1.5, '#9ae02a'), ci(47.6, 31, 1, '#b0f04a99')],
      [st('M32 48 L32 56.5', '#9ae02a', 1.1), ci(32, 58, 1.9, '#9ae02a'), ci(31.4, 57.4, 0.6, '#e8ffaa'), ci(48.4, 27, 1.4, '#b0f04a66')],
      [p('M31 48 Q32 47 33 48 L32.5 50.5 Q32 51.4 31.5 50.5Z', '#9ae02a'), el(32, 61, 4, 1.2, '#9ae02aaa'), ci(28.6, 59.6, 0.7, '#9ae02a'), ci(35.6, 59.4, 0.7, '#9ae02a')],
    ]),
  ].join('')),

  // 마룡 새끼 — 큰 머리에 굽은 뿔, 금빛 뱀눈, 금색 배와 창끝 꼬리의 붉은 새끼 용. 날개를 퍼덕이고 콧김 연기를 뿜는다
  dragonling: C([
    // 날개 퍼덕임
    F([dragonWings(0), dragonWings(3), dragonWings(6), dragonWings(3)]),
    // tail curling to the right
    p('M40 52 Q54 56 57 46 Q59 38 54 34 Q56 42 51 47 Q46 50 40 47Z', '#a01e28'),
    p('M54 34 L60 28 L59 36 L52 37Z', '#f2c46a'),
    // body
    el(32, 46, 12, 12, '#b0242c'), el(35, 48, 9, 10, '#98202a'),
    el(32, 48, 7, 9, '#f2c46a'),
    st('M26 44 Q32 46 38 44 M25.5 48 Q32 50 38.5 48 M26.5 52 Q32 54 37.5 52', '#c89040', 0.9),
    // little arms
    p('M22 42 Q18 46 21 50 L24 49 Q22 46 25 44Z', '#b0242c'), p('M42 42 Q46 46 43 50 L40 49 Q42 46 39 44Z', '#98202a'),
    // feet
    el(24, 57, 5, 3.2, '#98202a'), el(40, 57, 5, 3.2, '#98202a'),
    p('M19.5 58 L19 61 L21.5 59Z', '#f2e0b0'), p('M23.5 59 L23.5 62 L25.5 59.5Z', '#f2e0b0'),
    p('M44.5 58 L45 61 L42.5 59Z', '#f2e0b0'), p('M40.5 59 L40.5 62 L38.5 59.5Z', '#f2e0b0'),
    // horns
    p('M23 20 Q17 9 10 7 Q16 13 19 22Z', '#f2e0b0'), p('M41 20 Q47 9 54 7 Q48 13 45 22Z', '#f2e0b0'),
    p('M21 18 Q17 12 12 9 Q17 15 19.5 21Z', '#c8b088'), p('M43 18 Q47 12 52 9 Q47 15 44.5 21Z', '#c8b088'),
    // head
    el(32, 25, 12.5, 10, '#c02a30'),
    p('M29 15.5 L32 10 L35 15.5Z', '#f2c46a'), p('M25 17 L26 13 L28.5 16Z', '#f2c46a'), p('M39 17 L38 13 L35.5 16Z', '#f2c46a'),
    el(32, 32, 8.5, 5.6, '#cc3a34'),
    st('M25 21 Q32 17 39 21', '#d8504a', 1.2),
    // brows + eyes
    p('M20 21 L29 23 L28.4 24.6 L20 22.6Z', '#6a0e16'), p('M44 21 L35 23 L35.6 24.6 L44 22.6Z', '#6a0e16'),
    el(25.6, 26, 3.4, 2.8, '#ffd23a'), el(38.4, 26, 3.4, 2.8, '#ffd23a'),
    el(26, 26.2, 0.9, 2.4, '#1a0800'), el(38, 26.2, 0.9, 2.4, '#1a0800'),
    ci(24.4, 25, 0.8, '#fffbe0'), ci(37.2, 25, 0.8, '#fffbe0'),
    // nostrils + grin
    el(29.4, 31, 1, 0.7, '#3a0808'), el(34.6, 31, 1, 0.7, '#3a0808'),
    st('M25.5 34.5 Q32 37.5 38.5 34.5', '#5a0a10', 1.2),
    p('M27.4 35.2 L28.2 37.4 L29 35.6Z', '#fff6e0'), p('M35 35.6 L35.8 37.4 L36.6 35.2Z', '#fff6e0'),
    // 콧김 연기
    F([
      [ci(26.5, 30.5, 1.3, '#c8c0c8cc'), ci(37.5, 30.5, 1.3, '#c8c0c8cc')],
      [ci(23, 29, 2, '#c8c0c8aa'), ci(41, 29, 2, '#c8c0c8aa')],
      [ci(19, 27, 2.6, '#c8c0c877'), ci(45, 27, 2.6, '#c8c0c877')],
      [ci(15.5, 24.5, 3, '#c8c0c844'), ci(48.5, 24.5, 3, '#c8c0c844')],
    ]),
  ].join('')),

  // 불꽃령 — 끝이 다섯 갈래로 넘실대는 불덩이, 하얗게 달아오른 속에 실눈과 째진 웃음. 불꽃 끝이 빠르게 일렁이고 불티가 튄다
  flame_wisp: C([
    ci(32, 42, 24, '#ff6a1a1c'),
    el(32, 58, 12, 3, '#5ab0ff66'),
    // flame arms
    p('M15 46 Q5 44 4 34 Q9 40 16 39Z', '#ff7a2a'), p('M49 46 Q59 44 60 34 Q55 40 48 39Z', '#ff7a2a'),
    // 불꽃 일렁임
    F([
      wispFlame('L14 12 L23 22 L27 3 L34 18 L41 5 L43 21 L51 12 L48 29', 'L20 21 L27 28 L31 12 L36 26 L42 16 L43 33', 'L27 31 L31 35 L34 25 L37 35 L40 32'),
      wispFlame('L16 14 L23 22 L30 4 L35 18 L44 8 L43 21 L50 15 L48 29', 'L21 23 L27 28 L33 11 L37 26 L44 18 L43 33', 'L26 31 L31 35 L35 26 L38 35 L41 31'),
      wispFlame('L12 15 L23 22 L25 6 L34 18 L39 4 L43 21 L53 15 L48 29', 'L19 22 L27 28 L30 14 L36 26 L41 15 L43 33', 'L28 30 L31 35 L33 24 L37 35 L40 33'),
      wispFlame('L15 10 L23 22 L29 2 L34 18 L43 6 L43 21 L51 11 L48 29', 'L20 20 L27 28 L32 10 L36 26 L43 17 L43 33', 'L27 30 L31 35 L34 23 L37 35 L41 32'),
    ], 800),
    // white-hot core + face
    el(32, 47, 9, 7.5, '#fff4c8'),
    p('M23.5 41 L29.5 43 Q28.6 46 25.6 45.4 Q23.6 44.4 23.5 41Z', '#5a1400'), p('M40.5 41 L34.5 43 Q35.4 46 38.4 45.4 Q40.4 44.4 40.5 41Z', '#5a1400'),
    ci(26.4, 43.6, 0.7, '#ffd84a'), ci(37.6, 43.6, 0.7, '#ffd84a'),
    p('M25 48.5 Q32 55 39 48.5 Q32 51.5 25 48.5Z', '#5a1400'),
    p('M28 50.2 L29 52 L30 50.8Z', '#ffd84a'), p('M34 50.8 L35 52 L36 50.2Z', '#ffd84a'),
    // 불티
    F([
      [rc(8, 22, 2, 2, '#ffb030'), rc(55, 28, 1.6, 1.6, '#ffd84a'), rc(50, 6, 1.4, 1.4, '#ff7a2a')],
      [rc(7, 18, 1.8, 1.8, '#ffb030'), rc(56, 24, 1.4, 1.4, '#ffd84a'), rc(51, 3, 1.2, 1.2, '#ff7a2a'), rc(12, 30, 1.6, 1.6, '#ffd84a')],
      [rc(6, 14, 1.4, 1.4, '#ffb030aa'), rc(57, 20, 1.2, 1.2, '#ffd84aaa'), rc(11, 26, 1.8, 1.8, '#ffd84a'), rc(54, 32, 1.8, 1.8, '#ffb030')],
      [rc(9, 24, 1.6, 1.6, '#ffd84a'), rc(54, 30, 2, 2, '#ffb030'), rc(10, 21, 1.2, 1.2, '#ffd84a88')],
    ], 800),
  ].join('')),

  // 돌격 멧돼지 — 고개를 숙이고 달려드는 정면 자세, 위로 휜 큰 엄니, 곤두선 검은 갈기, 흉터. 콧김이 양옆으로 뿜어져 나온다
  charging_boar: C([
    // shoulders / body behind
    p('M3 50 Q3 24 20 18 Q32 14 44 18 Q61 24 61 50 L52 54 L12 54Z', '#5a3824'),
    p('M8 48 Q8 28 22 22 Q32 19 42 22 Q56 28 56 48Z', '#6e4630'),
    // bristle mane
    p('M9 30 L10 17 L16 23 L18 9 L24 19 L28 4 L32 16 L36 4 L40 19 L46 9 L48 23 L54 17 L55 30 Q32 20 9 30Z', '#2a1a12'),
    p('M14 28 L16 22 L20 25 L24 14 L28 22 L32 10 L36 22 L40 14 L44 25 L48 22 L50 28 Q32 22 14 28Z', '#3e2818'),
    // forelegs + hooves
    p('M12 46 L9 58 L21 58 L22 46Z', '#4a2e1e'), p('M52 46 L55 58 L43 58 L42 46Z', '#4a2e1e'),
    p('M8 57 L22 57 L22 62 L8 62Z', '#1a1210'), p('M42 57 L56 57 L56 62 L42 62Z', '#1a1210'),
    st('M15 58 L15 62 M49 58 L49 62', '#3a2a20', 1),
    // ears
    p('M18 27 L8 16 L23 22Z', '#6e4630'), p('M46 27 L56 16 L41 22Z', '#6e4630'),
    p('M18 25 L12 19 L21 23Z', '#b0685a'), p('M46 25 L52 19 L43 23Z', '#b0685a'),
    // head
    p('M16 27 Q32 19 48 27 Q51 38 45 46 Q39 53 32 53 Q25 53 19 46 Q13 38 16 27Z', '#7e5236'),
    p('M22 36 Q32 32 42 36 L41 46 Q32 51 23 46Z', '#946244'),
    st('M38 24 L43 34', '#c89070', 1.1), st('M40 27 L42 26 M41.4 30 L43.2 29', '#c89070', 0.7),
    // brows + eyes
    p('M18 29 L30 33 L29.6 35 L18 31.4Z', '#2a1a12'), p('M46 29 L34 33 L34.4 35 L46 31.4Z', '#2a1a12'),
    el(25.4, 34.4, 2, 1.5, '#ff3a1a'), el(38.6, 34.4, 2, 1.5, '#ff3a1a'),
    ci(25.8, 34.6, 0.7, '#2a0000'), ci(38.2, 34.6, 0.7, '#2a0000'),
    // snout disc
    el(32, 45, 8.5, 6.2, '#c08070'), el(32, 45.6, 7, 4.8, '#a86858'),
    el(29, 45.6, 1.5, 2.1, '#3a1a14'), el(35, 45.6, 1.5, 2.1, '#3a1a14'),
    // tusks
    p('M24 47 Q13 47 11 33 Q16 41 24 43Z', '#f2ead0'), p('M40 47 Q51 47 53 33 Q48 41 40 43Z', '#f2ead0'),
    st('M23 45.5 Q16 45 13 37', '#c8b890', 0.8), st('M41 45.5 Q48 45 51 37', '#c8b890', 0.8),
    // 콧김
    F([
      [el(21, 51, 2.4, 1.5, '#e8e4f0bb'), el(43, 51, 2.4, 1.5, '#e8e4f0bb')],
      [el(17, 53, 3.4, 2, '#e8e4f099'), el(47, 53, 3.4, 2, '#e8e4f099'), el(22, 51, 1.4, 1, '#e8e4f0bb'), el(42, 51, 1.4, 1, '#e8e4f0bb')],
      [el(12, 55, 4.4, 2.4, '#e8e4f066'), el(52, 55, 4.4, 2.4, '#e8e4f066')],
      [el(7, 56, 4.8, 2.4, '#e8e4f033'), el(57, 56, 4.8, 2.4, '#e8e4f033')],
    ]),
  ].join('')),

  // 저주 사제 — 뾰족 두건 속 그림자 얼굴에 분홍 눈과 비웃음, 뼈 목걸이, 한 손엔 저주 인장, 갈고리 지팡이에 매단 저주 등불. 인장이 맥동하고 등불이 흔들린다
  curse_priest: C([
    ci(32, 32, 26, '#e040a014'),
    // robe
    p('M32 6 Q19 14 18 30 L11 61 L53 61 L46 30 Q45 14 32 6Z', '#2a1218'),
    p('M28 26 L23 61 L41 61 L36 26Z', '#3e1a26'),
    // stole with marks
    p('M25 28 L22 56 L27 56 L29 30Z', '#9a1830'), p('M39 28 L42 56 L37 56 L35 30Z', '#9a1830'),
    p('M23.4 46 L25.6 49 L23.2 52Z', '#e8dcc0'), p('M40.6 46 L38.4 49 L40.8 52Z', '#e8dcc0'),
    // staff with hook + lantern
    st('M51 61 L51 10 Q51 3 56 4 Q60 6 58 11', '#5a3a22', 2.2),
    st('M58 11 L58 15', '#8a8a92', 0.8),
    p('M55 15 L61 15 L60 25 L56 25Z', '#3a2a20'), rc(54.5, 14, 7, 1.6, '#6a5040'), rc(55, 24.5, 6, 1.6, '#6a5040'),
    // sleeves + hands
    p('M20 30 Q12 26 8 28 L8 33 Q14 33 21 37Z', '#2a1218'),
    p('M44 30 Q48 32 50 34 L52 38 Q46 38 43 36Z', '#2a1218'),
    ci(8.5, 29.5, 2.1, '#c8b8b8'), ci(51, 37, 2, '#c8b8b8'),
    // bone necklace
    ...[24, 27, 30, 34, 37, 40].map((x, i) => ci(x, 32 + Math.abs(i - 2.5) * -0.7 + 1.6, 1.1, '#e8dcc0')),
    p('M30.4 35 L33.6 35 L32 38.6Z', '#e8dcc0'),
    // hood
    p('M32 3 Q18 8 19 27 Q26 31 32 31 Q38 31 45 27 Q46 8 32 3Z', '#3a1820'),
    p('M32 9 Q23 12 23 26 Q32 30 41 26 Q41 12 32 9Z', '#0e0608'),
    st('M32 3 Q24 6 21 16', '#4e2430', 1.2),
    // gaunt chin + sneer
    p('M26.5 22 Q32 30 37.5 22 Q35 25.6 32 25.6 Q29 25.6 26.5 22Z', '#c8b8b8'),
    st('M28.4 23.4 Q32 25.2 36.2 22.8', '#3a0818', 0.9),
    // floating curse glyphs
    st('M14 48 L16 44 L18 48 M14.8 46.4 L17.2 46.4', '#e040a099', 0.9),
    st('M46 46 L48 50 M48 46 L46 50', '#e040a099', 0.9),
    // 눈빛 맥동 · 등불 · 인장
    F([
      [el(28, 17, 2.1, 1.2, '#ff50c0'), el(36, 17, 2.1, 1.2, '#ff50c0'), ci(28, 17, 0.6, '#fff0fa'), ci(36, 17, 0.6, '#fff0fa'),
        p('M58 23.5 Q55.8 21 58 16.8 Q60.2 21 58 23.5Z', '#ff50c0'), ci(58, 21.6, 0.9, '#ffd0f0'),
        ci(8, 18, 7, '#e040a022'), st(ring(8, 18, 5.5), '#ff50c0', 1.2), p('M8 13.6 L12 20.2 L4 20.2Z', '#ff50c0'), ci(8, 18.4, 1, '#2a1218')],
      [el(28, 17, 2.3, 1.4, '#ff70d0'), el(36, 17, 2.3, 1.4, '#ff70d0'), ci(28, 17, 0.7, '#fff0fa'), ci(36, 17, 0.7, '#fff0fa'), ci(32, 17, 7, '#ff50c018'),
        p('M58 23.5 Q55 20 57.4 16 Q61 20.4 58 23.5Z', '#ff50c0'), ci(57.8, 21.4, 1, '#ffd0f0'),
        ci(8, 18, 8, '#e040a033'), st(ring(8, 18, 6.2), '#ff70d0', 1.4), p('M8 13 L12.6 20.6 L3.4 20.6Z', '#ff70d0'), ci(8, 18.6, 1.1, '#2a1218')],
      [el(28, 17, 2.1, 1.2, '#ff50c0'), el(36, 17, 2.1, 1.2, '#ff50c0'), ci(28, 17, 0.6, '#fff0fa'), ci(36, 17, 0.6, '#fff0fa'),
        p('M58 23.5 Q56 20.6 58.6 17 Q60.6 21 58 23.5Z', '#ff50c0'), ci(58.2, 21.6, 0.9, '#ffd0f0'),
        ci(8, 18, 7, '#e040a022'), st(ring(8, 18, 5.5), '#ff50c0', 1.2), p('M8 13.6 L12 20.2 L4 20.2Z', '#ff50c0'), ci(8, 18.4, 1, '#2a1218')],
      [st('M26 17 L30 17.4', '#ff50c0', 1), st('M34 17.4 L38 17', '#ff50c0', 1),
        p('M58 23.5 Q56.4 21.6 58 19 Q59.6 21.6 58 23.5Z', '#c03090'),
        ci(8, 18, 6, '#e040a018'), st(ring(8, 18, 5), '#c03090', 1.1), p('M8 14.2 L11.5 20 L4.5 20Z', '#c03090'), ci(8, 18.2, 0.9, '#2a1218')],
    ]),
  ].join('')),

  // 기갑 정찰병 — 노랑·검정 경고 줄무늬 조종석에 커다란 외눈 렌즈, 역관절 다리, 팔 방패와 기관포. 렌즈가 좌우로 훑고 안테나 등이 깜빡인다
  mech_scout: C([
    el(32, 61, 20, 2.4, '#00000044'),
    // reverse-knee legs
    st('M24 36 L15 45 L21 55', '#3e444e', 4.4), st('M40 36 L49 45 L43 55', '#3e444e', 4.4),
    st('M24 36 L15 45 L21 55', '#6a7482', 2), st('M40 36 L49 45 L43 55', '#6a7482', 2),
    st('M19 40 L20 50 M45 40 L44 50', '#c8ccd4', 1),
    ci(15, 45, 2.6, '#2a2e36'), ci(49, 45, 2.6, '#2a2e36'), ci(15, 45, 1.2, '#e0b020'), ci(49, 45, 1.2, '#e0b020'),
    p('M13 55 L27 55 L29 60 L11 60Z', '#3e444e'), p('M37 55 L51 55 L53 60 L35 60Z', '#3e444e'),
    p('M11 59 L29 59 L29 61 L11 61Z', '#22262c'), p('M35 59 L53 59 L53 61 L35 61Z', '#22262c'),
    // cannon under right side
    rc(44, 30, 14, 4, '#2a2e36'), rc(44, 30.6, 14, 1.2, '#5a6270'), rc(57, 29.4, 3, 5.2, '#1a1c20'),
    // shield arm on left
    p('M4 18 L13 16 L13 38 L4 36Z', '#6a7482'), p('M5.5 19.5 L11.5 18 L11.5 36 L5.5 34.5Z', '#8a94a2'),
    p('M5.5 26 L11.5 24.6 L11.5 27.6 L5.5 29Z', '#1a1c20'), p('M5.5 26 L8 25.4 L5.5 28.4Z', '#e0b020'), p('M9 24.8 L11.5 24.6 L11.5 26 L7.6 28.2 L6.6 28.4Z', '#e0b020'),
    // cockpit body
    p('M14 22 Q14 11 24 9 L40 9 Q50 11 50 22 L48 34 Q40 41 32 41 Q24 41 16 34Z', '#e0b020'),
    p('M15.4 29 Q24 38 32 38 Q40 38 48.6 29 L48 34 Q40 41 32 41 Q24 41 16 34Z', '#a87a10'),
    st('M19 13 Q32 9 45 13', '#f8e07a', 1.4),
    // hazard stripe band
    p('M17 33 Q32 41 47 33 L46.4 36 Q32 43.6 17.6 36Z', '#1a1c20'),
    ...[20, 25, 30, 35, 40].map(x => p(`M${x} ${35 + (x > 32 ? (x - 32) * -0.2 : (32 - x) * -0.2) + 2} L${x + 2.4} ${36.6} L${x + 4} ${36.6} L${x + 1.6} ${39.4}Z`, '#e0b020')),
    // rivets + vents
    ci(18, 18, 0.8, '#7a5a08'), ci(46, 18, 0.8, '#7a5a08'), ci(17.6, 27, 0.8, '#7a5a08'), ci(46.4, 27, 0.8, '#7a5a08'),
    rc(20, 11.6, 6, 1, '#a87a10'), rc(38, 11.6, 6, 1, '#a87a10'),
    // antenna
    st('M43 10 L48 2', '#3e444e', 1.3),
    // lens housing
    ci(32, 23, 9.4, '#2a2e36'), ci(32, 23, 7.4, '#101216'), st(ring(32, 23, 8.4), '#5a6270', 0.8),
    // 렌즈가 좌우를 훑음 + 안테나 깜빡
    F([
      [ci(32, 23, 4.4, '#ff4a2a'), ci(32, 23, 2.2, '#ffc040'), ci(30.6, 21.6, 1, '#fff4d0'), ci(48, 2, 1.8, '#ff3030'), ci(48, 2, 3, '#ff303044')],
      [ci(29, 23, 4.4, '#ff4a2a'), ci(29, 23, 2.2, '#ffc040'), ci(27.6, 21.6, 1, '#fff4d0'), ci(48, 2, 1.4, '#6a2020'), p('M25 25 L2 44 L2 52 L27 27Z', '#ff4a2a22')],
      [ci(32, 23, 4.4, '#ff4a2a'), ci(32, 23, 2.2, '#ffc040'), ci(30.6, 21.6, 1, '#fff4d0'), ci(48, 2, 1.8, '#ff3030'), ci(48, 2, 3, '#ff303044')],
      [ci(35, 23, 4.4, '#ff4a2a'), ci(35, 23, 2.2, '#ffc040'), ci(33.6, 21.6, 1, '#fff4d0'), ci(48, 2, 1.4, '#6a2020'), p('M39 25 L62 44 L62 52 L37 27Z', '#ff4a2a22')],
    ]),
  ].join('')),

  // 퇴마 사냥꾼 — 올리브색 사냥 외투와 입을 가린 높은 깃, 흰 머리띠, 흉터 난 날카로운 눈, 한 손엔 노란 부적 다발, 한 손엔 은빛 석궁. 머리띠 끈과 부적이 바람에 날린다
  exorcist_hunter: C([
    // coat
    p('M18 30 L9 61 L55 61 L46 30 Q32 25 18 30Z', '#2e3426'),
    p('M21 32 L16 59 L30 59 L31 32Z', '#424a36'), p('M43 32 L48 59 L34 59 L33 32Z', '#424a36'),
    p('M31 32 L33 32 L33.6 59 L30.4 59Z', '#1a1e16'),
    // belt with pouch + talisman strip
    rc(18, 44, 28, 3.4, '#3a2a1a'), rc(29.6, 43.6, 4.8, 4.2, '#c8ccd4'), rc(30.8, 44.6, 2.4, 2.2, '#3a2a1a'),
    rc(19, 47, 6, 6, '#5a4028'), rc(39, 47.4, 3, 8, '#f0d860'), st('M40.5 48.6 L40 50.6 L41 52.4', '#c02a1a', 0.7),
    // prayer beads
    st('M23 33 Q32 41 41 33', '#7a4a22', 1.6), ...[25, 28.5, 32, 35.5, 39].map(x => ci(x, 33 + (4 - Math.abs(x - 32) * 0.45) * 1.4, 1.1, '#9a6230')),
    // left arm raising talismans
    p('M19 31 Q12 34 10 26 L14 24 Q16 30 21 34Z', '#2e3426'), ci(11.4, 24.6, 2.2, '#e6c4a0'),
    // right arm holding crossbow
    p('M45 32 Q52 34 52 40 L48 41 Q47 36 43 35Z', '#2e3426'), ci(50, 40.6, 2, '#e6c4a0'),
    // crossbow
    rc(38, 39.4, 20, 2.6, '#5a3a22'), rc(38, 39.4, 20, 0.9, '#7a5232'),
    st('M56 31 Q53 40.6 56 50', '#c8d0d8', 2), st('M56 31 Q53 40.6 56 50', '#f0f4f8', 0.7),
    st('M56 31 L46 40.6 L56 50', '#e8e8e0', 0.6),
    st('M46 40.6 L61 40.6', '#a8b0b8', 1), p('M61 39 L63.6 40.6 L61 42.2Z', '#e8eef4'),
    // high collar
    p('M20 31 L22 19 L32 25 L42 19 L44 31 Q32 35 20 31Z', '#424a36'), p('M22 19 L32 25 L42 19 L41 22 L32 28 L23 22Z', '#2e3426'),
    // head
    el(32, 17, 7, 8, '#e6c4a0'), p('M25 19 Q32 26 39 19 L39 22 L25 22Z', '#c8a07c'),
    // hair
    p('M24.6 16 Q22 5 32 4 Q42 5 39.4 16 L38 10 L35.4 12.6 L33 7.6 L30 12 L27 8.6 L26.4 13Z', '#1a1a22'),
    // headband
    rc(24.6, 11.6, 14.8, 2.6, '#f0ece0'), ci(32, 12.9, 0.9, '#c02a1a'),
    // brows + eyes + scar
    p('M26.6 15.6 L30.6 16.8 L30.4 17.6 L26.6 16.6Z', '#1a1a22'), p('M37.4 15.6 L33.4 16.8 L33.6 17.6 L37.4 16.6Z', '#1a1a22'),
    p('M26.8 18.6 L30.6 18.8 L30 20 L27.4 19.8Z', '#1a1a2a'), p('M37.2 18.6 L33.4 18.8 L34 20 L36.6 19.8Z', '#1a1a2a'),
    ci(29, 19.2, 0.45, '#e8f0ff'), ci(35, 19.2, 0.45, '#e8f0ff'),
    st('M35.6 14.6 L37.4 21.4', '#a86a5a', 0.8),
    // 머리띠 끈 · 부적 펄럭임
    F([
      [st('M25 13 Q19 11 13 13 M25 13.4 Q19 14.6 14 17.6', '#f0ece0', 1.4),
        tilted(6, 16, 4.2, 10, -22, '#f0d860'), tilted(11, 13.6, 4.2, 10, 2, '#f0d860'), tilted(16.4, 15.4, 4.2, 10, 24, '#f0d860'),
        st('M5.4 13 L6.6 15.6 L5.2 18 M11 10.6 L11.6 13.2 L10.6 16 M17.4 12.6 L17.6 15 L16.4 17.6', '#c02a1a', 0.8)],
      [st('M25 13 Q19 9.6 13 10.6 M25 13.4 Q19 13 13.4 15', '#f0ece0', 1.4),
        tilted(6, 15.6, 4.2, 10, -26, '#f0d860'), tilted(11, 13.2, 4.2, 10, -2, '#f0d860'), tilted(16.4, 15.2, 4.2, 10, 20, '#f0d860'),
        st('M5.6 12.4 L6.8 15 L5.6 17.6 M10.8 10.2 L11.4 12.8 L10.6 15.6 M17.2 12.4 L17.6 14.8 L16.6 17.4', '#c02a1a', 0.8)],
      [st('M25 13 Q19 12 12.6 15 M25 13.4 Q20 16 15 20', '#f0ece0', 1.4),
        tilted(6, 16.2, 4.2, 10, -18, '#f0d860'), tilted(11, 13.8, 4.2, 10, 5, '#f0d860'), tilted(16.4, 15.6, 4.2, 10, 28, '#f0d860'),
        st('M5.2 13.2 L6.4 15.8 L5 18.2 M11.2 10.8 L11.6 13.4 L10.6 16.2 M17.6 12.8 L17.6 15.2 L16.2 17.8', '#c02a1a', 0.8)],
    ]),
  ].join('')),

  // 숲의 정령 — 이끼 덮인 둥근 고목 몸통, 굴 속처럼 파인 얼굴에 따뜻한 빛눈, 사슴뿔 같은 가지와 잎 뭉치, 버섯과 뿌리 발. 잎이 살랑이고 반딧불이 떠다니며 가끔 눈을 감는다
  forest_spirit: C([
    ci(32, 36, 26, '#a0e05a14'),
    // antler branches
    st('M24 20 Q18 12 10 10 M17 13 L14 5 M24 20 Q22 10 25 4', '#5a3e28', 2.6),
    st('M40 20 Q46 12 54 10 M47 13 L50 5 M40 20 Q42 10 39 4', '#5a3e28', 2.6),
    // branch arms
    st('M15 36 Q8 40 6 50 M8 45 L3 46 M6.6 49 L5 55', '#5a3e28', 2.6), st('M49 36 Q56 40 58 50 M56 45 L61 46 M57.4 49 L59 55', '#5a3e28', 2.6),
    // root feet
    p('M18 54 L8 61 L22 60 L27 55Z', '#4a3220'), p('M46 54 L56 61 L42 60 L37 55Z', '#4a3220'), p('M28 56 L30 62 L34 62 L36 56Z', '#4a3220'),
    // trunk body
    p('M14 57 Q9 40 16 26 Q23 16 32 16 Q41 16 48 26 Q55 40 50 57Z', '#6a4a2e'),
    p('M38 19 Q46 24 49 36 Q52 48 49 57 L43 57 Q46 42 38 19Z', '#56381f'),
    st('M19 44 Q18 50 20 56 M24 46 L24 55 M44 44 Q46 50 44 56 M40 48 L40 56', '#4a3220', 1.1),
    // moss on shoulders + head
    p('M14 32 Q16 22 26 18 Q32 16 38 18 Q48 22 50 32 Q44 26 38 26 Q32 23 26 26 Q20 26 14 32Z', '#4a8a3a'),
    p('M18 26 Q24 20 32 19 Q38 19 44 24 Q38 22 32 22 Q24 22 18 26Z', '#6ab048'),
    // mushrooms
    el(47, 46, 3.4, 2, '#e86a4a'), rc(46.3, 46, 1.4, 3, '#f0e0c0'), ci(46, 45.4, 0.6, '#ffe8d0'), ci(48.2, 45.8, 0.5, '#ffe8d0'),
    el(51, 50.6, 2.4, 1.4, '#e86a4a'), rc(50.5, 50.6, 1, 2.2, '#f0e0c0'),
    // face hollow
    p('M22 32 Q22 26 32 26 Q42 26 42 32 Q42 42 32 43 Q22 42 22 32Z', '#2a1a10'),
    p('M24 31 Q25 28 32 28 Q39 28 40 31', '#1a0e06'),
    el(32, 39, 2.6, 1.8, '#120a04'),
    // 잎 살랑임 · 반딧불 · 깜빡임
    F([
      [ci(10, 9, 4, '#4a9a3a'), ci(14, 5, 3.4, '#6ac04a'), ci(25, 4, 3.8, '#4a9a3a'), ci(54, 9, 4, '#4a9a3a'), ci(50, 5, 3.4, '#6ac04a'), ci(39, 4, 3.8, '#4a9a3a'),
        ci(9, 8, 1.6, '#9ae070'), ci(24, 3, 1.4, '#9ae070'), ci(53, 8, 1.6, '#9ae070'), ci(38, 3, 1.4, '#9ae070'),
        ci(4, 46, 2.6, '#6ac04a'), ci(60, 46, 2.6, '#6ac04a'),
        ci(27.4, 33, 2.8, '#ffe070'), ci(36.6, 33, 2.8, '#ffe070'), ci(27.4, 33, 1.2, '#fffbe0'), ci(36.6, 33, 1.2, '#fffbe0'),
        ci(5, 26, 1.1, '#f0ff8a'), ci(58, 30, 0.9, '#f0ff8a'), ci(30, 50, 0.8, '#f0ff8a')],
      [ci(11, 9.6, 4, '#4a9a3a'), ci(15, 5.6, 3.4, '#6ac04a'), ci(26, 4.4, 3.8, '#4a9a3a'), ci(55, 9.6, 4, '#4a9a3a'), ci(51, 5.6, 3.4, '#6ac04a'), ci(40, 4.4, 3.8, '#4a9a3a'),
        ci(10, 8.6, 1.6, '#9ae070'), ci(25, 3.4, 1.4, '#9ae070'), ci(54, 8.6, 1.6, '#9ae070'), ci(39, 3.4, 1.4, '#9ae070'),
        ci(4.6, 46.6, 2.6, '#6ac04a'), ci(60.6, 46.6, 2.6, '#6ac04a'),
        ci(27.4, 33, 2.8, '#ffe070'), ci(36.6, 33, 2.8, '#ffe070'), ci(27.4, 33, 1.2, '#fffbe0'), ci(36.6, 33, 1.2, '#fffbe0'),
        ci(6, 23, 0.9, '#f0ff8a'), ci(59, 27, 1.1, '#f0ff8a'), ci(32, 52, 0.6, '#f0ff8a99')],
      [ci(10, 9, 4, '#4a9a3a'), ci(14, 5, 3.4, '#6ac04a'), ci(25, 4, 3.8, '#4a9a3a'), ci(54, 9, 4, '#4a9a3a'), ci(50, 5, 3.4, '#6ac04a'), ci(39, 4, 3.8, '#4a9a3a'),
        ci(9, 8, 1.6, '#9ae070'), ci(24, 3, 1.4, '#9ae070'), ci(53, 8, 1.6, '#9ae070'), ci(38, 3, 1.4, '#9ae070'),
        ci(4, 46, 2.6, '#6ac04a'), ci(60, 46, 2.6, '#6ac04a'),
        ci(27.4, 33, 2.8, '#ffe070'), ci(36.6, 33, 2.8, '#ffe070'), ci(27.4, 33, 1.2, '#fffbe0'), ci(36.6, 33, 1.2, '#fffbe0'),
        ci(8, 21, 0.7, '#f0ff8a99'), ci(57, 24, 1, '#f0ff8a'), ci(35, 53, 0.9, '#f0ff8a')],
      [ci(9, 8.6, 4, '#4a9a3a'), ci(13, 4.6, 3.4, '#6ac04a'), ci(24, 3.6, 3.8, '#4a9a3a'), ci(53, 8.6, 4, '#4a9a3a'), ci(49, 4.6, 3.4, '#6ac04a'), ci(38, 3.6, 3.8, '#4a9a3a'),
        ci(8, 7.6, 1.6, '#9ae070'), ci(23, 2.6, 1.4, '#9ae070'), ci(52, 7.6, 1.6, '#9ae070'), ci(37, 2.6, 1.4, '#9ae070'),
        ci(3.6, 45.6, 2.6, '#6ac04a'), ci(59.6, 45.6, 2.6, '#6ac04a'),
        st('M24.8 33 Q27.4 34.4 30 33 M34 33 Q36.6 34.4 39.2 33', '#ffe070', 1.2),
        ci(4, 28, 1, '#f0ff8a'), ci(56, 22, 0.7, '#f0ff8a99'), ci(28, 52, 1, '#f0ff8a')],
    ], 1600),
  ].join('')),

  // 차원 술사 — 얼굴 없는 두건 속 청록 눈, 넝마처럼 흩어지는 남색 로브, 두 팔을 벌려 연 차원 균열 고리. 고리 조각이 돌고 찢긴 카드가 균열로 빨려 든다
  dimension_sorcerer: C([
    ci(32, 27, 24, '#3ad0e01a'), ci(32, 27, 17, '#d050e014'),
    st(ring(32, 27, 20), '#d050e066', 0.8),
    // 균열 고리 회전 + 빨려 드는 카드
    F([[riftRing(0), ...riftCards(0)], [riftRing(1), ...riftCards(1)], [riftRing(2), ...riftCards(2)], [riftRing(3), ...riftCards(3)]]),
    // tattered robe
    p('M32 10 Q20 14 18 28 L14 52 L19 49 L22 58 L27 52 L32 61 L37 52 L42 58 L45 49 L50 52 L46 28 Q44 14 32 10Z', '#161a36'),
    p('M32 14 Q26 18 25 30 L23 54 L27 51 L32 58 L37 51 L41 54 L39 30 Q38 18 32 14Z', '#222a4c'),
    p('M14 52 L11 58 L19 49Z', '#161a3666'), p('M50 52 L53 58 L45 49Z', '#161a3666'),
    // rune trim
    ...[32, 38, 44, 50].map(y => p(`M32 ${y - 1.6} L33.4 ${y} L32 ${y + 1.6} L30.6 ${y}Z`, '#5af0ff')),
    // sleeves + glowing hands
    p('M20 26 L5 31 L6 37 L22 34Z', '#161a36'), p('M44 26 L59 31 L58 37 L42 34Z', '#161a36'),
    p('M20 28 L8 32 L8 34 L21 32Z', '#222a4c'), p('M44 28 L56 32 L56 34 L43 32Z', '#222a4c'),
    ci(5.6, 34, 4, '#5af0ff33'), ci(58.4, 34, 4, '#d050e033'),
    ci(5.6, 34, 2, '#c8d0f0'), ci(58.4, 34, 2, '#c8d0f0'),
    // hood
    p('M32 3 Q18 9 19 27 Q32 33 45 27 Q46 9 32 3Z', '#222a4c'),
    st('M32 3 Q22 8 21 20', '#36406a', 1.4),
    el(32, 19, 8, 8.6, '#05050c'),
    // eyes
    el(28.6, 19, 2.2, 1, '#5af0ff'), el(35.4, 19, 2.2, 1, '#5af0ff'), ci(32, 19, 6, '#5af0ff12'),
  ].join('')),

  // 거대 골렘 — 화면을 꽉 채우는 사암 바위 거인, 이끼 낀 어깨 바위, 박힌 작은 머리, 가슴의 주황 핵과 금 간 틈, 땅에 닿는 커다란 주먹. 핵과 틈이 천천히 달아오르고 돌 부스러기가 떨어진다
  titan_golem: C([
    // legs
    rc(21, 50, 9, 11, '#6a5a40'), rc(34, 50, 9, 11, '#6a5a40'), rc(19, 58, 12, 4, '#5a4c36'), rc(33, 58, 12, 4, '#5a4c36'),
    // torso
    p('M14 18 Q32 11 50 18 L53 46 Q32 55 11 46Z', '#8a7656'),
    p('M18 20 Q32 15 46 20 L47 30 Q32 26 17 30Z', '#a8946c'),
    p('M15 34 L24 36 L22 46 L13 44Z', '#7a6848'), p('M49 34 L40 36 L42 46 L51 44Z', '#7a6848'),
    // arms
    p('M3 30 L15 32 L16 46 L6 48Z', '#7a6848'), p('M61 30 L49 32 L48 46 L58 48Z', '#7a6848'),
    // fists
    p('M1 50 Q1 43 7 43 L17 44 Q21 46 20 54 Q19 61 11 61 L5 61 Q1 59 1 54Z', '#9a8662'),
    p('M63 50 Q63 43 57 43 L47 44 Q43 46 44 54 Q45 61 53 61 L59 61 Q63 59 63 54Z', '#9a8662'),
    p('M3 49 Q4 45 8 45 L16 46 Q18 48 17 50Z', '#b4a07a'), p('M61 49 Q60 45 56 45 L48 46 Q46 48 47 50Z', '#b4a07a'),
    st('M6 46 L6 51 M10 46 L10 51 M14 46.4 L14 51', '#6a5a40', 1), st('M58 46 L58 51 M54 46 L54 51 M50 46.4 L50 51', '#6a5a40', 1),
    st('M4 55 Q10 58 18 54', '#6a5a40', 1), st('M60 55 Q54 58 46 54', '#6a5a40', 1),
    // shoulder boulders
    p('M1 31 Q1 14 13 12 Q23 11 26 19 L24 33 Q11 38 1 31Z', '#9a8662'), p('M63 31 Q63 14 51 12 Q41 11 38 19 L40 33 Q53 38 63 31Z', '#9a8662'),
    p('M4 26 Q5 16 13 15 Q20 15 22 20 Q14 18 8 22Z', '#b4a07a'), p('M60 26 Q59 16 51 15 Q44 15 42 20 Q50 18 56 22Z', '#b4a07a'),
    // moss
    p('M3 18 Q8 10 16 11 Q22 12 24 17 Q18 13 12 15 Q6 16 3 18Z', '#5a8a3a'), p('M61 18 Q56 10 48 11 Q42 12 40 17 Q46 13 52 15 Q58 16 61 18Z', '#5a8a3a'),
    p('M6 16 L6 20 M10 14 L10.4 18.6', '#5a8a3a'), st('M8 14 L8 18 M56 14 L56 18 M52 13 L51.6 17', '#5a8a3a', 1.2),
    // head
    p('M23 12 Q32 5 41 12 L41 23 Q32 27 23 23Z', '#a8946c'),
    p('M23 12 Q32 5 41 12 L41 15 Q32 11 23 15Z', '#b8a47c'),
    p('M23 16 L41 16 L40 19.6 L24 19.6Z', '#5a4a32'),
    // chest core socket
    ci(32, 36, 7, '#4a3c28'),
    // 핵 맥동 · 틈 빛 · 눈 · 부스러기
    F([
      [ci(32, 36, 4.6, '#ff8a20'), ci(32, 36, 2.4, '#ffd060'), st('M26 32 L22 28 L19 30 M38 40 L43 43 L44 47 M29 41 L27 46', '#ff8a20', 1),
        rc(25.4, 17, 4.6, 1.8, '#ff8a20'), rc(34, 17, 4.6, 1.8, '#ff8a20'), rc(26.4, 17.4, 2.2, 1, '#ffe080'), rc(35, 17.4, 2.2, 1, '#ffe080')],
      [ci(32, 36, 6, '#ff8a2044'), ci(32, 36, 5, '#ff9a30'), ci(32, 36, 3, '#ffe080'), st('M26 32 L22 28 L19 30 M38 40 L43 43 L44 47 M29 41 L27 46', '#ffb040', 1.2),
        rc(25.4, 17, 4.6, 1.8, '#ffa030'), rc(34, 17, 4.6, 1.8, '#ffa030'), rc(26.4, 17.4, 2.6, 1, '#fff0a0'), rc(35, 17.4, 2.6, 1, '#fff0a0'),
        rc(5, 34, 1.8, 1.8, '#8a7656')],
      [ci(32, 36, 4.6, '#ff8a20'), ci(32, 36, 2.4, '#ffd060'), st('M26 32 L22 28 L19 30 M38 40 L43 43 L44 47 M29 41 L27 46', '#ff8a20', 1),
        rc(25.4, 17, 4.6, 1.8, '#ff8a20'), rc(34, 17, 4.6, 1.8, '#ff8a20'), rc(26.4, 17.4, 2.2, 1, '#ffe080'), rc(35, 17.4, 2.2, 1, '#ffe080'),
        rc(4, 39, 1.6, 1.6, '#8a7656')],
      [ci(32, 36, 4, '#c85a10'), ci(32, 36, 2, '#ff9a30'), st('M26 32 L22 28 L19 30 M38 40 L43 43 L44 47 M29 41 L27 46', '#a84a10', 0.9),
        rc(25.4, 17, 4.6, 1.8, '#c86010'), rc(34, 17, 4.6, 1.8, '#c86010')],
    ], 2400),
  ].join('')),

  // 거울 기사 — 파란 깃털 장식 은빛 투구, 날씬한 은갑에 파란 망토, 치켜든 장검, 상대를 비추는 둥근 거울 방패. 방패 위로 빛줄기가 지나가고 칼끝이 번쩍인다
  mirror_knight: C([
    // cape
    p('M22 26 L13 61 L51 61 L42 26Z', '#1a3a7a'), p('M38 28 L46 61 L51 61 L42 26Z', '#122a5a'),
    // legs
    rc(24, 48, 6, 10, '#a8b4c4'), rc(34, 48, 6, 10, '#a8b4c4'), rc(24, 48, 2, 10, '#dfe6ee'), rc(34, 48, 2, 10, '#dfe6ee'),
    ci(27, 51, 1.8, '#dfe6ee'), ci(37, 51, 1.8, '#dfe6ee'),
    p('M23 57 L31 57 L32 61 L21 61Z', '#788498'), p('M33 57 L41 57 L43 61 L32 61Z', '#788498'),
    // torso
    p('M23 26 Q32 22 41 26 L42 45 L22 45Z', '#a8b4c4'),
    p('M26 27 Q32 25 38 27 L37 39 Q32 42 27 39Z', '#dfe6ee'), st('M32 26 L32 41', '#a8b4c4', 0.8),
    p('M21 43 L43 43 L45 50 L19 50Z', '#788498'), st('M21 46.4 L43 46.4', '#a8b4c4', 0.8),
    // sword arm + sword
    p('M42 26 Q50 28 50 34 L47 37 Q46 32 41 31Z', '#a8b4c4'),
    st('M49.4 33 L55 5', '#e8eef6', 3.2), st('M49.6 32 L54.6 6.6', '#a8b4c4', 0.8),
    st('M45 33 L53.6 35', '#c8a040', 2.2), st('M49 35 L48 40', '#4a3020', 2.2), ci(47.8, 41, 1.5, '#c8a040'),
    ci(49, 35.4, 2.2, '#c8d2de'),
    // pauldrons
    el(22.6, 27, 6, 4.4, '#c8d2de'), el(41.4, 27, 6, 4.4, '#c8d2de'), el(22.6, 26, 4.4, 2.4, '#eef2f8'), el(41.4, 26, 4.4, 2.4, '#eef2f8'),
    // plume
    p('M33 6 Q22 -1 9 4 Q5 12 10 19 Q12 10 21 9 Q27 8.6 31 10Z', '#2a6ad0'),
    p('M31 5.6 Q22 1.4 12 5 Q19 3.6 25 6Z', '#6aa8f4'), p('M10 19 Q7 14 9 8 Q11 13 13 16Z', '#1a4aa0'),
    // helm
    p('M25 10 Q32 3 39 10 L40 22 Q32 26 24 22Z', '#c8d2de'),
    p('M32 4.6 Q37 6 39 10 L40 22 Q36 24.6 32 25Z', '#a8b4c4'),
    st('M32 5 L32 24.6', '#eef2f8', 0.9),
    rc(25.4, 14.4, 13.2, 2.6, '#141a26'),
    ci(28.6, 15.7, 0.8, '#7ae0ff'), ci(35.4, 15.7, 0.8, '#7ae0ff'),
    ci(28, 20, 0.5, '#5a6678'), ci(30, 21, 0.5, '#5a6678'), ci(34, 21, 0.5, '#5a6678'), ci(36, 20, 0.5, '#5a6678'),
    // mirror shield
    ci(17, 40, 14.2, '#5a6678'), ci(17, 40, 13, '#dfe6ee'), ci(17, 40, 11, '#9ad8f4'),
    p('M6.6 43 Q17 49 27.4 43 Q25 51 17 51 Q9 51 6.6 43Z', '#6ab8e0'),
    // reflected figure inside the mirror
    ci(17, 37.6, 2.6, '#4a88b088'), p('M11.6 47 Q12 41.6 17 41.4 Q22 41.6 22.4 47Z', '#4a88b088'),
    ci(17, 26.2, 1.2, '#c8a040'), ci(17, 53.8, 1.2, '#c8a040'), ci(3.2, 40, 1.2, '#c8a040'), ci(30.8, 40, 1.2, '#c8a040'),
    // 방패 빛줄기 · 칼끝 번쩍
    F([
      sheen(-5),
      sheen(0),
      sheen(5),
      [p('M55 1 L56 4.2 L59 5 L56 5.8 L55 9 L54 5.8 L51 5 L54 4.2Z', '#ffffff'), ci(55, 5, 2.4, '#ffffff44')],
    ]),
  ].join('')),

  // 어둠 학자 — 구부정한 보라 로브의 대머리 노학자, 치솟은 흰 눈썹과 긴 수염, 눈 대신 빛나는 호박색 안경, 활짝 펼친 금서. 책장에서 룬이 피어올라 흩어지고 안경알이 번뜩인다
  arcane_scholar: C([
    // runes rising (behind)
    F([scholarRunes(0), scholarRunes(1), scholarRunes(2), scholarRunes(3)]),
    // hunched robe
    p('M9 61 Q9 36 20 28 Q32 21 44 28 Q55 36 55 61Z', '#3a2450'),
    p('M15 61 Q15 40 22 32 L28 61Z', '#4e3270'), p('M49 61 Q49 42 44 34 L40 61Z', '#2c1a3e'),
    p('M20 28 Q32 33 44 28 Q40 25 32 24 Q24 25 20 28Z', '#5a3a80'),
    // ears + head
    el(23.6, 20, 1.8, 2.8, '#d8b090'), el(40.4, 20, 1.8, 2.8, '#d8b090'),
    el(32, 18, 8.2, 9, '#e8c8a8'), p('M34 9.4 Q40.4 12 40.2 18 Q40 25 34 27 Q38 20 34 9.4Z', '#d4b090'),
    st('M28 12 Q32 11 36 12 M28.6 14 Q32 13.2 35.4 14', '#c8a080', 0.7),
    // white hair tufts
    ci(23, 16, 2.6, '#e8e8f0'), ci(21.6, 19.6, 2.4, '#e8e8f0'), ci(23.4, 12.6, 1.8, '#e8e8f0'),
    ci(41, 16, 2.6, '#d8d8e4'), ci(42.4, 19.6, 2.4, '#d8d8e4'), ci(40.6, 12.6, 1.8, '#d8d8e4'),
    // beard + moustache
    p('M24 21 Q25 37 32 46 Q39 37 40 21 Q37 26 32 26 Q27 26 24 21Z', '#e8e8f0'),
    st('M28 28 Q29 35 31 40 M36 28 Q35 35 33 40 M32 27 L32 42', '#c8c8d8', 0.7),
    p('M26 24.6 Q32 22 38 24.6 Q35 27 32 25.6 Q29 27 26 24.6Z', '#f4f4f8'),
    el(32, 22.4, 1.6, 2.4, '#d8b090'),
    // bushy brows
    p('M23 16 L30 17.4 L29.6 15.6 L25 13.4Z', '#f4f4f8'), p('M41 16 L34 17.4 L34.4 15.6 L39 13.4Z', '#f4f4f8'),
    // glowing spectacles
    ci(28.4, 19.4, 3.4, '#ffc04033'), ci(35.6, 19.4, 3.4, '#ffc04033'),
    ci(28.4, 19.4, 2.6, '#ffc040'), ci(35.6, 19.4, 2.6, '#ffc040'),
    st(ring(28.4, 19.4, 2.7), '#4a3418', 0.8), st(ring(35.6, 19.4, 2.7), '#4a3418', 0.8), st('M31 19 L33 19', '#4a3418', 0.8),
    // sleeves + hands holding the book
    p('M14 36 Q9 42 10 48 L15 49 Q14 43 18 38Z', '#3a2450'), p('M50 36 Q55 42 54 48 L49 49 Q50 43 46 38Z', '#2c1a3e'),
    // grimoire
    ci(32, 44, 14, '#ffc04018'),
    p('M8 41 L32 43 L56 41 L56 52 L32 54.4 L8 52Z', '#5a2a1a'),
    p('M10 40 Q20 37 31 40.6 L31 51 Q20 48 10 51Z', '#f0e2c0'), p('M54 40 Q44 37 33 40.6 L33 51 Q44 48 54 51Z', '#e0cea6'),
    rc(31, 40.4, 2, 11.4, '#3a1a10'),
    st('M13 43 Q20 41.4 28 43 M13 45.6 Q20 44 28 45.6 M13 48.2 Q19 46.8 24 48', '#8a6a4a', 0.7),
    st(ring(43.4, 45, 3.2), '#ff9a20', 0.9), p('M43.4 42.6 L45.4 46.4 L41.4 46.4Z', '#ff9a20'),
    ci(10, 47.4, 2.4, '#e8c8a8'), ci(54, 47.4, 2.4, '#d8b090'),
    // 안경 번뜩임
    F([
      [ci(27.4, 18.4, 0.9, '#fff4d0'), ci(34.6, 18.4, 0.9, '#fff4d0')],
      [ci(27.4, 18.4, 0.9, '#fff4d0'), ci(34.6, 18.4, 0.9, '#fff4d0')],
      [ci(27.4, 18.4, 1.2, '#ffffff'), ci(34.6, 18.4, 1.2, '#ffffff'), st('M36.6 15 L38.6 13 M38.4 17.6 L41 17.6', '#fff4d0', 0.8)],
      [ci(27.4, 18.4, 0.9, '#fff4d0'), ci(34.6, 18.4, 0.9, '#fff4d0')],
    ]),
  ].join('')),
  // 저주 인형 — 삼베를 꿰맨 부두 인형, 짝짝이 단추 눈(검정·빨강), 꿰맨 입, 덧댄 보라 천, 몸에 꽂힌 색색 바늘. 보랏빛 저주 기운 속에 둥실 떠오르며 기운이 맥동한다
  hex_doll: C([
    F([0, 1, 2, 3].map((k) => {
      const dy = [0, -1.5, -2.6, -1.5][k], r = [24, 26, 27.6, 26][k];
      return [
        ci(32, 32, r, '#a040e01c'), ci(32, 32, b4n(r * 0.72), '#a040e022'),
        el(32, 62, b4n(14 + dy * 1.4), 1.6, '#00000066'),
        ...[[10, 22], [54, 18], [8, 52], [56, 54], [20, 6]].map(([x, y], i) => { const t = (k + i) % 4; return ci(x, b4n(y - t * 1.6), b4n(1.4 - t * 0.25), t === 3 ? '#c070ff55' : '#c070ffbb'); }),
        ...d12doll(dy),
      ];
    })),
  ].join('')),

  // 그림자 암살자 — 남색 그림자로 된 뾰족 두건, 어둠 속 가늘게 빛나는 청록 눈, 양손에 거꾸로 쥔 굽은 단검, 연기로 흩어지는 아랫도리. 연기가 피어오르고 몸이 잔상을 남기며 깜빡인다
  shade_assassin: C([
    ci(32, 32, 27, '#5a6ab026'), ci(32, 28, 19, '#6a7ac022'),
    // 잔상·연기 자락(몸 뒤)
    F([0, 1, 2, 3].map((k) => {
      const w = [[0, 0, 0], [1.6, -1.2, 1], [-1, 1.6, -1.4], [1, 0.6, 1.6]][k];
      const out = [
        p(`M18 42 Q14 50 ${17 + w[0]} 57 Q20 52 ${22 + w[1]} 61 Q26 54 ${30 + w[2]} 62 Q33 55 ${36 - w[0]} 61 Q39 53 ${43 + w[1]} 59 Q44 52 ${48 + w[2]} 55 Q47 48 46 42Z`, '#181e3a'),
        p(`M22 44 Q20 50 ${23 + w[1]} 55 Q26 51 ${30 + w[0]} 57 Q33 51 ${37 - w[2]} 56 Q40 50 42 44Z`, '#262e56'),
        ...[[14, 58, 2.4], [24, 62, 1.8], [44, 62, 2], [52, 57, 1.6]].map(([x, y, r], i) => { const t = (k + i) % 4; return ci(b4n(x + (i % 2 ? 1 : -1) * t * 0.8), b4n(y - t * 1.8), b4n(r + t * 0.4), ['#2a3258aa', '#2a325888', '#2a325855', '#2a325833'][t]); }),
      ];
      if (k === 2) out.unshift(p('M27 30 Q25 14 37 4 Q51 14 49 30 Q43 34 37 34 Q31 34 27 30Z', '#3a4a8a44'), p('M23 32 Q37 26 51 32 L49 46 Q37 50 25 46Z', '#3a4a8a33'));
      return out;
    })),
    // torso
    p('M18 31 Q32 25 46 31 L46 45 Q32 49 18 45Z', '#1c2240'), p('M21 33 Q26 30 31 30 L30 46 Q25 46 21 44Z', '#2c3662'),
    st('M19 40 Q32 44 45 40', '#3a2a5a', 2.2),
    // left arm low, dagger reversed
    p('M19 32 Q10 34 8 42 L12.6 43.4 Q14 38 21 37Z', '#2a3258'), ci(10.4, 43, 2.6, '#2a3256'),
    rc(8.4, 39, 4, 2, '#4a3a2a'),
    p('M9.6 44.6 Q2 46 3 56 Q5.4 49 11.6 46Z', '#b8c2d2'), p('M9.6 44.6 Q3.4 46.6 3 56 Q4.6 50 10.4 45.6Z', '#eef4ff'),
    // right arm raised, dagger up
    p('M45 32 Q54 30 55 21 L50.6 20 Q49.6 26 44 27Z', '#2a3258'), ci(52.8, 19.6, 2.6, '#2a3256'),
    rc(51.4, 21, 3.4, 2, '#4a3a2a'),
    p('M53.6 17.8 Q62 15 59.4 4 Q58 12 51.4 16.4Z', '#b8c2d2'), p('M53.6 17.8 Q61 14.4 59.4 4 Q59.4 11.6 52.8 17Z', '#eef4ff'),
    // hood
    p('M20 31 Q18 14 32 3 Q46 14 44 31 Q38 35 32 35 Q26 35 20 31Z', '#20264a'),
    p('M22 29 Q21 16 32 6 Q27 17 27 32Z', '#3a4680'), st('M20 31 Q18 14 32 3 Q46 14 44 31', '#4a5898', 0.9),
    p('M42 29 Q43 18 34 8 Q39 18 39 31Z', '#121628'),
    el(32, 22.6, 7.6, 8.4, '#05060c'),
    // mask cloth over the mouth
    p('M24.6 25 Q32 22.6 39.4 25 L38.6 30 Q32 33 25.4 30Z', '#1e2442'), st('M26 27 Q32 25.4 38 27', '#2e3658', 0.6),
    // 눈빛: 밝음 → 어둑 → 흐려짐(잔상) → 번쩍
    F([
      [p('M25.4 21 L30.6 21.6 L30 23 L25.8 22.4Z', '#8af0ff'), p('M38.6 21 L33.4 21.6 L34 23 L38.2 22.4Z', '#8af0ff'), ci(28, 22, 3.4, '#8af0ff22'), ci(36, 22, 3.4, '#8af0ff22')],
      [p('M25.4 21.2 L30.6 21.8 L30 22.8 L25.8 22.4Z', '#5ac0d8'), p('M38.6 21.2 L33.4 21.8 L34 22.8 L38.2 22.4Z', '#5ac0d8')],
      [p('M25.4 21.2 L30.6 21.8 L30 22.8 L25.8 22.4Z', '#5ac0d888'), p('M38.6 21.2 L33.4 21.8 L34 22.8 L38.2 22.4Z', '#5ac0d888'), p('M30.4 21.2 L35.6 21.8 L35 22.8 L30.8 22.4Z', '#5ac0d844'), p('M43.6 21.2 L38.4 21.8 L39 22.8 L43.2 22.4Z', '#5ac0d844')],
      [p('M25 20.8 L31 21.4 L30.2 23.2 L25.4 22.6Z', '#d8ffff'), p('M39 20.8 L33 21.4 L33.8 23.2 L38.6 22.6Z', '#d8ffff'), ci(28, 22, 4.4, '#8af0ff33'), ci(36, 22, 4.4, '#8af0ff33')],
    ]),
  ].join('')),


  // Ch3 Elite
  // 흑의 도살자 — 어깨가 화면을 꽉 채우는 잿빛 거한, 머리를 묶은 검은 자루 두건에 짝짝이 노란 눈구멍과 꿰맨 입, 검은 가죽 앞치마, 검은 쇠 식칼과 사슬 갈고리. 갈고리가 흔들리고 칼날에서 피가 떨어진다
  black_butcher: C([
    // cleaver (behind arm)
    p('M42 3 L61 5 L59 25 L42 23Z', '#2e2e34'), p('M58.6 5 L61 5 L59 25 L56.6 24.8Z', '#c8ccd4'),
    st('M43.4 4.6 L58 6', '#5a5a64', 1), ci(45.6, 7.4, 1.5, '#121016'),
    p('M50 23.6 Q52 18 55 19 Q57 21 56.6 24.6Z', '#7a0a12'), p('M58 12 L59.6 12.4 L59 18 L57.6 17Z', '#7a0a12'),
    st('M45 23 L49.4 31', '#3a2010', 2.8),
    // shoulders + torso skin
    p('M3 44 Q2 23 18 19 L46 19 Q62 23 61 44 L54 48 L10 48Z', '#5a5054'),
    // left arm hanging, bracer, fist
    el(12, 27, 9, 7, '#6a5e62'), el(10, 25, 5, 3, '#7a6e72'),
    p('M4 30 Q2 40 5 46 L16 46 Q16 38 18 30Z', '#6a5e62'), st('M17.4 31 Q15.6 38 16 46', '#2a2428', 1.2),
    p('M4.6 38 L16.4 38 L16 43 L5 43Z', '#1e1a1c'), st('M5 40.4 L16 40.4', '#7a5a3a', 0.7),
    ci(10.6, 47, 4, '#5a5054'),
    // apron
    p('M19 25 Q12 44 16 61 L48 61 Q52 44 45 25Z', '#18161a'), st('M19 25 Q12 44 16 61 M45 25 Q52 44 48 61', '#3a3438', 0.9),
    p('M21 27 Q16 42 19 59 L23 59 Q20 42 24 27Z', '#2e2a30'),
    st('M20 25 L17 19 M44 25 L47 19', '#18161a', 2),
    p('M26 34 Q30 30 34 33 Q38 32 37 38 Q33 42 29 40 Q25 39 26 34Z', '#5a0a10'), ci(36, 44, 1.6, '#5a0a10'), ci(27, 48, 1.2, '#5a0a10'),
    p('M38 50 L40 46 L41 52Z', '#5a0a10'),
    // right arm raised to cleaver
    p('M44 20 Q57 18 57 30 L51 35 Q47 27 41 27Z', '#6a5e62'), p('M50 21 Q55 22 55.4 28 L52 30Z', '#7a6e72'),
    st('M42 27 Q47 28 50 34', '#2a2428', 1.2),
    ci(49.6, 31.4, 3.4, '#5a5054'),
    // sack hood
    p('M21 24 Q18 8 27 5 L37 5 Q46 8 43 24 Q32 28 21 24Z', '#26221e'),
    p('M23 20 Q22 10 28 7 Q24 13 26 22Z', '#36302a'),
    p('M28 5.6 L25 0.6 L31 3.4 L33 0.4 L34 3.4 L39 1 L36 5.6Z', '#26221e'),
    st('M26.4 6 Q32 8.4 37.6 6', '#8a6a3a', 1.6),
    p('M36 20 Q40 18 41.6 22 Q38 24 36 22Z', '#5a0a10'),
    // eye holes
    el(27, 13.6, 3, 2.6, '#060404'), el(37.4, 14.2, 2.1, 1.8, '#060404'),
    // stitched mouth
    st('M25 19.4 Q32 22 39 18.8', '#a89878', 0.8),
    st('M27 18.6 L27.4 21 M30 19.4 L30.2 22 M33 19.6 L33 22.2 M36 19.2 L35.8 21.6', '#a89878', 0.7),
    // 눈빛 · 갈고리 흔들림 · 피 방울
    F([
      [ci(27.2, 13.8, 1.3, '#ffd21a'), ci(37.4, 14.4, 0.9, '#ffd21a'), ...butcherHook(-20), el(55, 25.4, 1, 1.4, '#9a1018')],
      [ci(27.2, 13.8, 1.3, '#ffd21a'), ci(37.4, 14.4, 0.9, '#ffd21a'), ...butcherHook(0), el(55, 27, 0.9, 1.8, '#9a1018')],
      [ci(27.2, 13.8, 1.3, '#ffd21a'), ci(37.4, 14.4, 0.9, '#ffd21a'), ...butcherHook(20), ci(55, 31, 1, '#9a1018'), el(55, 25.2, 0.7, 0.8, '#9a1018')],
      [ci(27.2, 13.8, 1.5, '#ffe45a'), ci(27.2, 13.8, 3, '#ffd21a33'), ci(37.4, 14.4, 1, '#ffe45a'), ...butcherHook(0), ci(55, 36, 0.8, '#9a1018')],
    ]),
  ].join('')),

  // 중장 기갑병 — 땅딸막하고 넓은 검은 철갑, 가시 돋친 거대한 견갑과 가슴판, 청동 테두리, 가로 틈 투구의 붉은 눈빛, 치켜든 가시 철퇴. 눈빛이 맥동하고 숨 구멍으로 김이 샌다
  heavy_armored: C([
    // mace (raised, behind shoulder)
    st('M50 44 L55 18', '#5a3a22', 2.8),
    ...maceSpikes(56, 13),
    ci(56, 13, 6, '#50555e'), ci(54.6, 11.6, 3.4, '#6a707a'), ci(53.8, 10.8, 1.2, '#9aa0a8'),
    // legs
    p('M15 50 L10 61 L27 61 L28 52Z', '#2e3238'), p('M49 50 L54 61 L37 61 L36 52Z', '#2e3238'),
    p('M9 59 L28 59 L28 62 L9 62Z', '#22252a'), p('M36 59 L55 59 L55 62 L36 62Z', '#22252a'),
    el(20, 54, 4, 2.8, '#b07a3a'), el(44, 54, 4, 2.8, '#b07a3a'),
    // torso barrel
    p('M12 24 Q32 17 52 24 L55 48 Q32 56 9 48Z', '#3a3e46'),
    p('M18 26 Q32 21 46 26 L46 40 Q32 46 18 40Z', '#50555e'),
    p('M20 27 Q32 23 44 27 L44 30 Q32 26 20 30Z', '#6a707a'),
    st('M18 40 Q32 46 46 40', '#b07a3a', 1.6),
    p('M24.6 36 L27 29 L29.4 36Z', '#9aa0a8'), p('M29.6 37 L32 30 L34.4 37Z', '#9aa0a8'), p('M34.6 36 L37 29 L39.4 36Z', '#9aa0a8'),
    // belt
    p('M10 46 Q32 54 54 46 L54 50 Q32 58 10 50Z', '#22252a'), rc(29, 49, 6, 5, '#b07a3a'), rc(30.6, 50.4, 2.8, 2.2, '#22252a'),
    // arms + gauntlets
    p('M5 34 L13 32 L15 46 L6 46Z', '#3a3e46'), ci(9.6, 46.4, 4.2, '#50555e'), st('M7 45 L12 45 M7 47.4 L12 47.4', '#3a3e46', 0.8),
    p('M51 32 L58 34 L56 44 L50 42Z', '#3a3e46'), ci(51.6, 42, 3.8, '#50555e'),
    // spiked pauldrons
    p('M6 19 L1 6 L13 16Z', '#9aa0a8'), p('M14 15.4 L13 2 L21 14.4Z', '#9aa0a8'), p('M6 19 L3 12 L10 17Z', '#c8ccd4'),
    p('M1 33 Q0 18 15 14 L25 19 L23 33 Q12 39 1 33Z', '#50555e'),
    p('M3 27 Q4 19 14 17 L22 20 Q12 21 3 27Z', '#6a707a'),
    st('M1.6 32 Q12 38 23 32.6', '#b07a3a', 1.6),
    p('M63 33 Q64 18 49 14 L39 19 L41 33 Q52 39 63 33Z', '#50555e'),
    p('M61 27 Q60 19 50 17 L42 20 Q52 21 61 27Z', '#6a707a'),
    st('M62.4 32 Q52 38 41 32.6', '#b07a3a', 1.6),
    p('M61 24 L64 16 L58 21Z', '#9aa0a8'), p('M62 31 L64 26 L60 28Z', '#9aa0a8'),
    ci(8, 29, 0.9, '#b07a3a'), ci(15, 30, 0.9, '#b07a3a'), ci(56, 29, 0.9, '#b07a3a'), ci(49, 30, 0.9, '#b07a3a'),
    // helm
    p('M23 9 Q32 2 41 9 L42 24 Q32 27 22 24Z', '#5a606a'),
    p('M32 3.4 Q38 4.6 41 9 L42 24 Q37 26 32 26.4Z', '#4a4f58'),
    p('M30 5 L32 0.4 L34 5Z', '#9aa0a8'),
    rc(22.6, 20.4, 18.8, 2.2, '#b07a3a'),
    rc(24.6, 12.4, 14.8, 3.4, '#0c0c10'),
    ci(28, 18, 0.6, '#1a1a20'), ci(30, 18, 0.6, '#1a1a20'), ci(34, 18, 0.6, '#1a1a20'), ci(36, 18, 0.6, '#1a1a20'),
    // 눈빛 맥동 · 숨 김
    F([
      [rc(25.4, 13.2, 13.2, 1.8, '#ff3a2a'), rc(27, 13.6, 3, 1, '#ffb0a0'), rc(34, 13.6, 3, 1, '#ffb0a0')],
      [rc(25.4, 13.2, 13.2, 1.8, '#ff5a3a'), rc(27, 13.6, 3, 1, '#ffd0c0'), rc(34, 13.6, 3, 1, '#ffd0c0'), rc(23, 11.6, 18, 5, '#ff3a2a33')],
      [rc(25.4, 13.2, 13.2, 1.8, '#ff3a2a'), rc(27, 13.6, 3, 1, '#ffb0a0'), rc(34, 13.6, 3, 1, '#ffb0a0'), ci(26, 18, 1.6, '#e0e0e888'), ci(38, 18, 1.6, '#e0e0e888')],
      [rc(25.4, 13.2, 13.2, 1.8, '#c02a1a'), rc(27, 13.6, 3, 1, '#ff7a60'), rc(34, 13.6, 3, 1, '#ff7a60'), ci(23, 17, 2.6, '#e0e0e855'), ci(41, 17, 2.6, '#e0e0e855')],
    ]),
  ].join('')),
  // 혈월 사냥꾼 — 붉은 달을 등진 키 큰 사냥꾼, 챙 넓은 삼각모, 얼굴을 가린 목도리 위 금빛 눈, 어깨 망토와 긴 외투, 달을 가로질러 치켜든 톱날 식칼. 달무리가 일렁이고 외투 자락이 펄럭인다
  blood_moon_hunter: C([
    // 달무리
    F([0, 1, 2, 3].map((k) => { const g = [0, 1.6, 2.8, 1.6][k]; return [ci(44, 20, b4n(19 + g), '#ff304014'), ci(44, 20, b4n(16.4 + g * 0.6), '#ff30401e')]; })),
    ci(44, 20, 14, '#b81c2a'), ci(47, 23, 10, '#a01624'), ci(39, 14, 3, '#c8303c'), ci(49, 15, 2, '#8a1420'), ci(46, 28, 2.6, '#8a1420'),
    // 외투 자락: 바람에 펄럭인다
    F([0, 1.4, 2.6, 1.4].map((s) => [
      p(`M15 32 L${b4n(9 - s)} ${b4n(58 - s * 0.4)} L${b4n(14 - s * 0.6)} 57 L${b4n(16 - s * 0.4)} ${b4n(61 - s * 0.2)} L22 57.6 L30 57.6 L${b4n(35 + s * 0.3)} 61 L${b4n(37 + s * 0.2)} 57.4 L${b4n(41 + s * 0.4)} ${b4n(59 - s * 0.3)} L36 32Z`, '#2a2026'),
      p(`M15 32 L${b4n(9 - s)} ${b4n(58 - s * 0.4)} L${b4n(14 - s * 0.6)} 57 L18 34Z`, '#3a2e34'),
    ])),
    // legs + boots
    rc(21, 48, 4, 10, '#1a1416'), rc(27, 48, 4, 10, '#1a1416'), rc(20, 56.6, 6, 3.4, '#0e0a0c'), rc(26.6, 56.6, 6, 3.4, '#0e0a0c'),
    // coat front
    p('M18 32 L17 50 L25.6 52 L34 50 L33 32Z', '#34282e'), st('M25.6 34 L25.6 52', '#1a1416', 1),
    rc(17, 42, 17, 2.6, '#1a1416'), rc(24, 41.8, 3.4, 3, '#b89030'),
    ci(23.6, 36, 0.6, '#8a7040'), ci(23.6, 39, 0.6, '#8a7040'), ci(23.6, 47, 0.6, '#8a7040'),
    // left arm hanging (pistol)
    p('M15 33 Q11 40 12 47 L15.6 47.4 Q15.4 41 18 36Z', '#2a2026'), ci(13.8, 48.4, 2, '#d8c8b0'),
    p('M12.4 49 L14.6 49 L14.4 55 L12.6 55Z', '#3a3036'), rc(12.2, 47.6, 3, 2, '#5a3a22'),
    // right arm raised + saw cleaver across the moon
    p('M34 33 Q40 34 41 40 L37.6 41.6 Q36.6 37.6 32.6 36.6Z', '#2a2026'),
    ...(() => { const a = 0.62, hx = 39.6, hy = 41.4; return [
      p(d12rot(d12cleaver.grip, hx, hy, a), '#4a3020'), p(d12rot(d12cleaver.guard, hx, hy, a), '#6a6e78'),
      p(d12rot(d12cleaver.blade, hx, hy, a), '#9aa0aa'), p(d12rot(d12cleaver.teeth, hx, hy, a), '#6a707a'),
      p(d12rot(d12cleaver.edge, hx, hy, a), '#dce2ea'), p(d12rot(d12cleaver.blood, hx, hy, a), '#8a1420'),
    ]; })(),
    ci(39.4, 40.6, 2.1, '#d8c8b0'),
    // shoulder mantle
    p('M12 35 Q12 26 25.6 23.6 Q39 26 39 35 L35.4 33.6 L33 37 L29.6 34.4 L25.6 37.6 L21.6 34.4 L18.2 37 L15.6 33.6Z', '#1c161a'),
    p('M14 33 Q15 27 23 25 Q18 29 17 34Z', '#30262c'),
    // face: scarf mask + golden eyes
    p('M21 16 L31 16 L31.4 24 Q26 27 20.6 24Z', '#d8c8b0'),
    p('M20.4 20.6 Q26 19.4 31.6 20.6 L31.8 25.6 Q26 28.4 20.2 25.6Z', '#3a2a30'), st('M22 22.6 Q26 21.6 30 22.6', '#4e3a42', 0.6),
    rc(21.4, 17.6, 9.2, 2.4, '#140e10'), el(23.6, 18.8, 1.2, 0.7, '#ffc850'), el(28.4, 18.8, 1.2, 0.7, '#ffc850'),
    // wide-brimmed tricorne
    p('M8 15.6 Q16 11 26 12 Q36 11 44 15.6 Q38 17.4 34 16.4 Q26 19 18 16.4 Q13 17.4 8 15.6Z', '#1a1418'),
    p('M18 13 Q18.6 5 26 3.6 Q33.4 5 34 13 Q26 11.4 18 13Z', '#221a1e'),
    p('M19.6 12 Q20.4 6 26 4.6 Q22.4 7.4 22.6 12.4Z', '#3a2e34'),
    st('M18 13 Q26 11.4 34 13', '#5a2a2e', 1.2),
    st('M9 15.4 Q16 11.6 26 12.6', '#3a2e34', 0.7),
  ].join('')),


  // Ch3 Boss
  // 공허의 메아리 — 별 부스러기가 비치는 보랏빛 공허 몸에 금 간 하얀 가면, 처진 눈구멍과 비명 지르는 입, 좌우로 번져 나가는 흐린 가면 메아리. 입이 벌어질 때마다 파문이 밖으로 퍼진다
  void_echo: C([
    // 파문 확산
    F([
      [...ripples(19, 'aa'), ...ripples(26, '66')],
      [...ripples(21, '99'), ...ripples(28, '55')],
      [...ripples(23, '88'), ...ripples(30, '33')],
      [...ripples(17, '66'), ...ripples(25, '77')],
    ]),
    // echo masks
    el(12, 27, 6.4, 8.4, '#e0d6f426'), el(52, 27, 6.4, 8.4, '#e0d6f426'),
    el(10, 26, 1.4, 1.8, '#0a061255'), el(14.4, 26, 1.4, 1.8, '#0a061255'), el(12, 31, 1.4, 2.2, '#0a061255'),
    el(49.6, 26, 1.4, 1.8, '#0a061255'), el(54, 26, 1.4, 1.8, '#0a061255'), el(52, 31, 1.4, 2.2, '#0a061255'),
    el(20.4, 25.6, 7.6, 10, '#e0d6f444'), el(43.6, 25.6, 7.6, 10, '#e0d6f444'),
    // void body
    p('M32 6 Q15 8 15 27 Q15 40 21 48 L14 61 L25 55 L32 62 L39 55 L50 61 L43 48 Q49 40 49 27 Q49 8 32 6Z', '#1e1230'),
    p('M32 10 Q20 12 20 28 Q20 40 25 47 L23 55 L32 51 L41 55 L39 47 Q44 40 44 28 Q44 12 32 10Z', '#2e1c4a'),
    // wisp arms
    p('M19 36 Q9 37 4 46 Q11 41 19 42Z', '#2e1c4a'), p('M45 36 Q55 37 60 46 Q53 41 45 42Z', '#2e1c4a'),
    // star specks
    ci(27, 44, 0.6, '#ffffff'), ci(37, 48, 0.5, '#e0d6f4'), ci(31, 53, 0.5, '#ffffff'), ci(35, 41, 0.4, '#ffffff'),
    // mask
    el(32, 24, 9.4, 12, '#e0d6f4'),
    p('M32 12 Q41.4 12.4 41.4 24 Q41.4 35.6 32 36Z', '#bcaee0'),
    st('M30 12.2 L31.4 16 L29.6 18.6 L30.6 21', '#6a5a9a', 0.7),
    // drooping eye holes
    p('M24.4 20 Q27.4 18 30.2 20.4 Q29.8 25 27.2 25.4 Q24.4 24.4 24.4 20Z', '#0a0612'),
    p('M39.6 20 Q36.6 18 33.8 20.4 Q34.2 25 36.8 25.4 Q39.6 24.4 39.6 20Z', '#0a0612'),
    ci(27.4, 22, 0.9, '#b090ff'), ci(36.6, 22, 0.9, '#b090ff'),
    // 비명 입
    F([
      [el(32, 31, 2.6, 3.8, '#0a0612')],
      [el(32, 31.4, 3.2, 4.8, '#0a0612'), el(32, 31.4, 1.4, 2.4, '#3a1a6a')],
      [el(32, 31.2, 2.9, 4.2, '#0a0612')],
      [el(32, 30.8, 2.2, 3, '#0a0612')],
    ]),
  ].join('')),

  // 차원 파수꾼 — 강철 갑주에 청록 수정이 돋은 기사, 왼손에 차원문이 열린 방패, 오른손에 수정 언월도. 방패 속 소용돌이가 돌고, 투구 틈의 눈빛이 좌우를 훑고, 칼날이 번쩍
  dimensional_warden: C([
    // glaive (behind hand)
    rc(54.8, 9, 2.4, 53, '#3a4656'), rc(54.8, 9, 0.9, 53, '#6e86a0'),
    p('M56 0.5 L60.8 9 L56 21 L51.2 9Z', '#2a9ac8'), p('M56 0.5 L56 21 L51.2 9Z', '#5fdcff'), p('M56 3.5 L53.6 9 L56 15Z', '#c8f4ff'),
    rc(51.4, 19.5, 9.2, 2.4, '#6e86a0'),
    // legs
    p('M23 50 L21 60 L31 60 L31 50Z', '#2e3a48'), p('M36 50 L36 60 L46 60 L44 50Z', '#2e3a48'),
    rc(20.5, 58.5, 11, 3, '#46586a'), rc(35.5, 58.5, 11, 3, '#46586a'),
    // torso
    p('M19 27 Q34 21 49 27 L47 52 Q34 56 21 52Z', '#46586a'),
    p('M23 29 Q34 25 45 29 L43 48 Q34 51 25 48Z', '#5e7488'),
    p('M34 26.3 Q40 26.8 45 29 L43 48 Q38.5 50 34 50.3Z', '#526a80'),
    rc(21, 46.5, 26, 3.5, '#2e3a48'), rc(31.5, 46, 5, 4.5, '#2a9ac8'),
    // chest crystal
    ci(34, 38, 6, '#40d0ff26'),
    p('M34 31.5 L38.6 38 L34 44.5 L29.4 38Z', '#2a9ac8'), p('M34 31.5 L34 44.5 L29.4 38Z', '#7ae4ff'),
    // right pauldron with crystal growth
    p('M45 24 L46.5 14 L50 23Z', '#40d0ff'), p('M46.5 14 L45 24 L47.3 23.6Z', '#b0f0ff'), p('M49 25.5 L53 18.5 L53 27Z', '#2a9ac8'),
    p('M41 24 Q51 20 54 30 Q48 34 43 33Z', '#5e7488'), p('M43 25 Q50 22.5 52.5 28 Q48 26 44 27.5Z', '#8aa2b8'),
    // right arm gripping the glaive
    rc(46, 31, 6.5, 10, '#46586a'), rc(51.5, 37, 8.5, 6.5, '#2e3a48'), rc(51.5, 37, 8.5, 1.6, '#6e86a0'),
    // helm
    p('M24 23 L23.5 12 Q34 3 44.5 12 L44 23 Q34 27 24 23Z', '#5e7488'),
    p('M34 4.8 Q41 6 44.5 12 L44 23 Q39 25.5 34 25.6Z', '#46586a'),
    p('M26 11.5 Q29.5 7.5 34 6.7 L34 9 Q30 9.6 27.3 12.5Z', '#8aa2b8'),
    // crest crystals
    p('M27.5 9.5 L26.6 3 L31 7.8Z', '#2a9ac8'), p('M40.5 9.5 L41.4 3 L37 7.8Z', '#2a9ac8'),
    p('M30.5 7.2 L34 0.5 L37.5 7.2Z', '#40d0ff'), p('M34 0.5 L34 7.2 L30.5 7.2Z', '#b0f0ff'),
    // visor slit
    rc(25.5, 13.8, 17, 4, '#08121c'),
    // 눈빛: 가운데 → 왼쪽 → 가운데 → 오른쪽으로 훑는다
    F([34, 30.2, 34, 37.8].map((x) => [rc(26.5, 15, 15, 1.6, '#1e7aa8'), el(x, 15.8, 3, 1.4, '#5fdcff'), ci(x, 15.8, 0.9, '#effdff')])),
    rc(25.5, 19.5, 17, 1, '#3a4a5a'),
    // portal shield (front)
    p('M15 17 Q27.5 25 26.5 40 Q25.5 55 15 62 Q4.5 55 3.5 40 Q2.5 25 15 17Z', '#5e7488'),
    p('M15 17 Q27.5 25 26.5 40 Q25.5 55 15 62 L15 59 Q23 53 23.8 40 Q24.5 27 15 20.5Z', '#46586a'),
    p('M15 17 Q5 24 4 34 L6.2 34 Q7.2 26 15 20.5Z', '#8aa2b8'),
    p('M15 21.5 Q24 28 23.3 40 Q22.6 52 15 58 Q7.4 52 6.7 40 Q6 28 15 21.5Z', '#071428'),
    el(15, 40, 6.5, 14, '#40d0ff1c'), el(15, 40, 4, 9, '#40d0ff33'),
    // 차원문 소용돌이: 바깥 고리는 시계, 안쪽은 반시계로 돈다 (4프레임이면 한 칸 대칭이라 이음매 없음)
    F([0, 1, 2, 3].map((k) => [0, 1, 2].flatMap((j) => [
      st(b4arc(15, 40, 5.6, 12.4, k * PI / 6 + j * 2 * PI / 3, k * PI / 6 + j * 2 * PI / 3 + 1.3), '#5fdcff', 1.1),
      st(b4arc(15, 40, 3, 7, -k * PI / 6 + j * 2 * PI / 3 + 1, -k * PI / 6 + j * 2 * PI / 3 + 2.3), '#b0f0ff', 0.9),
    ]))),
    ci(15, 40, 1.8, '#effdff'),
    ci(15, 19.2, 0.8, '#b0c4d8'), ci(15, 60, 0.8, '#b0c4d8'), ci(5, 40, 0.8, '#b0c4d8'), ci(25, 40, 0.8, '#b0c4d8'),
    // 칼날 반짝임
    F(['', st('M54.5 4.5 L54.5 7.5 M53 6 L56 6', '#ffffff', 0.7), st('M54.5 2.5 L54.5 9.5 M51 6 L58 6', '#ffffff', 0.9), '']),
  ].join('')),

  // 광기의 속삭임 — 주름진 뇌 같은 살덩이에 크고 작은 눈이 흩어져 있고, 분홍 입술로 속삭이며, 촉수로 찢긴 카드를 쥐고 있다(카드를 버리게 하는 적). 눈들이 따로 깜빡이고 굴러가며, 입이 웅얼거리고, 속삭임 물결이 퍼진다
  whispering_madness: C([
    // tentacles (behind)
    ...[
      'M19 38 Q10 46 14 53 Q17 58 12 61',
      'M27 41 Q24 50 28 55 Q30 59 26 62',
      'M37 41 Q40 50 36 55 Q34 59 38 62',
    ].flatMap((d) => [st(d, '#4a2448', 4.6), st(d, '#7a4474', 2.4)]),
    st('M45 38 Q52 42 53 48', '#4a2448', 4.6), st('M45 38 Q52 42 53 48', '#7a4474', 2.4),
    ci(13.6, 47, 0.7, '#c890c0'), ci(14.8, 51.5, 0.7, '#c890c0'), ci(25.5, 48, 0.7, '#c890c0'), ci(38.6, 48, 0.7, '#c890c0'),
    // torn card
    p('M46.5 48 L55 45.5 L58.5 55.5 L56.5 55.2 L55.6 57.4 L53.6 56.2 L52.2 58.4 L50.5 57.2Z', '#f2e8d8'),
    p('M46.5 48 L55 45.5 L55.6 47.2 L47.2 49.8Z', '#d8ccbc'),
    p('M52.4 50.2 L54.5 52.8 L53.3 55.6 L51 53Z', '#ff3d8a'),
    st('M51.5 48.5 Q55.5 46 57 49', '#4a2448', 3.4), st('M51.5 48.5 Q55.5 46 57 49', '#7a4474', 1.8),
    // brain-like head
    p('M10 30 Q6 21 13 15 Q14 7 23 7 Q28 2 34 5 Q40 2 45 7 Q54 7 52 15 Q59 21 54 31 Q53 41 44 43 L20 43 Q11 41 10 30Z', '#8a4f82'),
    p('M10 30 Q11 41 20 43 L44 43 Q53 41 54 31 Q47 39 32 39 Q17 39 10 30Z', '#6a3a6a'),
    p('M14.5 15 Q15 9.5 22.5 9 Q19 11.5 17.5 15.5Z', '#b47aa8'), p('M30 6.5 Q34 5 38 7 Q34 7.4 31 9Z', '#b47aa8'),
    st('M20 9 Q24 13 21 17 M33 6 Q30 10 33 12.5 M45 8.5 Q41.5 12 44.5 16 M12.5 21 Q17 22 15.5 26.5 M52.5 20 Q48 22 50 27', '#5a2a56', 1.3),
    // eye sockets
    el(32, 22.5, 8, 6.6, '#5a2a56'), el(18, 26, 4.1, 3.4, '#5a2a56'), el(46, 26, 4.4, 3.6, '#5a2a56'),
    el(24.5, 14.6, 3, 2.5, '#5a2a56'), el(40.5, 14, 3.2, 2.7, '#5a2a56'), el(13, 33, 2.6, 2.2, '#5a2a56'), el(51, 33, 2.4, 2, '#5a2a56'),
    // 눈들: 큰 눈은 가운데 → 왼쪽 → 오른쪽 → 가운데, 작은 눈은 하나씩 돌아가며 깜빡
    F([0, 1, 2, 3].map((k) => {
      const eye = (cx: number, cy: number, r: number, dx: number, shut: boolean) => shut
        ? [el(cx, cy, r * 1.3, r, '#7a4474'), st(`M${b4n(cx - r * 1.2)} ${cy} Q${cx} ${b4n(cy + r * 0.8)} ${b4n(cx + r * 1.2)} ${cy}`, '#2a0a28', 0.9)]
        : [el(cx, cy, r * 1.3, r, '#f4e8d0'), ci(b4n(cx + dx), cy, b4n(r * 0.68), '#ff3d8a'), ci(b4n(cx + dx), cy, b4n(r * 0.32), '#1a0010'),
          ci(b4n(cx + dx - r * 0.25), b4n(cy - r * 0.28), b4n(r * 0.16), '#ffffff')];
      const big = [0, -1.8, 1.8, 0][k];
      return [
        ...eye(32, 22.5, 5.6, big, false),
        ...eye(18, 26, 2.8, big * 0.4, k === 1),
        ...eye(46, 26, 3, big * 0.4, k === 3),
        ...eye(24.5, 14.6, 2, big * 0.3, k === 2),
        ...eye(40.5, 14, 2.1, big * 0.3, k === 1),
        ...eye(13, 33, 1.7, 0.5, k === 3),
        ...eye(51, 33, 1.6, -0.5, k === 2),
      ];
    })),
    // 입: 벌림 → 오므림 → 다묾 → 오므림
    F([
      [p('M23.5 34.5 Q32 29.5 40.5 34.5 Q32 41 23.5 34.5Z', '#ff4fa0'), el(32, 35, 5.4, 2.3, '#2a0a1a'),
        p('M28 33.5 L29 35.2 L30 33.3Z', '#f4e8d0'), p('M34 33.3 L35 35.2 L36 33.5Z', '#f4e8d0'), p('M30.5 37 L31.5 35.6 L32.5 37.2Z', '#f4e8d0')],
      [el(32, 35, 3.6, 3.3, '#ff4fa0'), el(32, 35.2, 1.9, 1.8, '#2a0a1a')],
      [p('M24 35 Q32 32 40 35 Q32 38 24 35Z', '#ff4fa0'), st('M25 35 Q32 34.4 39 35', '#2a0a1a', 0.9)],
      [el(32, 35, 3.2, 2.8, '#ff4fa0'), el(32, 35.2, 1.6, 1.4, '#2a0a1a')],
    ]),
    // 속삭임 물결
    F([
      [st('M7 20 Q4 25 7 30', '#ff4fa0cc', 1.2), st('M57 20 Q60 25 57 30', '#ff4fa0cc', 1.2), st('M4 17 Q0.5 25 4 33', '#ff4fa055', 1), st('M60 17 Q63.5 25 60 33', '#ff4fa055', 1)],
      [st('M7 20 Q4 25 7 30', '#ff4fa055', 1), st('M57 20 Q60 25 57 30', '#ff4fa055', 1), st('M4 17 Q0.5 25 4 33', '#ff4fa0cc', 1.2), st('M60 17 Q63.5 25 60 33', '#ff4fa0cc', 1.2)],
      [st('M4 17 Q0.5 25 4 33', '#ff4fa055', 1), st('M60 17 Q63.5 25 60 33', '#ff4fa055', 1)],
      [st('M7 20 Q4 25 7 30', '#ff4fa088', 1.1), st('M57 20 Q60 25 57 30', '#ff4fa088', 1.1)],
    ]),
  ].join('')),

  // Ch4
  // 균열의 타이탄 — 어깨가 넓은 현무암 거인, 가슴이 세로로 찢겨 호박빛 균열이 타오르고, 어깨에 흑요석 가시, 거대한 주먹. 균열이 맥박치듯 벌어지며 불씨가 튀고, 눈이 번뜩인다
  rift_titan: C([
    ci(32, 30, 24, '#ff90200f'),
    // shoulder spikes (thorns)
    p('M10 21 L4 6 L16 15Z', '#262832'), p('M4 6 L7.5 9 L5.5 9.5Z', '#ffb040'),
    p('M19 14 L17 2 L25 12Z', '#262832'), p('M17 2 L19.5 5 L17.6 5.6Z', '#ffb040'),
    p('M54 21 L60 6 L48 15Z', '#262832'), p('M60 6 L56.5 9 L58.5 9.5Z', '#ffb040'),
    p('M45 14 L47 2 L39 12Z', '#262832'), p('M47 2 L44.5 5 L46.4 5.6Z', '#ffb040'),
    // legs
    p('M20 46 L15 59 L29 59 L30 46Z', '#30343f'), p('M34 46 L35 59 L49 59 L44 46Z', '#30343f'),
    rc(13, 58, 17, 4, '#4c5262'), rc(34, 58, 17, 4, '#4c5262'),
    // arms
    p('M8 20 L2 38 L10 42 L16 28Z', '#3a3e4c'), p('M56 20 L62 38 L54 42 L48 28Z', '#3a3e4c'),
    // torso
    p('M7 21 Q10 11 24 12 L40 12 Q54 11 57 21 L52 33 L44 48 L20 48 L12 33Z', '#4c5262'),
    p('M10 21 Q12 14 24 14 L30 14 L28.5 30 L14 31Z', '#646c7e'),
    p('M54 21 Q52 14 40 14 L34 14 L35.5 30 L50 31Z', '#565d6f'),
    p('M11 21 Q13 15.5 22 15 Q16 17 13.5 22Z', '#7e879a'),
    p('M20 34 L29.5 34 L29.5 46 L22 46Z', '#444a58'), p('M34.5 34 L44 34 L42 46 L34.5 46Z', '#3c4250'),
    // fists
    p('M1 40 Q1 36 6 36 L12 36 Q16 37 16 42 L15 51 Q13 55 8 55 Q2 55 1 50Z', '#5a6072'),
    p('M2 40 Q3 37.2 6 37.2 L10 37.2 Q6 38.5 4 41.5Z', '#7e879a'),
    st('M3 46 L14 46 M5.5 41 L5.5 46 M9.2 40.5 L9.2 46 M12.8 41 L12.8 46', '#30343f', 1),
    p('M63 40 Q63 36 58 36 L52 36 Q48 37 48 42 L49 51 Q51 55 56 55 Q62 55 63 50Z', '#4e5466'),
    st('M50 46 L61 46 M51.2 41 L51.2 46 M54.8 40.5 L54.8 46 M58.5 41 L58.5 46', '#30343f', 1),
    st('M3 52 L6 49.5 L8 51 L11 48.5', '#ff9a30', 0.8), st('M61 52 L58 49.5 L56 51 L53 48.5', '#ff9a30', 0.8),
    // body cracks leading from the rift
    st('M30.5 24 L25 20 L20 22.5 M35 31 L41.5 26.5 L46 28 M30.5 40 L25 42.5 L23 41 M35 44 L39 46', '#ff9a30', 0.9),
    // 균열: 벌어졌다 좁아지는 맥박 + 튀는 불씨
    F([0, 1, 2, 3].map((k) => {
      const sx = [1, 1.15, 1.3, 1.15][k], si = [0.42, 0.52, 0.62, 0.52][k];
      const pts = [[32, 15], [35.5, 22], [33, 27], [38, 33], [33.5, 39], [35, 47], [30, 40], [31, 34], [26.5, 28], [30, 22]];
      const outer = pts.map(([x, y]) => [32 + (x - 32) * sx, y]);
      const inner = pts.map(([x, y]) => [32 + (x - 32) * si, 31 + (y - 31) * 0.86]);
      const sparks = [[27, 24, -1.6, -1.8], [37, 30, 1.8, -1.4], [31, 44, -1.5, 1.2]].map(([x, y, dx, dy], i) => {
        const ph = (k + i) % 4;
        return rc(b4n(x + dx * ph * 1.4), b4n(y + dy * ph * 1.4), b4n(1.8 - ph * 0.35), b4n(1.8 - ph * 0.35), ['#ffe080', '#ffb040', '#ff8a20cc', '#ff8a2066'][ph]);
      });
      return [el(32, 31, 7 + k % 2 + (k === 2 ? 2 : 0), 18, '#ff902026'), p(b4poly(outer), '#ff8a1a'), p(b4poly(inner), '#fff0b0'), ...sparks];
    })),
    // head (small, sunk between shoulders)
    p('M25 5 L39 5 L41 15.5 L32 19.5 L23 15.5Z', '#646c7e'), p('M32 5 L39 5 L41 15.5 L32 19.5Z', '#525a6a'),
    p('M23.5 9 L40.5 9 L40.5 11.8 L23.5 11.8Z', '#262832'),
    st('M28 16.5 L30 14.5 M36 16.5 L34 14.5', '#30343f', 0.8),
    // 눈: 평소 → 번뜩 → 평소 → 평소
    F([0, 1, 2, 3].map((k) => k === 1
      ? [p('M25 11.5 L30.5 12.5 L30 14.8 L25.2 13.6Z', '#fff0b0'), p('M39 11.5 L33.5 12.5 L34 14.8 L38.8 13.6Z', '#fff0b0'), ci(28, 13, 3.4, '#ffb04044'), ci(36, 13, 3.4, '#ffb04044')]
      : [p('M25.5 12 L30.5 13 L30 14.5 L25.6 13.6Z', '#ffb040'), p('M38.5 12 L33.5 13 L34 14.5 L38.4 13.6Z', '#ffb040')])),
  ].join('')),

  // 엔트로피 망령 — 잿빛 두건 망령, 옷자락 끝이 타들어가며 붉은 불티와 재 조각으로 부서진다. 한 손엔 화상을 거는 불씨. 재 조각이 흩어져 떨어지고, 눈과 불씨가 일렁인다
  entropy_wraith: C([
    // sleeves (raised outward)
    p('M22 19 Q12 23 4 36 L8.5 35 L10 39 L14 33.5 L21.5 30Z', '#5e5864'),
    p('M42 19 Q52 23 60 36 L55.5 35 L54 39 L50 33.5 L42.5 30Z', '#4c4752'),
    st('M4 36 L8.5 35 L10 39 L14 33.5', '#ff4a2a', 1), st('M60 36 L55.5 35 L54 39 L50 33.5', '#ff4a2a', 1),
    // bony claws
    st('M6 36.5 L3 42 M8.5 37 L7.5 43 M11 37 L12 42', '#d8d0c8', 1.1),
    // robe
    p('M32 3 Q43 5 44 18 Q47 30 46 44 L43 50 L40 46 L37 53 L34 47 L31 54 L28 47 L25 52 L22 45 L19 49 Q16 30 20 18 Q21 5 32 3Z', '#77717c'),
    p('M32 3 Q43 5 44 18 Q47 30 46 44 L43 50 L40 46 L37 53 L34 47 L32 50Z', '#5e5864'),
    st('M24 22 Q22 34 24 46', '#938d98', 1.4), st('M28.5 29 Q27.8 38 28.6 47', '#938d98', 1), st('M38 28 Q39 38 37.5 48', '#4c4752', 1),
    // burning hem
    st('M19 49 L22 45 L25 52 L28 47 L31 54 L34 47 L37 53 L40 46 L43 50 L46 44', '#ff4a2a', 1.4),
    st('M19 49 L22 45 L25 52 L28 47 L31 54 L34 47 L37 53 L40 46 L43 50 L46 44', '#ffc08088', 0.5),
    // decay rune on chest (broken ring)
    st(b4arc(32, 36, 4.2, 4.2, -2.6, -0.4), '#ff4a2a99', 1.2), st(b4arc(32, 36, 4.2, 4.2, 0.4, 2.2), '#ff4a2a99', 1.2),
    // hood
    st('M23.6 18 Q24 7 32 6 Q40 7 40.4 18', '#958f9a', 1.3),
    p('M32 8 Q39.5 9 39.5 19 Q38 26 32 28 Q26 26 24.5 19 Q24.5 9 32 8Z', '#0e0a10'),
    st('M28 24 L29.5 25.5 L31 24.2 L32.5 25.6 L34 24.2 L35.5 25.5 L36.5 24', '#5e5864', 0.8),
    // 눈: 일렁임 (셋째 프레임에 가늘어진다)
    F([0, 1, 2, 3].map((k) => {
      const h = [1.3, 1.5, 0.6, 1.3][k], g = ['#ff304033', '#ff304055', '#ff304022', '#ff304033'][k];
      return [ci(28.6, 18, 3.2, g), ci(35.4, 18, 3.2, g),
        p(`M26.2 ${b4n(17.4 - h)} L31 ${b4n(18.2 - h * 0.4)} L30.4 ${b4n(18.4 + h * 0.6)} L26.6 ${b4n(17.6 + h * 0.4)}Z`, '#ff3a40'),
        p(`M37.8 ${b4n(17.4 - h)} L33 ${b4n(18.2 - h * 0.4)} L33.6 ${b4n(18.4 + h * 0.6)} L37.4 ${b4n(17.6 + h * 0.4)}Z`, '#ff3a40'),
        ci(29, 18, 0.6, '#ffd0c0'), ci(35, 18, 0.6, '#ffd0c0')];
    })),
    // right claw holding an ember
    F([3.2, 3.6, 2.9, 3.4].map((r, k) => [ci(56.5, 42, r + 2.6, '#ff3a2a2e'), ci(56.5, 42, r, '#ff4a2a'), ci(56.5, 41.5, r * 0.5, '#ffb070'), ci(56.2, 41.2, 0.8, '#fff0d0'),
      p(`M55 ${b4n(42 - r)} L56.5 ${b4n(42 - r - 2.2 - (k % 2))} L58 ${b4n(42 - r)}Z`, '#ff7a3a')])),
    st('M53 37.8 L52.8 42 M56 37 L55.4 39 M59.4 37.6 L60 41.2', '#d8d0c8', 1.1),
    // 부서지는 재 조각: 위상이 엇갈린 조각들이 아래·바깥으로 흩어지며 옅어진다
    F([0, 1, 2, 3].map((k) => [[20, 50, -1.2], [26, 53, -0.5], [32, 55, 0.2], [38, 54, 0.6], [44, 51, 1.2], [23, 47, -1.6], [41, 48, 1.6]].map(([x, y, dx], i) => {
      const ph = (k + i) % 4, s = b4n(2.2 - ph * 0.4);
      const col = (i % 2 ? '#8a8490' : '#ff5a30') + ['', 'cc', '88', '44'][ph];
      return rc(b4n(x + dx * ph * 1.3 - s / 2), b4n(y + ph * 2.2), s, s, col);
    }))),
  ].join('')),

  // 무의 파수꾼 — 떠 있는 흰 돌 팔면체, 몸 가운데 연두빛 '∅' 눈, 모서리마다 가시, 양옆에 떠다니는 방패판. ∅의 빗금이 돌며 훑고, 방패판이 엇갈려 떠오르내린다
  null_sentinel: C([
    el(32, 60.5, 10, 2, '#b8ff3a2a'), el(32, 60.5, 5, 1, '#b8ff3a55'),
    // floating chips below
    p('M30.2 57.5 L32 61 L33.8 57.5Z', '#9aa2ac'),
    // thorn spikes (behind)
    ...[[24, 16, -0.83, -0.55], [40, 16, 0.83, -0.55], [24, 40, -0.83, 0.55], [40, 40, 0.83, 0.55], [16.5, 27, -1, 0], [47.5, 27, 1, 0], [28, 10, -0.83, -0.55], [36, 10, 0.83, -0.55]].flatMap(([x, y, nx, ny], i) => {
      const L = i < 6 ? 7 : 5, w = i < 6 ? 2.6 : 1.8;
      return [p(b4poly([[x - ny * w, y + nx * w], [x + nx * L, y + ny * L], [x + ny * w, y - nx * w]]), i < 6 ? '#7c8592' : '#5e6672'), p(b4poly([[x, y], [x + nx * L, y + ny * L], [x + ny * w, y - nx * w]]), '#a8b0ba')];
    }),
    // diamond body facets
    p('M32 4 L16 28 L32 28Z', '#e8ecf0'), p('M32 4 L48 28 L32 28Z', '#b4bac4'),
    p('M16 28 L32 56 L32 28Z', '#c6ccd4'), p('M48 28 L32 56 L32 28Z', '#868e9a'),
    p('M32 4 L22 19 L25 19.5 L32 9Z', '#ffffff'),
    st('M32 10 L32 17 M32 40 L32 49', '#b8ff3a', 1.1), ci(32, 51.5, 1, '#b8ff3a'),
    st('M22 31 L26 37 M42 31 L38 37', '#7a8290', 0.9),
    // eye socket
    ci(32, 28, 9, '#5a626e'), ci(32, 28, 7.6, '#0a0a0e'),
    // ∅ 눈: 빗금이 45°씩 돌고(4번이면 반 바퀴라 이음매 없음) 고리가 숨쉰다
    F([0, 1, 2, 3].map((k) => {
      const a = -PI / 4 + k * PI / 4, dx = Math.cos(a) * 5.6, dy = Math.sin(a) * 5.6;
      return [ci(32, 28, [7.2, 7.6, 7.2, 6.8][k], '#b8ff3a22'), ci(32, 28, 5.3, '#b8ff3a'), ci(32, 28, 4, '#0a0a0e'), ci(32, 28, 1.3, '#eaffc0'),
        st(`M${b4n(32 - dx)} ${b4n(28 - dy)} L${b4n(32 + dx)} ${b4n(28 + dy)}`, '#b8ff3a', 1.7)];
    })),
    // 방패판: 왼쪽·오른쪽이 엇갈려 위아래로 뜬다
    F([0, -1, 0, 1].map((dy) => [[7, 30 + dy], [57, 30 - dy]].flatMap(([cx, cy]) => [
      p(b4poly([[cx, cy - 10], [cx + 4.6, cy - 5.5], [cx + 4.6, cy + 5.5], [cx, cy + 10], [cx - 4.6, cy + 5.5], [cx - 4.6, cy - 5.5]]), '#9aa2ac'),
      p(b4poly([[cx, cy - 10], [cx - 4.6, cy - 5.5], [cx - 4.6, cy + 5.5], [cx, cy + 10]]), '#d4d9de'),
      st(`M${cx} ${cy - 5} L${cx} ${cy + 5}`, '#b8ff3a', 1), ci(cx, cy, 1.4, '#b8ff3a'),
    ]))),
  ].join('')),

  // 역설의 그림자 — 위는 짙은 남보라 그림자, 아래는 거꾸로 선 창백한 반쪽(카드 그림처럼 180° 맞대칭). 허리에서 서로를 쫓는 두 화살 고리. 고리가 돌고, 한쪽이 눈을 감으면 다른 쪽이 뜬다
  paradox_shade: C((() => {
    const cloak = 'M32 3 Q41 4 42.5 14 L44 21 Q51 23 54 31 L37 33 L27 33 L10 31 Q13 23 20 21 L21.5 14 Q23 4 32 3Z';
    const shade = 'M32 3 Q41 4 42.5 14 L44 21 Q51 23 54 31 L37 33 L32 33Z';
    const arm = 'M15 25 Q8 31 6.5 41 L9 42.5 Q10.5 35 18 29Z';
    const claw = 'M6.5 41 L5 45.5 M7.8 42 L7.6 46.5 M9 42.5 L10.2 46';
    const hood = 'M32 7.5 Q38.5 8.5 38.5 16 Q37.5 22 32 23.5 Q26.5 22 25.5 16 Q25.5 8.5 32 7.5Z';
    const wisp = 'M10 31 Q6 30 3 26 Q8 28 12 27Z';
    const top = (eyesOpen: boolean, k: number) => eyesOpen
      ? [ci(29, 15.5, 2.6, '#c8a8ff44'), ci(35, 15.5, 2.6, '#c8a8ff44'), el(29, 15.5, 1.6, [1.3, 1.3, 1.3, 1.3][k], '#f0e6ff'), el(35, 15.5, 1.6, 1.3, '#f0e6ff')]
      : [st('M27.4 15.8 L30.6 15.8 M33.4 15.8 L36.6 15.8', '#8a6ad0', 0.9)];
    const bot = (eyesOpen: boolean) => eyesOpen
      ? [el(35, 48.5, 1.6, 1.3, '#1e1238'), el(29, 48.5, 1.6, 1.3, '#1e1238')]
      : [st('M33.4 48.2 L36.6 48.2 M27.4 48.2 L30.6 48.2', '#6a5a90', 0.9)];
    return [
      // top shadow
      p(wisp, '#3a2c78'), p(arm, '#3a2c78'), st(claw, '#6a54b8', 1.1),
      p(cloak, '#3e3080'), p(shade, '#2e2264'),
      st('M21.5 14 Q23 4 32 3 Q37 3.5 40 7', '#7a62d0', 1.2),
      p(hood, '#0c0818'),
      // bottom (inverted, pale)
      p(b4flip(wisp), '#cfc4ea'), p(b4flip(arm), '#cfc4ea'), st(b4flip(claw), '#ece6fa', 1.1),
      p(b4flip(cloak), '#dcd2f2'), p(b4flip(shade), '#bcaedf'),
      st(b4flip('M21.5 14 Q23 4 32 3 Q37 3.5 40 7'), '#f6f2ff', 1.2),
      p(b4flip(hood), '#faf6ff'),
      // 눈: 위가 감으면 아래가 뜨고, 아래가 감으면 위가 뜬다
      F([0, 1, 2, 3].map((k) => [...top(k !== 3, k), ...bot(k !== 1)])),
      // 서로를 쫓는 두 화살 고리 (45°씩 돌아 4번이면 반 바퀴 — 맞대칭이라 이음매 없음)
      ci(32, 32, 7.4, '#0c0818'), ci(32, 32, 6.2, '#3a2a70'),
      F([0, 1, 2, 3].map((k) => [0, 1].flatMap((j) => {
        const a0 = k * PI / 4 + j * PI - PI / 2, a1 = a0 + 2.3;
        const [hx, hy] = b4e(32, 32, 4.2, 4.2, a1);
        const head = b4turn(`M${hx - 1.8} ${hy} L${hx + 1.8} ${hy} L${hx} ${hy + 2.4}Z`, hx, hy, a1);
        const col = j ? '#f0e6ff' : '#b080ff';
        return [st(b4arc(32, 32, 4.2, 4.2, a0, a1), col, 1.6), p(head, col)];
      }))),
    ];
  })().join('')),

  // 시간의 군주 — 등 뒤에 커다란 시계판 후광, 금관과 긴 흰 수염, 남색 예복, 오른손에 모래시계 홀. 분침이 째깍째깍 나가다 되감기고, 모래시계의 모래가 흐른다
  time_sovereign: C([
    // clock halo
    ci(32, 18, 18, '#a07a1c'), ci(32, 18, 16.6, '#d4af37'), ci(32, 18, 15, '#efe2b8'), ci(32, 18, 11, '#f6edd0'),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * 2 * PI - PI / 2, big = i % 3 === 0;
      const [x0, y0] = b4e(32, 18, big ? 10.8 : 12.2, big ? 10.8 : 12.2, a), [x1, y1] = b4e(32, 18, 14.2, 14.2, a);
      return st(`M${x0} ${y0} L${x1} ${y1}`, '#5a4418', big ? 1.8 : 1);
    }),
    // hour hand (10 o'clock)
    st(`M32 18 L${b4e(32, 18, 10.5, 10.5, PI).join(' ')}`, '#2a2040', 2.2),
    // 분침: 0 → 5 → 10 → 15분, 그리고 되감긴다
    F([0, 1, 2, 3].map((k) => {
      const a = -PI / 2 + k * PI / 6;
      const [x, y] = b4e(32, 18, 14.5, 14.5, a);
      return [st(`M32 18 L${x} ${y}`, '#2a2040', 1.3), ci(x, y, 1, '#c03030')];
    })),
    // robe
    p('M18 34 Q32 28 46 34 L54 62 L10 62Z', '#2c3c7a'),
    p('M32 30 Q40 30 46 34 L54 62 L32 62Z', '#1e2a5a'),
    p('M10 62 L12.5 56 Q32 60 51.5 56 L54 62Z', '#d4af37'),
    ...[16, 24, 32, 40, 48].map((x) => ci(x, 59.8, 0.8, '#5a4418')),
    rc(30.5, 44, 3, 13, '#d4af37'),
    // sleeves + hands
    p('M18 35 L8 45 L12 49.5 L22 42Z', '#2c3c7a'), p('M8 45 L12 49.5 L13.5 48 L9.5 43.5Z', '#d4af37'), ci(9, 49, 2.6, '#d8c8b8'),
    p('M46 35 L53.5 39.5 L51 44.5 L43 41Z', '#1e2a5a'), rc(51, 37.5, 6.5, 6, '#d8c8b8'),
    // high gold collar
    p('M17 34 Q20 26 25 28.5 L32 37 L39 28.5 Q44 26 47 34 L40 39 L32 42 L24 39Z', '#d4af37'),
    p('M32 37 L39 28.5 Q44 26 47 34 L40 39 L32 42Z', '#a07a1c'),
    // head
    el(32, 24, 6, 6.5, '#d8c8b8'), p('M32 17.5 Q38 18 38 24 Q38 30 32 30.5Z', '#c0ae9c'),
    // long white beard
    p('M25.5 25 Q27 31 32 31 Q37 31 38.5 25 Q40 36 32 46 Q24 36 25.5 25Z', '#ece8f4'),
    p('M32 31 Q37 31 38.5 25 Q40 36 32 46Z', '#c8c2d8'),
    st('M29 33 Q30 38 32 42 M35 33 Q34.5 37 33 40', '#b0a8c4', 0.7),
    p('M27.5 27.6 Q32 25.8 36.5 27.6 Q32 29.4 27.5 27.6Z', '#ece8f4'),
    // eyes + brows
    p('M26.5 20.8 L30.8 21.8 L30.6 22.6 L26.4 21.8Z', '#ece8f4'), p('M37.5 20.8 L33.2 21.8 L33.4 22.6 L37.6 21.8Z', '#ece8f4'),
    el(29, 23.6, 1.6, 1, '#ffd84a'), el(35, 23.6, 1.6, 1, '#ffd84a'), ci(29, 23.6, 0.5, '#fff8e0'), ci(35, 23.6, 0.5, '#fff8e0'),
    // crown
    p('M25 19 L24 10 L28 14 L32 8 L36 14 L40 10 L39 19Z', '#d4af37'), p('M32 8 L36 14 L40 10 L39 19 L32 19Z', '#b8921f'),
    rc(24.8, 17, 14.4, 2.4, '#a07a1c'), ci(32, 18.2, 1.2, '#4a8aff'), ci(24, 10, 1, '#f2d45a'), ci(40, 10, 1, '#f2d45a'), ci(32, 8, 1.1, '#f2d45a'),
    // hourglass scepter
    rc(53.2, 22, 2, 39, '#a07a1c'), rc(53.2, 22, 0.8, 39, '#d4af37'),
    rc(49.4, 4.5, 9.6, 2.2, '#d4af37'), rc(49.4, 19.3, 9.6, 2.2, '#d4af37'),
    rc(50.2, 6.5, 1, 13, '#a07a1c'), rc(57.4, 6.5, 1, 13, '#a07a1c'),
    p('M51.6 6.7 L57 6.7 L54.9 13 L57 19.3 L51.6 19.3 L53.7 13Z', '#cfe6ff4d'),
    // 모래: 윗칸은 줄고 아랫칸은 쌓인다
    F([0, 1, 2, 3].map((k) => {
      const yt = 8.4 + k * 1.1, yb = 18.6 - k * 1.1 - 0.6;
      const lt = 51.6 + (yt - 6.7) * (2.1 / 6.3), rt = 57 - (yt - 6.7) * (2.1 / 6.3);
      const lb = 53.7 - (yb - 13) * (2.1 / 6.3), rb = 54.9 + (yb - 13) * (2.1 / 6.3);
      return [p(b4poly([[lt, yt], [rt, yt], [54.9, 13], [53.7, 13]]), '#f2d45a'),
        p(b4poly([[lb, yb], [rb, yb], [57, 19.3], [51.6, 19.3]]), '#f2d45a'),
        st(`M54.3 13 L54.3 ${b4n(yb)}`, '#f2d45a', 0.6)];
    })),
    // drifting time motes
    ci(6, 14, 1, '#f2d45a66'), ci(9, 26, 0.8, '#f2d45a44'), ci(58, 30, 0.9, '#f2d45a55'),
  ].join('')),

  // 공허의 화신 — 별이 비치는 검은 거인이 두 팔을 들어 올리고, 가슴의 검은 구멍을 푸르스름한 강착 원반이 감싼다. 이마의 커다란 외눈이 노려본다. 원반 위 빛알이 돌고, 몸속 별이 반짝이며, 외눈이 가늘어졌다 굴러간다
  void_avatar: C([
    // accretion disk — back half (behind body)
    st(b4arc(32, 38, 29, 7.5, PI, 2 * PI), '#6ab0ff2e', 6), st(b4arc(32, 38, 29, 7.5, PI, 2 * PI), '#bfe0ff', 2.6),
    F([0, 1, 2, 3].map((k) => Array.from({ length: 6 }, (_, i) => i * PI / 3 + k * PI / 12)
      .filter((a) => Math.sin(a) < 0).map((a) => { const [x, y] = b4e(32, 38, 29, 7.5, a); return ci(x, y, 1.1, '#ffffff'); }))),
    // raised arms
    p('M14 24 Q7 20 5.5 11 L9.5 10 Q11 17 18 20Z', '#0a0612'), p('M50 24 Q57 20 58.5 11 L54.5 10 Q53 17 46 20Z', '#0a0612'),
    st('M14 24 Q7 20 5.5 11', '#7a4ad0', 1), st('M50 24 Q57 20 58.5 11', '#7a4ad0', 1),
    st('M5.5 11 L3 5.5 M7.5 10.5 L7 4 M9.5 10 L11 4.5', '#7a4ad0', 1.4), st('M58.5 11 L61 5.5 M56.5 10.5 L57 4 M54.5 10 L53 4.5', '#7a4ad0', 1.4),
    // body
    p('M32 6 Q42 6.5 44 15 L51 20 Q56 25 54 33 L46 40 L45 52 Q44 58 40 62 L36 57 L32 62 L28 57 L24 62 Q20 58 19 52 L18 40 L10 33 Q8 25 13 20 L20 15 Q22 6.5 32 6Z', '#0a0612'),
    st('M13 20 L20 15 Q22 6.5 32 6 Q42 6.5 44 15 L51 20', '#8a5ae0', 1.2), st('M10 33 Q8 25 13 20 M54 33 Q56 25 51 20', '#5a34a0', 1),
    st('M24 62 L28 57 L32 62 L36 57 L40 62', '#5a34a0', 1),
    // void crown shards
    p('M26 7 L24.5 0.5 L29 5.5Z', '#0a0612'), p('M32 5 L32 -0.5 L34.5 4.6Z', '#0a0612'), p('M38 7 L39.5 0.5 L35 5.5Z', '#0a0612'),
    st('M26 7 L24.5 0.5 L29 5.5 M32 5 L32 -0.5 M38 7 L39.5 0.5 L35 5.5', '#8a5ae0', 0.8),
    // body stars (static)
    ...[[22, 28, 0.5], [41, 26, 0.6], [26, 46, 0.5], [39, 49, 0.6], [44, 33, 0.4], [21, 38, 0.4], [30, 53, 0.5], [36, 25, 0.4]].map(([x, y, r]) => ci(x, y, r, '#e8e0ff')),
    // 별 반짝임
    F([0, 1, 2, 3].map((k) => [[24, 32], [42, 44], [35, 54], [19, 46]].map(([x, y], i) => {
      const on = (i + k) % 4 === 0;
      return on ? st(`M${x - 1.6} ${y} L${x + 1.6} ${y} M${x} ${y - 1.6} L${x} ${y + 1.6}`, '#ffffff', 0.6) : ci(x, y, 0.5, '#c8b8ff');
    }))),
    // chest black hole
    ci(32, 38, 7, '#9ad0ff22'), ci(32, 38, 5, '#d8ecff'), ci(32, 38, 4.2, '#000000'),
    // accretion disk — front half
    st(b4arc(32, 38, 29, 7.5, 0, PI), '#6ab0ff33', 6), st(b4arc(32, 38, 29, 7.5, 0, PI), '#d8ecff', 2.6), st(b4arc(32, 38, 29, 7.5, 0.4, PI - 0.4), '#ffffff', 0.8),
    F([0, 1, 2, 3].map((k) => Array.from({ length: 6 }, (_, i) => i * PI / 3 + k * PI / 12)
      .filter((a) => Math.sin(a) >= 0).map((a) => { const [x, y] = b4e(32, 38, 29, 7.5, a); return ci(x, y, 1.3, '#ffffff'); }))),
    // the great eye
    el(32, 16, 8, 5.6, '#7a4ad044'),
    F([0, 1, 2, 3].map((k) => {
      const dx = [0, 0, -2, 2][k], ry = [4.2, 1.6, 4.2, 4.2][k];
      return [el(32, 16, 6.4, ry, '#eef4ff'), ci(32 + dx, 16, Math.min(3.2, ry), '#a050ff'), el(32 + dx, 16, 0.9, Math.min(2.7, ry * 0.8), '#05020a'),
        ...(ry > 2 ? [ci(31 + dx, 14.8, 0.7, '#ffffff')] : []),
        st(`M25.6 16 Q32 ${b4n(16 - ry * 1.5)} 38.4 16`, '#0a0612', 1)];
    })),
  ].join('')),

  // ── 2026-11-30 추가 ──
  // 가시 두꺼비 — 등줄기 뼈 가시, 사마귀, 세로 동공, 내민 혀. 혀를 쏙 집어넣었다가 목주머니를 부풀리고 눈을 끔뻑인 뒤 다시 낼름
  thorn_toad: C([
    // back spikes (behind body)
    p('M14 34 L8 22 L19 30Z', '#e8dcb8'), p('M20 28 L17 14 L26 25Z', '#e8dcb8'), p('M29 25 L30 10 L35 24Z', '#e8dcb8'),
    p('M39 25 L44 12 L44 27Z', '#e8dcb8'), p('M47 30 L56 20 L51 34Z', '#e8dcb8'),
    p('M14 34 L10 26 L18 31Z', '#b8a880'), p('M29 25 L30 15 L33 24Z', '#b8a880'), p('M47 30 L53 23 L50 33Z', '#b8a880'),
    // body
    p('M8 44 Q6 30 20 26 Q32 22 44 26 Q58 30 56 44 Q54 54 32 54 Q10 54 8 44Z', '#3f6b2a'),
    p('M12 42 Q12 32 24 29 Q34 27 44 30 Q52 34 52 42Z', '#4f8236'),
    // warts
    ci(18, 34, 2.2, '#2f5520'), ci(26, 31, 1.6, '#2f5520'), ci(40, 31, 2, '#2f5520'), ci(47, 36, 1.5, '#2f5520'), ci(15, 41, 1.3, '#2f5520'),
    ci(18, 33.4, 0.8, '#6a9a48'), ci(40, 30.4, 0.7, '#6a9a48'),
    // belly — 셋째 프레임에 목주머니가 부푼다
    F([
      p('M14 46 Q20 40 32 40 Q44 40 50 46 Q44 52 32 52 Q20 52 14 46Z', '#c8d690'),
      p('M14 46 Q20 40 32 40 Q44 40 50 46 Q44 52 32 52 Q20 52 14 46Z', '#c8d690'),
      [p('M10.5 47 Q17 37.5 32 37.5 Q47 37.5 53.5 47 Q47 55.5 32 55.5 Q17 55.5 10.5 47Z', '#d6e2a0'), el(32, 46, 10, 4.6, '#e2ecb4')],
      p('M14 46 Q20 40 32 40 Q44 40 50 46 Q44 52 32 52 Q20 52 14 46Z', '#c8d690'),
    ]),
    // eyes (bulging, on top) — 넷째 프레임에 끔뻑
    ci(21, 26, 7, '#3f6b2a'), ci(43, 26, 7, '#3f6b2a'),
    F([
      [ci(21, 25, 5, '#f2d43a'), ci(43, 25, 5, '#f2d43a'), el(21, 25, 1.3, 4, '#1a1206'), el(43, 25, 1.3, 4, '#1a1206'), ci(19.5, 23, 1, '#fffbe0'), ci(41.5, 23, 1, '#fffbe0')],
      [ci(21, 25, 5, '#f2d43a'), ci(43, 25, 5, '#f2d43a'), el(21, 25, 1.3, 4, '#1a1206'), el(43, 25, 1.3, 4, '#1a1206'), ci(19.5, 23, 1, '#fffbe0'), ci(41.5, 23, 1, '#fffbe0')],
      [ci(21, 25, 5, '#f2d43a'), ci(43, 25, 5, '#f2d43a'), el(21, 25, 1.3, 4, '#1a1206'), el(43, 25, 1.3, 4, '#1a1206'), ci(19.5, 23, 1, '#fffbe0'), ci(41.5, 23, 1, '#fffbe0')],
      [ci(21, 25, 5, '#4f8236'), ci(43, 25, 5, '#4f8236'), st('M16.5 25.5 Q21 28.5 25.5 25.5', '#1e3612', 1.3), st('M38.5 25.5 Q43 28.5 47.5 25.5', '#1e3612', 1.3)],
    ]),
    // mouth & tongue — 혀: 낼름 → 반쯤 → 쏙 → 쏙
    st('M16 40 Q32 47 48 40', '#1e3612', 2),
    F([
      [p('M34 44 Q40 50 46 58 Q48 61 45 61 Q41 58 37 52 Q35 48 34 44Z', '#d0506a'), p('M44 58 Q47 61 45 61Z', '#a83850')],
      [p('M34 44 Q38 47 41 51 Q42.5 53.5 40.5 53.5 Q38 51.5 36 48.5 Q34.6 46.5 34 44Z', '#d0506a')],
      p('M34 44 Q36 45.5 36.5 46.8 Q35.2 46.6 34 44Z', '#d0506a'),
      p('M34 44 Q36 45.5 36.5 46.8 Q35.2 46.6 34 44Z', '#d0506a'),
    ]),
    // feet
    p('M10 50 L4 56 L10 55 L12 58 L15 53Z', '#335a22'), p('M54 50 L60 56 L54 55 L52 58 L49 53Z', '#335a22'),
  ].join('')),

  // 해골 궁수 — 누더기 두건, 빨간 눈구멍, 활을 당기는 자세, 화살통. 시위를 더 당겼다 늦췄다 하며 겨누고, 눈구멍 불빛이 번뜩
  bone_archer: C([
    // quiver on back
    p('M40 18 L48 14 L52 34 L44 37Z', '#5a3a22'), st('M44 14 L42 8', '#c8b890', 1.2), st('M47 13 L46 6', '#c8b890', 1.2),
    p('M41 7 L43 9 L41 10Z', '#a04040'), p('M45 5 L47 7 L45 8Z', '#a04040'),
    // tattered cloak
    p('M18 20 Q26 12 36 14 Q44 18 44 30 L46 52 L41 48 L38 56 L33 50 L28 57 L25 49 L20 54 L22 34 Q16 28 18 20Z', '#2c2632'),
    p('M22 22 Q28 16 35 18 Q40 22 40 30 L41 46 L36 44 L33 50 L29 45 L25 48 L26 32Z', '#3a3342'),
    // hood shadow + skull
    p('M22 22 Q26 10 34 10 Q42 12 42 22 Q38 28 32 28 Q25 28 22 22Z', '#2c2632'),
    el(32, 21, 6.5, 6.8, '#e6dcc4'),
    p('M27 25 L37 25 L36 29 L28 29Z', '#e6dcc4'),
    el(29.3, 20.5, 2, 2.4, '#140808'), el(34.7, 20.5, 2, 2.4, '#140808'),
    // 눈구멍 불빛: 셋째 프레임에 번뜩
    F([
      [ci(29.3, 20.8, 0.9, '#ff3a2a'), ci(34.7, 20.8, 0.9, '#ff3a2a')],
      [ci(29.3, 20.8, 0.9, '#ff3a2a'), ci(34.7, 20.8, 0.9, '#ff3a2a')],
      [ci(29.3, 20.8, 1.5, '#ff5a3a'), ci(34.7, 20.8, 1.5, '#ff5a3a'), ci(29.3, 20.8, 0.6, '#ffd0a0'), ci(34.7, 20.8, 0.6, '#ffd0a0')],
      [ci(29.3, 20.8, 0.9, '#ff3a2a'), ci(34.7, 20.8, 0.9, '#ff3a2a')],
    ]),
    p('M32 23 L31 25 L33 25Z', '#140808'),
    st('M28.5 27 L35.5 27', '#9a8e74', 0.8), st('M30 26 L30 28 M32 26 L32 28 M34 26 L34 28', '#9a8e74', 0.6),
    // ribs peeking
    st('M28 34 Q32 36 36 34 M28 37 Q32 39 36 37 M29 40 Q32 41.5 35 40', '#d8ccb0', 1.1), st('M32 31 L32 42', '#d8ccb0', 1.1),
    // drawing arm + bow (bow on left, string pulled back to right) — 시위 끝: 24 → 25.5 → 26 → 24.5
    st('M12 12 Q2 32 12 52', '#7a4a22', 2.6),
    st('M12 12 Q4 32 12 52', '#a8703a', 1),
    F([24, 25.5, 26, 24.5].map((x) => [
      st(`M12 12 L${x} 32 L12 52`, '#d8d0b8', 0.7),
      st(`M${x} 32 L${x - 18} 32`, '#b09060', 1.3), p(`M${x - 18} 32 L${x - 15} 30.5 L${x - 15} 33.5Z`, '#c8c8d0'), p(`M${x} 32 L${x + 3} 30 L${x + 2} 32 L${x + 3} 34Z`, '#a04040'),
    ])),
    F([24, 25.5, 26, 24.5].map((x) => st(`M38 30 L${x + 6} 33 L${x} 32`, '#e6dcc4', 1.6))), // pulling arm
    st('M26 30 L15 32', '#e6dcc4', 1.6), // bow arm
    ci(14.5, 32, 1.4, '#e6dcc4'),
    F([24, 25.5, 26, 24.5].map((x) => ci(x + 0.5, 32, 1.3, '#e6dcc4'))),
  ].join('')),

  // 영혼 거머리 — 마디진 몸, 정면 원형 이빨 입, 빨려 드는 영혼. 바깥 이빨과 안쪽 이빨이 서로 반대로 돌고, 영혼 두 줄기가 입으로 빨려 들어간다
  soul_leech: C([
    // soul wisps being sucked in — 입 쪽으로 다가가며 작아지고, 마지막 프레임에 새 영혼이 바깥에서 나타난다
    F([0, 1, 2, 3].map((k) => {
      const t = [0, 1, 2, -1][k], a = ['aa', 'aa', '77', '55'][k], b = ['cc', 'cc', '88', '66'][k];
      return [
        p(b4move('M52 8 Q46 12 46 18 Q48 14 54 12Z', -1.6 * t, 1.6 * t), '#7ae0d0' + a), ci(b4n(55 - 1.6 * t), b4n(9 + 1.6 * t), b4n(2.4 - (t > 0 ? t * 0.4 : 0)), '#a8fff0' + b),
        p(b4move('M58 26 Q52 26 48 29 Q53 28 58 30Z', -1.8 * t, 0.4 * t), '#7ae0d0' + a), ci(b4n(59 - 1.8 * t), b4n(27 + 0.4 * t), b4n(2 - (t > 0 ? t * 0.35 : 0)), '#a8fff0' + b),
      ];
    })),
    // tail segments (curling)
    ci(10, 50, 5, '#3c1f4a'), ci(15, 44, 6.5, '#4a2858'), ci(21, 38, 8, '#56306a'), ci(29, 34, 9.5, '#62397a'),
    st('M8 47 Q11 50 12 54', '#2a1236', 1), st('M12 39 Q16 43 16 49', '#3a1a48', 1.2), st('M17 32 Q22 37 22 44', '#3a1a48', 1.2),
    st('M24 27 Q30 33 30 42', '#3a1a48', 1.2),
    // head disc
    ci(40, 26, 14, '#6e4288'),
    ci(40, 26, 11.5, '#2a0f30'),
    // teeth rings — 바깥 12개는 시계, 안쪽 8개는 반시계로 프레임마다 이빨 1/4칸씩 (4프레임이면 한 칸이라 이음매 없음)
    F([0, 1, 2, 3].map((k) => [
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + k * (Math.PI * 2 / 12 / 4), r1 = 11.5, r2 = 7.8;
        const x1 = 40 + Math.cos(a - 0.2) * r1, y1 = 26 + Math.sin(a - 0.2) * r1;
        const x2 = 40 + Math.cos(a + 0.2) * r1, y2 = 26 + Math.sin(a + 0.2) * r1;
        const x3 = 40 + Math.cos(a) * r2, y3 = 26 + Math.sin(a) * r2;
        return p(`M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)}Z`, '#f0e4f4');
      }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.3 - k * (Math.PI * 2 / 8 / 4), r1 = 6.5, r2 = 3.6;
        const x1 = 40 + Math.cos(a - 0.3) * r1, y1 = 26 + Math.sin(a - 0.3) * r1;
        const x2 = 40 + Math.cos(a + 0.3) * r1, y2 = 26 + Math.sin(a + 0.3) * r1;
        const x3 = 40 + Math.cos(a) * r2, y3 = 26 + Math.sin(a) * r2;
        return p(`M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)}Z`, '#c8b0d0');
      }),
    ])),
    // 목구멍 영혼빛이 맥박친다
    F([
      [ci(40, 26, 3, '#7ae0d0'), ci(40, 26, 1.5, '#e0fffa')],
      [ci(40, 26, 3.3, '#7ae0d0'), ci(40, 26, 1.8, '#e0fffa')],
      [ci(40, 26, 3.6, '#8ae8da'), ci(40, 26, 2, '#e0fffa')],
      [ci(40, 26, 3.3, '#7ae0d0'), ci(40, 26, 1.8, '#e0fffa')],
    ]),
    // rim highlight
    st('M30 17 Q36 12 44 13', '#9a6ab8', 1.4),
  ].join('')),

  // 강철 간수 — T자 투구에서 새는 빛, 큰 견갑, 열쇠 꾸러미와 사슬. 투구 틈 불빛이 일렁이며 훑고, 허리 열쇠와 손의 사슬이 흔들린다
  iron_warden: C([
    // chain held in hand (right) — 사슬 끝이 좌우로 흔들린다
    F([0, 1.5, 0, -1.2].map((dx) => [
      st(`M50 30 Q${56 + dx} 40 ${52 + dx} 52`, '#8a8a92', 2.2), st(`M50 30 Q${56 + dx} 40 ${52 + dx} 52`, '#5a5a62', 0.8),
      ci(52 + dx, 54, 3.2, '#5a5a62'), ci(52 + dx, 54, 1.8, '#2a2a30'),
    ])),
    // body
    p('M18 28 L14 56 L50 56 L46 28 Q32 22 18 28Z', '#4e5058'),
    p('M22 30 L20 52 L44 52 L42 30 Q32 26 22 30Z', '#686a74'),
    st('M32 30 L32 52', '#4e5058', 1.4),
    // belt + keys
    rc(19, 44, 26, 4, '#3a2a1a'), rc(29, 44, 6, 4, '#b89030'),
    // 열쇠: 고리(24,50)와 고리(20.6,51)를 축으로 흔들린다
    F([0, 0.22, 0, -0.22].map((a) => [
      ci(24, 50, 3, '#b89030'), ci(24, 50, 1.6, '#3a2a1a'),
      p(b4turn('M23.3 52 L24.7 52 L24.7 56 L26.7 56 L26.7 57.2 L24.7 57.2 L24.7 58 L23.3 58Z', 24, 50, a), '#b89030'),
      p(b4turn('M20 51 L21.2 51 L21.2 55 L22 55 L22 56 L20 56Z', 20.6, 51, -a * 1.3), '#c8a040'),
    ])),
    // pauldrons
    p('M8 30 Q10 22 20 24 L22 34 Q14 36 8 30Z', '#7a7c86'), p('M56 30 Q54 22 44 24 L42 34 Q50 36 56 30Z', '#7a7c86'),
    p('M10 29 Q12 25 18 26', '#9a9ca6'), st('M46 26 Q52 25 54 29', '#9a9ca6', 1),
    ci(13, 28, 0.9, '#c8c8d0'), ci(51, 28, 0.9, '#c8c8d0'),
    // great helm
    p('M21 8 Q32 2 43 8 L44 24 Q32 28 20 24Z', '#7a7c86'),
    p('M24 9 Q32 5 40 9 L41 22 Q32 25 23 22Z', '#8e909a'),
    rc(23, 13, 18, 3, '#0e0e12'), rc(30.5, 13, 3, 10, '#0e0e12'),
    // 투구 틈 불빛: 평소 → 밝은 점이 왼쪽 → 평소 → 오른쪽, 넷째에 살짝 어두워진다
    F([
      [rc(23, 13.6, 18, 1.4, '#ffb030'), rc(31.2, 15, 1.6, 6, '#ff9020')],
      [rc(23, 13.6, 18, 1.4, '#ffc040'), rc(31.2, 15, 1.6, 6, '#ffa030'), el(27, 14.3, 2.2, 1, '#fff0b0')],
      [rc(23, 13.6, 18, 1.4, '#ffb030'), rc(31.2, 15, 1.6, 6, '#ff9020')],
      [rc(23, 13.6, 18, 1.4, '#e09028'), rc(31.2, 15, 1.6, 6, '#d07018'), el(37, 14.3, 2.2, 1, '#ffe080')],
    ]),
    ci(28, 20, 0.7, '#5a5c66'), ci(36, 20, 0.7, '#5a5c66'), ci(28, 9.5, 0.7, '#5a5c66'), ci(36, 9.5, 0.7, '#5a5c66'),
    // arms
    rc(9, 32, 7, 16, '#5a5c66'), rc(48, 32, 7, 14, '#5a5c66'),
    rc(9, 46, 7, 5, '#3e4048'), rc(48, 44, 7, 5, '#3e4048'),
  ].join('')),

  // 거울 여왕 — 수정 왕관, 반쯤 거울이 된 얼굴, 높은 깃, 손거울과 파편. 손거울에 빛줄기가 스쳐 반짝이고, 파편들이 엇갈려 떠오르내리며, 살결 쪽 눈이 깜빡
  mirror_queen: C([
    // floating shards (back) — 서로 엇갈려 위아래로 뜬다
    F([0, 1, 2, 1].map((s, k) => {
      const a = -s, b = s * 0.8, c = [0, -1, 0, 1][k];
      return [
        p(b4move('M6 18 L11 12 L12 22Z', 0, a), '#bfe4ff'), p(b4move('M8 17 L10.5 14 L11 20Z', 0, a), '#ffffff'),
        p(b4move('M54 44 L60 40 L59 50Z', 0, b), '#bfe4ff'),
        p(b4move('M52 12 L57 9 L56 16Z', 0, c), '#9ad0f0'),
      ];
    })),
    // gown
    p('M16 60 L22 32 Q32 26 42 32 L48 60Z', '#3e2a64'),
    p('M22 60 L26 36 Q32 32 38 36 L42 60Z', '#5a3e8a'),
    // diamond pattern
    p('M32 40 L35 45 L32 50 L29 45Z', '#a8d8ff'), p('M32 52 L34 55 L32 58 L30 55Z', '#a8d8ff'),
    // high collar
    p('M18 30 L22 18 L28 26Z', '#7a5ab0'), p('M46 30 L42 18 L36 26Z', '#7a5ab0'),
    p('M20 28 L22 21 L26 26Z', '#a890d8'), p('M44 28 L42 21 L38 26Z', '#a890d8'),
    // face (left = skin, right = mirror)
    el(32, 22, 6.5, 7.5, '#efe0f2'),
    p('M32 14.5 Q38.5 15 38.5 22 Q38.5 29 32 29.5Z', '#bfe4ff'),
    p('M33 16 L37 19 L35 21 Z', '#ffffff'), st('M32 15 L34.5 22 L32.5 29', '#ffffff', 0.6),
    // 살결 쪽 눈: 넷째 프레임에 깜빡
    F([
      el(29.5, 21.5, 1.4, 1, '#5a2a8a'), el(29.5, 21.5, 1.4, 1, '#5a2a8a'), el(29.5, 21.5, 1.4, 1, '#5a2a8a'),
      st('M28 21.8 Q29.5 22.6 31 21.8', '#5a2a8a', 0.8),
    ]),
    el(35, 21.5, 1.4, 1, '#3a6a9a'),
    p('M29.5 26 Q32 27.5 34.5 26', '#a04070'),
    // crystal crown
    p('M24 15 L25 6 L28 12 L32 2 L36 12 L39 6 L40 15 Q32 13 24 15Z', '#a8e0ff'),
    p('M28 12 L32 4 L32 13Z', '#ffffff'), p('M25 7 L26 13 L27 12Z', '#e0f6ff'),
    ci(32, 9, 1.4, '#c060d0'),
    // hand mirror (held out to the right)
    st('M42 40 L50 34', '#d4af37', 2.2),
    el(53, 29, 5, 6.5, '#d4af37'), el(53, 29, 3.8, 5.3, '#cfeeff'),
    // 거울 빛줄기: 평소 → 빛줄기가 왼쪽 아래에서 → 가운데 → 반짝 별
    F([
      p('M51 25 L54 27 L52 30Z', '#ffffff'),
      [p('M51 25 L54 27 L52 30Z', '#ffffff'), st('M50 31 L53 26.5', '#ffffffcc', 1)],
      [p('M51 25 L54 27 L52 30Z', '#ffffff'), st('M52 32.5 L55.5 27', '#ffffffcc', 1.2)],
      [p('M51 25 L54 27 L52 30Z', '#ffffff'), st('M57 20 L57 25 M54.5 22.5 L59.5 22.5', '#ffffff', 0.8)],
    ]),
    // left hand gesture
    ci(20, 44, 2, '#efe0f2'),
  ].join('')),

  // 시계탑 파수꾼 — 녹청 지붕 종루를 머리로 인 청동 거구, 종루 아래 투구 틈의 주황 눈, 가슴에 박힌 커다란 시계판, 어깨의 톱니바퀴, 땅을 짚는 쇠주먹. 종이 좌우로 흔들리며 울림이 점점 커지고, 분침이 째깍 열두 시로 다가가며 어깨 톱니가 돈다
  clockwork_warden: C([
    // legs
    rc(17, 52, 11, 9, '#5a3a1c'), rc(36, 52, 11, 9, '#4a2e14'),
    rc(14, 59, 16, 4, '#3a2410'), rc(34, 59, 16, 4, '#2e1c0c'),
    // piston arms
    rc(4, 30, 9, 16, '#7a4e22'), rc(4, 30, 3, 16, '#9a6a30'), st('M4 36 L13 36 M4 41 L13 41', '#4a2e14', 0.8),
    rc(51, 30, 9, 16, '#6a4220'), rc(57, 30, 3, 16, '#54361a'), st('M51 36 L60 36 M51 41 L60 41', '#3a2410', 0.8),
    // fists
    p('M1.5 45 L15.5 45 L16 56 Q9 59.5 1.5 56Z', '#4e4038'), st('M5.5 47 L5.5 55 M9 47 L9 56.5 M12.5 47 L12.5 55.5', '#2a1e16', 0.9),
    p('M48.5 45 L62.5 45 L62.5 56 Q55 59.5 48 56Z', '#40342c'), st('M51.5 47 L51.5 55.5 M55 47 L55 56.5 M58.5 47 L58.5 55', '#201610', 0.9),
    // tower torso
    p('M13 26 L51 26 L47 55 L17 55Z', '#a8743a'),
    p('M32 26 L51 26 L47 55 L32 55Z', '#8a5a2a'),
    rc(13, 26, 38, 3, '#c8904a'), rc(32, 26, 19, 3, '#a8743a'),
    p('M16.6 52 L47.4 52 L47 55 L17 55Z', '#5a3a1c'),
    // verdigris streaks
    p('M18 29 L20.4 29 L19.6 41 Q19.2 43 18.6 41Z', '#4a9a84'), p('M44 29 L46.4 29 L45.4 37 Q45 39 44.6 37Z', '#3a8070'),
    ...[[17.4, 31.5], [46.6, 31.5], [19.4, 49.5], [44.6, 49.5]].map(([x, y]) => ci(x, y, 0.9, '#e0b060')),
    // clock face
    ci(32, 40, 11.6, '#3a2410'), ci(32, 40, 10.4, '#d8a83a'), ci(32, 40, 8.8, '#f0e6c8'),
    p('M32 31.2 A8.8 8.8 0 0 1 32 48.8 A10 10 0 0 0 32 31.2Z', '#d8ccaa'),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * 2 * PI, big = i % 3 === 0;
      const [x0, y0] = b4e(32, 40, big ? 6.2 : 7.2, big ? 6.2 : 7.2, a), [x1, y1] = b4e(32, 40, 8.4, 8.4, a);
      return st(`M${x0} ${y0} L${x1} ${y1}`, '#3a2410', big ? 1.4 : 0.8);
    }),
    // hour hand (just shy of twelve)
    st(`M32 40 L${b4e(32, 40, 4.8, 4.8, -PI / 2 - 0.2).join(' ')}`, '#2a1a10', 2),
    // 분침: 열한 시 방향에서 째깍째깍 열두 시로
    F([0, 1, 2, 3].map((k) => {
      const [x, y] = b4e(32, 40, 7.6, 7.6, -PI / 2 - (3 - k) * (PI / 18));
      return [st(`M32 40 L${x} ${y}`, '#7a1a10', 1.5), ci(x, y, 1, '#c83a20')];
    })),
    ci(32, 40, 1.7, '#8a5a2a'), ci(32, 40, 0.8, '#ffd070'),
    // 어깨 톱니: 이 한 칸씩 돈다
    F([0, 1, 2, 3].map((k) => [
      p(cwGear(10, 27, 5.8, 8, 8, k * (PI / 16)), '#c8903a'),
      p(cwGear(54, 27, 5.8, 8, 8, -k * (PI / 16)), '#a8743a'),
    ])),
    ci(10, 27, 4.4, '#8a5a2a'), ci(10, 27, 2, '#3a2410'), ci(10, 27, 0.8, '#e0b060'),
    ci(54, 27, 4.4, '#6a4220'), ci(54, 27, 2, '#2e1c0c'), ci(54, 27, 0.8, '#e0b060'),
    // belfry
    rc(22, 9, 20, 17, '#8a5a2a'), rc(22, 9, 4, 17, '#a8743a'), rc(38, 9, 4, 17, '#6a4220'),
    p('M25 25 L25 16 Q32 9.6 39 16 L39 25Z', '#1a0e08'),
    rc(28.6, 12.6, 6.8, 1.6, '#3a2410'),
    // roof
    p('M17.5 11.5 L32 0.6 L46.5 11.5Z', '#3a8070'), p('M32 0.6 L46.5 11.5 L32 11.5Z', '#2a5e52'),
    rc(17.5, 10.6, 29, 1.8, '#5ab09a'), ci(32, 1.2, 1.3, '#e0b060'),
    // 종: 가운데 → 오른쪽(울림 하나) → 가운데(양쪽) → 왼쪽(크게)
    F([0, 0.22, 0, -0.22].map((a, k) => {
      const bell = 'M-1.6 0.4 Q-4.2 0.9 -4.4 4.8 Q-4.6 7.4 -6.2 8.8 L6.2 8.8 Q4.6 7.4 4.4 4.8 Q4.2 0.9 1.6 0.4Z';
      const shade = 'M0 0.4 L1.6 0.4 Q4.2 0.9 4.4 4.8 Q4.6 7.4 6.2 8.8 L0 8.8Z';
      const lip = 'M-6.6 8 L6.6 8 L6.6 9.6 L-6.6 9.6Z';
      const [cx, cy] = [32 - Math.sin(a) * 10.4, 14 + Math.cos(a) * 10.4];
      const waves: string[] = [];
      const R = (r: number) => st(b4arc(32, 17, r, r, -PI / 4, PI / 4), '#ffe08acc', 1.3);
      const L = (r: number) => st(b4arc(32, 17, r, r, (3 * PI) / 4, (5 * PI) / 4), '#ffe08acc', 1.3);
      if (k === 1) waves.push(R(13.5));
      if (k === 2) waves.push(R(13.5), L(13.5), R(17), L(17));
      if (k === 3) waves.push(R(13.5), L(13.5), R(17), L(17), R(20.5), L(20.5));
      return [
        p(d12rot(bell, 32, 14, a), '#e0b040'), p(d12rot(shade, 32, 14, a), '#b08020'),
        p(d12rot(lip, 32, 14, a), '#f0c860'), ci(b4n(cx), b4n(cy), 1.2, '#3a2410'),
        ...waves,
      ];
    })),
    // visor + eyes
    rc(21, 23.5, 22, 5, '#2a1a0e'), rc(21, 23.5, 22, 1, '#5a3a1c'),
    el(27.4, 26.2, 2.4, 1, '#ffa040'), el(36.6, 26.2, 2.4, 1, '#ffa040'),
    el(27.4, 26.2, 1, 0.5, '#fff0c0'), el(36.6, 26.2, 1, 0.5, '#fff0c0'),
  ].join('')),

  // 고블린 왕 — 큰 귀, 매부리코, 삐뚤어진 큰 왕관, 덧니 웃음, 흰 털 망토, 보석 홀
  goblin_king: C([
    // cape
    p('M10 58 Q12 34 22 30 L42 30 Q52 34 54 58Z', '#8a1a22'),
    p('M14 58 Q16 38 24 33 L40 33 Q48 38 50 58Z', '#a8242c'),
    // ermine collar
    p('M18 32 Q32 40 46 32 Q44 38 32 40 Q20 38 18 32Z', '#f2ece0'),
    ci(24, 36, 0.9, '#1a1a1a'), ci(32, 38.5, 0.9, '#1a1a1a'), ci(40, 36, 0.9, '#1a1a1a'),
    // belly
    el(32, 48, 9, 9, '#6a9a32'), el(32, 48, 6, 6.5, '#7aaa3e'),
    rc(23, 50, 18, 3, '#5a3a1a'), rc(30, 49.5, 4, 4, '#d4af37'),
    // head
    el(32, 22, 11, 10, '#6a9a32'),
    // ears (huge, drooping)
    p('M22 20 Q8 14 2 20 Q10 22 20 27Z', '#6a9a32'), p('M42 20 Q56 14 62 20 Q54 22 44 27Z', '#6a9a32'),
    p('M20 21 Q10 17 6 20 Q12 21 19 24Z', '#c06a6a'), p('M44 21 Q54 17 58 20 Q52 21 45 24Z', '#c06a6a'),
    // brows + eyes (sly)
    p('M24 17 L30 19 L29 20 L24 18.5Z', '#2e4a14'), p('M40 17 L34 19 L35 20 L40 18.5Z', '#2e4a14'),
    // 눈: 곁눈질 → 반대로 → 깜빡
    F([
      [el(27.5, 21, 2.4, 1.8, '#f2d43a'), el(36.5, 21, 2.4, 1.8, '#f2d43a'), ci(28, 21.2, 0.9, '#1a0e00'), ci(37, 21.2, 0.9, '#1a0e00')],
      [el(27.5, 21, 2.4, 1.8, '#f2d43a'), el(36.5, 21, 2.4, 1.8, '#f2d43a'), ci(29.3, 21.2, 0.9, '#1a0e00'), ci(38.3, 21.2, 0.9, '#1a0e00')],
      [el(27.5, 21, 2.4, 1.8, '#f2d43a'), el(36.5, 21, 2.4, 1.8, '#f2d43a'), ci(26.4, 21.2, 0.9, '#1a0e00'), ci(35.4, 21.2, 0.9, '#1a0e00')],
      [st('M25.4 21.3 Q27.5 22.4 29.6 21.3', '#2e4a14', 1.1), st('M34.4 21.3 Q36.5 22.4 38.6 21.3', '#2e4a14', 1.1)],
    ]),
    // hooked nose
    p('M32 21 Q36 25 33 29 Q31 28 30 26 Q31 24 32 21Z', '#5a8a2a'),
    // grin with snaggletooth
    p('M24 28 Q32 34 40 28 Q32 31 24 28Z', '#2a1010'),
    p('M27 29 L28 32 L29 29.6Z', '#f2ecd0'), p('M36 29.4 L37 31 L38 28.8Z', '#f2ecd0'),
    // oversized crooked crown
    p('M20 14 L19 4 L25 9 L29 1 L33 8 L38 2 L40 9 L45 6 L43 15 Q32 11 20 14Z', '#d4af37'),
    p('M21 13 Q32 10 42 14 L43 15 Q32 12 20 14Z', '#a8841c'),
    ci(29, 6, 1.4, '#cc2222'), ci(38, 6.5, 1.1, '#2266cc'), ci(24, 9.5, 1, '#22aa44'),
    // scepter
    rc(50, 26, 2.4, 30, '#6a4a22'), ci(51.2, 24, 4, '#d4af37'), ci(51.2, 24, 2.4, '#cc2222'),
    // 홀 보석 반짝임
    F([
      ci(50.4, 23.2, 0.8, '#ff9a9a'),
      [ci(50.4, 23.2, 1, '#ffd0d0'), st('M51.2 17.5 L51.2 19.5 M51.2 28.5 L51.2 30.5 M44.7 24 L46.7 24 M55.7 24 L57.7 24', '#fff6c0', 0.9)],
      ci(50.4, 23.2, 0.8, '#ff9a9a'),
      ci(50.4, 23.2, 0.8, '#ff9a9a'),
    ]),
    ci(51.2, 38, 2.2, '#6a9a32'),
  ].join('')),

  // 역병 의사 — 챙 넓은 모자, 초록 고글, 긴 부리, 독기 연기. 독기가 피어올라 번지고, 약병 거품이 올라가며, 고글이 번뜩
  plague_doctor: C([
    // miasma — 천천히 떠오르며 부풀었다 옅어진다
    F([0, 1, 2, 3].map((k) => [[10, 50, 6, 0], [18, 56, 5, 1], [6, 40, 4, 2], [54, 54, 5, 3]].map(([x, y, r, i]) => {
      const ph = (k + i) % 4, base = [0, 1, 2, 3][i], d = (ph - base + 4) % 4; // 0프레임에서 원래 모양
      const off = [0, -1, -2, -1][d], rr = r + [0, 0.6, 1, 0.5][d];
      return ci(x + (i === 3 ? 0.5 : -0.5) * -off, y + off, rr, i < 2 ? ['#5ac05a33', '#5ac05a2c', '#5ac05a22', '#5ac05a2c'][d] : ['#5ac05a26', '#5ac05a20', '#5ac05a18', '#5ac05a20'][d]);
    }))),
    // long coat
    p('M16 60 L20 30 Q32 24 44 30 L48 60 L40 56 L32 60 L24 56Z', '#26262c'),
    p('M22 58 L24 34 Q32 30 40 34 L42 58 L36 55 L32 58 L28 55Z', '#34343c'),
    st('M32 32 L32 58', '#18181c', 1.2), ci(30, 40, 0.8, '#8a7a5a'), ci(30, 46, 0.8, '#8a7a5a'), ci(30, 52, 0.8, '#8a7a5a'),
    // cane with skull top
    st('M50 30 L46 60', '#5a3a1e', 2), ci(50.5, 28.5, 2.4, '#e6dcc4'), ci(49.8, 28.3, 0.6, '#1a1a1a'), ci(51.4, 28.3, 0.6, '#1a1a1a'),
    // hood/mask head
    el(30, 21, 8, 8, '#e0d4b4'),
    // beak (long, curved down)
    p('M34 20 Q52 22 60 34 Q48 28 34 27Z', '#d0c29c'),
    st('M36 23.5 Q48 25 58 32', '#a8986e', 0.8), ci(40, 22.6, 0.6, '#7a6a48'),
    // goggles
    ci(27, 19, 3.6, '#3a3020'), ci(33.5, 18.5, 3.2, '#3a3020'),
    // 고글: 셋째 프레임에 번뜩
    F([
      [ci(27, 19, 2.6, '#5aff6a'), ci(33.5, 18.5, 2.2, '#5aff6a'), ci(26, 18, 0.9, '#e8ffe8'), ci(32.7, 17.6, 0.8, '#e8ffe8')],
      [ci(27, 19, 2.6, '#5aff6a'), ci(33.5, 18.5, 2.2, '#5aff6a'), ci(26, 18, 0.9, '#e8ffe8'), ci(32.7, 17.6, 0.8, '#e8ffe8')],
      [ci(27, 19, 2.6, '#9aff9a'), ci(33.5, 18.5, 2.2, '#9aff9a'), ci(26, 18, 1.3, '#ffffff'), ci(32.7, 17.6, 1.1, '#ffffff'), ci(27, 19, 4.6, '#5aff6a33')],
      [ci(27, 19, 2.6, '#5aff6a'), ci(33.5, 18.5, 2.2, '#5aff6a'), ci(26, 18, 0.9, '#e8ffe8'), ci(32.7, 17.6, 0.8, '#e8ffe8')],
    ]),
    st('M30.6 18.8 L30 18.8', '#3a3020', 1.2),
    // wide-brimmed hat
    el(30, 13, 15, 3.2, '#141418'), p('M22 13 Q22 4 30 3 Q38 4 38 13Z', '#18181c'), rc(22, 10, 16, 2, '#5a2a2a'),
    // vial in hand
    rc(12, 36, 3, 2, '#c8b890'), p('M11 38 L16 38 L17 46 Q13.5 49 10 46Z', '#6ae06a'), p('M11.5 41 L15.5 41 L16 45 Q13.5 47 11 45Z', '#3ab03a'),
    // 거품이 차례로 떠오른다
    F([
      [ci(13.5, 33, 1.2, '#8af08a88'), ci(15, 30, 0.9, '#8af08a66')],
      [ci(13.8, 31.5, 1.2, '#8af08a88'), ci(15.4, 28.2, 0.8, '#8af08a44'), ci(13.2, 35, 0.8, '#8af08a99')],
      [ci(14.2, 30, 1.1, '#8af08a66'), ci(15.8, 26.5, 0.6, '#8af08a22'), ci(13.4, 33.6, 1, '#8af08a99')],
      [ci(14.6, 28.5, 0.9, '#8af08a44'), ci(13.6, 32.2, 1.1, '#8af08a88'), ci(14.6, 30.8, 0.7, '#8af08a66')],
    ]),
  ].join('')),

  // 별을 삼키는 자 — 은하가 보이는 아가리, 여러 개의 눈, 빨려 드는 별. 별이 궤적을 따라 아가리로 빨려 들고, 목구멍 은하의 별빛이 돌며, 눈들이 하나씩 깜빡이고 먼지별이 반짝
  star_devourer: C([
    // nebula tendrils
    p('M6 50 Q2 36 12 30 Q8 40 14 46Z', '#5a2a8a'), p('M58 50 Q62 36 52 30 Q56 40 50 46Z', '#5a2a8a'),
    p('M4 22 Q10 10 20 12 Q12 16 10 24Z', '#3a1a6a'), p('M60 22 Q54 10 44 12 Q52 16 54 24Z', '#3a1a6a'),
    // body
    ci(32, 32, 22, '#1a0c34'), ci(32, 30, 19, '#2a1650'),
    // eyes cluster (top) — 눈이 하나씩 돌아가며 깜빡
    F([0, 1, 2, 3].map((k) => {
      const E = [[22, 18, 3.2, 2.4, 1, 1.8, '#ff6a3a'], [32, 14, 3.8, 2.8, 1.2, 2.2, '#ffb03a'], [42, 18, 3.2, 2.4, 1, 1.8, '#ff6a3a'], [26, 24, 2, 1.5, 0, 0, '#ff3a6a'], [38, 24, 2, 1.5, 0, 0, '#ff3a6a']] as const;
      const shut = [[], [0, 4], [1], [2, 3]][k];
      const out: string[] = [];
      E.forEach(([x, y, rx, ry, , , col], i) => out.push(shut.includes(i) ? st(`M${x - rx} ${y} Q${x} ${y + ry * 0.7} ${x + rx} ${y}`, col, 0.9) : el(x, y, rx, ry, col)));
      E.forEach(([x, y, , , px, py], i) => { if (!shut.includes(i)) out.push(i < 3 ? el(x, y, px, py, '#1a0000') : ci(x, y, 0.6, '#1a0000')); });
      return out;
    })),
    // gaping maw with a galaxy inside
    el(32, 40, 15, 11, '#05020c'),
    el(32, 40, 10, 5, '#3a1a7a'), el(32, 40, 6, 2.6, '#8a5ad8'), el(32, 40, 2.5, 1.2, '#f0e0ff'),
    st('M22 40 Q32 34 42 40 Q32 46 22 40', '#c0a0ff', 0.6),
    // 목구멍 별빛이 은하를 따라 돈다 (90°씩, 한 바퀴)
    F([0, 1, 2, 3].map((k) => [[25, 44, 0.6], [39, 36, 0.5], [36, 45, 0.4], [28, 37, 0.4]].map(([x, y, r]) => {
      const u = x - 32, v = (y - 40) * 2, a = k * PI / 2;
      return ci(b4n(32 + u * Math.cos(a) - v * Math.sin(a)), b4n(40 + (u * Math.sin(a) + v * Math.cos(a)) / 2), r, '#ffffff');
    }))),
    // teeth (top + bottom rows)
    ...[19, 23, 27, 31, 35, 39, 43].map((x, i) => p(`M${x - 1.8} ${31.5 + Math.abs(i - 3) * 0.6} L${x + 1.8} ${31.5 + Math.abs(i - 3) * 0.6} L${x} ${36 + (i % 2)}Z`, '#ece4ff')),
    ...[21, 26, 31, 36, 41].map((x, i) => p(`M${x - 1.8} ${49.5 - Math.abs(i - 2) * 0.7} L${x + 1.8} ${49.5 - Math.abs(i - 2) * 0.7} L${x} ${45 - (i % 2)}Z`, '#ece4ff')),
    // stars being pulled in — 큰 별이 궤적을 따라 끌려가며 작아지고, 넷째 프레임에 다음 별이 나타난다
    F([0, 1, 2, 3].map((k) => {
      const t = [[0, 0, 1], [-3.5, 5, 0.75], [-7, 10.5, 0.5], [2, -3, 0.6]][k];
      return p(b4map('M56 6 L57 9 L60 10 L57 11 L56 14 L55 11 L52 10 L55 9Z', (x, y) => [56 + t[0] + (x - 56) * t[2], 10 + t[1] + (y - 10) * t[2]]), k === 3 ? '#fff6b088' : '#fff6b0');
    })),
    st('M54 12 Q48 20 42 30', '#fff6b066', 0.8),
    // 작은 별·먼지별은 제자리에서 반짝인다
    F([0, 1, 2, 3].map((k) => {
      const s2 = [1, 1.2, 1, 0.8][k];
      const small = b4map('M8 6 L8.8 8 L11 8.6 L8.8 9.2 L8 11 L7.2 9.2 L5 8.6 L7.2 8Z', (x, y) => [8 + (x - 8) * s2, 8.6 + (y - 8.6) * s2]);
      const tw = (i: number) => [[1, 1, 1], [0.6, 1.3, 1], [1, 0.6, 1.3], [1.3, 1, 0.6]][k][i];
      return [p(small, '#fff6b0'), ci(58, 58, b4n(1 * tw(0)), '#fff6b0'), ci(6, 58, b4n(0.9 * tw(1)), '#fff6b0'), ci(50, 60, b4n(0.6 * tw(2)), '#fff6b0')];
    })),
  ].join('')),
  // 보물 고블린 — 제 몸보다 큰 금빛 자루를 어깨에 메고 왼쪽으로 달아나는 작은 고블린. 뒤를 힐끔 보는 눈, 자루 입구로 금화가 비친다.
  // 다리가 번갈아 뛰고, 자루에서 금화 한 닢이 떨어진다 (44px에서도 '금빛 자루'로 보이게 자루를 크게)
  treasure_goblin: C([
    // shadow
    el(30, 60, 20, 2.6, '#00000055'),
    // sack (big, upper right)
    p('M28 22 Q30 8 44 7 Q59 7 60 24 Q62 40 50 46 Q38 50 30 42 Q25 34 28 22Z', '#c8963c'),
    p('M44 7 Q59 7 60 24 Q62 40 50 46 Q56 34 55 22 Q53 11 44 7Z', '#9a6c24'),
    p('M33 20 Q35 12 42 11 Q37 16 36 24Z', '#e8c070'),
    st('M38 30 Q44 33 52 30 M36 38 Q44 41 52 37', '#8a5c1c', 0.9),
    // patch
    rc(46, 34, 6, 5, '#7a5a34'), st('M46.6 34.6 L51.4 38.4 M51.4 34.6 L46.6 38.4', '#4a3218', 0.6),
    // mouth of the sack with coins peeking
    el(33, 21, 6, 3.4, '#5a3a14'),
    ci(31.4, 20, 2.2, '#f8d048'), ci(34.6, 19.4, 2, '#ffe070'), ci(33, 18, 1.8, '#f0c040'),
    ci(31, 19.4, 0.7, '#fff8c0'), ci(34.2, 18.8, 0.6, '#fff8c0'),
    // rope tie
    st('M27 25 Q31 27 36 24', '#6a4a20', 1.6),
    // body (leaning forward to the left)
    p('M14 46 Q12 36 19 32 Q26 30 29 36 Q31 44 26 49 Q19 51 14 46Z', '#5e8a2c'),
    p('M15 44 Q14 37 19 34 Q16 40 18 46Z', '#6e9e36'),
    // vest
    p('M17 35 Q22 33 27 36 L26 46 Q21 48 17 45Z', '#6a3a2a'), st('M22 34 L21.6 47', '#4a2418', 0.8),
    // arm up holding the sack neck
    st('M24 36 Q28 30 30 25', '#5e8a2c', 3.4), ci(30.4, 24.4, 2.4, '#7aaa3e'),
    // other arm swinging
    st('M16 38 Q10 41 9 46', '#5e8a2c', 3), ci(9, 46.6, 2, '#7aaa3e'),
    // legs (running) — frames
    F([
      [st('M18 48 Q14 53 10 56', '#4e7424', 3.4), p('M7 55 L12 54.6 L11.6 58 L6.4 58Z', '#3a2a1a'),
       st('M24 48 Q27 53 30 56', '#4e7424', 3.4), p('M29 55 L34 55.6 L33.4 58.6 L28.6 58Z', '#3a2a1a')],
      [st('M18 48 Q17 53 16 57', '#4e7424', 3.4), p('M12.6 56.4 L18 56.4 L18 59 L12.4 59Z', '#3a2a1a'),
       st('M24 48 Q24 52 22 55', '#4e7424', 3.4), p('M19 54 L24 54 L24 57 L19 57Z', '#3a2a1a')],
      [st('M18 48 Q21 53 24 56', '#4e7424', 3.4), p('M23 55 L28 55.6 L27.4 58.6 L22.6 58Z', '#3a2a1a'),
       st('M24 48 Q19 52 14 55', '#4e7424', 3.4), p('M10.6 54 L15.6 54 L15.4 57.4 L10.4 57.4Z', '#3a2a1a')],
      [st('M18 48 Q17 53 16 57', '#4e7424', 3.4), p('M12.6 56.4 L18 56.4 L18 59 L12.4 59Z', '#3a2a1a'),
       st('M24 48 Q24 52 22 55', '#4e7424', 3.4), p('M19 54 L24 54 L24 57 L19 57Z', '#3a2a1a')],
    ]),
    // ears
    p('M14 22 L2 16 L6 22 L3 24.6 L13 27Z', '#6a9a36'), p('M13 23 L6 19 L12.6 26Z', '#c07a6a'),
    p('M24 19 L32 10 L31 17 L34 18.4 L25.6 24Z', '#6a9a36'), p('M25.4 20 L30.4 13.6 L26.6 22.4Z', '#c07a6a'),
    // head
    el(19, 26, 7.6, 7, '#7aaa3e'), el(17, 22.6, 4, 2.2, '#8cbc4a'),
    // eyes glancing back (to the right)
    ci(17.6, 25, 2.3, '#fff4c8'), ci(22.6, 24.6, 2.3, '#fff4c8'), ci(18.8, 24.6, 1.1, '#1a0e00'), ci(23.8, 24.2, 1.1, '#1a0e00'),
    st('M15.6 22 L19.6 22.6 M21 22 L24.6 21.4', '#3e5a1a', 0.9),
    // nose + sly grin
    p('M14 26.6 L10.6 28.4 L14.4 29Z', '#5e8a2c'),
    p('M14.6 30 Q19 33.4 23.6 30.4 Q19 31.6 14.6 30Z', '#3a0a0a'), p('M17 30.8 L17.6 32 L18.4 31Z', '#fff8e0'), p('M20.6 31 L21.2 32 L21.8 30.8Z', '#fff8e0'),
    // falling coin + sparkle on the sack
    F([
      [ci(36, 48, 2, '#f8d048'), ci(35.4, 47.4, 0.6, '#fff8c0'), p('M50 14 L51 16.4 L53.4 17 L51 17.6 L50 20 L49 17.6 L46.6 17 L49 16.4Z', '#fff6c0')],
      [el(37, 52, 2, 1.2, '#f0c040'), p('M50 14.8 L50.6 16.6 L52.4 17 L50.6 17.4 L50 19.2 L49.4 17.4 L47.6 17 L49.4 16.6Z', '#fff6c088')],
      [ci(38, 56.6, 2, '#f8d048'), ci(37.4, 56, 0.6, '#fff8c0')],
      [el(39, 58.8, 2.2, 0.9, '#c8a030'), p('M42 24 L42.8 26 L44.8 26.6 L42.8 27.2 L42 29.2 L41.2 27.2 L39.2 26.6 L41.2 26Z', '#fff6c0')],
    ]),
  ].join('')),

  // ── 전장 물체 (content/field-objects.ts) — 적과 구별되게 생물이 아닌 물건으로, 바닥에 놓인 모양 ──
  // 화약통: 도화선 불꽃이 튄다
  powder_keg: C([
    el(32, 58, 18, 3, '#00000055'),
    p('M17 24 Q15 40 17 56 L47 56 Q49 40 47 24Z', '#7a4a22'),
    p('M17 24 Q15 40 17 56 L23 56 Q21 40 23 24Z', '#8e5a2c'),
    p('M41 24 Q43 40 41 56 L47 56 Q49 40 47 24Z', '#5e3618'),
    rc(15.6, 28, 32.8, 3.4, '#3a3a40'), rc(15.4, 47, 33.2, 3.4, '#3a3a40'),
    rc(15.6, 28, 32.8, 1, '#6a6a74'), rc(15.4, 47, 33.2, 1, '#6a6a74'),
    el(32, 24, 15, 4, '#9a6a36'), el(32, 24, 11, 2.6, '#6a4220'),
    // 해골 표식
    ci(32, 39, 5.4, '#e8dcc0'), rc(29, 42, 6, 3.4, '#e8dcc0'),
    ci(30, 38.6, 1.4, '#3a2410'), ci(34, 38.6, 1.4, '#3a2410'), rc(30.4, 43, 1, 2, '#3a2410'), rc(32.6, 43, 1, 2, '#3a2410'),
    // 도화선
    st('M34 22 Q38 14 44 12 Q48 11 50 8', '#2a2018', 1.4),
    F([
      [ci(50, 8, 2.6, '#ffb030'), ci(50, 8, 1.2, '#fff4a0'), ci(53, 5, 0.8, '#ffd060'), ci(47, 4.6, 0.7, '#ff9030')],
      [ci(50, 8, 3.2, '#ff8a20'), ci(50, 8, 1.6, '#fff4a0'), ci(54.6, 8, 0.8, '#ffd060'), ci(51, 3, 0.7, '#ffb030')],
      [ci(50, 8, 2.2, '#ffc040'), ci(50, 8, 1, '#ffffff'), ci(46.4, 7, 0.8, '#ff9030'), ci(54, 3.6, 0.7, '#ffd060')],
    ]),
  ].join('')),

  // 치유의 샘: 돌 웅덩이 위로 물방울이 오른다
  healing_spring: C([
    el(32, 57, 22, 4, '#00000055'),
    p('M10 48 Q10 38 20 36 L44 36 Q54 38 54 48 Q54 56 44 57 L20 57 Q10 56 10 48Z', '#6a6a72'),
    p('M10 48 Q10 38 20 36 L26 36 Q16 40 16 50 Q16 55 20 57 Q10 56 10 48Z', '#7e7e88'),
    ci(16, 52, 2.4, '#5a5a62'), ci(46, 54, 2, '#5a5a62'), ci(26, 55, 1.6, '#58585f'),
    el(32, 41, 18, 5, '#2a6a9a'), el(32, 40.4, 15, 3.6, '#3c8ac4'), el(28, 39.6, 6, 1.2, '#8ccaf0'),
    F([
      [ci(32, 30, 2.4, '#7cc4f0'), ci(26, 24, 1.6, '#a8dcfa'), ci(38, 18, 1.2, '#c8ecff'), st('M20 40.6 Q32 37 44 40.6', '#a8dcfa', 0.6)],
      [ci(32, 26, 2.2, '#7cc4f0'), ci(26, 19, 1.4, '#a8dcfa'), ci(38, 32, 1.6, '#c8ecff'), st('M22 41 Q32 38 42 41', '#a8dcfa', 0.6)],
      [ci(32, 21, 2, '#7cc4f0'), ci(26, 33, 1.8, '#a8dcfa'), ci(38, 26, 1.4, '#c8ecff'), st('M18 40.2 Q32 36.6 46 40.2', '#a8dcfa', 0.6)],
    ]),
  ].join('')),

  // 치유 토템: 새긴 나무 기둥, 초록 빛이 맥박친다
  healing_totem: C([
    el(32, 59, 14, 2.6, '#00000055'),
    rc(24, 14, 16, 44, '#6a4a2a'), rc(24, 14, 4, 44, '#7e5a34'), rc(36, 14, 4, 44, '#54381e'),
    p('M20 14 L44 14 L40 8 L24 8Z', '#4e7a3a'), p('M22 8 L32 2 L42 8Z', '#5e9246'),
    // 얼굴 둘
    ci(28.6, 22, 2, '#1e1208'), ci(35.4, 22, 2, '#1e1208'), p('M27 28 Q32 31 37 28 L37 30 Q32 33 27 30Z', '#1e1208'),
    rc(23, 34, 18, 2, '#3e2814'),
    ci(28.6, 41, 1.8, '#1e1208'), ci(35.4, 41, 1.8, '#1e1208'), rc(28, 46, 8, 2.2, '#1e1208'),
    p('M24 50 L18 46 L18 52Z', '#6a4a2a'), p('M40 50 L46 46 L46 52Z', '#54381e'),
    F([
      [ci(28.6, 22, 0.9, '#8cf07a'), ci(35.4, 22, 0.9, '#8cf07a'), ci(32, 5.4, 1.4, '#b8ff9a')],
      [ci(28.6, 22, 1.4, '#b8ff9a'), ci(35.4, 22, 1.4, '#b8ff9a'), ci(32, 5.4, 2.4, '#8cf07a88'), ci(20, 18, 1, '#8cf07a'), ci(44, 26, 1, '#8cf07a')],
      [ci(28.6, 22, 1.1, '#8cf07a'), ci(35.4, 22, 1.1, '#8cf07a'), ci(32, 5.4, 1.8, '#b8ff9a'), ci(19, 12, 0.8, '#b8ff9a'), ci(45, 20, 0.8, '#b8ff9a')],
    ]),
  ].join('')),

  // 전투 깃발: 땅에 꽂힌 붉은 깃발이 펄럭인다
  war_banner: C([
    el(26, 59, 12, 2.4, '#00000055'),
    p('M18 59 L22 52 L30 52 L34 59Z', '#5a5a62'), p('M18 59 L22 52 L25 52 L22 59Z', '#6e6e78'),
    rc(24.6, 6, 3, 48, '#6a4a2a'), rc(24.6, 6, 1, 48, '#8a6438'),
    ci(26.1, 5, 2.6, '#c8a040'), ci(25.4, 4.4, 0.8, '#fff0b0'),
    F([
      [p('M27.6 9 Q38 6 48 10 Q54 12 58 10 L56 22 Q52 25 46 23 Q37 20 27.6 24Z', '#a82828'),
       p('M27.6 9 Q38 6 48 10 Q42 10 36 11 Q31 12 27.6 13Z', '#c83838'),
       p('M38 12 L41 16 L46 16 L42 19 L43.6 23 L38 20.4 L34 22 L35 18 L31.6 15.6 L36 15.6Z', '#e8c040')],
      [p('M27.6 9 Q37 11 47 8 Q53 6 58 9 L57 21 Q51 19 45 22 Q36 25 27.6 24Z', '#a82828'),
       p('M27.6 9 Q37 11 47 8 Q41 10 35 12 Q31 13 27.6 13Z', '#c83838'),
       p('M38 13 L41 17 L46 16.6 L42.4 20 L44 24 L38.4 21.4 L34 23 L35 19 L31.6 16.6 L36 16.4Z', '#e8c040')],
      [p('M27.6 9 Q36 8 46 11 Q52 13 57 9.6 L57.6 21.6 Q52 24 46 21 Q37 19 27.6 24Z', '#a82828'),
       p('M27.6 9 Q36 8 46 11 Q40 11 35 12 Q31 12.4 27.6 13Z', '#c83838'),
       p('M38 12.4 L41 16.4 L46 16 L42 19.4 L43.4 23.4 L38 20.8 L34 22.4 L35 18.4 L31.6 16 L36 16Z', '#e8c040')],
    ]),
  ].join('')),
};
