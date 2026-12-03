// 앱·사이트 아이콘을 public/icon.svg 하나에서 만든다.
//
//   node tools/app-icons.mjs        # Chromium만 있으면 된다 (npx playwright install chromium)
//
// 만드는 것:
//  - public/icon-192.png, icon-512.png, apple-touch-icon.png       (사이트·홈 화면에 추가한 앱)
//  - public/icon-maskable-512.png                                   (둥글게 잘리는 안드로이드 홈 화면용, 안전 영역 안으로 줄임)
//  - android/.../mipmap-*/ic_launcher.png, ic_launcher_round.png  (옛 안드로이드용 48~192px)
//  - android/.../mipmap-*/ic_launcher_foreground.png               (적응형 아이콘 앞면 108~432px, 바탕은 values/ic_launcher_background.xml 색)
//  - android/.../drawable*/splash.png                              (어두운 바탕 가운데 아이콘)
//  - play-store/icon-512.png                                        (스토어 아이콘, 플레이가 받는 32비트 RGBA)
//
// 2026-12-03: 앱 아이콘·스플래시가 Capacitor 기본 그림(파란 X, 흰 바탕) 그대로였다.
// icon.svg·favicon.svg의 "DoD"는 글꼴을 지정만 해서 Trebuchet MS가 없는 곳(리눅스·안드로이드)에선 넓은 글꼴로 바뀌어
// 카드 테두리 밖으로 삐져나왔다 — 사이트 아이콘도 그랬다. SVG에 textLength를 넣어 폭을 고정했다.
// 아이콘 그림을 바꾸면 이걸 다시 돌리고, 앱 껍데기가 바뀌므로 AAB를 새로 올린다(android/README.md).

import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RES = resolve(ROOT, 'android/app/src/main/res');
const BG = '#1a1416';

const svg = readFileSync(resolve(ROOT, 'public/icon.svg'), 'utf8');
if (!svg.includes('textLength')) throw new Error('public/icon.svg의 <text>에 textLength가 없다 — 글꼴에 따라 글자가 테두리 밖으로 넘친다');

const LEGACY = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FOREGROUND = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<body></body>');

// 브라우저 캔버스로 그린다. mode: full(바탕까지) | round(원으로 자름) | foreground(바탕 빼고, 적응형 안전 영역 안)
// | maskable(바탕 그대로 두고 그림만 안전 영역 안으로) | splash
async function draw(mode, w, h = w) {
  const b64 = await page.evaluate(async ({ svg, mode, w, h, BG }) => {
    const src = mode === 'foreground' || mode === 'splash' || mode === 'maskable'
      ? svg.replace(/<rect x="0" y="0" width="512" height="512"[^>]*\/>/, '') // 바탕 사각형 빼기
      : svg;
    const img = new Image();
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(src)));
    await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (mode === 'round') { g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.clip(); }
    if (mode === 'splash') { g.fillStyle = BG; g.fillRect(0, 0, w, h); }
    if (mode === 'maskable') { // icon.svg 바탕과 같은 세로 그라디언트를 끝까지 깔고, 아래에서 테두리·글자만 줄여 얹는다
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2a30'); gr.addColorStop(1, '#1a1416');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    // 적응형 아이콘은 108dp 중 지름 66dp 원만 안전하게 보인다 → 카드 테두리 모서리까지 그 원 안에 들어오게 0.58로 줄인다
    // 마스커블은 지름 80% 원이 안전 영역 → 0.76이면 테두리 모서리가 원 안에 든다
    const s = mode === 'foreground' ? w * 0.58 : mode === 'maskable' ? w * 0.76 : mode === 'splash' ? Math.min(w, h) * 0.32 : w;
    g.drawImage(img, (w - s) / 2, (h - s) / 2, s, s);
    return c.toDataURL('image/png').split(',')[1];
  }, { svg, mode, w, h, BG });
  return Buffer.from(b64, 'base64');
}

for (const [d, px] of Object.entries(LEGACY)) {
  writeFileSync(`${RES}/mipmap-${d}/ic_launcher.png`, await draw('full', px));
  writeFileSync(`${RES}/mipmap-${d}/ic_launcher_round.png`, await draw('round', px));
}
for (const [d, px] of Object.entries(FOREGROUND)) writeFileSync(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, await draw('foreground', px));

// 스플래시: Capacitor가 만든 크기 그대로 덮어쓴다
for (const dir of readdirSync(RES).filter((n) => n.startsWith('drawable'))) {
  const file = `${RES}/${dir}/splash.png`;
  let buf; try { buf = readFileSync(file); } catch { continue; }
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20); // PNG IHDR
  writeFileSync(file, await draw('splash', w, h));
}

writeFileSync(resolve(ROOT, 'play-store/icon-512.png'), await draw('full', 512));

// 사이트 아이콘
const PUB = resolve(ROOT, 'public');
writeFileSync(`${PUB}/icon-192.png`, await draw('full', 192));
writeFileSync(`${PUB}/icon-512.png`, await draw('full', 512));
writeFileSync(`${PUB}/apple-touch-icon.png`, await draw('full', 180));
writeFileSync(`${PUB}/icon-maskable-512.png`, await draw('maskable', 512));
await browser.close();
console.log('아이콘·스플래시를 만들었습니다.');
