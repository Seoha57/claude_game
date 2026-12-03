import type { CapacitorConfig } from '@capacitor/cli';

// 안드로이드 앱 (2026-12-02) — Capacitor. 앱은 운영 사이트를 그대로 띄운다(server.url): 웹과 앱이 같은 코드이고,
// 웹을 고치면 앱도 바로 바뀐다. 앱에서만 켜지는 것(AdMob 리워드 광고, 네이티브 구글 로그인, 뒤로 가기)은
// 웹 코드가 src/native.ts의 isNativeApp()으로 가려서 켠다. 앱 껍데기(플러그인·아이콘·버전)를 바꿀 때만 스토어에 다시 올린다.
// 패키지 이름(appId)은 Firebase·AdMob에 등록했고 스토어에 처음 올리면 못 바꾼다.
const config: CapacitorConfig = {
  appId: 'com.deckofdungeon.game',
  appName: 'Deck of Dungeon',
  webDir: 'dist',
  // CAP_SERVER_URL: 에뮬레이터로 푸시 전 코드를 볼 때만 (예: http://localhost:4180 + adb reverse). 평소엔 운영 사이트.
  // errorPath: 사이트를 못 불러오면(설치 직후 인터넷 없이 켰을 때 등) 앱에 든 public/offline.html을 띄운다.
  // 없으면 안드로이드 기본 "웹페이지를 사용할 수 없음" 화면이 떴다 (2026-12-03).
  server: {
    ...(process.env.CAP_SERVER_URL
      ? { url: process.env.CAP_SERVER_URL, cleartext: true }
      : { url: 'https://deck-of-dungeon.pages.dev' }),
    androidScheme: 'https',
    errorPath: 'offline.html',
  },
  android: {
    backgroundColor: '#1a1416',
  },
  plugins: {
    // 게임은 늘 어두운 바탕이라 상태 표시줄 글자·아이콘을 밝게 (DEFAULT는 폰의 밝은 모드를 따라 어두운 아이콘이 됐다)
    SystemBars: {
      style: 'DARK',
    },
    // 네이티브 구글 로그인으로 받은 토큰을 웹의 Firebase(JS)에 넘겨 로그인한다(src/sync/firebase.ts)
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
