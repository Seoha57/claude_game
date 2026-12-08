// 무엇에 죽는가 — 전 직업을 돌려 사망 원인(조우 조합)을 센다. 새 적을 넣고 어느 조합이 튀는지 볼 때 쓴다.
//
//   npx vite-node tools/killer-sim.ts 300 0            # 직업당 300판, A0
//   npx vite-node tools/killer-sim.ts 300 5 8500000    # + 시드 시작값
//   SIM_STAGE=0 npx vite-node tools/killer-sim.ts 300 0  # 출시 단계 일정대로(새 적 없이) — 전후 비교
import './shim';
import { pad } from './shim';

const { simulateRun } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');
const { ENEMY_INDEX } = await import('../src/content/enemies');

const runs = Number(process.argv[2] ?? 300);
const asc = Number(process.argv[3] ?? 0);
const seedBase = Number(process.argv[4] ?? 1000);

const killers = new Map<string, number>();
let deaths = 0, total = 0;
for (const cls of ALL_CLASSES) {
  for (let i = 0; i < runs; i++) {
    const o = simulateRun(cls, seedBase + i * 7919, asc);
    total++;
    if (o.result === 'won') continue;
    deaths++;
    const key = o.killedBy.join('+') || '?';
    killers.set(key, (killers.get(key) ?? 0) + 1);
  }
}

const label = (key: string) => {
  const first = key.split('+')[0];
  const info = ENEMY_INDEX[first];
  return info ? `ch${info.chapter} ${info.kind}` : '';
};
console.log(`\n사망 원인 · 직업 ${ALL_CLASSES.length}개 × ${runs}판 · A${asc} · 시드 ${seedBase} · 사망 ${deaths}/${total}\n`);
for (const [key, n] of [...killers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
  console.log(`${pad(key, 44)} ${pad(label(key), 12)} ${String(n).padStart(5)}  ${((n / deaths) * 100).toFixed(1).padStart(5)}%`);
}
