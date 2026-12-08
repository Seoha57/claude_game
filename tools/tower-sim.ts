// 시련의 탑 난이도 곡선 — 게임을 깬 덱으로 단계별 30웨이브 클리어율.
//
//   npx vite-node tools/tower-sim.ts                 # 직업당 덱 40개, 단계 1·3·5·8·10·12·15·20
//   npx vite-node tools/tower-sim.ts 60 9000000      # 덱 수 + 시드 시작값 (검증은 처음 보는 시드로)
//   npx vite-node tools/tower-sim.ts 40 13 0.6,0.06,2,0  # + TOWER_TUNING(hpBase,hpPerLevel,strEvery,strBase) 덮어쓰기
//   npx vite-node tools/tower-sim.ts 40 13 0.4,0.04,3,-2 ladder  # 사다리: 1단계부터, 단계마다 3번까지, 처음 깨면 덱 성장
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
import './shim';
import { pad, CLASS_NAME } from './shim';

const { simulateRun, simulateTower, reportEndless } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');
const { getRun } = await import('../src/state');
const { deckFromRun, TOWER_TUNING, TOWER_WAVES } = await import('../src/tower');

const DECKS = Number(process.argv[2] ?? 40);
const SEED = Number(process.argv[3] ?? 13);
const knob = (process.argv[4] ?? '').split(',').filter(Boolean).map(Number);
if (knob.length >= 3) Object.assign(TOWER_TUNING, { hpBase: knob[0], hpPerLevel: knob[1], strEvery: knob[2], strBase: knob[3] ?? 0 });
const LEVELS = [1, 3, 5, 8, 10, 12, 15, 20];
const LADDER = process.argv.includes('ladder');
const TRIES = 3;
const { botGrowth, applyGrowthTo } = await import('../src/tower-growth');

reportEndless('swordmaster', 0); // 시뮬 해금 상태를 맞춘다

if (LADDER) {
  // 사다리: 덱이 1단계부터 오른다. 한 단계에 TRIES번까지, 처음 깨면 봇이 성장 보상을 고른다.
  console.log(`\n시련의 탑 사다리 · 직업당 덱 ${DECKS}개 · 단계마다 ${TRIES}번 · 시드 ${SEED} · hp ${TOWER_TUNING.hpBase}+${TOWER_TUNING.hpPerLevel}×(L-1), 힘 ${TOWER_TUNING.strBase}+1/${TOWER_TUNING.strEvery}단계\n`);
  console.log(`${pad('캐릭터', 12)}  평균 단계  L1첫판  ≥L5   ≥L10  ≥L15  =L20  판수/단계`);
  const all: number[] = []; let first1 = 0, n1 = 0;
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
          ok = simulateTower(deck, level, SEED * 31 + i * 977 + level * 13 + k) >= TOWER_WAVES;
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
    console.log(`${pad(CLASS_NAME[cls] ?? cls, 12)}  ${avg.toFixed(1).padStart(7)}  ${`${(100 * f1 / reached.length).toFixed(0)}%`.padStart(6)} ${p(5)} ${p(10)} ${p(15)} ${p(20)}   ${(tries / Math.max(1, reached.reduce((a, b) => a + b, 0) + reached.length)).toFixed(2)}`);
  }
  const p = (x: number) => `${(100 * all.filter((r) => r >= x).length / all.length).toFixed(0)}%`.padStart(5);
  console.log(`${pad('전체', 12)}  ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1).padStart(7)}  ${`${(100 * first1 / n1).toFixed(0)}%`.padStart(6)} ${p(5)} ${p(10)} ${p(15)} ${p(20)}`);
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
      if (w >= TOWER_WAVES) clear++;
      if (lv === 10) waves10 += w;
    });
    total[li][0] += clear; total[li][1] += decks.length;
    row.push(`${(100 * clear / decks.length).toFixed(0)}%`.padStart(6));
  });
  console.log(`${pad(CLASS_NAME[cls] ?? cls, 12)}${row.join('')}   ${(waves10 / decks.length).toFixed(1)}`);
}
console.log(`${pad('전체', 12)}${total.map(([c, n]) => `${(100 * c / n).toFixed(0)}%`.padStart(6)).join('')}`);
