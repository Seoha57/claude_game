// 무한 던전: "영구 데미지 증가(scaling)" 카드가 있는 덱과 없는 덱의 도달 웨이브를 직업별로 비교한다.
//
//   npx vite-node tools/endless-scaling.ts 300 13       # 직업당 300런, 시드 13부터
//   npx vite-node tools/endless-scaling.ts 300 13 100   # 무한 던전에서 봇이 scaling 카드를 먼저 낸다
//
// 세 번째 값은 simulator.ts SIM_KNOBS.scalingFirst — 무한 던전 동안만 건다(본편 결과·입장 덱은 같다).
// 결과와 해석은 tools/endless-sim.ts 머리 주석 2026-12-01.
import { simulateRun, simulateEndless } from '../src/sim/run-sim';
import { ALL_CLASSES, SIM_KNOBS } from '../src/sim/simulator';
const KNOB = Number(process.argv[4] ?? 0);
import { getRun } from '../src/state';
import { CARD_DEFS } from '../src/content/cards';
const N = Number(process.argv[2] ?? 200), SEED = Number(process.argv[3] ?? 13), ASC = 0;
const { reportEndless } = await import('../src/sim/run-sim');
reportEndless('swordmaster', 0); // 시뮬 해금 상태를 맞춘다 (reportEndless와 같은 조건)
const scalingIds = Object.keys(CARD_DEFS).filter((id) => CARD_DEFS[id].scaling);
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
let all: { cls: string; has: boolean; n: number; wave: number; bonus: number }[] = [];
for (const cls of ALL_CLASSES) {
  for (let i = 0; i < N; i++) {
    if (simulateRun(cls, i * 7919 + SEED, ASC).result !== 'won') continue;
    const run = getRun();
    const sc = run.player.deck.filter((c) => CARD_DEFS[c.defId]?.scaling);
    SIM_KNOBS.scalingFirst = KNOB; // 무한 던전에서만 (본편 결과·입장 덱은 같게)
    const out = simulateEndless(run);
    SIM_KNOBS.scalingFirst = 0;
    const bonus = run.player.deck.filter((c) => CARD_DEFS[c.defId]?.scaling).reduce((s, c) => s + (c.bonusDamage ?? 0), 0);
    all.push({ cls, has: sc.length > 0, n: sc.length, wave: out.wavesCleared, bonus });
  }
}
console.log(`scaling cards in game: ${scalingIds.length}`);
console.log('class        runs  with%   wave(with)  wave(without)  diff   bonus@end(with)');
for (const cls of ALL_CLASSES) {
  const r = all.filter((x) => x.cls === cls), w = r.filter((x) => x.has), wo = r.filter((x) => !x.has);
  console.log(`${cls.padEnd(12)} ${String(r.length).padStart(4)}  ${(100 * w.length / r.length).toFixed(0).padStart(4)}%   ${avg(w.map((x) => x.wave)).toFixed(1).padStart(8)}   ${avg(wo.map((x) => x.wave)).toFixed(1).padStart(10)}   ${(avg(w.map((x) => x.wave)) - avg(wo.map((x) => x.wave))).toFixed(1).padStart(5)}   ${avg(w.map((x) => x.bonus)).toFixed(0).padStart(6)}`);
}
const w = all.filter((x) => x.has), wo = all.filter((x) => !x.has);
console.log(`ALL          ${all.length}  ${(100 * w.length / all.length).toFixed(0)}%   ${avg(w.map((x) => x.wave)).toFixed(1)}   ${avg(wo.map((x) => x.wave)).toFixed(1)}`);
// 깊이 간 런(상위 20%)에서 scaling 카드 비율
const sorted = all.slice().sort((a, b) => b.wave - a.wave); const top = sorted.slice(0, Math.ceil(all.length * 0.2)), bot = sorted.slice(-Math.ceil(all.length * 0.2));
console.log(`top20% waves>=${top[top.length - 1].wave}: with scaling ${(100 * top.filter((x) => x.has).length / top.length).toFixed(0)}%  | bottom20%: ${(100 * bot.filter((x) => x.has).length / bot.length).toFixed(0)}%`);
for (const k of [0, 1, 2, 3]) { const g = all.filter((x) => (k < 3 ? x.n === k : x.n >= 3)); console.log(`scaling cards ${k}${k === 3 ? '+' : ''}: runs ${g.length}, avg wave ${avg(g.map((x) => x.wave)).toFixed(1)}`); }
