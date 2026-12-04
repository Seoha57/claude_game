// 빌드 표시 (2026-12-04) — 의견 메일·오류 기록에 "어느 판에서 났는지" 붙인다. vite.config.ts의 define이 채운다
// (Cloudflare Pages는 CF_PAGES_COMMIT_SHA, 내 컴퓨터는 git). 테스트·dev 서버에서 비면 'dev'.
declare const __BUILD_ID__: string | undefined;
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' && __BUILD_ID__ ? __BUILD_ID__ : 'dev';
