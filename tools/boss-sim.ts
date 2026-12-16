// 보스·엘리트 조우당 사망률 — killer-sim은 "무엇에 죽었나"를 세지만 자주 나오는 적일수록 많이 잡혀서
// 어려운지 흔한지 구별이 안 된다. 여기서는 만난 횟수로 나눠 직업별로 본다 (2026-12-16).
//
//   npx vite-node tools/boss-sim.ts 300 0 10100000          # 직업당 300판, A0, 시드
//   SIM_CLASSES=thief,knight npx vite-node tools/boss-sim.ts 300 5
//
// 2026-12-16 (300판 × 12직업, 시드 10100000, A0 / A5 — 같은 챕터 보스끼리 비교):
//   챕터 1  헥사고스트 25.8/43.8 · 흑요암 골렘 25.1/42.2 · 고블린 왕 23.3/35.9 · 광폭한 도살자 5.1/15.5
//   챕터 2  고대 룬술사 17.5/31.2 · 거울 여왕 10.0/19.3 · 시계탑 파수꾼 6.9/9.4 · 열풍의 망령 5.2/14.7 · 수장고 군주 0.3/3.0
//   챕터 3  심연의 군림자 61.1/69.8 · 공허의 심장 61.0/66.7 · 역병 의사 37.5/52.3 · 죽음의 사도 23.1/40.9
//   엘리트는 어느 챕터든 0~4% — 보스만 손봤다. 군림자·심장은 가시(5·4)가 다단 공격 직업을 80~100% 죽였다
//   (도적 89~100%, 격투가 80~91%). 역병 의사는 방패기사를 81~91% (중독이 방어도를 지나간다) — 정체성으로 두었다.
//   고친 뒤(같은 시드, A0 / A5): 챕터 1 22.6~24.2 · 도살자 14.4/28.0, 챕터 2 수장고 군주 6.3/11.9,
//   챕터 3 38.0~44.2 / 49.5~63.7. 가시를 줄이자 챕터 3 평균이 45.6 → 35로 너무 쉬워져서 넷 다 HP를 올려 되돌렸다.
import './shim';
import { pad } from './shim';

const { simulateRun, RUN_SIM_HOOKS } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');
const { ENEMY_INDEX } = await import('../src/content/enemies');

const runs = Number(process.argv[2] ?? 300), asc = Number(process.argv[3] ?? 0), seedBase = Number(process.argv[4] ?? 1000);
const only = process.env.SIM_CLASSES?.split(',');
const enc = new Map<string, number>(), dead = new Map<string, number>();
const perCls = new Map<string, Map<string, [number, number]>>();
let cur = '';
RUN_SIM_HOOKS.onFight = (ids, kind) => {
  if (kind !== 'boss' && kind !== 'elite') return;
  const k = ids.join('+');
  enc.set(k, (enc.get(k) ?? 0) + 1);
  const m = perCls.get(cur)!; const v = m.get(k) ?? [0, 0]; v[0]++; m.set(k, v);
};
for (const cls of ALL_CLASSES.filter((c) => !only || only.includes(c))) {
  cur = cls; perCls.set(cls, new Map());
  for (let i = 0; i < runs; i++) {
    const o = simulateRun(cls, seedBase + i * 7919, asc);
    if (o.result === 'won') continue;
    const k = o.killedBy.join('+');
    if (!enc.has(k)) continue;
    dead.set(k, (dead.get(k) ?? 0) + 1);
    const v = perCls.get(cls)!.get(k); if (v) v[1]++;
  }
}
const lab = (k: string) => { const i = ENEMY_INDEX[k.split('+')[0]]; return i ? `ch${i.chapter} ${i.kind}` : ''; };
const rate = (k: string) => (dead.get(k) ?? 0) / enc.get(k)!;
console.log(`\n보스·엘리트 조우당 사망률 · A${asc} · 직업당 ${runs}판 · 시드 ${seedBase}\n`);
const keys = [...enc.keys()].filter((k) => enc.get(k)! >= 30).sort((a, b) => lab(a).localeCompare(lab(b)) || rate(b) - rate(a));
const cls = [...perCls.keys()];
console.log(`${pad('조우', 34)} ${pad('', 10)} ${'만남'.padStart(5)} ${'사망률'.padStart(6)}  ` + cls.map((c) => c.slice(0, 5).padStart(6)).join(''));
for (const k of keys) {
  const row = cls.map((c) => { const v = perCls.get(c)!.get(k); return v && v[0] >= 8 ? `${Math.round((v[1] / v[0]) * 100)}%`.padStart(6) : '     -'; }).join('');
  console.log(`${pad(k, 34)} ${pad(lab(k), 10)} ${String(enc.get(k)).padStart(5)} ${(rate(k) * 100).toFixed(1).padStart(5)}%  ${row}`);
}
