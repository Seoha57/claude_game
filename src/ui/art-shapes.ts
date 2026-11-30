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
/**
 * 프레임 애니메이션. 움직이는 부분만 프레임마다 따로 그려 넘긴다(3~5개).
 * 첫 프레임은 CSS 없이도 보이고 나머지는 숨겨 둔다 — 도감·정지 화면·움직임 줄이기 설정에서는
 * 첫 프레임만 보인다. 전투 화면 CSS(.af3-0 …)가 프레임을 차례로 켠다. 프레임당 약 0.3초.
 * ms를 주면 한 바퀴 길이를 바꾼다(느린 슬라임, 빠른 불꽃).
 */
export const F = (frames: (string | string[])[], ms?: number) => {
  const n = frames.length;
  if (n < 2 || n > 5) throw new Error(`frames must be 2..5, got ${n}`);
  const dur = ms ? ` style="animation-duration:${ms}ms"` : '';
  return frames
    .map((f, k) => `<g class="af af${n}-${k}"${k ? ' visibility="hidden"' : ''}${dur}>${Array.isArray(f) ? f.join('') : f}</g>`)
    .join('');
};
