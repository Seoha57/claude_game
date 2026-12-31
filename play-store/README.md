# 플레이 스토어 등록 자료

플레이 콘솔에 올릴 것들을 모아 둔 곳이다. 그림은 다시 만들 수 있다:

- `npm run store:art` — 스크린샷, 대표 그래픽, 개발자 페이지 헤더·아이콘 (`tools/store-art.mjs`). 직업 목록과 카드 수는 정의에서
  읽으므로 **직업을 추가하면 이걸 돌리고 새 그림을 콘솔에 다시 올린다.** 아래 설명 글의 직업 이름·숫자는 손으로 고친다.
- 주간 업데이트(src/release.ts): 스토어 그림은 **지금 나와 있는 것만** 그린다(출시 땐 직업 셋, 카드 110+, 유물 72).
  주차가 지나 직업·모드가 나오면 store:art를 다시 돌리고 아래 설명 글의 직업·카드 수·"계속 업데이트" 문단을 고친다.
  웹 링크 미리보기 설명(index.html의 description·og·twitter·noscript·ld+json)도 같은 숫자로 고친다(src/guide-pages.test.ts가 직업 수를 본다).
  무한 던전·시련의 탑이 다 나오면 대표 그래픽 칩이 "계속 업데이트"에서 "시련의 탑 · 무한 던전"으로 저절로 바뀐다.
- `node tools/app-icons.mjs` — 앱 아이콘·시작 화면·스토어 앱 아이콘(`icon-512.png`). 앱 껍데기가 바뀌니 AAB도 새로 올린다.

| 파일 | 콘솔 위치 | 규격 |
|---|---|---|
| `DeckOfDungeon-1.0.4-vc5.aab` (git에 안 올림) | 프로덕션 → 새 버전 만들기 | versionCode 5. 도전 링크를 누르면 앱으로 열림 (2026-12-31) |
| `DeckOfDungeon-1.0.3-vc4.aab` (git에 안 올림) | 프로덕션 → 새 버전 만들기 | versionCode 4. 1.0.2(vc3)에 안드로이드 15+ 화면 끝까지 그리기 명시만 더함 (2026-12-28) |
| `DeckOfDungeon-1.0.1-vc2.aab` (git에 안 올림) | 테스트 → 비공개 테스트 → 새 버전 | versionCode 2. 아래 내비게이션 줄 숨김 (2026-12-08) |
| `DeckOfDungeon-1.0-vc1.aab` (git에 안 올림) | 테스트 → 비공개 테스트 → 새 버전 | 업로드 키로 서명, versionCode 1, targetSdk 36 |
| `icon-512.png` | 기본 스토어 등록정보 → 앱 아이콘 | 512×512, 32비트 PNG |
| `feature-graphic-ko.png`, `-en.png` | 기본 스토어 등록정보 → 그래픽 이미지 | 1024×500 |
| `screenshots/ko-*.png`, `en-*.png` | 기본 스토어 등록정보 → 휴대전화 스크린샷 | 1080×1920, 언어별 7장 |
| `developer-header.jpg` | 설정 → Play 개발자 프로필 → 헤더 이미지 | 4096×2304 JPEG, 1MB 이하 |
| `developer-icon-512.png` | 설정 → Play 개발자 프로필 → 아이콘 | 512×512 PNG |

영어 그림은 콘솔에서 **번역 관리 → 영어(en-US)** 등록정보를 추가한 뒤 그쪽에 넣는다. 기본 언어는 한국어(ko-KR).

---

## 앱 이름 (30자)

- 한국어·영어 모두: **Deck of Dungeon**

## 간단한 설명 (80자)

- 한국어: `카드를 모아 덱을 짜고 던전을 오르는 덱빌딩 로그라이트. 계속 업데이트 예정입니다.`
- English: `Build a deck, climb the dungeon. A deckbuilding roguelite with more to come.`

## 자세한 설명 (4000자)

### 한국어

```
카드 한 장 한 장으로 덱을 짜고, 매번 달라지는 던전을 끝까지 올라가세요.

덱 오브 던전은 턴제 덱빌딩 로그라이트입니다. 전투에서 이길 때마다 새 카드와 유물을 고르고, 갈림길마다 전투·엘리트·상점·휴식·이벤트 중 어디로 갈지 정합니다. 같은 직업이라도 어떤 카드를 모았느냐에 따라 완전히 다른 덱이 됩니다.

■ 7개 직업
검사, 격투가, 성직자, 총잡이, 공학자, 마법사, 도적. 직업마다 전용 카드와 시작 유물, 플레이 방식이 다릅니다.

■ 계속 업데이트
새 직업과 더 높은 등반 단계, 새 게임 모드가 계속 추가될 예정입니다.

■ 260장이 넘는 카드와 80개의 유물
카드는 강화하고 인장을 새기고, 유물과 시너지를 엮어 나만의 조합을 만드세요.

■ 런마다 달라지는 던전
챕터마다 바뀌는 기류, 카드를 바꿔 주는 교환상과 저주를 파는 상인, 덱과 유물에 반응하는 이벤트. 전장에 놓인 화약통과 치유의 샘, 몇 전투를 함께 싸우는 용병, 자주 쓸수록 강해지는 카드 숙련까지. 같은 직업이라도 매번 다른 판이 펼쳐집니다.

■ 4개 챕터와 진엔딩
세 챕터의 보스를 넘으면 숨겨진 마지막 챕터가 열립니다. 클리어할수록 오르는 등반 단계가 새 도전을 엽니다.

■ 오늘의 도전 · 챌린지 모드 · 무한 던전 · 시련의 탑 · 리더보드
매일 같은 시드로 모두가 도전하는 오늘의 도전, 특별한 규칙의 챌린지 모드, 끝없이 이어지는 무한 던전, 다 깬 덱으로 층마다 다른 규칙에 맞서는 시련의 탑, 다른 플레이어와 겨루는 리더보드.

■ 도감 · 업적 · 카드 프레임
만난 카드와 유물, 쓰러뜨린 적을 도감에 모으고 업적을 달성해 카드 프레임을 얻으세요.

■ 계정과 클라우드 저장
게스트로 바로 시작하고, 나중에 구글이나 이메일 계정에 이어 다른 기기에서도 이어서 할 수 있습니다.

■ 광고는 원할 때만
광고는 보고 싶을 때만 누르는 보상형 광고뿐입니다(쓰러졌을 때 한 번 더 버티기, 골드가 모자랄 때 리롤, 상점 카드 새로 뽑기). 광고를 보지 않아도 게임 전체를 즐길 수 있고, 유료 아이템은 없습니다.

한국어와 영어를 지원합니다. 웹(deck-of-dungeon.pages.dev)과 진행을 이어서 할 수 있습니다.
```

### English

```
Build your deck one card at a time and climb a dungeon that changes every run.

Deck of Dungeon is a turn-based deckbuilding roguelite. Win a fight, pick a new card or relic, then choose your path: battles, elites, shops, rest sites and events. The same class becomes a completely different deck depending on what you collect.

■ 7 classes
Swordmaster, Fighter, Priest, Gunner, Engineer, Mage and Thief — each with its own cards, starting relic and play style.

■ More on the way
New classes, higher ascension levels and new game modes are coming in future updates.

■ 260+ cards and 80 relics
Upgrade cards, engrave seals on them, and chain relic synergies into your own combos.

■ A different dungeon every run
Chapter currents that change the rules, a card trader and a cursed merchant, events that react to your deck and relics. Powder kegs and healing springs on the battlefield, mercenaries who fight beside you for a few battles, and cards that grow stronger the more you play them. The same class plays out differently every time.

■ 4 chapters and a true ending
Beat the third boss to open a hidden final chapter. Each clear unlocks a higher ascension level.

■ Daily Challenge, Challenge Mode, Endless Dungeon, Trial Tower and leaderboards
Everyone gets the same seed each day, plus special-rule challenge runs, an Endless Dungeon that never stops, a Trial Tower where your finished deck faces new rules on every floor, and leaderboards to compare with other players.

■ Codex, achievements and card frames
Collect every card, relic and defeated enemy, and earn card frames from achievements.

■ Account and cloud save
Start as a guest, link a Google or email account later, and continue on another device.

■ Ads only when you want them
The only ads are optional rewarded ads you choose to watch (keep going once more after a defeat, reroll when short on gold, new cards in the shop). You can play the whole game without watching any, and there are no paid items.

Available in Korean and English. Progress carries over with the web version (deck-of-dungeon.pages.dev).
```

---

## 앱 콘텐츠 (정책) 답 초안

### 개인정보처리방침
`https://deck-of-dungeon.pages.dev/privacy`

### 앱 액세스 권한
**모든 기능을 특별한 액세스 권한 없이 이용 가능** — 로그인은 선택이고 게스트로도 모든 기능이 된다.

### 광고
2026-12-28에 광고 자리를 늘렸다(일반 던전 부활·상점 카드 새로 뽑기). 위 설명 글은 고쳤지만 콘솔에는 예전 문장(무한 모드·리롤만)이 승인돼 있다 — 출시한 뒤 이 문장을 바꿔 올린다.

**예, 광고가 포함되어 있음** (AdMob 보상형).

### 광고 ID
**예** — 용도: **광고 또는 마케팅**. (AdMob이 `AD_ID` 권한을 넣는다.)

### 계정 삭제
- 앱에서 계정을 만들 수 있음: **예**
- 삭제 요청 링크: `https://deck-of-dungeon.pages.dev/delete-account`
- 앱 안: 제목 화면 오른쪽 위 계정 버튼 → 계정 삭제

### 타겟층 및 콘텐츠
- 타겟 연령: **13~15세, 16~17세, 18세 이상** (13세 미만은 고르지 않는다 — 고르면 가족 정책과 광고 SDK 제한이 붙는다)
- 아동에게 호소력: **아니요**

### 콘텐츠 등급 (IARC 설문)
2026-12-04에 실제로 낸 답. 위치(2026-12 콘솔): 모니터링 및 개선 → 정책 및 프로그램 → 앱 콘텐츠 → 콘텐츠 등급.
- 카테고리: **게임**
- 폭력: **예** — 사람(검은 신도·포획꾼·암흑 기사 등)과 사람 이외(몬스터·멧돼지·거미 같은 실존 동물) 둘 다, 폭력과 관련 없는 피(피의 마법사 카드)도 체크
  - 픽셀화·어린이다운 표현: **아니요**(벡터 만화풍) · 반응: **비현실적** · 표현: **언급됨, 멀리서 자주**
  - 선혈: **가벼움/제한됨** · 현실·역사 전쟁: **아니요** · 무고한 인물 피해: **아니요**
  - 사람처럼 행동하는 생물: **예**(고블린 왕 등) · 실제 동물: **예** · 험악한 인물·어두운 분위기: **예**
  - 폭력과 관련 없는 피: **작고 드묾**
- 공포: **예 — 소름 끼치는 요소만, 드물게**(해골·망령·역병 의사). 무서운 요소(깜짝 놀람)는 아니요
- 도박: **도박 테마만**(갬블러의 룰렛·베팅 카드, "도박꾼의 소굴" 이벤트에서 게임 골드를 건다). 핵심 요소 아님, 실제 돈·모의 도박 없음
- 성적 콘텐츠·욕설·약물·거친 유머·나치 기호·반국가·테러: **아니요**
- 사용자 상호작용: **예** — 리더보드 닉네임이 공개된다(금칙어 검사, functions/_lib/nickname-words.ts). 차단·신고·채팅 조정·친구 한정: 모두 아니요
- 위치 공유: **아니요**

### 데이터 보안 (Data safety)
공통: 전송 중 암호화 **예**, 삭제 요청 가능 **예**, 데이터 수집 여부 **예**.
2026-12-31부터 콘솔이 이 표와 같다(미리보기 화면으로 수집 여덟·공유 다섯을 맞춰 봄). 12-04에 처음 낸 답은 사용자 ID가 빠지고 그 목적(앱 기능·계정 관리)이 기기 또는 기타 ID에 들어가 있었다 — **고친 뒤에는 5단계 미리보기까지 본다.** 모든 항목 "임시 처리" **아니요**. 계정 만들기 방법: 사용자 이름·비밀번호, OAuth, 기타(게스트=Firebase 익명).
AdMob은 광고를 볼 때가 아니라 앱을 켜고 1.5초 뒤 초기화되므로(src/main.ts) AdMob 몫은 전부 **필수**. 로그인은 "나중에"로 건너뛸 수 있어 계정 쪽은 **선택**.
오류 기록 자체는 공유가 아니지만 같은 유형을 AdMob SDK가 Google로 보내므로 비정상 종료 로그·진단도 공유 **예**로 했다(덜 신고하는 쪽이 위반).

| 데이터 유형 | 수집 | 공유 | 선택/필수 | 목적 | 어디서 |
|---|---|---|---|---|---|
| 개인 정보 → 이메일 주소 | 예 | 아니요 | 선택 | 계정 관리 | Firebase Auth(구글·이메일 로그인) |
| 개인 정보 → 사용자 ID | 예 | 아니요 | 선택 | 앱 기능, 계정 관리 | Firebase uid, 닉네임 |
| 앱 활동 → 기타 사용자 생성 콘텐츠 | 예 | 아니요 | 선택 | 앱 기능 | 클라우드 세이브·리더보드 기록·의견함 글(2026-12-10~, 90일) |
| 앱 활동 → 앱 상호작용 | 예 | 예(Google) | 필수 | 수집: 애널리틱스·광고·사기 방지 / 공유: 광고·사기 방지 | AdMob · 처음 온 사람의 진행 단계(src/funnel.ts → Cloudflare KV, 45일, 계정과 연결 안 함, 2026-12-31~) |
| 기기 또는 기타 ID | 예 | 예(Google) | 필수 | 수집: 광고, 사기 방지, **애널리틱스** / 공유: 광고, 사기 방지 | AdMob 광고 ID · 처음 온 사람을 두 번 세지 않는 무작위 번호(2026-12-31~) |
| 위치 → 대략적인 위치 | 예 | 예(Google) | 필수 | 광고 | AdMob(IP로 추정) |
| 앱 정보 및 성능 → 비정상 종료 로그 | 예 | 예(Google, AdMob 몫) | 필수 | 수집: 앱 기능·애널리틱스 / 공유: 애널리틱스 | 게임 오류 기록(src/error-report.ts → Cloudflare KV, 30일, 계정과 연결 안 함) · AdMob SDK |
| 앱 정보 및 성능 → 진단 | 예 | 예(Google, AdMob 몫) | 필수 | 수집: 앱 기능·애널리틱스 / 공유: 애널리틱스 | 오류 기록의 기기 종류·화면 크기·게임 버전 · AdMob SDK |

새 항목은 3단계(데이터 유형)에서 체크해야 4단계에 나타난다. 위치: 모니터링 및 개선 → 정책 및 프로그램 → 앱 콘텐츠 → 조치됨 → 데이터 보안.

오류 기록은 "사용자와 연결됨"에 **아니요**(계정·IP를 적지 않는다).
의견·버그 보내기(2026-12-10~)는 서버 의견함(functions/_lib/feedback.ts, Cloudflare KV, 90일, 계정·IP 없음)으로 바로 보낸다. 글은 위 "기타 사용자 생성 콘텐츠"(선택·앱 기능), 같이 가는 기기 정보는 "진단"에 이미 들어 있어 콘솔 답은 그대로 둔다. "메일로 보내기"는 이용자 메일 앱으로 보내는 것이라 앱이 수집하는 데이터가 아니다.

AdMob 항목은 구글 공식 안내(“Google Mobile Ads SDK 데이터 공개”)를 콘솔 제출 직전에 한 번 더 대조한다 — SDK 버전마다 조금씩 바뀐다.

### 광고 ID
**예** — 목적: 광고 또는 마케팅, 사기 예방·보안·규정 준수 (데이터 보안의 "기기 또는 기타 ID"와 맞춘다).

### 판매자 상태·서비스 약관
- 판매자 상태: **예**(개발자 계정 신고값 그대로. 광고 수익이 있어 판매자다)
- 서비스 약관: `https://deck-of-dungeon.pages.dev/terms`

### 기타
- 앱 카테고리: **게임 → 카드** (또는 전략)
- 연락처 이메일: `ksh1994kr@gmail.com` · 웹사이트: `https://deck-of-dungeon.pages.dev`
- 정부 앱·금융·건강·뉴스: 모두 **아니요**

---

## 올리기 전에 할 일

1. `src/ads.ts`의 `ADS_TESTING`을 `false`로 — 지금은 구글 테스트 광고. (웹 배포만 하면 앱에도 바로 적용된다.)
   비공개 테스트 동안은 테스트 광고로 두는 편이 안전하다(본인 광고를 누르면 AdMob 계정이 막힐 수 있다).
2. 첫 AAB를 올린 뒤 앱 서명 키의 SHA-1·SHA-256을 Firebase 프로젝트 설정의 안드로이드 앱에 추가한다(2026-12-04 완료, 위치·지문은 android/README.md).
   그래야 스토어에서 받은 앱의 구글 로그인이 된다. 앱은 웹 클라이언트 ID만 쓰고 그 값은 지문을 넣어도 그대로라 다시 빌드할 필요는 없다.
3. 개인 개발자 계정이면 **비공개 테스트에 테스터 12명 이상, 14일 연속** 참여해야 프로덕션 신청이 열린다.
