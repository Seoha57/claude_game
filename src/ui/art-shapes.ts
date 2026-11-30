// art.ts에서 쓰는 SVG 조각 헬퍼 — 데이터 파일을 나누면서 공용으로 뺐다.
export const C = (parts: string) =>
  `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${parts}</svg>`;
export const Cy = (dy: number, parts: string) =>
  `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><g transform="translate(0,${dy})">${parts}</g></svg>`;
export const p = (d: string, f: string) => `<path d="${d}" fill="${f}"/>`;
export const ci = (cx: number, cy: number, r: number, f: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}"/>`;
export const rc = (x: number, y: number, w: number, h: number, f: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
export const el = (cx: number, cy: number, rx: number, ry: number, f: string) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
/** 선. 활시위·사슬·갈비뼈처럼 채우기로 그리기 어려운 것에 쓴다. */
export const st = (d: string, s: string, w = 1.5) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
