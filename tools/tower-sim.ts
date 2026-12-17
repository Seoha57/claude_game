// 시련의 탑 난이도 곡선 — 게임을 깬 덱으로 단계별 15층 클리어율 (2026-12-09 전엔 30웨이브).
//
//   npx vite-node tools/tower-sim.ts                 # 직업당 덱 40개, 단계 1·3·5·8·10·12·15·20
//   npx vite-node tools/tower-sim.ts 60 9000000      # 덱 수 + 시드 시작값 (검증은 처음 보는 시드로)
//   npx vite-node tools/tower-sim.ts 40 13 0.6,0.06,2,0  # + TOWER_TUNING(hpBase,hpPerLevel,strEvery,strBase) 덮어쓰기
//   npx vite-node tools/tower-sim.ts 40 13 0.4,0.04,3,-2 ladder  # 사다리: 1단계부터, 단계마다 3번까지, 처음 깨면 덱 성장
//   npx vite-node tools/tower-sim.ts 20 13 0.4,0.03,4,-2,1.1,0.3 ladder  # + 층 손잡이(층당 웨이브, 보스 회복 — tower-floors.ts)
//   RULES=off npx vite-node tools/tower-sim.ts 20 13 ladder      # 층 규칙을 끄고
//   BOSS_HP=0.8 FLOOR_HP=1.25 npx vite-node …                     # 보스 층 / 나머지 층 적 HP 배수 (tower-floors.ts)
//   TOWER_ENTRY=0 또는 TOWER_ENTRY=thief=50,magician=20 npx vite-node …  # 탑 입장 HP (state.ts TOWER_ENTRY_HP)
//
// 덱은 시뮬 봇이 A0~A4(반씩 A0)에서 이긴 런을 그대로 저장한 것이다. 사람은 잘 깎은 덱을 골라 저장하니
// 실제 클리어율은 이보다 높을 것이다 — 봇 기준으로 1단계 ~80%, 20단계 한 자릿수를 목표로 한다.
//
// 측정 기록 (2026-12-02, 시드 13):
//   웨이브 규칙은 무한 던전 그대로(적 HP ×(1.3+0.07w), 3웨이브마다 힘 +1 — 웨이브 30이면 HP ×3.4·힘 +10)이고
//   단계는 그 위에 HP 배수와 힘을 얹는다.
//   단계별 단판 클리어율 (직업당 덱 20~30개, 성장 없음):
//     hp 기본+단계당, 힘 기본+1/N단계     L1    L5   L10   L15   L20
//     0.6+0.06, 0+1/2                    54%   19%    6%    0%    0%   ← 웨이브 힘에 단계 힘까지 겹쳐 너무 가파름
//     0.5+0.08, 0+1/2                    64%   20%    4%    0%    0%
//     0.4+0.04, -2+1/3                   80%   53%   33%   18%    5%
//     0.35+0.05, -3+1/4                  84%   57%   34%   19%    6%
//     0.45+0.035, -3+1/3                 78%   53%   34%   23%    6%
//   덱 성장을 넣은 뒤(처음 깬 단계마다 하나, 봇: 5단계마다 유물·아니면 강화) 사다리로 다시 쟀다 —
//   1단계부터, 한 단계에 3번까지, 직업당 덱 20개:
//     후보                 평균 단계  L1 첫 판  ≥L5  ≥L10  ≥L15  =L20
//     0.4+0.04, -2+1/3       9.0       79%     77%   45%   18%    5%   ← 채택
//     0.4+0.06, -2+1/3       7.3       79%     70%   27%    8%    1%
//     0.45+0.06, -3+1/2      6.5       76%     61%   22%    5%    1%
//     처음 보는 시드 7700000에서 다시 (채택안):
//     0.4+0.04, -2+1/3       9.3       82%     81%   42%   23%    8%   ← 시드 13과 같은 모양
//   직업 격차를 크게 다시 (2026-12-02, 직업당 덱 40개, 채택안):
//     시드        평균   최저                      최고
//     13          8.9    정령술사 6.5 · 성직자 7.6   혈술사 10.5 · 마법사 10.3
//     9100000     8.9    정령술사 7.2 · 검사 7.8     격투가 10.2 · 총잡이 9.6
//   덱 40개면 직업마다 ±0.8단계쯤 흔들린다. 두 시드 모두 낮은 건 정령술사(와 검사)뿐이고 위쪽은 시드마다
//   바뀐다. 봇이 덱을 고르고 키우는 방식에 기댄 숫자라 아직 손대지 않았다 — 리더보드에 직업이 같이 남으니
//   실제 기록이 쌓이면 그걸로 본다. 손댄다면 정령술사부터.
//   봇은 성장을 서툴게 고르고(카드 추가·제거를 안 본다) 세 번에 포기하니 사람은 더 오를 것이다.
//   직업별 평균 단계 7.3(도적)~10.6(혈술사).
//   방패기사 추가 뒤 (2026-12-08): 덱 40개(시드 7600000)에서 기사가 L10 35%·L20 13%(전체 24%·6%)로 높아 보여
//   크게 다시 쟀다 — 잡음이었다.
//     단판, 덱 200개, 시드 8200000: 기사 L1 66% L10 32% L15 17% L20 5% / 전체 70% 31% 15% 4%
//     사다리, 덱 100개, 시드 8300000: 기사 평균 7.7단계 / 전체 7.8 (정령술사 6.0 ~ 마법사 9.1)
//
// ── 15층으로 다시 (2026-12-09) ──
//   30웨이브가 무한 던전과 똑같이 느껴진다는 말에 15층으로 줄이고 층마다 규칙(12개, 단계마다 자리만 섞임),
//   5·10·15층 보스(단계마다 고정), 3·8·13층 엘리트를 넣었다. 휴식 층은 없고 보스 층(15층 빼고)에서 30% 회복.
//   사다리, 직업당 덱 20개, 시드 13. 손잡이 = hp 기본, 단계당, 힘 1/N단계, 힘 기본, 층당 웨이브, 보스 회복:
//     후보                          평균  L1 첫 판  ≥L5  ≥L10  ≥L15  =L20
//     0.4,0.04,3,-2,2,0.3            3.1    68%     28%    3%    0%    0%   ← 옛 손잡이 그대로 + 층당 2웨이브(끝 배수가 옛 30웨이브와 같다)
//     0.4,0.04,3,-2,1.5,0.3          5.0    83%     59%   10%    0%    0%
//     0.4,0.04,3,-2,1.5,0.5          5.0    83%     59%   10%    0%    0%   ← 보스 회복 0.5는 한 자리도 안 바뀐다
//     0.4,0.04,3,-2,1,0.3            7.1    94%     84%   35%    0%    0%
//     0.3,0.03,3,-3,2,0.5            5.5    91%     69%   15%    0%    0%
//     0.4,0.025,4,-2,1,0.3           8.5    94%     91%   66%    0%    0%
//     0.45,0.02,4,-1,1,0.3           7.6    90%     83%   53%    0%    0%
//     0.35,0.03,4,-2,1.2,0.3         8.1    96%     90%   56%    0%    0%
//     0.4,0.02,5,-1,1.2,0.3          7.5    91%     85%   50%    0%    0%
//   어떻게 해도 ≥L15가 0%였다 — 11단계부터 15층 보스에 4챕터(진엔딩) 보스를 섞어 둔 게 벽이었다. 3챕터 보스만 두고 다시:
//     0.4,0.025,4,-2,1,0.3          12.2    94%     91%   66%   36%   19%   ← 너무 쉽다
//     0.35,0.03,4,-2,1.2,0.3        10.4    96%     90%   56%   20%    9%
//     0.4,0.04,3,-2,1,0.3            8.4    94%     84%   35%    9%    5%
//     0.4,0.03,3,-2,1.2,0.3          8.0    91%     80%   35%    9%    5%
//     0.35,0.035,4,-2,1.2,0.3        9.3    96%     90%   47%   11%    7%
//     0.38,0.035,4,-2,1.1,0.3        9.3    95%     85%   44%   14%    9%
//     0.4,0.03,4,-2,1.1,0.3          9.3    93%     84%   46%   15%    9%   ← 채택 (옛 30웨이브 9.0·79%·77%·45%·18%·5%와 가깝다)
//     처음 보는 시드 9900000 (채택안)  8.8    91%     76%   40%   19%   10%
//     규칙 끔 (채택안, 시드 13)        9.6    93%     85%   48%   16%    9%   ← 규칙은 돕는 것·막는 것이 섞여 평균 0.3단계만 어렵게
//   채택안 직업별 평균(시드 13): 도적 7.2 · 검사 7.8 · 정령술사 8.2 ~ 혈술사·총잡이 10.3 · 마법사 12.7.
//   1단계 첫 판이 옛 79%보다 높은(93%) 건 그대로 둔다 — 첫 단계는 층 규칙·보스를 구경하는 판이다.
//   직업 격차를 크게 (2026-12-09, 채택안, 시드 8400000~8800000 다섯 번 × 덱 20개 = 직업당 100개):
//     직업      평균  L1   ≥L10  ≥L15  =L20   시드별 평균
//     도적       6.7  100%  23%    4%    0%   7.3 7.9 6.8 5.2 6.2
//     검사       6.8   98%  21%    3%    2%   7.1 7.4 7.3 6.2 6.1
//     성직자     8.0   87%  31%   10%    3%
//     방패기사   8.1   70%  37%   18%   10%
//     정령술사   8.4   72%  33%   17%   10%   6.3 ~ 10.4 (가장 흔들린다)
//     격투가     8.8 · 갬블러 8.8 · 공학자 9.2 · 총잡이 9.9 · 혈술사 9.9
//     마법사    11.0   98%  55%   31%   13%   9.0 ~ 11.8
//     전체       8.7   91%  38%   16%    8%
//   도적·검사가 다섯 시드 모두 아래, 마법사가 다섯 중 넷 맨 위 — 잡음이 아니다. 둘 다 1단계는 거의 다 깨는데
//   10단계부터 무너진다: 적 HP가 커질수록 덱이 같이 커지는(영구 데미지·의식·흡혈) 직업이 오른다.
//   30웨이브 때 바닥이던 정령술사(6.5)는 15층에서 중간(8.4)으로 올라왔다.
//
// ── 직업 격차 줄이기 (2026-12-09~10) — 탑 입장 HP를 무한 던전과 따로 ──
//   모두 사다리, 직업당 덱 20개 × 시드 다섯 개. "맞춘" = 8400000~8800000, "새" = 9900000~10300000.
//   직업 간 편차 = 직업별 평균 단계의 표준편차.
//     시도                                         시드   평균  L1  ≥L10 ≥L15 =L20  편차  범위
//     지금 (무한 던전 입장 HP 그대로)                 맞춘   8.7  91%  38%  16%   8%  1.25  6.7~11.0
//                                                   새     8.8  91%  38%  16%   9%  1.17  6.7~10.7
//     ✗ 보스 HP×0.7·층 HP×1.5                        맞춘  14.0  97%  78%  48%  28%  1.20  10.9~15.3  (너무 쉬움)
//     ✗ 보스 HP×0.8·층 HP×1.25                       맞춘  12.5  97%  69%  36%  20%  1.21  9.5~13.7
//     ✗ 보스×0.7·층×1.5, 0.4+0.06, 1/3단계            맞춘   8.3  97%  34%  10%   5%  0.99  6.2~9.9
//     ✗ 보스×0.8·층×1.25, 0.4+0.05, 1/3단계           맞춘   8.4  97%  35%  11%   5%  1.01  6.4~10.3
//     ✗ 보스×0.8·층×1.25, 0.4+0.045, 1/3단계          새     9.0  96%  40%  13%   6%  1.08  6.9~10.6  ← 새 시드에선 거의 그대로
//     ✗ 층 규칙 끔                                    새     9.0  91%  39%  17%  10%  1.28  6.7~11.5  ← 규칙 탓도 아니다
//   진 곳을 세 보니(.sim-scratch/why.ts) 거의 다 15층 보스였지만, 보스를 약하게 해도 격차는 그대로였다.
//   원인은 탑이 무한 던전 입장 HP(마법사·총잡이 +30, 도적 +35, 검사 +10 …)를 그대로 쓰던 것 — 무한 던전은 덱이
//   계속 자라는 긴 소모전에 맞춘 값이라 15층 탑에서는 마법사에게 너무 후하고 도적·검사에게 모자랐다.
//   입장 HP 0과 +50으로 직업별 기울기(단계/HP 50)를 재서 평균 9단계에 맞췄다:
//     직업      HP 0 → +50 (기울기)    채택
//     도적      3.9 → 8.9  (5.0)       50
//     격투가    5.6 → 12.7 (7.1)       25
//     총잡이    6.2 → 12.8 (6.6)       20
//     마법사    6.2 → 13.5 (7.3)       20
//     검사      6.4 → 13.4 (7.0)       20
//     공학자    7.5 → 15.9 (8.4)       10
//     성직자 8.0 · 방패기사 8.1 · 정령술사 8.4 → 5, 갬블러 8.8 → 0, 혈술사 9.9 → 0 (깎지는 않는다)
//     채택 (탑 입장 HP)                               맞춘   8.9  92%  40%  17%   9%  0.40  8.3~9.9
//                                                   새     9.0  92%  40%  16%  10%  0.71  7.8~10.4  ← 편차 1.17 → 0.71
//   혈술사는 HP를 빼야 맞지만 입장 화면에 "+N"으로 보이는 값이라 0에서 멈췄다. 보스·층 HP 손잡이(tower-floors.ts)는 1로 둔다.
//
// ── 다시 (2026-12-16) — 오늘 시작 HP(검사 80→85 …)·흡혈 카드 너프 뒤 ──
//   사다리, 직업당 덱 20개 × 시드 다섯. 맞춤 32000000~32400000: 편차 1.50, 범위 5.4~11.0 — 검사 11.0 · 도적·격투가 10.0 위,
//   혈술사 5.4(다섯 시드 4.0~6.8) · 정령술사 6.3 아래. 혈술사는 흡혈 카드를 깎아 이긴 덱이 약해졌다(전엔 9.9).
//   후보 하나를 34000000~34400000에서 재고(편차 1.40 → 0.82) 정령술사·공학자·음유시인을 한 번 더 고쳤다.
//   정령술사는 기울기가 가장 낮다(+15에 +0.8단계).
//     채택: 검사 20→5, 도적 40→30, 격투가 25→15, 공학자 15→10, 혈술사 0→25, 정령술사 5→40, 음유시인 0→5, 마법사 20→25
//     처음 보는 시드 36000000~36400000, 같은 시드로 옛 표와 나란히: 평균 8.38 → 8.41, 편차 1.48 → 0.52, 범위 5.2 → 2.0
//     (성직자 9.7 ~ 방패기사 7.8).
//
// ── 어디서 막히나 (2026-12-17) ──
//   사다리 진 판을 층·규칙·보스로 세어 보니(직업당 덱 20 × 시드 셋 40000000~40200000) 진 판의 99.5%가 15층 보스였다. 1~14층은
//   패배율 0~0.2%이고 15층에 HP 89~96%로 들어간다 — 층 규칙(0.0~0.1%)도 5·10층 보스(0%)도 아무도 못 떨어뜨린다.
//   15층 보스는 단계마다 고정인데(5·9·13단계 = 죽음의 사도, 3·4·14·17·19·20 = 이사리스 …) 사도가 걸린 세 단계에 멈춘 판의
//   51~58%가 몰렸다. 15층 직전 상태 1009개에 네 보스를 HP 배수별로 붙여 보면(시드 42000000):
//     보스          ×0.7  ×0.85   ×1   ×1.15  ×1.3   (패배율 %)
//     죽음의 사도   12.0  28.7   47.5  62.3   73.4
//     공허의 심장   12.0  20.0   28.9  35.3   38.9
//     역병 의사      4.9  13.8   25.1  38.5   53.2
//     이사리스       4.3   9.1   15.3  22.0   28.8
//   넷 다 평균(29%)에 맞추면(사도 ×0.85·역병 ×1.05·이사리스 ×1.3) 이사리스가 걸린 3·4단계가 새 벽이 됐다(격투가 이사리스 패배율
//   52~69%). 직업마다 보스 궁합이 크게 다르다 — 공허의 심장: 성직자 6% · 도적 55~70%, 이사리스: 방패기사 0% · 검사 35%.
//   그래서 사도만 ×0.85(rules.ts TOWER_BOSS_HP). 벽을 걷자 평균이 8.9 → 10.3단계로 올라 단계당 HP 0.03 → 0.035(tower.ts).
//   (0.04는 시드 52000000~52200000에서 평균 8.2 · 20단계 5%.)
//   처음 보는 시드 59000000~59400000, 같은 시드로 옛 코드와 나란히: 평균 8.84 → 9.36, ≥L5 74 → 83%, ≥L10 36 → 40%, =L20 10 → 10%,
//   직업 편차 0.52 → 0.58. 멈춘 단계(시드 59500000) 사도 세 단계 54% → 36%.
//   남은 숙제: 1~14층이 여전히 아무도 못 떨어뜨린다. 탑 한 판이 사실상 15층 보스 한 판이다 — 숫자가 아니라 구조(층 사이
//   회복·층 규칙 세기)를 손봐야 한다.
//   해 봤다 (2026-12-17 저녁, 사다리 덱 20 × 시드 64000000, 손잡이 0.4,0.035,4,-2,1.1,0.3 — "진 층"은 진 도전 전부를 센다):
//     후보                                   평균  ≥L10  =L20  편차   진 층: 1~9 · 10 · 11~14 · 15
//     지금                                    9.8   40%   12%  1.27         0% ·  0% ·   1% · 99%
//     ✗ 층 HP×1.5, 15층 보스×0.75             14.0   76%   29%  1.28         0% ·  1% ·  12% · 87%
//     ✗ 층 HP×2, 15층 보스×0.7                13.7   73%   28%  2.15         1% ·  1% ·  31% · 67%  ← 편차가 터진다
//     ✗ 층·엘리트 HP×1.4, 15층×0.8            12.2   61%   21%  1.67         1% ·  0% ·  19% · 80%
//     ✗ 보스 층 HP×1.3, 15층×0.6              13.9   73%   30%  0.96         0% ·  2% ·   2% · 96%
//     ✗ 엘리트 HP×2, 보스×1.4, 15층×0.55      12.9   66%   23%  1.56         1% ·  3% ·  20% · 76%
//     ✗ 일반 층 적 힘 +3 / +5                 9.4   38%   10%  1.23/1.10    0% ·  0% · 2~3% · 97~98%
//     ✗ 엘리트 층 적 힘 +6                     9.4   38%   10%  1.11         0% ·  0% ·   3% · 97%
//     ✗ 층 힘 +8, 15층×0.75                   13.8   73%   28%  1.21         0% ·  1% ·  13% · 86%
//   HP를 두 배로 늘리든 힘을 +8 주든 1~9층은 아무도 못 떨어뜨린다 — 저장한 덱(게임을 깬 덱)이 그 층을 한두 턴에 끝내서
//   적이 때릴 틈이 없다. 15층에서 진 판을 앞으로 옮기려면 층마다 적이 커지는 정도가 아니라 탑의 모양을 바꿔야 한다
//   (예: 층 사이 HP가 회복되지 않게 + 전투 하나를 길게, 또는 층마다 고르는 위험·보상). 손잡이 넷(엘리트·15층 HP, 층·엘리트
//   힘 — tower-floors.ts TOWER_FLOOR_TUNING)은 기본값(1·0)으로 두고 다음 실험에 쓴다.
//
// ── 갈림길 (2026-12-17 밤) — 일반 층 아홉 개(1·2·4·6·7·9·11·12·14)에 들어가기 전에 길을 고른다 ──
//   평탄한 길 = 그대로, 험한 길 = 그 구간 엘리트 적·HP ×1.25·힘 +N, 깨면 성장 보상(엘리트 층과 같은 고르기).
//   봇은 HP가 최대의 RISKY_HP 이상이면 험한 길(RISKY_HP=1.1이면 언제나 평탄한 길 = 갈림길 전과 같다). 사다리 덱 20, 시드 64000000:
//     후보 (봇 기준 HP)                        평균  ≥L10  =L20  편차  15층 입장 HP  진 층: 1~9 · 11~14 · 15
//     갈림길 전                                  9.8   40%   12%  1.27      96%            0% ·  1% · 99%
//     ✗ 험한 길 HP×1.25 (0.6)                   13.7   73%   29%  1.29      90%            0% ·  3% · 97%  ← 공짜 보상
//     ✗ HP×1 / ×1.5 (0.6)                       14.1 / 13.4                 93 / 88%       15층 99 / 93%
//     ✗ 아무 HP든 언제나 (0) / 0.4 / 0.8         13.5~13.6                   90~91%         15층 95~98%
//     ✗ 들어설 때 최대 HP 8% / 12% 잃기 (0.6)   13.3 / 13.0  편차 1.49/1.67  87 / 85%       15층 94~96%  ← 보상에 회복 30%가 있다
//     험한 길 힘 +6 / +12 / +20 (0.6)           12.7 / 11.2 / 8.5            86 / 82 / 79%  15층 87 / 69 / 41%
//   힘이 답이었다(때릴 틈이 생긴다). 힘 +10에 단계당 HP를 다시 (봇 기준 0.7):
//     0.035 → 11.6 · 0.045 → 9.8(편차 1.76) · 0.055 → 8.3 · 0.04+힘 1/3단계 → 10.3 · 힘 +8·0.045 → 10.3 · 힘 +12·0.045 → 9.4
//   → 힘 +10·0.045. 직업 순서가 바뀌어(격투가·총잡이 -2, 정령술사 +2.7) 시드 65000000~65200000(직업당 덱 60)에서 탑 입장 HP 0·+50으로
//   기울기를 재 평균에 맞췄다(state.ts TOWER_ENTRY_HP 주석).
//   처음 보는 시드 66000000~66300000(직업당 덱 80), 같은 시드로 옛 설정(갈림길 없음·0.035·옛 입장 HP)과 나란히:
//     설정   평균  L1첫판  ≥L5  ≥L10  ≥L15  =L20  직업 편차(평균들)  15층 입장 HP  진 판 중 15층
//     옛      9.3   90%    84%   39%   18%   10%   0.69 (7.9~10.4)      96%          99~100%
//     새      9.6   95%    91%   40%   14%    6%   0.93 (8.1~11.3)      82%          76~79% (6~9층 3~5% · 11~14층 18~19%)
//   마법사가 9.5 → 8.1로 넘쳐 입장 HP 5 → 15로 반만 되돌렸다(다시 재지 않음). 갬블러 11.3은 입장 HP 0이라 더 못 깎는다.
//   20단계는 10 → 6%로 어려워졌다 — 험한 길 엘리트가 높은 단계에서 더 아프다. 봇은 HP 70% 이상이면 무조건 험한 길이라(95%)
//   사람은 더 고를 것이다. 1~4층은 여전히 아무도 못 떨어뜨린다(1단계 첫 판 95%).
//   마법사 입장 HP 15를 다시 (2026-12-17, 처음 보는 시드 67000000~67300000, 직업당 덱 80, 25와 나란히):
//     마법사 15 → 9.3 (전체 9.06, 직업 편차 0.60) · 25 → 10.2 (전체 9.14, 편차 0.68) → 15 그대로.
//     직업 평균: 검사 8.2 · 성직자 8.4 · 도적 8.5 · 혈술사 8.6 · 총잡이 8.7 · 음유시인 9.1 · 격투가 9.2 · 공학자 9.2 ·
//     마법사 9.3 · 정령술사 9.7 · 갬블러 9.9 · 방패기사 10.2. 66000000대(편차 0.93)와 위아래가 겹치지 않아 덱 80개로는
//     직업마다 ±0.5쯤 흔들린다 — 손대려면 두 시드 묶음에서 같은 쪽에 있는 직업만. 전체: L1첫판 96% · ≥L10 37% · =L20 6%.
import './shim';
import { pad, CLASS_NAME } from './shim';

const { simulateRun, simulateTower, reportEndless } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');
const { getRun } = await import('../src/state');
const { deckFromRun, TOWER_TUNING, TOWER_FLOORS } = await import('../src/tower');

const DECKS = Number(process.argv[2] ?? 40);
const SEED = Number(process.argv[3] ?? 13);
const knob = (process.argv[4] ?? '').split(',').filter(Boolean).map(Number);
if (knob.length >= 3) Object.assign(TOWER_TUNING, { hpBase: knob[0], hpPerLevel: knob[1], strEvery: knob[2], strBase: knob[3] ?? 0 });
// 5·6번째 값: 층 손잡이 (tower-floors.ts TOWER_FLOOR_TUNING) — 층당 웨이브, 보스 회복
const { TOWER_FLOOR_TUNING } = await import('../src/tower-floors');
if (knob.length >= 5) TOWER_FLOOR_TUNING.wavePerFloor = knob[4];
if (knob.length >= 6) TOWER_FLOOR_TUNING.bossHeal = knob[5];
// BOSS_HP·FLOOR_HP: 보스 층 / 그 밖의 층 적 HP 배수
if (process.env.BOSS_HP) TOWER_FLOOR_TUNING.bossHpMult = Number(process.env.BOSS_HP);
if (process.env.FLOOR_HP) TOWER_FLOOR_TUNING.floorHpMult = Number(process.env.FLOOR_HP);
// ELITE_HP·LAST_BOSS_HP: 엘리트 층(3·8·13)에 더 / 15층 보스에만 더 (2026-12-17)
if (process.env.ELITE_HP) TOWER_FLOOR_TUNING.eliteHpMult = Number(process.env.ELITE_HP);
if (process.env.FLOOR_STR) TOWER_FLOOR_TUNING.floorStr = Number(process.env.FLOOR_STR);
if (process.env.ELITE_STR) TOWER_FLOOR_TUNING.eliteStr = Number(process.env.ELITE_STR);
// RISKY_HP: 봇이 험한 길을 고르는 HP 비율 (1.1이면 언제나 평탄한 길 = 갈림길 전), RISKY_MULT: 험한 길 적 HP 배수
if (process.env.RISKY_HP) (await import('../src/sim/run-sim')).SIM_TOWER_PATH.riskyMinHp = Number(process.env.RISKY_HP);
if (process.env.RISKY_STR) TOWER_FLOOR_TUNING.riskyStr = Number(process.env.RISKY_STR);
if (process.env.RISKY_MULT) TOWER_FLOOR_TUNING.riskyHpMult = Number(process.env.RISKY_MULT);
if (process.env.LAST_BOSS_HP) TOWER_FLOOR_TUNING.lastBossHpMult = Number(process.env.LAST_BOSS_HP);
// TOWER_ENTRY=숫자 또는 직업=숫자,…: 탑 입장 HP (state.ts TOWER_ENTRY_HP)
if (process.env.TOWER_ENTRY) {
  const { TOWER_ENTRY_HP } = await import('../src/state');
  for (const part of process.env.TOWER_ENTRY.split(',')) {
    const [k, v] = part.includes('=') ? part.split('=') : ['*', part];
    for (const cls of Object.keys(TOWER_ENTRY_HP) as (keyof typeof TOWER_ENTRY_HP)[]) if (k === '*' || k === cls) TOWER_ENTRY_HP[cls] = Number(v);
  }
}
// RULES=off: 층 규칙을 끄고 잰다 (규칙이 얼마나 어렵게 하는지)
if (process.env.RULES === 'off') {
  // 값만 0으로 (설명 getter가 값을 읽어서 지우면 전투 로그에서 죽는다)
  const tf = await import('../src/tower-floors');
  tf.TOWER_RULES.forEach((r) => {
    if (r.enemyHpMult) r.enemyHpMult = 1;
    if (r.enemyStatus) r.enemyStatus = { ...r.enemyStatus, amount: 0 };
    if (r.playerStatus) r.playerStatus = { ...r.playerStatus, amount: 0 };
    if (r.handDrawDelta) r.handDrawDelta = 0;
    if (r.energyDelta) r.energyDelta = 0;
  });
}
const LEVELS = [1, 3, 5, 8, 10, 12, 15, 20];
const LADDER = process.argv.includes('ladder');
const TRIES = 3;
const { botGrowth, applyGrowthTo } = await import('../src/tower-growth');

reportEndless('swordmaster', 0); // 시뮬 해금 상태를 맞춘다

if (LADDER) {
  // 사다리: 덱이 1단계부터 오른다. 한 단계에 TRIES번까지, 처음 깨면 봇이 성장 보상을 고른다.
  console.log(`\n시련의 탑 사다리 · 직업당 덱 ${DECKS}개 · 단계마다 ${TRIES}번 · 시드 ${SEED} · hp ${TOWER_TUNING.hpBase}+${TOWER_TUNING.hpPerLevel}×(L-1), 힘 ${TOWER_TUNING.strBase}+1/${TOWER_TUNING.strEvery}단계 · 층당 ${TOWER_FLOOR_TUNING.wavePerFloor}웨이브 · 보스 회복 ${TOWER_FLOOR_TUNING.bossHeal}${TOWER_FLOOR_TUNING.bossHpMult !== 1 || TOWER_FLOOR_TUNING.floorHpMult !== 1 || TOWER_FLOOR_TUNING.eliteHpMult !== 1 || TOWER_FLOOR_TUNING.lastBossHpMult !== 1 ? ` · HP 보스×${TOWER_FLOOR_TUNING.bossHpMult} 층×${TOWER_FLOOR_TUNING.floorHpMult} 엘리트×${TOWER_FLOOR_TUNING.eliteHpMult} 15층×${TOWER_FLOOR_TUNING.lastBossHpMult}` : ''}${TOWER_FLOOR_TUNING.floorStr || TOWER_FLOOR_TUNING.eliteStr ? ` · 힘 층+${TOWER_FLOOR_TUNING.floorStr} 엘리트+${TOWER_FLOOR_TUNING.eliteStr}` : ''} · 험한 길 HP ${(await import('../src/sim/run-sim')).SIM_TOWER_PATH.riskyMinHp} 이상·적 HP×${TOWER_FLOOR_TUNING.riskyHpMult} 힘+${TOWER_FLOOR_TUNING.riskyStr}${process.env.RULES === 'off' ? ' · 규칙 끔' : ''}\n`);
  console.log(`${pad('캐릭터', 12)}  평균 단계  L1첫판  ≥L5   ≥L10  ≥L15  =L20  판수/단계`);
  const all: number[] = []; let first1 = 0, n1 = 0;
  // 진 판이 몇 층에서 졌나 (도전 하나하나) — 15층 보스 하나에 몰리는지 보려고 (2026-12-17)
  const deathFloor = new Array(TOWER_FLOORS + 1).fill(0);
  const classAvg: number[] = [];
  for (const cls of ALL_CLASSES) {
    const reached: number[] = []; let tries = 0, f1 = 0;
    for (let i = 0, made = 0; made < DECKS && i < DECKS * 6; i++) {
      const asc = i % 2 === 0 ? 0 : 1 + (i % 4);
      if (simulateRun(cls, i * 7919 + SEED, asc).result !== 'won') continue;
      const deck = deckFromRun(getRun()); deck.id = `sim${cls}${i}`; made++;
      let level = 1;
      while (level <= 20) {
        let ok = false;
        for (let k = 0; k < TRIES && !ok; k++) {
          tries++;
          const cleared = simulateTower(deck, level, SEED * 31 + i * 977 + level * 13 + k);
          ok = cleared >= TOWER_FLOORS;
          if (!ok) deathFloor[cleared + 1]++;
          if (level === 1 && k === 0 && ok) f1++;
        }
        if (!ok) break;
        applyGrowthTo(deck, level, botGrowth(deck, level));
        level++;
      }
      reached.push(level - 1);
    }
    all.push(...reached); first1 += f1; n1 += reached.length;
    const p = (x: number) => `${(100 * reached.filter((r) => r >= x).length / reached.length).toFixed(0)}%`.padStart(5);
    const avg = reached.reduce((a, b) => a + b, 0) / reached.length;
    classAvg.push(avg);
    console.log(`${pad(CLASS_NAME[cls] ?? cls, 12)}  ${avg.toFixed(1).padStart(7)}  ${`${(100 * f1 / reached.length).toFixed(0)}%`.padStart(6)} ${p(5)} ${p(10)} ${p(15)} ${p(20)}   ${(tries / Math.max(1, reached.reduce((a, b) => a + b, 0) + reached.length)).toFixed(2)}`);
  }
  const p = (x: number) => `${(100 * all.filter((r) => r >= x).length / all.length).toFixed(0)}%`.padStart(5);
  console.log(`${pad('전체', 12)}  ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1).padStart(7)}  ${`${(100 * first1 / n1).toFixed(0)}%`.padStart(6)} ${p(5)} ${p(10)} ${p(15)} ${p(20)}`);
  const lost = deathFloor.reduce((a, b) => a + b, 0) || 1;
  const share = (from: number, to: number) => `${(100 * deathFloor.slice(from, to + 1).reduce((a, b) => a + b, 0) / lost).toFixed(0)}%`;
  const sd = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
  console.log(`진 층 (도전 ${lost}번): 1~4층 ${share(1, 4)} · 5층 ${share(5, 5)} · 6~9층 ${share(6, 9)} · 10층 ${share(10, 10)} · 11~14층 ${share(11, 14)} · 15층 ${share(15, 15)}`);
  const st = (await import('../src/sim/run-sim')).SIM_TOWER_STATS;
  console.log(`직업 편차 ${sd(classAvg).toFixed(2)} · 15층 입장 HP ${(100 * st.lastHpSum / Math.max(1, st.lastN)).toFixed(0)}% · 험한 길 ${(100 * st.risky / Math.max(1, st.forks)).toFixed(0)}%`);
  process.exit(0);
}
console.log(`\n시련의 탑 · 직업당 덱 ${DECKS}개 · 시드 ${SEED} · hp ${TOWER_TUNING.hpBase}+${TOWER_TUNING.hpPerLevel}×(L-1), 힘 ${TOWER_TUNING.strBase}+1/${TOWER_TUNING.strEvery}단계\n`);
console.log(`${pad('캐릭터', 12)}${LEVELS.map((l) => `L${l}`.padStart(6)).join('')}   평균 웨이브(L10)`);
const total = LEVELS.map(() => [0, 0]);
for (const cls of ALL_CLASSES) {
  const decks = [];
  for (let i = 0; decks.length < DECKS && i < DECKS * 6; i++) {
    const asc = i % 2 === 0 ? 0 : 1 + (i % 4);
    if (simulateRun(cls, i * 7919 + SEED, asc).result !== 'won') continue;
    decks.push(deckFromRun(getRun()));
  }
  const row: string[] = [];
  let waves10 = 0;
  LEVELS.forEach((lv, li) => {
    let clear = 0;
    decks.forEach((d, di) => {
      const w = simulateTower(d, lv, SEED * 31 + di * 977 + lv);
      if (w >= TOWER_FLOORS) clear++;
      if (lv === 10) waves10 += w;
    });
    total[li][0] += clear; total[li][1] += decks.length;
    row.push(`${(100 * clear / decks.length).toFixed(0)}%`.padStart(6));
  });
  console.log(`${pad(CLASS_NAME[cls] ?? cls, 12)}${row.join('')}   ${(waves10 / decks.length).toFixed(1)}`);
}
console.log(`${pad('전체', 12)}${total.map(([c, n]) => `${(100 * c / n).toFixed(0)}%`.padStart(6)).join('')}`);
