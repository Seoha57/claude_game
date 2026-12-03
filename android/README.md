# 안드로이드 앱 (Capacitor)

앱은 Capacitor로 싼 웹뷰가 운영 사이트(https://deck-of-dungeon.pages.dev)를 그대로 띄운다(`capacitor.config.ts`의 `server.url`).
웹과 같은 코드이고 웹을 고치면 앱도 바로 바뀐다. 앱에서만 켜지는 것은 웹 코드가 `src/native.ts`의 `isNativeApp()`으로 가린다:

- AdMob 리워드 광고 (`src/ads.ts`) — 웹에는 광고가 없다
- 네이티브 구글 로그인 (`src/sync/firebase.ts`) — 웹뷰에서는 구글 팝업 로그인이 막힌다
- 안드로이드 뒤로 가기·앱 종료 (`src/ui/back-nav.ts`), 설치 안내 숨기기 (`src/ui/pwa-install.ts`)

사이트를 못 불러오면(설치 직후 인터넷 없이 켰을 때) 앱에 든 `public/offline.html`이 뜬다(`server.errorPath`).
한 번 켠 뒤로는 서비스워커가 게임을 저장해 두어 인터넷 없이도 열린다 — 2026-12-03 에뮬레이터에서 확인.

스토어에 다시 올려야 하는 건 앱 껍데기(플러그인 추가, 아이콘, 이름, 권한, 버전)를 바꿀 때뿐이다.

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
- AdMob 앱 ID는 `AndroidManifest.xml`, 보상형 광고 단위는 `src/ads.ts`. **정식 출시 전에 `ADS_TESTING`을 false로.**
- 구글 로그인(앱): Firebase 안드로이드 앱에 업로드 키 지문은 넣어 두었다. 플레이에 처음 올린 뒤
  플레이 콘솔 → 앱 무결성의 **앱 서명 키** SHA-1·SHA-256도 넣고 `google-services.json`을 새로 받는다.
  이게 없으면 스토어에서 받은 앱에서 구글 로그인만 안 되고 게스트·이메일은 된다.
