// 초보자의 첫 판 (2026-12-28) — 다른 시뮬의 봇은 카드를 꽤 잘 낸다. 처음 온 사람은 어디서 지나?
//
//   npm run sim:novice -- 2000            # 처음 열린 직업 셋, A0, 직업당 2000판
//   npm run sim:novice -- 2000 77000000   # 다른 시드
//
// 손잡이는 하나: 판단(카드·표적·길·보상·모닥불·축복·이벤트·상점·물약) 하나하나를 p의 확률로 아무렇게나 한다
// (src/sim/simulator.ts SIM_NOVICE). p=0은 다른 시뮬과 같은 봇, p=1은 화면에 있는 것을 아무거나 누르는 사람이다.
// 실제 초보는 그 사이 어딘가다. 기본은 도적까지 나온 정식 출시 날의 내용(SIM_STAGE=4)으로 잰다.
//
// 결과 (2026-12-28, 직업당 2000판, 시드 51000000 / 아무렇게나 50% · 75%):
//   1챕터를 넘긴 비율  검사 40.2 · 24.4   격투가 58.7 · 40.2   성직자 68.7 · 57.9   (잘하는 봇: 65.5 · 80.8 · 79.5)
//   5층 전에 진 비율   검사 4.3 · 6.0     격투가 0.9 · 1.8     성직자 3.1 · 3.8 — 시작하자마자 지는 일은 드물고, 대개 1챕터 보스에서 진다
//   검사는 처음 화면에 골라져 있는데 셋 중 대충 할 때 가장 약하다. 잘하는 봇끼리 맞춘 HP라 회복이 있는 성직자가 실수를 더 봐준다.
//   첫 판에 HP를 더 준다면(NOVICE_HP, 시드 83000000) 검사의 1챕터 통과: 50%에서 41.1 → +10 49.1 → +20 56.8, 75%에서 26.0 → 31.7 → 39.0.
//   그래도 성직자(69.1 · 58.7)에 못 미친다. 게임에는 아무것도 바꾸지 않았다.
// 특정 숫자를 "초보 승률"이라고 읽지 말고, 실력에 따라 어디서 막히는지와 바꾸기 전후를 비교하는 데 쓴다.
process.env.SIM_STAGE ??= '4';
const { pad, pct, CLASS_NAME } = await import('./shim');
const { simulateRun } = await import('../src/sim/run-sim');
const { SIM_NOVICE } = await import('../src/sim/simulator');
const { getRun, BASE_HP } = await import('../src/state');
const { ENEMY_DEFS } = await import('../src/content/enemies');
const { makeRng } = await import('../src/rng');

const runs = Number(process.argv[2] ?? 2000);
const seedBase = Number(process.argv[3] ?? 51_000_000);
const levels = (process.env.NOVICE ?? '0,0.25,0.5,0.75,1').split(',').map(Number);
const classes = (process.env.SIM_CLASSES ?? 'swordmaster,fighter,priest').split(',');

// NOVICE_HP=15: 시작 최대 HP를 더 준다면 ("첫 판만 도와주기"의 값을 재는 손잡이 — 게임에는 없다)
const extraHp = Number(process.env.NOVICE_HP ?? 0);
for (const c of classes) BASE_HP[c as keyof typeof BASE_HP] += extraHp;

console.log(`\nA0${extraHp ? ` · HP +${extraHp}` : ''} · 직업당 ${runs}판 · 시드 ${seedBase}부터\n`);
console.log(`${pad('캐릭터', 10)}${pad('아무렇게나', 12)}${pad('1챕터 보스 전 패배', 20)}${pad('1챕터 보스에게 패배', 21)}${pad('2챕터', 8)}${pad('3챕터', 8)}${pad('클리어', 8)}${pad('5층 전 패배', 12)}많이 진 적`);
for (const cls of classes) for (const p of levels) {
  let early = 0, before = 0, boss = 0, ch2 = 0, ch3 = 0, won = 0;
  const killers = new Map<string, number>();
  for (let i = 0; i < runs; i++) {
    localStorage.clear(); // 처음 온 사람이라 도감·통계가 없다. 앞 판이 다음 판을 바꾸지 않게도
    const seed = seedBase + i * 7919;
    SIM_NOVICE.p = p; SIM_NOVICE.rng = makeRng(seed ^ 0x5bd1e995);
    const o = simulateRun(cls as never, seed, 0);
    if (o.result === 'won') { won++; continue; }
    if (o.chapter === 2) ch2++;
    else if (o.chapter === 3) ch3++;
    else {
      const run = getRun();
      const node = run.map.find((n) => n.id === run.currentNodeId);
      if (node?.kind === 'boss') boss++; else before++;
      if (run.floor <= 4) early++;
      const k = `${o.killedBy.filter((id) => !ENEMY_DEFS[id]?.object).map((id) => ENEMY_DEFS[id]?.name).join('+')}${node?.kind === 'elite' ? '(엘리트)' : ''}`;
      killers.set(k, (killers.get(k) ?? 0) + 1);
    }
  }
  const top = [...killers].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${pct(n / runs)}`).join(', ');
  console.log(`${pad(CLASS_NAME[cls], 10)}${pad(`${p * 100}%`, 12)}${pad(pct(before / runs), 20)}${pad(pct(boss / runs), 21)}${pad(pct(ch2 / runs), 8)}${pad(pct(ch3 / runs), 8)}${pad(pct(won / runs), 8)}${pad(pct(early / runs), 12)}${top}`);
}
export {};
