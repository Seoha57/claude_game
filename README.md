# 덱 오브 던전

브라우저에서 바로 하는 덱빌더 로그라이트. https://deck-of-dungeon.pages.dev

- 10개 직업, 370장이 넘는 카드, 4챕터 던전
- 등반 단계 A0~A10. 등반을 깨면 모드가 열린다 — A0: 일일 도전·챌린지·리더보드, A3: 무한 던전·시련의 탑
- 시련의 탑: 깬 런의 덱을 저장(3칸)해 30웨이브를 1~20단계로 오른다. 처음 깬 단계마다 덱이 자란다
- 일일 도전, 도전 링크 공유, 도감·업적
- 한국어 / 영어
- PWA라서 설치하면 오프라인에서도 돈다
- 계정(게스트·구글·이메일)으로 기기 간 진행도 자동 동기화, 백업 파일 내보내기·가져오기 (예전 페어링 코드 동기화는 이미 쓰던 기기만)

## 개발

Node 20이 필요하다. 18에서는 빌드 마지막 단계(서비스워커 생성)가 죽는다.

```bash
nvm use          # .nvmrc → 20
npm ci
npm run dev      # 개발 서버
npm run build    # 타입 검사 + 프로덕션 빌드
npm test         # 유닛 테스트 (vitest)
npm run test:e2e # 브라우저 테스트 (playwright, firefox)
npm run check:phones # 안드로이드·아이폰 기기 흉내로 화면 전체 스크린샷
```

## 밸런스 시뮬레이터

AI가 게임을 대신 수천 판 돌려 직업별 승률을 잰다. 밸런스를 바꿀 때는 감이 아니라 이 숫자로 판단한다.

| 명령 | 보는 것 |
|---|---|
| `npm run sim -- 200 [등반]` | 시작 덱만으로 전투. 시작 덱·시작 유물의 균형 |
| `npm run sim:run -- 100 [등반]` | 맵을 실제로 걸어 끝까지. 실제 플레이에 가장 가까운 승률 |
| `npm run sim:level -- 2000 <등반>` | 등반 단계 하나를 직업별로 비교 |
| `npm run sim:asc -- 200` | A0~A10 난이도 곡선 |
| `npm run sim:endless -- 100` | 무한 던전 생존 웨이브 |
| `npx vite-node tools/tower-sim.ts 20 13 0.4,0.04,3,-2 ladder` | 시련의 탑 단계 곡선 (덱이 1단계부터 자라며 오르는 사다리) |

직업끼리 비교할 때는 직업당 2000판 이상으로 잰다. 600판에서는 표준오차가 1%p를 넘어서 잡음을 결론으로 착각하기 쉽다. 지난 실험 기록은 `tools/` 아래 각 시뮬 파일 머리 주석에 있다.

## 구조

| 경로 | 내용 |
|---|---|
| `src/content/` | 카드·유물·적·이벤트·포션 정의와 영어 텍스트 |
| `src/combat/` | 전투 규칙과 효과 |
| `src/run/`, `src/map/` | 런 진행 규칙, 맵 생성 |
| `src/state.ts` | 런 상태, 저장, 화면 전환, 직업별 시작 HP·덱·유물, 무한 던전 입장 HP |
| `src/tower.ts`, `src/tower-growth.ts` | 시련의 탑 — 덱 저장, 단계 난이도, 덱 성장 |
| `src/mode-unlocks.ts` | 모드 해금 조건 (통계의 최고 클리어 등반에서 도출) |
| `src/ui/` | 화면 |
| `src/sim/`, `tools/` | 밸런스 시뮬레이터 |
| `src/sync/` | 동기화 클라이언트 |
| `functions/` | Cloudflare Pages Functions (닉네임·계정 삭제·닉네임 관리, 리더보드 — 무한 던전과 시련의 탑 `?board=tower`, 예전 코드 동기화 API) |
| `e2e/` | 브라우저 테스트 |

## 배포

`main`에 푸시하면 Cloudflare Pages가 빌드해 배포한다. GitHub Actions CI는 빌드, 유닛 테스트, 시뮬 스모크, e2e 테스트를 돌린다.

동기화 API를 쓰려면 Pages 프로젝트에 KV 바인딩이 있어야 한다. 처음 한 번 하는 설정은 [SYNC_SETUP.md](SYNC_SETUP.md)에 있다.
