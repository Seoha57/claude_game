# 덱 오브 던전 — 작업 안내

게임 소개, 명령어, 폴더 구조는 README.md에 있다. 여기는 작업하다 밟기 쉬운 것들만 적는다.

## 환경

- Node 20을 쓴다. 이 머신의 기본 셸은 Node 18이라 `npm run build`가 서비스워커 생성 단계에서 `crypto is not defined`로 죽는다. 명령 전에 `nvm use`(.nvmrc)를 하거나 PATH에 Node 20을 앞세운다.
- CI(.github/workflows/ci.yml)가 빌드, 유닛 테스트, 시뮬 스모크 네 개, e2e를 돌린다. 커밋 전에 최소한 `npm run build`와 `npm test`는 로컬에서 통과시킨다.
- e2e 중 `@slow` 태그는 CI에서 빠진다. 전투를 끝까지 돌려서 40초~6분으로 튀기 때문이다. 그 영역을 건드렸으면 `npm run test:e2e`로 직접 돌린다.

## 밸런스

- 숫자로 판단한다. 바꾸기 전후를 시뮬로 재고, 커밋 메시지에 전후 수치를 적는다.
- 직업끼리 비교는 직업당 2000판 이상(`npm run sim:level -- 2000 <등반>`). 600판에서 좋아 보였다가 2000판에서 뒤집힌 일이 여러 번 있었다.
- 손잡이를 맞춘 시드로 결과를 확인하지 않는다. 시뮬은 시드가 고정이라 같은 시드로 다시 재면 잡음까지 맞춘 숫자가 나온다. 검증은 `npm run sim:level -- 2000 <등반> <시드 시작값>`처럼 다른 시드로, 바꾸기 전 설정과 나란히 잰다.
- 실험 결과는 실패한 것까지 해당 시뮬 파일 머리 주석이나 손잡이 옆 주석에 남긴다(`docs(sim)` 커밋). 같은 실험을 두 번 하지 않으려는 기록이다. 손대기 전에 tools/asc-sim.ts와 src/state.ts의 시작 HP 주석을 먼저 읽는다.
- 플레이어가 이미 가진 카드·유물의 숫자를 바꾸면 src/content/patch-notes.ts에 바뀌기 전 설명을 적는다. 다음에 제목 화면을 열 때 "새 업데이트" 카드에 바뀌기 전 → 지금으로 한 번 뜬다. 말없이 너프·버프하지 않는다. 가능하면 주간 업데이트와 같이 낸다.
- 다른 시뮬의 봇은 카드를 잘 내는 편이다. 처음 온 사람이 어디서 지는지는 `npm run sim:novice -- 2000`(tools/novice-sim.ts, 판단을 일정 확률로 아무렇게나 하는 봇). 직업·실력마다 따로 띄워 동시에 돌린다(`SIM_CLASSES`·`NOVICE`).
- 규칙이 깨지는지는 `npm run sim:fuzz -- 30000 <시드>`(tools/fuzz-combat.ts, 1분 안쪽). 아무 덱·유물로 아무 적과 싸우며 예외·사라진 카드·깨진 로그, 그리고 "받을 피해" 예고와 실제 피해가 다른 곳을 찾는다. 적·카드 효과나 턴 끝 순서를 바꾸면 돌리고, 순서를 바꿨으면 src/combat/preview.ts도 같이 고친다. `MODE=tower|endless|affix`.
- 직업별 손잡이는 src/state.ts에 모여 있다. 시작 HP(`BASE_HP`), 등반 단계별 HP 보정(`ASC_HP_ADJ`), 시작 덱(`starterDeck`), 시작·시그니처 유물(`STARTING_RELICS`, `SIGNATURE_RELICS`).
- 시뮬은 직업을 연달아 돌리므로 런 사이에 남는 전역 상태(도감, 통계, 해금)가 다음 직업 측정을 오염시킬 수 있다. 도감 보상이 에너지를 +1 주는 바람에 실제로 한 번 당했다. 새 전역 상태를 추가하면 시뮬이 그걸 초기화하는지 확인한다.

## 화면과 정의

- 화면에 숫자를 손으로 적지 않는다. HP, 유물 효과, 시작 덱 같은 값은 정의(state.ts, src/content/)에서 읽어 그린다. 손으로 적어둔 캐릭터 선택 화면이 스무 군데 중 열아홉 군데 어긋나 있던 적이 있다.

- 카드 그림(src/ui/art-cards.ts, 직업별 src/ui/card-art/*.ts)은 100×50 가로 장면이고 카드 이름 아래 그림 칸에 들어간다. 설명이 길면 그림 칸이 먼저 줄어 글자는 잘리지 않는다. 카드를 새로 만들면 그림도 넣는다(src/ui/art-cards.test.ts가 빠진 카드를 잡는다). 카드를 그리는 곳은 cardArt(def.id)를 이름 다음에 넣는다. 이름은 `cardName(이름)`(src/ui/card-name.ts)으로 그린다 — 작은 폰에서 테두리를 넘는 긴 영어 낱말을 끊어 준다. 새 카드의 영어 이름에 긴 낱말이 있으면 그 표에 넣는다.
- 캐릭터 그림(src/ui/art-characters.ts)도 같은 규칙이다. 움직임은 캐릭터 선택의 큰 초상화에서만 돈다. 목록에서는 28px로 줄어드니 그 크기에서 실루엣으로 구별되게 그린다.
- 적 아이콘(src/ui/art-enemies.ts)은 64×64 SVG 문자열이다. 움직이는 부분만 `F([프레임0, 프레임1, …])`(art-shapes.ts)로 3~5장 그리면 전투 화면 CSS가 0.3초마다 넘긴다. 프레임 0이 도감·움직임 줄이기에서 보이는 정지 그림이다. 같은 적이 둘 나오면 같은 SVG가 두 번 붙으므로 id·defs·그라디언트는 쓰지 않는다(src/ui/art-enemies.test.ts가 본다). 휴대폰 전투에서는 44px로 줄어드니 그 크기로 보고 고른다.

## 휴대폰 화면

- 플레이어 상당수가 휴대폰(설치형 앱)으로 한다. 600px 이하에서는 style.css의 휴대폰 규칙이 따로 걸리고, 비용 원·로그·버튼 위치가 데스크톱과 다르다.
- 영어가 한국어보다 길어서 휴대폰에서 먼저 깨진다. 영어 "Discard: 0" 하나 때문에 더미 버튼이 네 줄로 쌓여 손패가 화면 밖으로 밀린 적이 있다. 화면 문구나 전투 아래쪽 배치를 바꾸면 두 언어로 본다.
- CI의 e2e/mobile-layout.spec.ts가 iPhone SE 크기(375×667)에서 제목·전투를 본다: 손패가 화면 안인지, 적의 행동 예고가 로그·버튼에 가리지 않는지, 옆으로 스크롤되지 않는지.
- 꼭 눌러야 하는 버튼은 내용 끝에 두지 말고 `actionBar(…)`(src/ui/dom.ts)로 화면 아래에 붙인다(캐릭터 선택의 시작, 승리·패배 화면의 다시, 상점의 골드·나가기). 아래에서 뜨는 알림은 이 줄 위로 비켜, 하나씩 차례로 뜬다(src/ui/achievement-toast.ts). 작은 폰에서 시작 버튼이 805px 자리에 있던 적이 있다.
- 전체 점검은 `npm run check:phones`. 안드로이드(Chromium)·아이폰(WebKit)·갤럭시 Z 폴드(펼침 984×1016·펼침 가로·커버) 기기 흉내로 화면 26개와 붐비는 전투를 두 언어로 찍어 `.phone-check/`에 모아 보기를 만든다. 화면 밖·아래로 밀림·가림·글자 잘림·영어 화면 한글·설명 상자 위치·가로 화면 안내는 기계로 잡아 콘솔에 찍는다. 색·대비·어색한 배치는 모아 보기를 눈으로 본다. 레이아웃을 크게 바꿨으면 돌린다. 기기·언어를 넷씩 동시에 돈다. 고치는 중엔 `-- android tablet --only=combat_field,shop_companion`처럼 장면만 골라 1분 안에 본다. **새 화면 요소를 만들면 `SCREENS`에 장면도 넣는다** — 장면이 없으면 "문제 0"은 안 봤다는 뜻이다(2026-12-24 전장 물체·용병을 장면 없이 내보내 체력 막대가 화면 밖으로 나간 채 나흘 갔다).
- 태블릿·좁은 노트북(601~1024px)은 `npm run check:phones -- tablet ipad`. 기본 실행에는 안 들어간다. 휴대폰 규칙(600px 이하)도 데스크톱 배치도 아닌 사이라 따로 깨진다 — 820px 영어 전투에서 턴 종료가 화면 밖으로 나가 있었다.
- 이 머신은 WebKit 시스템 라이브러리를 못 깐다(sudo 없음). `check:phones`가 알아서 podman으로 Playwright 공식 이미지(2.9GB) 안에서 돌리고, 끝나면 이미지를 지운다(남기려면 `-- --keep-image`). 결과 폴더의 7일 넘은 파일은 다음 실행 때 지운다. 처음 한 번 `npx playwright install chromium webkit`.
- 화면으로 끝까지 해 보는 자동 플레이는 `npm run check:playthrough`(tools/ui-playthrough.mjs). 휴대폰 크기 브라우저에서 봇이 화면을 탭해 열두 직업을 진엔딩까지 돌리고 멈춤·누를 것 없음·페이지 오류를 잡는다. `-- --random --seed N`은 화면마다 아무거나 눌러 상점 구매·대장간·물약·리롤·일반 엔딩까지 거친다. `--lang en`. `--alt`는 두 번째 시작을 골라 돌리고, 정말 그 덱·유물인지와 깬 뒤 업적이 열렸는지까지 본다(지역은 직업마다 번갈아). `--endless`는 3챕터 갈림길(열쇠가 없으면 승리 화면)에서 무한 던전으로 들어가 웨이브 21까지(보상·단련 고르기·휴식·보스 웨이브) 간다. 직업당 5분쯤, 네 개씩 동시에. `--tower`는 저장 칸 셋을 미리 채운 채 런을 깨고 덱을 덮어써 저장한 뒤 제목 → 시련의 탑 2단계까지(15층·층 규칙·보스 층, 성장 보상 고르기 포함) 간다. 봇은 dev 서버를 쓰므로 돌리는 동안 src를 고치면 새로 고침되어 제목 화면으로 튕긴다. 빌드·휴대폰 점검·테스트를 같이 돌려도 가끔 엉뚱한 실패가 난다(2026-12-02·12-09, 덮어쓰기 확인이 열한 직업 중 둘씩 실패하다 혼자 돌리니 모두 통과 — 혼자 돌린 세 번은 한 번도 안 났다) — 봇은 혼자 돌린다. 덮어쓰기 확인이 틀리면 봇이 저장 칸에 쓴 기록(누가 썼나·페이지 로드)을 `[칸 기록]`으로 같이 찍으니, 다시 나면 그걸로 원인을 본다. 화면 흐름(버튼·화면 전환)을 크게 바꿨으면 돌린다.
- 처음 온 사람으로 보는 점검은 `npm run check:newcomer`(tools/newcomer-play.mjs, `-- --at <시각>`). 저장소를 비우고 안내를 켠 채, HP도 안 올리고 계정 화면부터 첫 패배·직업 해금·둘째 판까지 앱 한국어·앱 영어·웹 셋을 돌린다(2분 반쯤). 다른 자동 점검은 안내를 끄고 전부 열어 둬서 새 사람이 보는 화면을 못 본다. 첫 화면·안내·해금을 건드렸으면 돌리고 `.newcomer/`의 그림을 눈으로 본다. 예고한 보스가 실제로 나오는지도 본다.
- 기기 흉내도 실제 폰은 아니다. 아이폰 노치, 홈 화면 앱으로 띄운 모습은 실제 폰으로 본다.

## 플레이 스토어

- 등록 자료와 콘솔 답 초안은 play-store/README.md. 직업·카드를 추가하면 `npm run store:art`로 스크린샷·대표 그래픽·개발자 페이지 헤더를 다시 만들고(직업 목록·숫자는 정의에서 읽는다), 설명 글의 숫자는 손으로 고친다. 그림은 그날 나와 있는 것만 그리므로 출시일 내용으로 미리 만들려면 `-- --at 2026-12-25T09:00:00+09:00`처럼 날짜를 준다.
- 앱 아이콘·시작 화면은 `node tools/app-icons.mjs`. 앱 빌드·서명·출시 전 할 일은 android/README.md.

## 계정

- 로그인은 Firebase Auth(게스트=익명·구글·이메일, src/sync/firebase.ts), 화면은 src/ui/account-ui.ts, 얇은 층은 src/account.ts. 닉네임·리더보드는 Cloudflare 함수가 Firebase 토큰을 직접 검증한다(functions/_lib/auth.ts, profile.ts). 콘솔 설정은 SYNC_SETUP.md "계정 로그인". 닉네임을 정하기 전에는 계정 화면에서 못 나가지만, 저장이 안 될 때(서버 쓰기 한도·끊긴 연결)는 "나중에 정하고 계속하기"가 나온다 — 처음 온 사람이 갇히지 않게.
- 테스트에서 진짜 Firebase에 로그인하지 않는다(운영 프로젝트에 계정이 생긴다). 단위 테스트는 firebase 모듈을 가짜로 바꾼다(src/ui/account-ui.test.ts).
- 처음 실행이면 계정 화면이 먼저 뜬다. e2e는 e2e/storage-state.json, 봇·휴대폰 점검은 init 스크립트에서 `dod_account_seen`을 세워 건너뛴다. 새 자동 점검을 만들면 같이 세운다.
- 리더보드 서버(KV)는 판 전체를 읽고 다시 써서 거의 동시에 올리면 한 명이 빠질 수 있다. 올린 최고 기록을 기기에 적어 두고 리더보드를 열 때 없으면 다시 올린다(src/lb-mine.ts). 서버가 붐비거나 연결이 끊겨 아예 못 올린 기록도 기기에 두었다가(`dod_lb_pending`) 리더보드를 열 때 올린다.
- 별점 부탁(src/rate-app.ts)은 앱에서 정식 출시 뒤 처음 던전을 깬 다음 제목 화면에 한 번. 보상을 걸거나 "재미있었나요?"로 거르지 않는다(구글 정책).
- 아직 한 번도 못 깬 사람(`isBeginner`)에게는 캐릭터 선택이 추천 직업(`RECOMMENDED_CLASS`, 지금은 성직자)을 맨 앞에 골라 두고 "추천"을 붙인다. 휴대폰 목록은 한 번에 둘 반만 보이므로 순서까지 바꿔야 보인다. 시작 HP를 바꾸면 `sim:novice`로 다시 재서 정한다.
- 같은 사람에게 패배 화면은 한 줄 조언을 띄운다(src/lose-tips.ts, 남은 물약·진 곳·덱 장수로 하나). 모닥불 자리·물약 규칙을 바꾸면 그 문장도 맞는지 본다.
- 던전을 처음 깰 때까지 제목 화면에 "첫 모험 과제" 일곱(src/first-quests.ts). 넷이면 칭호, 모두면 카드 프레임 "길잡이" — 전투가 쉬워지는 보상은 주지 않는다. 도감과 지금 런을 읽어 `setScreen`에서 판정하고(물약만 전투 화면이 `markQuest`로 적는다) `dod_first_quests`에 남긴다. 시뮬은 `setScreen`을 안 거쳐 영향이 없다.
- 패배 화면의 "다음 목표"(src/next-goals.ts)는 다음 직업·첫 모험 과제(깬 뒤에는 다음 등반)·가까운 카드 프레임 중 셋까지. 직업 해금 판 수나 프레임 조건을 바꾸면 저절로 따라온다. 화면은 check:phones의 `lose_tip`·`title_first`.
- 패배 화면의 "○○ 행동 보기"는 도감의 적 상세 창(`openEnemyDetail`)을 연다. 못 잡은 적이라도 나를 쓰러뜨렸으면 열린다. 새로 띄우는 창은 뒤로 가기(src/ui/back-nav.ts의 1번 목록)에도 넣는다 — 빠져 있어서 앱에서 창을 연 채 뒤로 가면 창만 남고 뒤 화면이 나갔다.
- 처음엔 직업 셋만 열려 있다(src/class-unlocks.ts, 런을 끝낼수록 하나씩). 자동 점검(e2e·봇·휴대폰 점검·스토어 그림)은 `dod_all_classes`와 `dod_all_content`를 세워 열두 직업·모든 모드·A10까지 쓴다. 새 자동 점검도 같이 세운다.

## 서버 저장 한도 (무료 요금제 기준)

- Cloudflare KV는 하루 쓰기 1000번. 닉네임 정하기 2번, 리더보드 1번(기록이 나아졌을 때만), 오늘의 순위 1번(하루 한 판), 의견 1번, 오류 1번, 처음 온 사람 집계(기기마다 다섯 번까지)를 같이 쓴다. 오류 200·의견 100·집계 300쯤(새 기기 하루 60대)까지만 받으므로 최악에도 400번이 닉네임·리더보드 몫 — 새 닉네임 하루 130명쯤. 그보다 늘면 유료 요금제(월 5달러)나 D1로 옮길 때다. KV에 쓰는 것을 새로 넣으면 이 계산을 다시 한다.
- 기기에 남기는 기록을 새로 만들면 src/sync/sync.ts `SYNC_KEYS`에 넣고 `mergeKey`에 합치는 법도 적는다. 안 적으면 클라우드 쪽이 늘 이겨서, 끊긴 채 한 기록이 사라진다(2026-12-30 시련의 탑 덱·단계가 그랬다).
- 로그인한 사람의 클라우드 저장은 KV가 아니라 Firebase(Firestore, 하루 쓰기 2만·읽기 5만). 올리기는 1분에 한 번으로 묶는다(src/sync/sync.ts `PUSH_GAP_MS`): 첫 패배까지 한 판에 30~37번 → 9~11번. 새 판 시작·판 끝·화면 내림은 바로 올린다 — 늦으면 끝난 판이 다른 기기에서 되살아난다.

## 광고 (앱에서만)

- 보상형만 쓴다(src/ads.ts). 자리는 넷: 무한·탑에서 다시 버티기(`endless.revived`), 일반 던전에서 다시 버티기(`run.revived`, combat-ui.ts `canRevive`), 골드가 모자랄 때 보상 리롤(reward-ui.ts), 상점 카드 새로 뽑기(shop-ui.ts `adRerollRow`). 뒤의 부활·상점은 오늘의 도전·챌린지에서 뺀다.
- 광고는 앱을 켤 때와 전투가 시작될 때 미리 받아 둔다(`warmAds`). 받아 봤더니 없으면 `adsAvailable()`이 false가 되어 버튼이 사라지고, 1분이 지난 뒤의 전투에서 다시 받아 본다 — 앱인데 광고 버튼이 안 보이면 이 때문이다.
- 자리를 늘리거나 바꾸면 public/privacy.html(한·영)과 play-store/README.md 설명 글의 광고 문장도 고친다. 시뮬은 `AD_REVIVE=1`·`AD_SHOP=1`(tools/level-sim.ts), 기본은 끔. 화면은 check:phones의 `combat_revive`·`shop_ad`가 앱인 척하고 찍는다.

## 웹에서 앱으로

- 안드로이드 브라우저의 제목 화면과 도전 링크로 들어온 캐릭터 선택에 "플레이 스토어에서 앱 받기"(src/ui/store-link.ts). 앱 안·홈 화면에 설치한 웹·아이폰·PC와 유럽 시간대(스토어 출시 국가에서 뺐다)에서는 숨긴다. 이 버튼이 보이는 곳에서는 "홈 화면에 추가" 안내(src/ui/pwa-install.ts)를 띄우지 않는다. 유럽에 출시하면 `inEurope`를 뺀다.

- 도전 링크는 앱 1.0.4부터 앱으로 열린다: 등록은 AndroidManifest.xml(첫 화면 주소 '/'만), 사이트가 앱을 인정하는 파일은 public/.well-known/assetlinks.json(android/README.md 지문 표와 같아야 한다 — 유닛 테스트가 본다), 받는 코드는 src/app-link.ts. 메신저 안의 브라우저는 링크를 앱으로 넘기지 않는 일이 많아, 링크로 들어온 캐릭터 선택에는 "앱에서 열기"(intent 주소, 앱이 없으면 스토어)를 띄운다.

## 의견·오류 기록

- 제목 메뉴·설정의 "의견·버그 보내기"(src/ui/feedback.ts)는 글과 버전·기기·화면·런·최근 오류를 /api/feedback으로 바로 보내고 "전달되었습니다" 창을 띄운다(functions/_lib/feedback.ts, KV 글마다 키 `feedback:YYYY-MM-DD:…`, 90일, 계정·IP 없음, 서버 하루 100건). 읽기는 관리자 계정으로 계정 화면 → "의견함". 개발 서버에서 온 글도 DEV 표시로 받고, localhost·자동 점검에서는 보내지 않고 창만 띄운다. 답장을 원하는 사람용으로 "메일로 보내기"(ksh1994kr@gmail.com)·"내용 복사"가 아래에 남아 있다.
- 잡히지 않은 오류는 src/error-report.ts가 /api/errors로 보내 날짜별로 묶어 둔다(functions/_lib/errors.ts, KV `errors:YYYY-MM-DD`, 30일). 계정·IP는 적지 않는다. 같은 오류는 기기마다 하루 한 번·하루 다섯 개, 서버는 하루 200건·같은 오류 50건까지. 모아 보기는 관리자 계정으로 계정 화면 → "오류 기록".
- localhost·개발 서버·자동 점검(`navigator.webdriver`)에서는 보내지 않는다. 오류 기록에 새 칸을 넣으면 개인정보처리방침(public/privacy.html)과 play-store/README.md 데이터 보안 답도 고친다.

- 처음 온 사람이 어디까지 갔는지는 src/funnel.ts가 센다(functions/_lib/funnel.ts, KV 기기마다 키 `funnel:<처음 켠 날>:<무작위>`, 45일, 계정·IP 없음). 이 기능이 생긴 뒤 처음 켠 기기만이고 화면을 내릴 때 보낸다. 보기는 관리자 계정으로 계정 화면 → "처음 온 사람". 단계(`FUNNEL_STEPS`)는 비트 자리라 끝에만 더하고 서버 `STEP_COUNT`도 같이 올린다. 처음 온 사람 가리기는 `PLAYED_KEYS`를 보므로 main.ts에서 `initFunnel()`보다 먼저 그 키를 적으면 아무도 안 세어진다.

## 오늘의 순위

- 오늘의 도전 결과를 올리는 판(functions/_lib/daily-board.ts, KV `leaderboard:daily:YYYY-MM-DD`, UTC 날짜라 오전 9시에 바뀐다). 오늘·어제 것만 받고 마지막으로 쓴 지 나흘 뒤 지워진다. 멀리 간 쪽 → 남은 HP → 먼저 낸 쪽 순서. 하루 한 판이라 먼저 낸 기록이 남고, 깬 판에서 진엔딩까지 이어 간 때만 바뀐다.
- 화면은 src/ui/daily-rank-ui.ts(오늘의 도전 화면·결과 화면·리더보드 탭), 등록 칸은 셋이 같이 쓰는 src/ui/lb-submit.ts. 닉네임 바꾸기·계정 삭제는 `allBoardKeys(now)`로 이 판들까지 훑는다 — 판을 더하면 거기에도 넣는다.

## 주간 업데이트

- 출시는 직업 셋(검사·격투가·성직자)·등반 A0~A5이고 매주 하나씩 연다. 일정은 src/release.ts의 `RELEASES`, 출시 시각은 `LAUNCH_AT`(비우면 `PRELAUNCH_STAGE` 단계 — 2026-12-11 비공개 테스트 중에 2주차를 미리 열어 1). 출시 전이라도 `PRELAUNCH_OPENS`에 단계와 날짜를 적으면 그날 열리고 캐릭터 선택에 "12월 18일 추가"처럼 날짜가 붙는다(3주차 2026-12-18·4주차 12-25·5주차 12-31·6주차 2027-01-07·7주차 01-14·8주차 01-21·9주차 01-28·10주차 02-04·11주차 02-11·12주차 02-18·13주차 02-25·14주차 03-04·15주차 03-11·16주차 03-18, 모두 0시 KST. 만들어 둔 것은 16주차까지다). 다음 주차도 이어서 열려면 여기에 한 줄 더한다. 날짜가 되면 웹·앱 모두 저절로 열린다 — 배포할 필요 없다.
- 정식 출시(플레이 스토어 프로덕션)는 2026-12-31 0시 KST, 5주차와 같은 날. 그 시각에 리더보드가 새 판(KV v3, 테스트 판 v2는 남김 — functions/_lib/leaderboard.ts `LB_LAUNCH_AT`)으로, 광고가 테스트에서 실제로(src/ads.ts `ADS_LIVE_AT`) 저절로 바뀐다. 날짜를 옮기면 5주차 줄·`OFFICIAL_LAUNCH_AT`(src/release.ts, 광고·별점 부탁이 읽는다)·`LB_LAUNCH_AT`를 같이 고친다.
- 모두 같은 단계다(테스터 예외 없음). 안 나온 직업은 캐릭터 선택에 실루엣·"???"·"다음 업데이트에 추가", 등반은 "A6~", 모드는 물음표 버튼. 나온 뒤에도 원래 해금 조건(런 N번, A3 클리어)은 그대로 걸린다.
- 오늘의 도전은 그날 나와 있던 직업만 고른다(`scheduledClasses`, 덮어쓰기 무시 — 모두에게 같아야 한다).
- 단위 테스트는 test-setup.ts가 `setReleaseOverride('all')`로 전부 연다. 일정·잠긴 화면은 src/release.test.ts가 본다.
- 주차가 넘어가면 제목 화면에 "새 업데이트" 카드(지난번에 본 단계 `dod_seen_stage` 뒤로 열린 직업·모드·등반)를 한 번 띄우고, 새로 나와 열렸는데 안 해 본 직업에 NEW를 붙인다. 처음 켠 사람·전부 연 상태(개발 서버·자동 점검)에는 띄우지 않는다.
- 주차 넘김을 실제 화면으로 보려면 `npm run check:release`(`-- --lang en`). 가짜 출시 시각을 localhost에서만 읽는 `dod_launch_at`에 넣고 브라우저 시계를 주차마다 옮겨, 고인물·복귀·새 플레이어와 주차 경계 1분 전을 본다. 기대값은 RELEASES에서 읽는다. 일정(`RELEASES`)이나 잠긴 화면을 바꾸면 돌린다.
- 개발 서버: `git push origin main:dev`로 dev 가지를 올리면 Cloudflare Pages가 https://dev.deck-of-dungeon.pages.dev 에 미리보기로 띄운다. 코드는 운영과 같고, 주소(`*.deck-of-dungeon.pages.dev`)를 보고 전부 열고(`isDevChannel`) 왼쪽 아래에 DEV를 붙인다. 리더보드에는 안 올라간다(화면은 안내만, 서버 submit은 403). 계정은 운영 Firebase를 같이 쓰지만 클라우드 저장은 하지 않는다(올리지도 받지도 않음 — 운영 계정에 개발 서버 기록이 섞이지 않게, src/sync/sync.ts). 첫 계정 화면도 건너뛴다. 구글 로그인을 쓰려면 Firebase 콘솔 → Authentication → 승인된 도메인에 이 주소를 넣는다.

## 계절 장식

- 기간 한정 장식은 src/season.ts의 `SEASONS`(한국 시간 날짜 범위)로 저절로 켜지고 꺼진다. 지금은 겨울 축제(12/22~1/1): 제목 화면 눈·배지, 보물 고블린 산타 모자(src/ui/season-ui.ts `enemySvg` — 적 그림은 ENEMY_SVG 대신 이걸로 그린다), 런마다 첫 이벤트 칸에 선물 상자 이벤트(`winter_gift`).
- 날짜에 따라 이벤트 뽑기가 바뀌므로 테스트(test-setup.ts)와 시뮬(tools/shim.ts)은 기본으로 끈다. 시뮬은 `SEASON=winter`로 켜서 잰다. 기간이 아닐 때 화면으로 보려면 localhost·개발 서버에서 localStorage `dod_season`에 `winter`(끄려면 `off`).

## 인장·챕터 기류·상점 변종

- 카드 인장(src/content/seals.ts)은 `CardInstance.seal`에 적히고 `getEffectiveDef`가 정의에 덧씌운다 — 전투·설명·시뮬이 따로 몰라도 된다. 카드를 그리는 곳은 `sealBits(card)`(src/ui/seal-ui.ts)를 `shinyBits` 옆에 넣는다.
- 챕터 기류(src/run/currents.ts)는 일반 런 챕터 1~3에만, 상점 변종은 `shopVariant`(src/run/rules.ts). 둘 다 런마다 숫자를 바꾸므로 test-setup.ts가 끄고 src/variety.test.ts가 켜서 본다. 시뮬은 켠 채로 잰다.
- 시뮬 손잡이 `CURRENTS=off`·`CUR_ONLY=<id>`·`SHOP_VARIANT=off`·`SHOP_ONLY=<변종>`·`SEAL=off`·`NEW_EVENTS=off`(tools/level-sim.ts). 넷 다 끄면 그 전과 같은 런이다. `CUR_ONLY`·`SHOP_ONLY`는 모든 챕터·모든 상점을 그것으로 만드는 극단 측정이라 실제 영향은 그 몇 분의 일이다.


## 전장 물체·동행 용병·카드 숙련

- 전장 물체(src/content/field-objects.ts)는 적 목록 끝에 붙는 `object: true` 적이다(화약통·치유의 샘·치유 토템·전투 깃발). 남아 있어도 이기므로 승리 판정은 `every(hp<=0)` 대신 `foesDown()`(src/combat/foes.ts)을 쓴다. 쓰러질 때 효과는 적 정의의 `onDeath`(effects.ts `maybeTriggerPhase`가 한 번 부른다). 엘리트 접사·강한 엘리트는 물체에 안 붙는다.
- 동행 용병(src/content/companions.ts)은 `run.companion = { id, left }`. 전투를 이길 때마다 `applyVictoryRewards`가 하나 줄인다. 얻는 곳은 이벤트 `mercenary_camp`(효과 `hire`)와 보통 상점의 용병 칸. 용병 피해는 공격이 아니고 물체를 노리지 않는다.
- 카드 숙련(src/content/mastery.ts)은 `CardInstance.plays`를 세고(덱 카드만, 기본 카드 제외), 다 차면 `getEffectiveDef`가 인장 다음에 덧씌운다. 카드 모서리 ★는 `sealBits`가 같이 그린다(덱 보기는 `{ progress: true }`로 ☆n/8).
- 셋 다 test-setup.ts가 끄고 src/field-companion-mastery.test.ts가 켜서 본다. 시뮬 손잡이 `FIELD=off`·`FIELD_ONLY=<id>`·`COMPANION=off`·`COMPANION_ONLY=<id>`·`MASTERY=off`(tools/level-sim.ts). 셋 다 끄면 그 전과 같은 런이다.
## 두 번째 시작·2챕터 갈림길·4챕터

- 직업마다 두 번째 시작 덱·유물(src/content/alt-starts.ts). 그 직업으로 던전을 한 번 깨면 캐릭터 선택에 열린다. `run.start = 'alt'`이고 시작 HP 차이는 등반 구간(A0·A5·A10)마다 `hp`에 적는다. 유물 숫자는 `ALT_TUNING` 하나를 설명과 전투가 같이 읽는다. 시작 HP·시작 덱(state.ts)을 바꾸면 두 번째 시작도 같이 잰다(`ALT_START=1`).
- 2챕터 갈림길(src/run/regions.ts)은 1챕터 클리어 화면에서 고르고 `run.region`에 남는다. 조우 표는 enemies.ts `REGION_ENCOUNTERS`. 지역이 없으면(출시 전·오늘의 도전·챌린지·예전 저장) 나누기 전 `CH2_*` 표를 쓰므로 **2챕터 적을 더하면 두 표에 다 넣는다**(src/regions.test.ts가 빠진 적을 잡는다). 무한 던전·탑도 `CH2_*`를 쓴다.
- 이벤트에 `region`·`chapter`를 적으면 그곳에서만 나온다(rules.ts `localEventFor`, 이벤트 칸의 절반). 새 적 열둘은 src/content/enemies-deep.ts, 그림은 src/ui/enemy-art/deep.ts.
- 두 번째 시작은 14주차(2027-03-04), 갈림길은 15주차(03-11), 4챕터 새 적·이벤트는 16주차(03-18)에 열린다. 진엔딩 보스 넷의 숫자는 enemies.ts `TRUE_BOSS_TUNING`에 모여 있고 맞춘 기록도 그 위에 있다. 보스 둘의 가시는 일부러 뺐다 — 가시 1만 있어도 여러 번 때리는 직업만 진다.
- `run.region`은 3챕터부터도 남는다(어느 길로 깼는지 업적이 본다). 지금 있는 지역이 필요하면 `activeRegion(run)`을 쓴다.
- 여기에 걸린 업적·카드 프레임·칭호는 src/replay-goals.test.ts가 본다. 기록은 업적 저장의 `perAltClear`·`regionClear`, 진엔딩 보스 넷은 도감의 처치 수로 센다. 진엔딩 보스를 더하면 achievements.ts `TRUE_BOSSES`에도 넣는다. 업적 저장에 칸을 더하면 src/sync/sync.ts `mergeAchievements`에도 더한다 — 빠지면 다른 기기와 합칠 때 사라진다.
- 시뮬 손잡이 `ALT_START=1`·`REGION=off|foundry|archive`(기본은 시드마다 번갈아)·`CH4=1`(진엔딩 챕터까지 — 이때 승률은 진엔딩까지 깬 비율)(tools/level-sim.ts). 셋 다 안 쓴 숫자를 예전 기록과 견주려면 `REGION=off`.

## 번역

- 한국어 문자열이 원본이자 키다. `t()`, `tName()`은 한국어 문장을 그대로 키로 영어 표(src/i18n.ts, src/i18n-events.ts)를 찾는다. 키가 없으면 에러 없이 한국어를 그대로 보여준다.
- 그래서 한국어 문구를 고치면 영어 표의 키도 같이 고쳐야 한다. 안 그러면 영어 모드에서 그 줄만 한국어로 나온다.
- 처음 켠 사람은 폰 언어를 따라간다(`detectLang`, src/i18n.ts — 폰 언어 목록에 한국어가 없으면 영어). 이미 하던 사람은 언어를 고른 적이 없어도 한국어 그대로. 첫 화면(계정)에 언어 버튼이 있다. 단위 테스트는 src/test-lang.ts, e2e는 playwright.config.ts `locale`이 한국어 폰으로 맞춘다 — 브라우저를 새로 띄우는 점검은 `dod_lang`을 세우거나 locale을 준다.
- 카드·유물 설명은 `tDesc()`가 문장 단위로 숫자를 `{n}`으로 바꿔 src/i18n-desc.ts에서 찾는다. 숫자만 바꾸는 건 번역을 안 건드려도 되고, 문장 모양을 바꾸면 조각을 새로 넣어야 한다.
- 함수 밖(모듈 맨 위 상수)에서 `t()`를 부르면 앱을 켠 순간의 언어로 굳어, 게임 중 설정에서 언어를 바꿔도 안 바뀐다. 정의 객체의 글자는 `get name() { return t('…'); }`처럼 읽을 때 번역한다. src/i18n.test.ts가 모듈을 한국어로 다 불러온 뒤 영어로 바꿔 보므로 이걸 어기면 실패한다.
- 플레이버·보스 대사·챕터 서문의 영어는 src/content/lore-en.ts에 있다.
- 번역 표가 다 차 있어도 화면이 원본 정의를 바로 그리면 한국어가 나온다. 보상·상점·도감·전투가 실제로 그랬다. 화면에서는 `CARD_DEFS[id]`, `RELIC_DEFS[id]`, `ENEMY_DEFS[id].name`, `SYNERGY_SETS`를 직접 그리지 않고 `cardDef()`, `relicDef()`, `enemyName()`, `getActiveSynergies()`/`localizeSynergy()`로 읽는다.
- 적 행동 예고 문구는 `tIntent()`가 낱말 표(src/i18n-desc.ts 아래쪽)로 옮긴다. 새 상태 이름이나 수식어를 예고에 쓰면 그 표에 낱말을 넣는다.
- 전투 로그는 줄을 만드는 함수로 넘긴다: `state.log.push(logLine(() => …))`, 효과 쪽은 `log(() => …)`. 두 언어로 한 번씩 불러 둬서 전투 중 언어를 바꿔도 지난 줄이 따라온다(src/combat/log.ts). 그래서 함수 안에서 이름을 직접 읽는다 — 미리 `const name = enemyName(…)`로 만들어 넣으면 그 줄은 한 언어로 굳는다.
- 로그에서 "대상에게 N 데미지"처럼 조사가 붙는 곳은 `tTarget(이름)`을 쓴다. `t('에게')`를 이름 뒤에 붙이면 영어에서 "Jaw Wormto"가 된다.
- src/i18n.test.ts가 영어 모드로 모든 화면과 전투를 그려 한글이 남으면 실패한다. 화면이나 적을 새로 추가하면 이 테스트가 덮는지 확인하고, 새 화면이면 그 파일의 `SCREENS` 목록에 넣는다.

## 커밋

- 한국어로, `종류(범위): 요약` 형식. 자주 쓰는 종류는 `balance`, `docs(sim)`, `feat(...)`, `fix(...)`, `chore`.
- 본문에는 무엇을 바꿨는지보다 왜 바꿨는지와 측정값을 쓴다.
