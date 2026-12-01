// 'titles' 그림 — 2026-12-01에 다시 그렸다(묶음으로 나눠 그려 파일마다 자기 보조 함수를 쓴다).
// 칭호 휘장 — 64×64 SVG 문자열. 칭호 이름 옆에 14~20px로 아주 작게 붙는다.
// 1→4단계가 한눈에 오르게: 청동 → 은 → 금 → 전설(보라 보석·날개·왕관). 방패 하나에 갈매기표(계급줄)가
// 1·2·3줄로 늘고, 위로 갈수록 테두리 장식이 붙는다. 작아서 선은 굵게, 색 덩어리는 크게.
import { C, p, ci, el } from '../art-shapes';

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const star = (cx: number, cy: number, R: number, r: number, f: string, n = 5) => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((-90 + (i * 180) / n) * Math.PI) / 180, rr = i % 2 ? r : R;
    pts.push(`${n1(cx + Math.cos(a) * rr)} ${n1(cy + Math.sin(a) * rr)}`);
  }
  return p(`M${pts.join(' L')}Z`, f);
};
/** 방패: 바깥 테(밝음/어두운 오른쪽), 안쪽 판(밝음/어두운 오른쪽). y0~y1 높이, 반폭 w. */
const shield = (y0: number, y1: number, w: number, rim: string, rimDk: string, fill: string, dk: string) => {
  const sh = (i: number, half: boolean) => {
    const L = 32 - w + i, R = 32 + w - i, T = y0 + i, B = y1 - i * 1.3, mid = T + (B - T) * 0.5;
    return half
      ? `M32 ${n1(T)} L${n1(R)} ${n1(T)} L${n1(R)} ${n1(mid)} Q${n1(R)} ${n1(B - (B - mid) * 0.25)} 32 ${n1(B)}Z`
      : `M${n1(L)} ${n1(T)} L${n1(R)} ${n1(T)} L${n1(R)} ${n1(mid)} Q${n1(R)} ${n1(B - (B - mid) * 0.25)} 32 ${n1(B)} Q${n1(L)} ${n1(B - (B - mid) * 0.25)} ${n1(L)} ${n1(mid)}Z`;
  };
  return [p(sh(0, false), rim), p(sh(0, true), rimDk), p(sh(4, false), fill), p(sh(4, true), dk)].join('');
};
/** 갈매기표(∧ 계급줄) — y가 꼭짓점 높이. */
const chev = (y: number, f: string, w = 15, h = 9, t = 6) =>
  p(`M${32 - w} ${y + h} L32 ${y} L${32 + w} ${y + h} L${32 + w} ${y + h + t} L32 ${y + t} L${32 - w} ${y + h + t}Z`, f);
/** 날개 한쪽 (side=-1 왼쪽). */
const wing = (side: number, f: string, f2: string) => {
  const X = (x: number) => n1(32 + side * x);
  return [
    p(`M${X(16)} 20 Q${X(30)} 10 ${X(31.4)} 4 Q${X(32)} 18 ${X(26)} 26 Q${X(31)} 24 ${X(31.6)} 20 Q${X(30)} 32 ${X(22)} 36 Q${X(27)} 36 ${X(28)} 34 Q${X(24)} 44 ${X(16)} 44Z`, f),
    p(`M${X(16)} 26 Q${X(24)} 22 ${X(26)} 26 Q${X(24)} 32 ${X(16)} 34Z`, f2),
  ].join('');
};

export const TITLES_ART: Record<string, string> = {
  // 1 — 청동 방패, 갈매기 한 줄
  beginner: C([
    shield(6, 62, 25, '#e8a868', '#b8763a', '#a0582a', '#844420'),
    chev(26, '#ffd8a8', 15, 10, 8),
  ].join('')),

  // 2 — 은 방패, 두 줄, 위에 작은 별
  veteran: C([
    shield(6, 62, 25, '#f4f8ff', '#b8c0cc', '#6a7486', '#545e70'),
    chev(22, '#ffffff', 15, 10, 7), chev(36, '#ffffff', 15, 10, 7),
  ].join('')),

  // 3 — 금 방패, 세 줄, 위에 큰 별
  conqueror: C([
    shield(10, 63, 25, '#fff0a0', '#d8a820', '#c07a10', '#a06008'),
    chev(22, '#fff8d0', 15, 9, 5.6), chev(33, '#fff8d0', 15, 9, 5.6), chev(44, '#fff8d0', 15, 9, 5.6),
    star(32, 9, 9.4, 4, '#fff0a0'), star(32, 9.4, 5.2, 2.2, '#ffffff'),
  ].join('')),

  // 4 — 전설: 금 날개, 보라 방패, 왕관, 가운데 보석별
  legend: C([
    wing(-1, '#ffe070', '#c08818'), wing(1, '#ffe070', '#c08818'),
    shield(15, 63, 18, '#ffe070', '#d8a020', '#7a2ad0', '#5a18a8'),
    p('M14 16 L14 3 L22 10 L32 1 L42 10 L50 3 L50 16Z', '#ffe070'), p('M32 1 L42 10 L50 3 L50 16 L32 16Z', '#d8a020'),
    ci(14, 3, 2.4, '#ffffff'), ci(32, 1.6, 2.4, '#ffffff'), ci(50, 3, 2.4, '#ffffff'),
    star(32, 38, 12, 5, '#ffe070'), star(32, 38.4, 6, 2.6, '#ffffff'),
    el(32, 52, 3, 2.4, '#ff6ad0'),
  ].join('')),
};
