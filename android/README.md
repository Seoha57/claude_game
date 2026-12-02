# 안드로이드 앱 (Capacitor)

앱은 Capacitor로 싼 웹뷰가 운영 사이트(https://deck-of-dungeon.pages.dev)를 그대로 띄운다(`capacitor.config.ts`의 `server.url`).
웹과 같은 코드이고 웹을 고치면 앱도 바로 바뀐다. 앱에서만 켜지는 것은 웹 코드가 `src/native.ts`의 `isNativeApp()`으로 가린다:

- AdMob 리워드 광고 (`src/ads.ts`) — 웹에는 광고가 없다
- 네이티브 구글 로그인 (`src/sync/firebase.ts`) — 웹뷰에서는 구글 팝업 로그인이 막힌다
- 안드로이드 뒤로 가기·앱 종료 (`src/ui/back-nav.ts`), 설치 안내 숨기기 (`src/ui/pwa-install.ts`)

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

## 출시 전에 바꿀 것

1. **패키지 이름**(`capacitor.config.ts`의 `appId`) — 아직 임시 `com.deckofdungeon.game`. 스토어에 처음 올리면 못 바꾼다.
   바꾸려면 appId를 고치고 `android/` 폴더를 지운 뒤 `npx cap add android`로 다시 만들고, 아래 AdMob 메타데이터와
   `app/build.gradle`의 서명 설정(`signingConfigs`)을 다시 넣는다.
2. **AdMob 실제 ID** — 지금은 구글 테스트 ID. `app/src/main/AndroidManifest.xml`의 `APPLICATION_ID`(앱 ID `~`)와
   `src/ads.ts`의 `REWARDED_AD_ID`(광고 단위 ID `/`)를 바꾸고 `ADS_TESTING`을 false로.
3. **구글 로그인(앱)** — Firebase 콘솔에 안드로이드 앱(패키지 이름)을 추가하고 SHA-1·SHA-256 지문을 넣은 뒤
   `google-services.json`을 `android/app/`에 둔다. 지문은 업로드 키와, 플레이 콘솔 → 앱 무결성의 **앱 서명 키** 둘 다.
   이게 없으면 앱에서 구글 로그인만 안 되고 게스트·이메일은 된다.
