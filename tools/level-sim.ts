// 등반 단계 하나를 직업별로 잰다. asc-sim은 11단계를 전부 돌려서 판수를 올릴 수
// 없는데, 직업 비교는 판수가 모자라면 아무 말도 못 한다 (아래 주의 참고).
//
//   npm run sim:level -- 2000 10     # A10, 직업당 2000판
//   npm run sim:level -- 2000 0      # A0
//   npm run sim:level -- 2000 5 9000000  # 시드 시작값을 바꿔서 (검증용)
//
// 손잡이를 맞춘 시드로 다시 재면 결과가 부풀려진다. 맞출 때와 다른 시드로
// 검증할 것 (2026-11-19: 맞춘 시드 A0 편차 1.3%p, 처음 보는 시드 4.3%p).
//
// 주의 — 직업 비교는 2000판 아래로는 하지 말 것. 승률 10% 근처에서 600판의
// 표준오차가 1.2%p다. 2026-11-11에 600판으로 "A10 제약을 HP 쪽으로 몰면
// 편차가 3.1 → 2.5배로 준다"는 결과를 얻었는데, 2000판에서 다시 재니 기준보다
// 오히려 나빴다. 전부 잡음이었다.
// 2026-12-01 재측정 (손잡이 그대로, 처음 보는 시드, 직업당 2000판 — 평균 / 편차):
//   A0  7300000  52.5% / 4.8%p  (공학자 49.8 ~ 총잡이 54.6)
//   A5  7300000  33.1% / 7.6%p  (마법사 30.0 ~ 갬블러 37.6)
//   A5  7400000  32.7% / 4.6%p  (마법사 30.8 ~ 갬블러 35.4)  ← 두 벌 다 마법사 바닥·갬블러 꼭대기
//   A10 7300000   9.3% / 2.1%p
//   2000판 잡음만으로 3%p쯤 벌어진다. A5의 마법사·갬블러 쏠림만 두 시드에서 같은 방향이다.
//   → A5 보정만 다시 맞춤(state.ts ASC_HP_ADJ 주석). 전후 (평균 / 편차):
//     A5 7300000 (맞춤용)  33.1% / 7.6%p → 33.0% / 2.7%p
//     A5 7400000 (맞춤용)  32.7% / 4.6%p → 32.7% / 2.5%p
//     A5 7500000 (처음 봄) 32.5% / 5.0%p → 32.5% / 2.2%p
//     A3 7500000           40.6% / 4.1%p → 40.5% / 3.1%p
//     A8 7500000           19.2% / 2.4%p → 19.2% / 2.9%p  (잡음 폭 안)
// 2026-12-08 방패기사 추가 (시작 HP 60, A5·A10 보정 -1). 처음 보는 시드 7600000, 열한 직업:
//   A0  52.2% / 3.6%p  방패기사 52.6
//   A5  31.8% / 3.9%p  방패기사 30.4
//   A10  9.4% / 2.5%p  방패기사 9.6   (HP 63이었을 때 10.9 — 그래서 60)
//   손잡이 실험(견고 비율·HP)은 src/state.ts BASE_HP의 knight 주석.
// 2026-12-10 음유시인 추가 (시작 HP 76, 낡은 류트 화음마다 HP 4·모든 적 4, A5·A10 보정 +3/+18). 처음 보는 시드 7700000, 열두 직업:
//   A0  53.9% / 4.5%p  음유시인 51.6 (범위 51.3~55.8)
//   A5  33.2% / 4.3%p  음유시인 31.9 (범위 31.4~35.7)
//   A10  9.2% / 3.4%p  음유시인 10.7 (범위 7.3~10.7)
//   손잡이 실험(류트 회복·데미지·HP·등반 보정)은 src/state.ts BASE_HP의 bard 주석.
// 2026-12-11 희귀도 정리(content/patch-notes.ts — 유물 21개, 카드 30여 장, 숫자만 다른 짝 정리) 뒤 직업 HP 다시 맞춤.
//   바꾸기 전(같은 시드) 대비 직업 편차가 A5 1.5 → 4.3%p로 벌어졌다. 나눠 재 보니(시드 7800000):
//   - 보스 유물을 서로 비슷하게 맞추며 평균이 +12 → +16%p로 올라(시뮬은 보스 유물을 아무거나 집는다) 거의 모든 직업 +6~8%p
//   - 재생 0코 카드·빙결 커먼 너프로 그 카드를 쓰던 직업만 -3~-11%p (검사·마법사·공학자·격투가·총잡이·갬블러)
//   - 모래 주머니(총잡이 시작 유물)를 보상에서 빼자 성직자 -7.5%p — 레어로 남겼다
//   보스 유물 평균을 예전 수준으로 내린 뒤 HP로 맞춤(state.ts ASC_HP_ADJ 주석). 처음 보는 시드 8100000, 직업당 2000판:
//     A0  53.4% / 1.7%p (50.1~56.5) → 53.1% / 2.4%p (48.6~57.3)
//     A5  32.3% / 1.8%p (29.3~34.8) → 32.5% / 1.8%p (30.0~35.1)
//     A10  9.6% / 1.2%p (7.5~11.5)  →  8.8% / 1.4%p (6.5~11.4)  검사 6.5가 바닥 — 다음에 볼 때 검사 A10부터
// 2026-12-11 오후: 아직 안 나온 일곱 직업의 숫자만 다른 카드 26장 정리 + HP 다시 맞춤(state.ts 주석). 처음 보는 시드 8200000:
//     A0  53.7% / 2.3%p → 53.7% / 2.2%p,  A5  32.9% / 2.6%p → 32.9% / 2.4%p,  A10  9.1% / 1.3%p → 8.9% / 1.4%p
//   바꾼 직업은 모두 ±2.3%p 안. 실패: 뮤즈의 입맞춤(+9.7)·오스티나토(+7.5)를 깎아도 음유시인 +10%p는 그대로였다 —
//   원인은 새 카드가 아니라 예전 카드가 봇에게 함정이던 것(state.ts 주석).
// 2026-12-11 저녁: 봇이 HP를 잃는 카드를 HP가 바닥이어도 내던 것 고침(simulator.ts hpLossFloor 0.25, run-sim.ts
//   chooseCard가 HP 3 이상 잃는 카드를 한 등급 낮게) + 안 나온 다섯 직업의 다른 직업과 같은 글 카드 72장 교체 + HP 다시 맞춤.
//   봇만 바꾼 효과·카드 효과는 state.ts ASC_HP_ADJ 위 주석. 처음 보는 시드 8500000, 바꾸기 전 설정과 나란히:
//     A0  53.0% / 2.1%p → 54.6% / 3.6%p,  A5  32.6% / 2.1%p → 32.4% / 3.9%p,  A10  8.8% / 1.5%p → 9.2% / 2.1%p
//   HP를 맞춘 여섯 직업은 ±3%p 안. 편차가 커진 건 격투가(+10.5/+10.3/+6.4) 때문 — 출시된 직업이라 HP를 그대로 뒀다.
//   격투가는 HP를 잃는 카드가 많아(목 풀기·나의 전투 리듬!!·분노 폭발) 예전 봇이 스스로 깎아 먹으며 낮게 재던 직업이다.
//   → 격투가도 HP 76→69·보정 [7,14]→[4,11](패치 노트). 처음 보는 시드 8600000: 격투가 A0 56.3%(평균 55.0) · A5 35.0(32.6)
//     · A10 9.3(9.0) — 평균과 +1.3/+2.4/+0.3%p(바꾸기 전 이 시드에선 51.4/33.9/8.8, 평균 53.7/32.8/8.9).
// 2026-12-13: 출시 직업끼리 글자까지 같던 카드 정리(격투가 13장·성직자 2장, 마법사 비전 폭주) + 내 취약이 적 턴 뒤에 줄도록.
//   취약 시점만 (시드 8700000, 열두 직업 평균): A0 54.9→54.5%, A5 33.1→33.1%, A10 9.2→9.2% — 직업별 ±0.8%p.
//   카드 1차(시드 8700000): 격투가 56.0/35.8/9.6 → 60.3/39.1/12.6 (+4.3/+3.3/+3.0), 성직자·마법사 ±0.4 — 격투가 새 카드가 셌다.
//   2차(숫자 낮춤, 시드 8800000): 격투가 +1.8/+1.6/+1.3. 3차(가시·힘 조금 더 낮춤, 처음 보는 시드 8900000):
//     격투가 55.9/34.3/8.8 → 56.3/35.8/9.6 (+0.4/+1.5/+0.8) — 잡음 안으로 보고 멈췄다.
// 2026-12-15: 12-13 정리에서 빠진 검사 카드와 글자까지 같던 총잡이 12장·격투가 5장, 12-13에 바꾼 격투가 두 장과 같아진
//   기술자 강화 코팅·소환사 대정령 소환. 모두 A0/A5/A10, 바꾸기 전 설정과 나란히 2000판.
//   1차(시드 9000000): 총잡이 54.6/34.0/9.6 → 59.4/38.5/12.8 (+4.8/+4.5/+3.2), 격투가 +0.3/+1.4/+1.0,
//     정령술사 +2.5/+2.7/+1.4(대정령 소환 '1장 드로우' — 방어도 +5로 바꾸니 ±0.5), 공학자 ±0.8.
//   총잡이 조건 보너스를 낮춘 2차도 +4.4/+4.0/+2.1 — 한 장씩 되돌려 보니(A5, 시드 9000000, 새 설정 38.0%) 무기 보정
//     '턴 시작 시 힘 +1. 에너지 +1. 선천.'이 혼자 +5.1%p(되돌리면 32.9%). 2코 선천 힘 의식에 에너지를 돌려주면 1턴에 거의 공짜다.
//     나머지 열한 장은 합쳐 약간 약해졌다(장갑 코팅 '턴 종료 시 방어도 +2. 1장 드로우.' -2.0%p가 가장 컸다).
//   무기 보정 후보(A0/A5, 바꾸기 전 54.6/34.0): '힘 +1. 1장 드로우' 55.4/34.9, 'HP -4. 힘 +2' 54.9/32.4, '힘 +1. 모든 적 약화 +2' 55.0/33.3.
//   드로우로 정하고 처음 보는 시드 9200000: 총잡이 54.6/33.5/9.8 → 53.9/34.5/10.0. 격투가(시드 9100000) +0.2/+0.7/+0.5.
// 2026-12-15 저녁: 직업끼리 같은 비용·같은 모양에 숫자만 조금 다른 카드 22장(특수 효과가 있는 것만 — '6 데미지 2회'·
//   '방어도 +N. 가시 +N.' 같은 기본 두 효과 조합 42쌍은 둠) + 공학자 시작 덱 드론 둘·기본 HP 54→48.
//   1차(시드 9400000, 열두 직업): 성직자 +2.5/+2.8/+2.9(재생 3), 도적 +2.8/+3.7/+2.2(중독 6·4·8), 음유시인 +4.1/+3.8/+2.5
//     (오스티나토에 드로우 — 원래 봇에게 함정이던 카드라 집을 만해졌다), 정령술사 -1.9/-2.1/-0.7. 나머지 ±1.
//   재생 2·중독 3·3·4, 오스티나토 영구 +1, 정령술사 두 장 올린 뒤 처음 보는 시드 9500000(바꾼 열 직업, 전 → 후):
//     성직자 53.5/33.4/10.8 → 53.0/32.8/11.0, 도적 55.9/34.4/8.9 → 57.1/35.6/9.4, 음유시인 53.3/31.3/11.7 → 54.9/32.8/12.8,
//     정령술사 59.5/34.6/10.9 → 57.3/32.8/10.3, 공학자 54.5/32.4/10.0 → 52.9/32.1/10.8 (1챕터 통과 80.3/62.6/25.2 →
//     82.5/65.1/31.3), 격투가·총잡이·마법사·혈술사·방패기사 ±1.3 안.
// 2026-12-17 공학자 출시(3주차, 12-18) 전 마지막 확인 — 이미 나온 넷과 3주차에 열린 등반(A0·A5·A7). 처음 보는 시드 63000000, 2000판:
//     A0 공학자 54.6 · 넷 평균 55.7 (성직자 52.4 ~ 격투가 58.6)
//     A5 공학자 32.6 · 넷 평균 34.0 (총잡이 32.4 ~ 성직자 36.0)
//     A7 공학자 23.2 · 넷 평균 24.1 (검사·총잡이 22.4 ~ 격투가 26.0)
//   셋 다 넷의 범위 안, 평균보다 1%p쯤 아래(2000판 표준오차 ~1.1%p) — 손대지 않았다.
// 2026-12-18 지도 특수 칸·물약 26종 — 본편을 풍성하게 하되 승률은 그대로 두려고. 환경변수로 따로 끄고 켠다:
//   MAP_NODES=off(특수 칸 없던 때처럼) · MAP_STRONG=off · MAP_VAULT=off · NEW_POTIONS=off(16종) · ONLY_POTION=id(그 물약만)
//   손잡이 STRONG_HP·STRONG_STR·STRONG_GOLD·VAULT_COST(src/run/rules.ts MAP_NODE_TUNING).
//   지도 특수 칸 — A5, 직업당 600판, 시드 71000000, 둘 다 없음·물약 16종 32.2%에서 하나씩:
//     강한 엘리트(유물 하나 더) HP×1.3·힘 +2·골드 +25 → 35.9 · ×1.5·힘 +4 → 33.9 · ×1.6·힘 +5 → 32.7 ← 채택
//     잠긴 상자(HP를 내고 유물) 15% → 35.7 · 30% → 33.5 · 35% → 32.8 ← 채택
//     봇은 강한 엘리트를 HP 85% 넘을 때만, 상자는 연 뒤 HP 50% 이상일 때만 (SIM_MAP_NODES).
//   물약 — 그 물약만 나오게 한 A0(직업당 300판, 시드 72000000). 기존: 체력 58.1 · 재생 55.3 · 폭발 44.4
//     거인 최대 HP +5 63.2 → +3 55.6 · 광폭 55.4 · 돌가죽 52.6 · 철갑 금속화 4 49.7(→5, 다시 안 잼)
//     맹독 안개 중독 6 47.5(→8) · 흡혈 12 46.3(→16) · 불씨 안개 화상 4 45.0(→6) · 파쇄 취약 2 45.9 → 취약 3·약화 1 49.4
//     메아리 41.9 → 에너지 +1 더해 45.4 · 집중 40.2 → 에너지 +1 더해 44.8
//     열 종을 다 넣은 A5(600판): 32.2 → 30.6, 고친 뒤 30.7 — 새 물약이 옛 강한 물약(빙결·힘·체력)이 나올 자리를 나눠 갖는다.
//     특수 칸의 +1.1과 합쳐 거의 그대로라 더 올리지 않았다. 봇은 손패 물약(집중·메아리)을 서툴게 쓴다.
//   채택안 처음 보는 시드 73000000, 직업당 2000판 (전: 특수 칸 없음·물약 16종 → 후):
//     A0 54.8 → 56.7 (직업 범위 46.4~59.2 → 52.4~60.3 — HP가 넉넉해 특수 칸을 더 쓴다, 방패기사 46.4 → 52.4)
//     A5 32.8 → 32.7 (29.2~36.1 → 27.8~36.9)
//   A5에서 떨어진 둘을 시드 74000000으로 다시: 검사 33.0 → 33.0(잡음), 혈술사 33.1 → 29.1(진짜).
//     혈술사만 나눠 보니 강한 엘리트만 29.4 · 물약만 30.6 · 특수 칸 둘 31.2 — 스스로 HP를 깎는 직업이라 HP 85%에서 들어간
//     강한 엘리트가 비싸다(봇 기준). 아직 안 나온 직업(8주차)이고 범위 안이라 두었다 — 출시 전에 다시 볼 것.
// 2026-12-18 덱·유물에 반응하는 이벤트 선택지 32개 (조건이 맞을 때만 보인다). EVENT_REVEAL=off면 예전처럼.
//   처음 보는 시드 75000000, 직업당 2000판 (끔 → 켬): A0 57.3 → 57.6 · A5 33.3 → 34.0. 직업마다 -0.7 ~ +1.4,
//   가장 큰 둘이 격투가·도적·음유시인(+1.0~+1.4, A5). 대부분 원래 선택지와 비슷한 값어치에 대가만 바꾼 것이라 작다 — 두었다.
// 2026-12-18 이어지는 이야기 6개(EVENT_THREADS=off)·엘리트 변종 5종(ELITE_AFFIX=off, AFFIX_ONLY=종류, AFFIX_GOLD 등).
//   시드 76000000, 직업당 2000판 (둘 다 끔 → 이야기만 → 변종만): A0 58.2 → 58.3 → 55.2 · A5 33.9 → 33.9 → 30.0
//   이야기는 거의 그대로(지금 받을 것을 나중으로 미루는 거래라 값어치가 비슷하다). 변종이 무거웠다 — 하나씩(A5, 골드 +20):
//     가시 2·3·4 21.6 (총잡이 12.8 — 여러 번 치는 직업이 반사로 녹는다) · 금속화 33.6 · 의식 31.9 · HP ×1.3 32.1 · 힘 2·3·4 31.5
//   가시를 재생 6·8·10(33.4)으로 바꾸고 HP ×1.25·힘 1·2·3: 골드 +20 33.1 · +40 34.0 · (의식 1·힘 1·1·2·HP ×1.2 33.5)
//   골드 +30으로 정했다. 처음 보는 시드 77000000, 직업당 2000판 (둘 다 끔 → 둘 다 켬):
//     A0 57.8 → 58.1 (54.7~60.5) · A5 33.4 → 33.3 (27.6~38.3). 직업마다 -2.1 ~ +1.5 (격투가 A5 -2.1, 공학자 -1.9).
// 2026-12-21 보물 고블린(GOBLIN=off, GOBLIN_CHANCE, GOBLIN_GOLD)·챕터 도전 과제(GOALS=off, GOAL_GOLD, GOAL_HOARD).
//   고블린: 일반 전투 11.7%에 끼어든다. 봇은 고블린을 노려 치지 않아(목표 고르기가 그대로) 잡는 비율이 낮게 나온다 —
//     시작 덱 60판씩: 1챕터 13~97% · 2챕터 0~42% · 3챕터 0~12%. 챕터당 HP +14로는 3챕터에서 거의 못 잡아 +10으로 낮췄다.
//     실제 사람은 먼저 잡으려 할 테니 고블린 몫은 아래 숫자보다 크다.
//   과제: 봇이 이루는 비율 35% (세 직업 150판, 1~3챕터). 유물 셋·골드 셋.
//   처음 보는 시드 78000000, 직업당 2000판 (둘 다 끔 → 둘 다 켬):
//     A0 58.3 → 60.8 (+2.5, 직업마다 +0.7 ~ +3.9) · A5 33.4 → 35.5 (+2.1, 성직자 -0.1 ~ 총잡이 +3.6). 1챕터 통과율은 그대로.
//   지금까지의 "풍성하게, 승률은 그대로"와 달리 보상만 늘어 2%p쯤 오른다. 직업 편차는 A0 6.1 → 7.7%p · A5 10.0 → 10.5%p.
//   같은 날 나눠 재고 보상을 줄였다 (시드 78000000, 끔 58.3 / 33.4 기준, A0 / A5):
//     고블린만 58.9 / 34.3 · 둘 다(과제 유물) 60.8 / 35.5 · 과제를 전부 골드 75로 59.6 / 34.7 · 과제 유물을 보통 희귀도만 60.8 / 35.5
//     (시뮬은 고급 유물이 잠겨 있어 원래 보통만 나온다 — 해금한 사람에게는 조금 더 세다)
//     GOAL_RELIC=off GOAL_GOLD=50 · 고블린 15+10×챕터·물약: 59.3 / 34.5
//     GOAL_RELIC=on  GOAL_GOLD=40 · 고블린 10+10×챕터·물약 없음: 59.2 / 34.0 (유물이 +1%p쯤)
//     GOAL_RELIC=off GOAL_GOLD=40 · 고블린 10+10×챕터·물약 없음: 57.9 / 33.1 ← 고름
//     GOAL_RELIC=off GOAL_GOLD=30 · 고블린 15+10×챕터·물약 없음: 57.7 / 33.1
//   고블린 물약이 생각보다 컸다(+0.5%p쯤). 사람은 고블린을 노려 잡으니 시뮬에서 살짝 아래가 맞다고 봤다.
//   처음 보는 시드 79000000, 직업당 2000판 (둘 다 끔 → 고른 값): A0 57.5 → 57.1 (직업마다 -1.2 ~ +1.7)
//     · A5 33.6 → 33.2 (-1.7 ~ +1.3).
//
// 겨울 축제 선물 상자 (2026-12-22, season.ts · content/events.ts winter_gift) — 기간에 런마다 첫 이벤트 칸이 선물 상자다.
//   SEASON=winter로 켠다(시뮬 기본은 끔). GIFT=v1|v3|v4|v5로 숫자를 바꿔 잰다. 시드 80000000, 직업당 2000판, A0 / A5:
//     끔 57.5 / 33.2
//     처음 안 (빨강 물약+골드 30 · 초록 HP 10+무작위 강화 · 금빛 골드 60→유물): 59.1 / 35.2 (+1.6 / +2.0)
//     v1 (골드 20 · HP 8 · 골드 90→유물): 58.2 / 34.2     v3 (물약 · HP 10 · 골드 80→유물): 58.5 / 34.6
//     v4 (골드 20 · HP 8 · 골드 130→유물): 57.5 / 33.0 ← 고름     v5 (골드 15 · HP 6 · 골드 40→언커먼 카드): 56.0 / 32.0
//   평소 이벤트 하나를 밀어내고 들어오므로, 싼 유물이 있으면 그것만으로 +1%p쯤 오른다. 카드로 바꾸면 평소 이벤트보다 약해 내려간다.
//   처음 보는 시드 81000000 (끔 → v4): A0 56.1 → 56.2 (직업마다 -1.6 ~ +2.2) · A5 32.4 → 31.9 (-2.0 ~ +1.9).
//
// 인장·챕터 기류·상점 변종·새 이벤트 둘 (2026-12-23, content/seals.ts · run/currents.ts · rules.ts shopVariant · events.ts wandering_engraver·mirror_pond).
//   손잡이는 이 파일 아래 "인장·챕터 기류·상점 변종" 블록. 넷 다 끄면 그 전과 같은 런이다(끔 A5 33.2 = 겨울 축제 때 끔과 같음).
//   시드 80000000, 직업당 2000판. 끔 A0 57.6 / A5 33.2. 처음 안을 다 켜니 55.1 / 31.1 — 나눠 쟀다 (A5, 나머지는 끔):
//     기류만 31.7 · 상점 변종만 32.7 · 인장 새기기만 33.3 · 새 이벤트만 33.3
//   기류 하나씩 (CUR_ONLY — 세 챕터 모두 그 기류라 실제 영향은 약 1/6), A5:
//     황금 광맥 (골드 ×1.5 · 적 HP +8%) 27.5 → (골드 ×1.6 · 적 HP +3%) 32.9 ← 고름
//     핏빛 달 (보상 카드 4 · 모든 적 힘 +1) 26.9 · (엘리트·보스만 힘 +1) 28.9 · (엘리트만) 33.3 ← 고름 · (힘 없이 카드 4만) 35.2
//     순풍 (첫 턴 에너지 +1 · 휴식 회복 ×0.7) 38.6 · (×0.5) 37.9 · (×0.3) 36.8 — 첫 턴 에너지가 너무 세서 카드로 바꿈:
//          (첫 턴 카드 +2 · ×0.7) 34.3 · (카드 +1 · ×0.85) 33.8 ← 고름
//     장날 (상점 ×0.75 · 전투 골드 ×0.7) 34.9 · (골드 ×0.6) 34.4 · (골드 ×0.5) 33.9 → 마지막에 상점 ×0.8로 (따로 안 잼)
//     피의 전장 (나·모든 적 취약 1) 34.1 — 그대로
//     성역의 기운 (이기면 HP +4 · 적 HP +10%) 28.5 → (적 HP +5%) 33.2 ← 고름
//   상점 변종 하나씩 (SHOP_ONLY — 모든 상점이 그 변종이라 실제는 약 15%), A5:
//     교환상 34.6 · 물약 상인 32.6
//     저주 상인 27.6 (봇이 다 사서 저주 넷) → 봇이 하나만 사게: 29.4 · 반값→×0.4: 30.0 · 제거 반값: 30.6 ← 고름 · 둘 다: 30.8
//   고른 값 다 켜고: A0 58.1 / A5 34.0 (+0.5 / +0.8), 처음 보는 시드 82000000: 끔 57.7 / 33.0 → 58.6 / 33.6 (+0.9 / +0.6).
//   조금 높아서 순풍 (카드 +2·×0.7) → (카드 +1·×0.85), 장날 상점 ×0.75 → ×0.8, 인장 70 → 80골드, 카드 바꾸기 40·70 → 60·90골드:
//     시드 80000000: A0 57.6 → 57.6 (직업마다 -4.3 ~ +2.1) · A5 33.2 → 33.6 (-2.2 ~ +5.2)
//     처음 보는 시드 82000000: A0 57.7 → 58.1 (-2.2 ~ +2.6) · A5 33.0 → 33.2 (-1.0 ~ +2.0)
//   총잡이 A0이 두 시드 모두 내려갔다 (57.7 → 53.4, 56.7 → 54.5). A5는 +1.3 / -0.9라 잡음일 수 있다 — 다음에 볼 것.
//
// 전장 물체·동행 용병·카드 숙련 (2026-12-24, content/field-objects.ts · companions.ts · mastery.ts).
//   손잡이는 이 파일 아래 "전장 물체·동행 용병·카드 숙련" 블록. 셋 다 끄면 그 전과 같은 런이다(끔 A0 57.6 = 12-23 고른 값과 같음).
//   시드 80000000, 직업당 2000판. 끔 A0 57.6 / A5 33.6. 처음 안(물체 30% · 용병 4전투 70골드 · 숙련 8번 +2) 다 켜니 59.3 / 35.3.
//   나눠 쟀다 (A0, 나머지는 끔): 물체만 56.8 (-0.8) · 용병만 57.7 (+0.1) · 숙련만 60.0 (+2.4, 방패기사 +4.8 · 마법사 +4.2)
//   물체 하나씩 (FIELD_ONLY — 물체가 나오는 전투마다 그것, A5, 용병·숙련 끔): 샘 34.0 · 화약통 33.7 · 토템 31.3 · 깃발 31.4
//     — 샘·화약통은 덤, 토템·깃발은 위협. 섞이면 조금 어려워진다.
//   숙련 (다 켜고, A0): 8번 +1 58.2 · 10번 +2 58.5 · 10번 +1 57.8 · 12번 +2 58.0 (A5 34.0)
//     12번 +2를 처음 보는 시드 82000000에서: 끔 58.1 / 33.2 / A10 7.6 → 58.7 / 34.0 / 7.4. 성직자가 두 시드 모두 +3~4.
//   갬블러는 카드 40장 중 0장, 혈술사·정령술사는 흡혈 카드가 숙련이 안 됐다 — 주사위 카드(눈마다 +1)와 흡혈을 넣고 다시:
//     12번 +2 58.2 / 34.3 · 막기만 +1 58.1 / 34.2 · 14번 +2 57.7 / 33.8 ← 고름 (성직자 A5는 여전히 +2.8 — 다음에 볼 것)
//   고른 값(물체 30% · 용병 4전투 · 숙련 14번 +2) 처음 보는 시드 82000000: 끔 → 켬 A0 58.1 → 58.6 (직업마다 -1.0 ~ +3.2)
//     · A5 33.2 → 33.6 (-1.0 ~ +2.4) · A10 7.6 → 7.3 (-1.7 ~ +1.2). 성직자가 가장 많이 오른다.
// 2026-12-28 성직자 숙련 쏠림. 시드 86000000, 2000판, MASTERY=off → 켬(나머지 켠 채):
//   평균 A0 57.2 → 58.3 · A5 32.5 → 34.0 · A10 7.3 → 7.7, 성직자 55.0 → 57.8 · 36.0 → 39.1(A5 1위) · 11.2 → 12.0.
//   카드 쪽 버그는 아니었다(성직자 숙련 가능 카드 21/37로 다른 직업과 비슷, 시작 덱에 숙련되는 카드 하나는 원래 여섯 직업이 다 같다).
//   숙련 전부터 A5·A10 1위였으므로 숙련을 건드리지 않고 등반 HP 보정만 [-1,-10] → [-4,-15](state.ts ASC_HP_ADJ 주석).
//   처음 보는 시드 88000000, 바꾸기 전과 나란히: A5 38.6 → 36.0 · A7 25.4 → 23.3 · A10 11.4 → 9.3.
// 2026-12-28 앱의 광고 보상(일반 던전 부활·상점 카드 새로 뽑기)을 봇이 늘 쓴다고 칠 때. 시드 92000000, 출시 일곱 직업 평균, 직업당 2000판:
//     광고 없음 A0 56.8 · A5 32.9 · A10 7.3
//     AD_SHOP=1   57.2 · 33.1 · 7.4   (직업별 -0.4~+1.4, 잡음 폭. 새로 뽑은 쪽이 좋을 때만 쓰는 후한 상한)
//     AD_REVIVE=1 58.9 · 34.9 · 8.2   (직업별 A0 +1.7~+2.8 · A5 +1.3~+2.9 · A10 +0.5~+1.3)
//   한 판에 한 번 HP 절반이라 승률은 2%p쯤만 오른다. 직업 쏠림도 없어 손잡이는 그대로 두었다.

// 갈림길·4챕터 새 적 (2026-12-30)
// 2챕터를 두 지역으로 나누고 새 적 일곱·지역 이벤트 넷을 넣었다. 목표는 어느 길이든 예전 2챕터(REGION=off)와 같은 난이도.
//   첫 안(시드 1000, 600판) A0 예전 57.0 / 제련소 54.5 / 기록고 53.8, A5 33.4 / 30.9 / 30.5 — 둘 다 2.5~3%p 어려웠다.
//   조합마다 만난 수로 나눈 사망률(A3, 250판, 시드 5000): 봉인된 사서+촛대 필경사 11.9%, 압착기+방패 그렘린 9.8%(다른 엘리트는
//   0~4%), 용광로 군주 18.1%(파수꾼 7.8 · 수장고 군주 10.5). 엘리트 두 조합을 빼고 용광로 군주 HP 285~297 → 266~278,
//   사서 126~136 → 122~132.
//   고친 뒤, 처음 보는 시드 170000000, 1000판: A0 57.4 / 56.7 / 57.2, A5 33.8 / 32.9 / 33.1 (A0 직업별로도 ±3.5%p 안).
// 4챕터(CH4=1, A0, 300판, 시드 5000): 새 일반·엘리트는 예전 적처럼 봇이 거의 안 죽는다(사망 0%, 예전은 타이탄 0.6%) — 그대로 두었다.
//   같이 드러난 것: 진엔딩 보스 넷의 차이가 크다. 차원의 지배자 99.0% · 공허의 화신 97.5% · 시간의 군주 60.8% ·
//   별을 삼키는 자 20.7%가 봇을 죽인다. 같은 날 넷을 맞췄다 — 기록은 src/content/enemies.ts TRUE_BOSS_TUNING 위.
import { pad, pct, CLASS_NAME } from './shim';

const { reportRuns, SIM_MAP_NODES, SIM_EVENTS } = await import('../src/sim/run-sim');
if (process.env.EVENT_REVEAL === 'off') SIM_EVENTS.reveal = false;
if (process.env.EVENT_THREADS === 'off') SIM_EVENTS.threads = false;
// ELITE_AFFIX=off: 엘리트 변종 없이 (2026-12-18). AFFIX_GOLD=0 등으로 손잡이를 바꿔 잰다
if (process.env.ELITE_AFFIX === 'off') (await import('../src/map/map')).MAP_AFFIX.on = false;
// AFFIX_ONLY=regen: 모든 변종을 그 하나로 — 변종 하나의 무게를 잰다
if (process.env.AFFIX_ONLY) (await import('../src/map/map')).MAP_AFFIX.only = process.env.AFFIX_ONLY as never;
{
  const { ELITE_AFFIX_TUNING } = await import('../src/content/elite-affixes');
  // AFFIX_SPIKED=1,2,3 처럼 챕터별 값
  for (const k of ['regen', 'armored', 'zealous', 'savage'] as const) {
    const v = process.env[`AFFIX_${k.toUpperCase()}`];
    if (v) ELITE_AFFIX_TUNING[k] = v.split(',').map(Number);
  }
  if (process.env.AFFIX_GOLD) ELITE_AFFIX_TUNING.gold = Number(process.env.AFFIX_GOLD);
  if (process.env.AFFIX_GIANT) ELITE_AFFIX_TUNING.giantHpMult = Number(process.env.AFFIX_GIANT);
}
// GOALS=off: 챕터 도전 과제 없이 (2026-12-21). GOAL_GOLD·GOAL_HOARD로 손잡이
if (process.env.GOALS === 'off') (await import('../src/run/chapter-goals')).CHAPTER_GOALS.on = false;
{
  const { GOAL_TUNING } = await import('../src/run/chapter-goals');
  if (process.env.GOAL_GOLD) GOAL_TUNING.gold = Number(process.env.GOAL_GOLD);
  if (process.env.GOAL_HOARD) GOAL_TUNING.hoard = Number(process.env.GOAL_HOARD);
  if (process.env.GOAL_RELIC) GOAL_TUNING.relics = process.env.GOAL_RELIC === 'on';
  if (process.env.GOAL_RARITY) GOAL_TUNING.relicRarity = process.env.GOAL_RARITY.split(',');
}
// GOBLIN=off: 보물 고블린 없이 (2026-12-21). GOBLIN_CHANCE·GOBLIN_GOLD로 손잡이
if (process.env.GOBLIN === 'off') (await import('../src/run/rules')).MAP_GOBLIN.on = false;
{
  const { TREASURE_GOBLIN } = await import('../src/content/enemies');
  if (process.env.GOBLIN_CHANCE) TREASURE_GOBLIN.chance = Number(process.env.GOBLIN_CHANCE);
  if (process.env.GOBLIN_GOLD) TREASURE_GOBLIN.gold = Number(process.env.GOBLIN_GOLD);
  if (process.env.GOBLIN_PERCH) TREASURE_GOBLIN.goldPerCh = Number(process.env.GOBLIN_PERCH);
  if (process.env.GOBLIN_POTION) TREASURE_GOBLIN.potion = process.env.GOBLIN_POTION === 'on';
}
// GIFT=v1|v3: 겨울 축제 선물 상자(content/events.ts winter_gift)의 숫자를 바꿔 잰다. 켜는 건 SEASON=winter (2026-12-22)
if (process.env.GIFT) {
  const { EVENT_DEFS } = await import('../src/content/events');
  const ev = EVENT_DEFS.find((e) => e.id === 'winter_gift')!;
  const V: Record<string, [unknown[], unknown[], number]> = {
    v1: [[{ kind: 'gold', amount: 20 }], [{ kind: 'heal', amount: 8 }], 90],
    v3: [[{ kind: 'add_potion' }], [{ kind: 'heal', amount: 10 }], 80],
    v4: [[{ kind: 'gold', amount: 20 }], [{ kind: 'heal', amount: 8 }], 130],
    v5: [[{ kind: 'gold', amount: 15 }], [{ kind: 'heal', amount: 6 }], 40],
  };
  const [red, green, cost] = V[process.env.GIFT];
  ev.choices[0].effects = red as never;
  ev.choices[1].effects = green as never;
  ev.choices[2].condition = { kind: 'min_gold', amount: cost };
  // v5는 금빛 상자가 유물 대신 언커먼 카드
  ev.choices[2].effects = [{ kind: 'lose_gold', amount: cost }, process.env.GIFT === 'v5' ? { kind: 'add_card', rarity: 'uncommon' } : { kind: 'add_random_relic' }];
}
// MAP_NODES=off: 지도 특수 칸(강한 엘리트·잠긴 상자)이 없던 때처럼 — 전후 비교용 (2026-12-18)
// 인장·챕터 기류·상점 변종 (2026-12-23). 넷 다 off면 그 전과 같은 런이다.
//   CURRENTS=off · CUR_ONLY=<기류 id> · SHOP_VARIANT=off · SHOP_ONLY=trader|apothecary|cursed · SEAL=off · NEW_EVENTS=off
//   CUR_<손잡이>=숫자 (CURRENT_TUNING), SHOP_<손잡이>=숫자 (SHOP_TUNING), SEAL_GUARD·SEAL_FLAME=숫자
{
  const { CURRENT_TUNING } = await import('../src/run/currents');
  if (process.env.CURRENTS === 'off') CURRENT_TUNING.on = false;
  if (process.env.CUR_ONLY) CURRENT_TUNING.only = process.env.CUR_ONLY as never;
  for (const k of Object.keys(CURRENT_TUNING)) {
    const v = process.env[`CUR_${k}`];
    if (v !== undefined) (CURRENT_TUNING as Record<string, unknown>)[k] = Number(v);
  }
  const { SHOP_TUNING } = await import('../src/run/rules');
  if (process.env.SHOP_VARIANT === 'off') SHOP_TUNING.variantChance = 0;
  if (process.env.SHOP_ONLY) { SHOP_TUNING.only = process.env.SHOP_ONLY as never; SHOP_TUNING.variantChance = 1; }
  for (const k of Object.keys(SHOP_TUNING)) {
    const v = process.env[`SHOP_${k}`];
    if (v !== undefined) (SHOP_TUNING as Record<string, unknown>)[k] = v.includes(',') ? v.split(',').map(Number) : Number(v);
  }
  const { SIM_SHOP } = await import('../src/sim/run-sim');
  if (process.env.SEAL === 'off') SIM_SHOP.seal = false;
  const { SEAL_TUNING } = await import('../src/content/seals');
  if (process.env.SEAL_GUARD) SEAL_TUNING.guardBlock = Number(process.env.SEAL_GUARD);
  if (process.env.SEAL_FLAME) SEAL_TUNING.flameBurn = Number(process.env.SEAL_FLAME);
  if (process.env.NEW_EVENTS === 'off') {
    const { EVENT_DEFS } = await import('../src/content/events');
    for (const id of ['wandering_engraver', 'mirror_pond']) {
      const i = EVENT_DEFS.findIndex((e) => e.id === id);
      if (i >= 0) EVENT_DEFS.splice(i, 1);
    }
  }
}
// 전장 물체·동행 용병·카드 숙련 (2026-12-24). 셋 다 off면 그 전과 같은 런이다.
//   FIELD=off · FIELD_ONLY=<물체 id> · FIELD_<손잡이>=숫자 (FIELD_TUNING)
//   COMPANION=off · COMPANION_ONLY=<용병 id> · COMP_<손잡이>=숫자 (COMPANION_TUNING)
//   MASTERY=off · MASTERY_<손잡이>=숫자 (MASTERY_TUNING)
{
  const { FIELD_TUNING } = await import('../src/content/field-objects');
  if (process.env.FIELD === 'off') FIELD_TUNING.on = false;
  if (process.env.FIELD_ONLY) { FIELD_TUNING.only = process.env.FIELD_ONLY as never; }
  for (const k of Object.keys(FIELD_TUNING)) {
    const v = process.env[`FIELD_${k}`];
    if (v !== undefined) (FIELD_TUNING as Record<string, unknown>)[k] = Number(v);
  }
  const { COMPANION_TUNING } = await import('../src/content/companions');
  if (process.env.COMPANION === 'off') COMPANION_TUNING.on = false;
  if (process.env.COMPANION_ONLY) COMPANION_TUNING.only = process.env.COMPANION_ONLY as never;
  for (const k of Object.keys(COMPANION_TUNING)) {
    const v = process.env[`COMP_${k}`];
    if (v !== undefined) (COMPANION_TUNING as Record<string, unknown>)[k] = Number(v);
  }
  const { MASTERY_TUNING } = await import('../src/content/mastery');
  if (process.env.MASTERY === 'off') MASTERY_TUNING.on = false;
  for (const k of Object.keys(MASTERY_TUNING)) {
    const v = process.env[`MASTERY_${k}`];
    if (v !== undefined) (MASTERY_TUNING as Record<string, unknown>)[k] = Number(v);
  }
}
if (process.env.MAP_NODES === 'off') SIM_MAP_NODES.on = false;
if (process.env.MAP_STRONG === 'off') SIM_MAP_NODES.strong = false;
if (process.env.MAP_VAULT === 'off') SIM_MAP_NODES.vault = false;
{ // 특수 칸 손잡이 (src/run/rules.ts MAP_NODE_TUNING): STRONG_HP=1.5 STRONG_STR=3 STRONG_GOLD=0 VAULT_COST=0.25
  const { MAP_NODE_TUNING } = await import('../src/run/rules');
  if (process.env.STRONG_HP) MAP_NODE_TUNING.strongHpMult = Number(process.env.STRONG_HP);
  if (process.env.STRONG_STR) MAP_NODE_TUNING.strongStr = Number(process.env.STRONG_STR);
  if (process.env.STRONG_GOLD) MAP_NODE_TUNING.strongGold = Number(process.env.STRONG_GOLD);
  if (process.env.VAULT_COST) MAP_NODE_TUNING.vaultHpCost = Number(process.env.VAULT_COST);
  if (process.env.VAULT_MIN) SIM_MAP_NODES.vaultMinHp = Number(process.env.VAULT_MIN);
}
// ONLY_POTION=id: 그 물약만 나온다 — 물약 하나의 값을 잰다 (2026-11-30 방식)
if (process.env.ONLY_POTION) {
  const { POTION_LIST } = await import('../src/content/potions');
  for (let i = POTION_LIST.length - 1; i >= 0; i--) if (POTION_LIST[i].id !== process.env.ONLY_POTION) POTION_LIST.splice(i, 1);
}
// NEW_POTIONS=off: 2026-12-18에 더한 물약 열 종을 뺀다 (물약 16종이던 때처럼)
if (process.env.NEW_POTIONS === 'off') {
  const { POTION_LIST } = await import('../src/content/potions');
  const added = ['iron_potion', 'vampire_potion', 'fury_potion', 'giant_potion', 'toxic_mist', 'ember_mist', 'stoneskin_potion', 'shatter_potion', 'clarity_potion', 'echo_potion'];
  for (let i = POTION_LIST.length - 1; i >= 0; i--) if (added.includes(POTION_LIST[i].id)) POTION_LIST.splice(i, 1);
}
// 앱의 광고 보상 (2026-12-28) — 봇이 늘 쓴다고 치고 잰다. AD_REVIVE=1 쓰러지면 한 번 HP 절반으로 다시, AD_SHOP=1 상점마다 카드 새로 뽑기
{
  const { SIM_ADS } = await import('../src/sim/run-sim');
  if (process.env.AD_REVIVE) SIM_ADS.revive = true;
  if (process.env.AD_SHOP) SIM_ADS.shop = true;
}
{ // 2챕터 갈림길 REGION=off|foundry|archive (기본은 시드마다 번갈아)
  const { SIM_REGION, SIM_CHAPTERS } = await import('../src/sim/run-sim');
  if (process.env.REGION) SIM_REGION.pick = process.env.REGION as never;
  if (process.env.CH4) SIM_CHAPTERS.last = 4; // 진엔딩 챕터까지 — 승률이 "진엔딩까지 깬 비율"이 된다
}
{ // 두 번째 시작 (content/alt-starts.ts): ALT_START=1, 효과 값 ALT_riposte=5, 시작 HP 차이 ALT_HP=-4 (모든 단계에 더한다)
  const { SIM_START } = await import('../src/sim/run-sim');
  const { ALT_TUNING, ALT_STARTS } = await import('../src/content/alt-starts');
  if (process.env.ALT_START) SIM_START.alt = true;
  for (const k of Object.keys(ALT_TUNING)) {
    const v = process.env[`ALT_${k}`];
    if (v !== undefined) (ALT_TUNING as Record<string, number>)[k] = Number(v);
  }
  if (process.env.ALT_HP) for (const s of Object.values(ALT_STARTS)) s.hp = s.hp.map((h) => h + Number(process.env.ALT_HP)) as typeof s.hp;
}
const { ALL_CLASSES } = await import('../src/sim/simulator');

const runs = Number(process.argv[2] ?? 2000);
const lvl = Number(process.argv[3] ?? 10);
const seedBase = Number(process.argv[4] ?? 1000);

// SIM_CLASSES=thief,knight처럼 직업을 좁히면 직업마다 따로 띄워 동시에 돌릴 수 있다.
const only = process.env.SIM_CLASSES?.split(',');
const rows = ALL_CLASSES
  .filter((c) => !only || only.includes(c))
  .map((cls) => ({ cls, r: reportRuns(cls, runs, lvl, seedBase) }))
  .sort((a, b) => a.r.winRate - b.r.winRate);

console.log(`\nA${lvl} · 직업당 ${runs}판${seedBase !== 1000 ? ` · 시드 ${seedBase}부터` : ''}\n`);
console.log(pad('캐릭터', 12) + '승률'.padStart(8) + 'ch1통과'.padStart(10) + '  챕터  주요 사인');
console.log('─'.repeat(60));
for (const { cls, r } of rows) {
  console.log(pad(CLASS_NAME[cls] ?? cls, 12) + pct(r.winRate).padStart(8)
    + pct(r.clearedCh1).padStart(10) + `  ${r.avgChapter.toFixed(2)}  ${r.topKiller}`);
}
console.log('─'.repeat(60));
const ws = rows.map((r) => r.r.winRate);
console.log(`평균 ${pct(ws.reduce((a, b) => a + b, 0) / ws.length)}`
  + `  편차 ${((Math.max(...ws) - Math.min(...ws)) * 100).toFixed(1)}%p`
  + `  배율 ${(Math.max(...ws) / Math.min(...ws)).toFixed(1)}x\n`);
