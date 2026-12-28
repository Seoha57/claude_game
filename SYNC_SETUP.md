# 동기화 (Cloud Sync) 설정 가이드

이 문서는 Cloudflare Pages에서 KV 네임스페이스를 생성하고 프로젝트에 바인딩하는 1회성 설정을 안내합니다. 한 번만 하면 됩니다.

## 1. Cloudflare 대시보드에서 KV 네임스페이스 만들기

1. https://dash.cloudflare.com → 왼쪽 사이드바 **"Workers & Pages"** 클릭
2. 상단 탭에서 **"KV"** 선택
3. **"Create namespace"** 버튼 클릭
4. 이름: `dungeoncard-sync` (아무 이름이어도 됨, 기억만 하기)
5. **"Add"** 클릭

생성된 KV 네임스페이스가 목록에 나타납니다.

## 2. Pages 프로젝트에 KV 바인딩 추가

1. 왼쪽 사이드바 **"Workers & Pages"** → 상단 **"Overview"** 탭
2. 프로젝트 목록에서 **"dungeoncard"** (또는 본인 프로젝트명) 클릭
3. 상단 탭 **"Settings"** 클릭
4. 왼쪽 메뉴 **"Bindings"** 선택 (구버전이면 "Functions" → "KV namespace bindings")
5. **"Add binding"** → **"KV namespace"** 선택
6. 설정:
   - **Variable name**: `SYNC_KV` ← **이 이름 정확히 일치해야 함**
   - **KV namespace**: 방금 만든 `dungeoncard-sync` 선택
7. **"Save"**

> ⚠️ 변수명은 반드시 `SYNC_KV` (대문자, 언더스코어). 다른 이름이면 Functions가 KV를 못 찾아 500 에러 납니다.

## 3. Production / Preview 둘 다 바인딩

5번 단계에서 Production만 적용됩니다. Preview 환경에서도 동기화 테스트하려면:

1. 같은 화면에서 **Preview 환경** 탭으로 전환
2. 같은 KV 네임스페이스를 같은 `SYNC_KV` 이름으로 바인딩

대부분은 Production만 있어도 OK.

## 4. 재배포 트리거

KV 바인딩 변경은 다음 배포부터 적용됩니다. 새 커밋을 푸시하거나 대시보드에서 **"Retry deployment"** 누르세요.

## 5. 동작 확인

1. 배포 후 dungeoncard.pages.dev 접속
2. 타이틀 화면 → ☁️ 동기화 클릭
3. **"새 동기화 시작"** → `DNC-XXXXXX` 코드가 표시되면 성공
4. 다른 기기/시크릿 창에서 같은 페이지 → 동기화 → **"코드 입력해서 연결"** → 코드 입력
5. 양쪽이 합쳐진 상태가 됩니다

## 무료 한도

Cloudflare KV 무료 티어:
- **읽기**: 100,000/일
- **쓰기**: 1,000/일
- **저장**: 1GB

닉네임·리더보드·의견·오류 기록이 이 한도를 같이 씁니다. 로그인한 계정의 클라우드 저장은 Firebase(무료 하루 쓰기 2만·읽기 5만)에 들어갑니다. 계산은 CLAUDE.md "서버 저장 한도".

## 데이터가 저장되는 곳

- 키 `code:DNC-XXXXXX` → 페어링 정보 (15분 후 자동 만료, 연결에 한 번 쓰면 바로 삭제)
- 키 `secret:<userId>` → 인증 토큰
- 키 `user:<userId>` → 도전과제·도감·통계·세이브·설정 JSON

## 동기화 끄기 / 데이터 삭제

- 앱 안에서 "동기화 끄기" → 현재 기기에서만 비활성화. 클라우드 데이터는 남음.
- 완전 삭제는 Cloudflare 대시보드 → KV → 해당 키 수동 삭제.

## 구글 로그인 세이브 (Firebase)

코드 동기화와 별개로, 구글 로그인 세이브는 Firebase Firestore의 `saves/{uid}` 문서에 저장된다. 누가 어떤 문서를 읽고 쓸 수 있는지는 Firestore 규칙이 정하고, 그 규칙은 저장소의 [firestore.rules](firestore.rules)에 있다.

규칙은 배포에 자동으로 실리지 않는다. 처음 한 번, 그리고 이 파일을 바꿀 때마다 콘솔에 직접 적용한다.

1. [Firebase 콘솔](https://console.firebase.google.com) → `deck-of-dungeon` 프로젝트 → Firestore Database → **규칙** 탭
2. 지금 적힌 규칙을 `firestore.rules`와 비교한다. 아래처럼 로그인만 확인하는 규칙이면 로그인한 누구나 남의 세이브를 읽고 덮어쓸 수 있다.
   ```
   allow read, write: if request.auth != null;
   ```
3. `firestore.rules` 내용을 붙여 넣고 **게시**한다.
4. 규칙 탭의 **규칙 플레이그라운드**에서 확인한다.
   - 위치 `saves/abc`, 인증됨, uid `abc` → get 허용
   - 위치 `saves/abc`, 인증됨, uid `xyz` → get 거부
   - 위치 `saves/abc`, 인증 안 됨 → get 거부

## 트러블슈팅

**"500 Internal Server Error"**: KV 바인딩이 안 되어 있음. 위 2번 단계 확인.

**"code not found or expired"**: 코드가 15분 지나 만료됐거나 이미 한 번 쓰였다. 새 코드를 만든다 (연결된 기기에서는 "다른 기기 추가").

**연결됐는데 데이터가 안 합쳐짐**: 페어링 후 "지금 받기 (Pull)"를 한 번 더 눌러보세요.

## 계정 로그인 (게스트·구글·이메일, 2026-12-02)

로그인은 위의 Firebase 프로젝트(`deck-of-dungeon`)의 Authentication을 쓴다. 구글은 이미 켜져 있고, **게스트와 이메일은 콘솔에서 직접 켜야 한다** — 안 켜면 그 버튼을 눌렀을 때 "이 로그인 방식은 아직 열려 있지 않습니다"가 뜬다.

1. [Firebase 콘솔](https://console.firebase.google.com) → `deck-of-dungeon` → **Authentication** → **Sign-in method** 탭
2. **익명(Anonymous)** → 사용 설정 → 저장 (게스트 로그인)
3. **이메일/비밀번호(Email/Password)** → 사용 설정 → 저장 (이메일 링크 로그인은 끈 채로 둔다)
4. **Settings → 승인된 도메인**에 `deck-of-dungeon.pages.dev`가 있는지 확인 (구글 로그인 때 이미 넣었다면 그대로)
5. (선택) **Templates → 비밀번호 재설정** 메일의 언어를 한국어로
6. **Settings → 비밀번호 정책**: 시행 모드 **필수 시행**, 최소 길이 **8**, 문자 종류 요구는 끔, **로그인 시 강제 업그레이드는 끔**(2026-12-03에 켰다). 강제 업그레이드를 켜면 정책 전에 만든 6~7자 계정이 로그인하지 못한다. 게임 화면의 최소 길이는 `src/ui/account-ui.ts`의 `PASSWORD_MIN` — 둘을 같이 바꾼다.

게스트 세이브도 `saves/{uid}`에 저장된다. 게스트를 구글·이메일 계정에 이으면 uid가 그대로라 세이브·닉네임·리더보드 기록이 따라간다. Firestore 규칙(`firestore.rules`)은 바꿀 필요 없다.

닉네임 예약어·욕설 목록은 `functions/_lib/nickname-words.ts`(이름 어디에 들어 있어도 막는다). 닉네임 칸은 적는 동안 `POST /api/profile/check`로 미리 묻는다.

닉네임과 리더보드는 Cloudflare KV(`SYNC_KV`)에 있고, 서버(`functions/_lib/auth.ts`)가 Firebase 로그인 토큰을 Google 공개키로 직접 검증한다.

| 키 | 내용 |
|---|---|
| `profile:<uid>` | `{ nickname, createdAt }` — 계정마다 한 번, 고정 |
| `nick:<소문자 닉네임>` | 그 닉네임을 가진 uid (중복 막기). `!blocked`면 운영자가 막은 이름 |
| `leaderboard:v2:endless`, `leaderboard:v2:tower` | 계정 리더보드 (계정마다 최고 기록 하나) |
| `leaderboard:top`, `leaderboard:tower` | 예전 자유 닉네임 판. 화면에는 안 나오고 보관만 한다 |

닉네임을 바꿔 줘야 할 일이 생기면(욕설 등) KV에서 `profile:<uid>`와 `nick:<예전>`을 지우면 그 계정이 다음에 새로 정한다.

### 닉네임 관리 (2026-12-03)

이미 정해진 나쁜 닉네임은 게임의 **계정 화면 → 닉네임 관리**에서 지운다. 관리자 계정(`functions/_lib/admin.ts`와 `src/account.ts`의 `ADMIN_UIDS`, 게스트 제외)으로 로그인했을 때만 보이고, 서버도 그 uid의 토큰만 받는다(`/api/admin/nicknames`).
- **지우기**: 프로필과 이름을 비운다. 그 사람은 다음에 계정 화면에서 새 닉네임을 정한다. 리더보드 기록은 남고 이름만 `—`으로 가렸다가, 새로 정하면 그 이름으로 바뀐다.
- **지우고 막기**: 위와 같고, 그 이름을 아무도(본인도) 다시 못 쓴다.
- 목록은 지금 거르기 규칙(`nickname-words.ts`)에 걸리는 이름을 위에 보인다. 목록에 없던 말이면 지운 뒤 `nickname-words.ts`에도 넣는다.

