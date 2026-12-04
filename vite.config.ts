import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// 빌드 표시 (src/build-info.ts) — 커밋 앞 7자리와 빌드 날짜. 의견 메일·오류 기록이 어느 판인지 알려 준다.
function buildId(): string {
  let sha = process.env.CF_PAGES_COMMIT_SHA ?? '';
  if (!sha) { try { sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* git 없음 */ } }
  return `${sha.slice(0, 7) || 'local'}-${new Date().toISOString().slice(0, 10)}`;
}

export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(buildId()) },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // 공유 미리보기 그림(400KB)은 링크 미리보기 봇만 본다 — 첫 방문 다운로드에 넣지 않는다 (2026-12-03)
        globIgnores: ['og-image.png'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // 게임이 아닌 페이지는 서비스워커가 index.html로 바꿔치지 않게. 확장자 없는 주소(/privacy — Cloudflare Pages가
        // .html 없이 내준다, canonical도 이것)도 막는다 — 예전엔 /privacy.html만 막아서 /privacy가 게임으로 떴다 (2026-12-02).
        // /.well-known/assetlinks.json은 안드로이드 앱(TWA)이 이 사이트 것임을 확인하는 파일.
        navigateFallbackDenylist: [/^\/(guide|guide-en|privacy|terms|delete-account|offline)(\.html)?$/, /^\/robots\.txt/, /^\/sitemap\.xml/, /^\/\.well-known\//],
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        name: '덱 오브 던전',
        short_name: 'DoD',
        description: '덱빌더 로그라이트',
        theme_color: '#1a1416',
        background_color: '#1a1416',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
