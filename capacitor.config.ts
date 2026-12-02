import type { CapacitorConfig } from '@capacitor/cli';

// 안드로이드 앱 (2026-12-02) — Capacitor. 앱은 운영 사이트를 그대로 띄운다(server.url): 웹과 앱이 같은 코드이고,
// 웹을 고치면 앱도 바로 바뀐다. 앱에서만 켜지는 것(AdMob 리워드 광고, 네이티브 구글 로그인, 뒤로 가기)은
// 웹 코드가 src/native.ts의 isNativeApp()으로 가려서 켠다. 앱 껍데기(플러그인·아이콘·버전)를 바꿀 때만 스토어에 다시 올린다.
// 패키지 이름(appId)은 스토어에 처음 올리면 못 바꾼다 — 아직 임시. 바꾸는 법은 android/README.md.
const config: CapacitorConfig = {
  appId: 'com.deckofdungeon.game',
  appName: 'Deck of Dungeon',
  webDir: 'dist',
  server: {
    url: 'https://deck-of-dungeon.pages.dev',
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#1a1416',
  },
  plugins: {
    // 네이티브 구글 로그인으로 받은 토큰을 웹의 Firebase(JS)에 넘겨 로그인한다(src/sync/firebase.ts)
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
