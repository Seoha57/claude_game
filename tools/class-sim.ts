// 직업 하나만 잰다 — 새 직업 손잡이를 맞출 때 열 직업을 매번 다 돌리지 않으려고 (2026-12-08 방패기사).
// 다른 직업과 비교하는 최종 확인은 sim:level(직업당 2000판)로 한다.
//
//   npm run sim:class -- knight 2000 0,5,10          # 등반 여럿을 쉼표로
//   npm run sim:class -- knight 2000 0 7600000       # 시드 시작값을 바꿔서 (검증용)

import { CLASS_NAME } from './shim';

const { reportRuns } = await import('../src/sim/run-sim');

const cls = (process.argv[2] ?? 'knight') as Parameters<typeof reportRuns>[0];
const runs = Number(process.argv[3] ?? 2000);
const levels = (process.argv[4] ?? '0').split(',').map(Number);
const seedBase = Number(process.argv[5] ?? 1000);

for (const lvl of levels) {
  const r = reportRuns(cls, runs, lvl, seedBase);
  console.log(`${CLASS_NAME[cls] ?? cls} A${lvl} · ${runs}판${seedBase !== 1000 ? ` · 시드 ${seedBase}부터` : ''}: `
    + `승률 ${(r.winRate * 100).toFixed(1)}%  ch1통과 ${(r.clearedCh1 * 100).toFixed(1)}%  챕터 ${r.avgChapter.toFixed(2)}  `
    + `시간초과 ${r.timeouts}  주요 사인 ${r.topKiller}`);
}
