// 테스트는 한국어 폰에서 도는 것으로 — jsdom은 en-US라, 처음 켠 사람의 언어를 폰에서 읽으면(i18n.ts detectLang) 영어가 된다.
// i18n을 불러오는 test-setup.ts보다 먼저 돌아야 해서 파일을 나눴다.
if (typeof window !== 'undefined') Object.defineProperty(navigator, 'languages', { configurable: true, value: ['ko-KR'] });
export {};
