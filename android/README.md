# 안드로이드 앱 (Capacitor)

앱은 Capacitor로 싼 웹뷰가 운영 사이트(https://deck-of-dungeon.pages.dev)를 그대로 띄운다(`capacitor.config.ts`의 `server.url`).
웹과 같은 코드이고 웹을 고치면 앱도 바로 바뀐다. 앱에서만 켜지는 것은 웹 코드가 `src/native.ts`의 `isNativeApp()`으로 가린다:

- AdMob 리워드 광고 (`src/ads.ts`) — 웹에는 광고가 없다
- 네이티브 구글 로그인 (`src/sync/firebase.ts`) — 웹뷰에서는 구글 팝업 로그인이 막힌다
- 안드로이드 뒤로 가기·앱 종료 (`src/ui/back-nav.ts`), 설치 안내 숨기기 (`src/ui/pwa-install.ts`)

사이트를 못 불러오면(설치 직후 인터넷 없이 켰을 때) 앱에 든 `public/offline.html`이 뜬다(`server.errorPath`).
한 번 켠 뒤로는 서비스워커가 게임을 저장해 두어 인터넷 없이도 열린다 — 2026-12-03 에뮬레이터에서 확인.

스토어에 다시 올려야 하는 건 앱 껍데기(플러그인 추가, 아이콘, 이름, 권한, 버전)를 바꿀 때뿐이다.

아래 내비게이션 줄(홈·뒤로 가기)은 `MainActivity.java`가 숨긴다(1.0.1, 2026-12-08 — 게임 아래쪽을 가렸다).
아래 가장자리를 쓸어 올리면 잠깐 나왔다 다시 숨는다. 위 상태 표시줄은 둔다. 처음 켜면 안드로이드가 "전체 화면 보기" 안내를 한 번 띄운다.
웹뷰의 `env(safe-area-inset-*)`가 0으로 나오는 기기가 있어 style.css는 Capacitor가 넣는 `--safe-area-inset-*`를 먼저 읽는다.

도전 링크(`https://deck-of-dungeon.pages.dev/?seed=…`)는 1.0.4(versionCode 5)부터 앱으로 열린다. 첫 화면 주소 `/`만 받고 나머지 페이지는 브라우저로 열린다.
사이트가 앱을 인정하는 파일은 `public/.well-known/assetlinks.json` — **서명 키가 바뀌면 아래 지문 표와 이 파일을 같이 고친다**(src/app-link.test.ts가 맞춰 본다).
에뮬레이터로 볼 때: `adb shell pm set-app-links-user-selection --user 0 --package com.deckofdungeon.game true deck-of-dungeon.pages.dev` 뒤
`adb shell "am start -a android.intent.action.VIEW -d 'https://deck-of-dungeon.pages.dev/?seed=7'"`.

## 도구

- Capacitor CLI는 **Node 22**가 필요하다(게임 빌드는 Node 20 그대로): `export PATH=/data/afk/.nvm/versions/node/v22.23.5/bin:$PATH`
- 안드로이드 SDK: `~/.bubblewrap/android_sdk` (platform 36, `android/local.properties`가 가리킨다 — 커밋 안 함)
- JDK 21 (시스템 java)

## 빌드

```bash
export PATH=/data/afk/.nvm/versions/node/v22.23.5/bin:$PATH
npx cap sync android                       # 플러그인·설정을 안드로이드 프로젝트에 반영
cd android
ANDROID_HOME=~/.bubblewrap/android_sdk ./gradlew assembleRelease bundleRelease
# app/build/outputs/apk/release/app-release.apk   — 폰에 직접 설치
# app/build/outputs/bundle/release/app-release.aab — 플레이 스토어
```

새 버전은 `app/build.gradle`의 `versionCode`(+1)·`versionName`을 올린다.

## 서명 키

`~/.dungeoncard-keys/` (저장소 밖, 커밋 안 함): `upload.keystore`, 비밀번호는 `README-KEEP-SAFE.txt`, gradle이 읽는 `keystore.properties`.
**잃어버리면 앱을 업데이트할 수 없다 — 따로 백업한다.** 플레이 콘솔에서 "Play 앱 서명"을 쓰면 이 키는 업로드 키가 된다.

## 아이콘·시작 화면

`node tools/app-icons.mjs`가 `public/icon.svg`로 런처 아이콘(옛 아이콘·둥근 아이콘·적응형 앞면), 시작 화면 그림,
스토어 아이콘(`play-store/icon-512.png`)을 만든다. 적응형 아이콘 바탕색은 `res/values/ic_launcher_background.xml`.
2026-12-03까지 Capacitor 기본 그림(파란 X, 흰 바탕)이 그대로 들어가 있었다.

## 출시

스토어 등록 자료(설명 글, 그림, 데이터 보안·콘텐츠 등급 답)는 `play-store/README.md`.

- 패키지 이름 `com.deckofdungeon.game` — Firebase·AdMob에 등록했고, 스토어에 처음 올리면 못 바꾼다.
- AdMob 앱 ID는 `AndroidManifest.xml`, 보상형 광고 단위는 `src/ads.ts`. 2026-12-31 0시에 테스트 광고에서 실제 광고로 저절로 바뀐다(`ADS_LIVE_AT`).
- 플레이 콘솔 "더 넓은 화면" 경고 둘(2026-12-24, 1.0.2): ① EdgeToEdge 미호출 → `MainActivity`에 `EdgeToEdge.enable`을 넣었다
  (1.0.3부터. 안드로이드 15+에서만 부른다 — 14 이하에서 부르면 WebView 140 미만 폰은 여백이 안 들어가 상태 표시줄이 게임을 덮는다).
  새 빌드를 올리기 전 실제 폰에서 위 상태 표시줄·아래 줄에 글자가 안 가리는지 본다.
  ② 지원 중단 API(`setStatusBarColor` 등) → APK를 dexdump로 보니 부르는 곳이 모두 androidx(EdgeToEdgeApi23~29·SplashScreen·WindowCompat)의
  옛 안드로이드용 분기였다. 우리 코드는 안 부른다 — 라이브러리가 바뀌기 전엔 없앨 수 없고 동작 문제도 없다.
- 구글 로그인(앱): Firebase 안드로이드 앱에 업로드 키·**앱 서명 키** 지문(SHA-1·SHA-256 넷)을 다 넣었다(2026-12-04).
  앱은 `google-services.json`의 웹 클라이언트 ID(type 3)만 쓰고 지문을 넣어도 그 값은 그대로라 다시 빌드하지 않아도 된다.
  앱 서명 키 위치(2026-12 콘솔): Google Play로 보호됨(방패) → Play 스토어 보호 펼치기 → Play 앱 서명 → "기존 키".
- 지문 (공개 값, 2026-12-04 첫 내부 테스트 때 확인):

  | 키 | SHA-1 | SHA-256 |
  |---|---|---|
  | 앱 서명 키 (구글 보관, 스토어 설치본) | `51:89:6A:33:79:9F:06:51:C4:82:15:D9:69:C2:A1:84:6D:AF:E8:13` | `E4:58:38:77:12:01:57:8F:69:17:FB:53:25:7D:CE:20:73:F2:27:3C:66:FA:E4:E0:9F:7A:AF:CC:56:A6:9A:63` |
  | 업로드 키 (`~/.dungeoncard-keys/`, 직접 준 APK) | `68:0F:D9:2C:68:5B:D0:73:F2:CB:F1:35:7B:18:6E:82:99:B4:9F:E7` | `17:52:D9:44:C0:20:98:2E:DB:10:B0:BF:D1:49:CD:CF:B8:6F:2E:14:E5:95:24:28:91:8D:39:42:9D:64:F0:50` |
  | 앱 서명 키의 양자 내성 키 (같은 "사용 중" 칸 오른쪽) | `F0:BB:1F:AE:51:6E:F8:84:DC:E9:1D:2D:4D:B2:ED:44:1E:D6:97:4C` | `BB:AD:CA:6F:B9:DF:0D:B0:0B:36:F6:80:E1:F6:29:F4:BA:15:CA:1F:F9:24:47:1C:C5:48:3B:3F:7D:AD:20:3E` |
  | 이전 앱 서명 키 (2026-12-04 07:52 처음 씀) | `D2:B5:6A:F5:04:2E:97:F1:2D:2F:DB:C1:A4:F3:4B:4C:07:EA:C9:89` | `DE:78:1F:66:8E:FA:49:03:2E:FE:E7:FC:37:29:DD:DA:3A:0D:C2:14:6F:EB:6F:F2:A2:CF:36:03:4D:A8:3A:5C` |

  이게 없으면 스토어에서 받은 앱에서 구글 로그인만 안 되고 게스트·이메일은 된다.
  앱 서명 페이지에는 "사용 중" 키(기존 키 + 양자 내성 키)와 "이전 앱 서명 키"가 따로 있다. 처음엔 기존 키 51:89만 넣어서
  테스터 모두 구글 로그인이 실패했다(원인으로 보는 것, Credential Manager `[16] Account reauth failed`, 예전 방식 `10` = DEVELOPER_ERROR).
  2026-12-07 이전 키 D2:B5와 양자 내성 키 F0:BB의 SHA-1을 Firebase에 더 넣었다. **키를 바꾸거나 새 키가 보이면 SHA-1을 모두 Firebase에 넣는다**
  (넣으면 Google Cloud에 Android OAuth 클라이언트가 저절로 생긴다). 지문은 페이지의 복사 버튼으로만 보인다.
