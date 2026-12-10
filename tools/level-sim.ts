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

import { pad, pct, CLASS_NAME } from './shim';

const { reportRuns } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');

const runs = Number(process.argv[2] ?? 2000);
const lvl = Number(process.argv[3] ?? 10);
const seedBase = Number(process.argv[4] ?? 1000);

const rows = ALL_CLASSES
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
