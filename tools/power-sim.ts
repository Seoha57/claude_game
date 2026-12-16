// 카드·유물 하나의 힘을 잰다 (2026-12-11, 희귀도 정리). 런을 시작할 때 그 카드 한 장(또는 유물 하나)을
// 더 쥐여 주고, 같은 시드로 안 쥐여 준 런과 승률을 비교한다. 같은 시드를 쓰니 차이에 잡음이 덜 낀다.
//
//   npm run sim:power -- relic 5 300 8000000 [id,id,…]     # 유물: 열두 직업 × 300판씩, A5
//   npm run sim:power -- card fighter 5 1000 8000000 [id,…] # 카드: 그 직업 1000판씩
//   … --shard 0/6                                          # 여럿을 나눠 동시에 (결과는 JSON 줄)
//
// 한 줄에 하나씩 JSON: {kind, id, cls?, runs, win, base, delta, chapter, baseChapter}.
// 판정은 delta(승률 차이, %p)로 한다. 1000판 짝 비교에서 잡음은 대략 ±1.5%p — 한 장 차이로
// 순서를 매기지 말고 희귀도 묶음 평균과 크게 벗어난 것만 본다.

// 2026-12-11 결과와 실패한 실험 (A5, 기준 승률 32.5%):
//   - 유물(12직업 × 600판): 보스 -0.4(공허의 왕관) ~ +22.7(강철 의지), 언커먼 격노의 깃발 +23.7·폭풍의 깃발 +19.7이
//     보스보다 셌다. 커먼 모래 주머니 +16.1(총잡이 시작 유물이기도 하다).
//   - 카드(직업당 1500판): 0코 재생 +5(소멸 없음) 언커먼 +17~19, 1코 빙결 커먼 +15~17이 튀었다. 레어 중 약해 보이던
//     재정비·반격 자세·연막 장막·화염 정령 소환은 재 보니 그 직업 레어 위쪽이었다. HP를 깎는 카드(과잉 학살류)는
//     시뮬 봇이 HP 손해를 못 다뤄 낮게 나온다 — 믿지 않았다.
//   - 실패: 재생 카드에 소멸만 붙이면 그대로(+15~20) — 한 번만 써도 전투당 15 회복이라. 재생 3·소멸로 +9~13.
//   - 실패: 보스 유물을 서로 맞추며 평균을 올리자(+12 → +16) 직업 전체 승률이 +6~8%p — 시뮬은 보스 유물을 아무거나
//     집으므로 평균이 곧 난이도다. 평균을 예전 수준으로 되돌리며 맞췄다.
//   - 실패: 모래 주머니를 시작 유물로만(보상에서 뺌) → 성직자 A5 -7.5%p. 레어로 보상에 남겼다.
//   - 짝 비교를 위해 src/sim/run-sim.ts에 RunExtras(시작 덱에 카드·유물 더하기)를 넣었다. SIM_CLASSES=priest처럼 직업을 좁힐 수 있다.

// 2026-12-16 결과 (A5, 직업당 1000판, 시드 10000000, 열두 직업 모든 카드):
//   - "넣으면 지는" 카드 기준: 같은 직업·같은 희귀도 평균보다 3.5%p 넘게 낮은 것. 열두 직업에서 70장쯤 걸렸다.
//   - 많이 걸린 꼴: 2~3코스트 그냥 큰 데미지(강타 -4.5, 신의 진노 -3.2, 테슬라 코일), 거의 안 켜지는 조건
//     (공학자 "직전이 효과카드면" 넷 -2.8~-3.5), 드론이 없으면 빈 카드(총력 가동 -3.3), 방어도 비례 공격(방패기사 넷).
//   - 올렸다: 검사 강타·천 번의 칼날, 성직자 낙뢰 강타·행운의 일격·빛의 연격·대십자·성스러운 사태·신의 진노·종말의 심판,
//     공학자 여섯, 마법사 번개 일격·연쇄 번개·냉기 화살(1코스트), 정령술사 영혼 폭풍·공허 폭발, 방패기사 셋, 갬블러 하나, 음유시인 둘.
//     다시 재니 대부분 희귀도 평균 근처(-2.4~+3.4). 신성 결계를 1코스트로 하니 +6.0이라 되돌렸다.
//   - 안 건드렸다: HP를 잃는 카드(분노 폭발 -8.2, 목 풀기 -6.2, 혈술사 대부분) — 위의 HP 손해 문제로 봇이 낮게 잰다.
//   - 너무 센 쪽: 신성한 방패 +9.6(커먼 평균 +2.2) — 가시를 "직전이 방어카드면"으로 바꿔도 +9.5. 방어도 8→7로 깎았다.
//     0코스트 재생 카드가 다시 위에 있다 — 격투가 활력 순환 +14.7, 검사 재생의 숨결 +12.9. 갬블러 판돈 올리기 +14.3.
//     이번엔 손대지 않았다(다음 후보).

// shim을 먼저 — localStorage 대역과 전부 열기(dod_all_content). 처음엔 빠뜨려서 저장 실패가 쏟아지고
// 출시 1주차 콘텐츠로만 돌아 기준 승률이 24%로 나왔다(제대로면 A5 ~32%). 게임 코드는 shim 뒤에 동적으로 부른다.
import './shim';
import type { CharacterClass } from '../src/types';

const { RELIC_LIST } = await import('../src/content/relics');
const C = await import('../src/content/cards');
const { reportRuns } = await import('../src/sim/run-sim');
const { ALL_CLASSES } = await import('../src/sim/simulator');

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const shardArg = process.argv.find((a) => a.startsWith('--shard'));
const shardIdx = process.argv.indexOf('--shard');
const shard = shardIdx >= 0 ? process.argv[shardIdx + 1] : shardArg?.split('=')[1];
const [si, sn] = shard ? shard.split('/').map(Number) : [0, 1];
const positional = args.filter((a) => a !== shard);

const PREFIX: Record<string, string> = {
  swordmaster: '', gunner: 'GUNNER_', fighter: 'FIGHTER_', magician: 'MAGICIAN_', priest: 'PRIEST_', thief: 'THIEF_',
  summoner: 'SUMMONER_', engineer: 'ENGINEER_', gambler: 'GAMBLER_', blood_mage: 'BLOOD_MAGE_', knight: 'KNIGHT_', bard: 'BARD_',
};
const A = C as unknown as Record<string, { id: string; rarity: string }[]>;

const out = (o: object) => console.log(JSON.stringify(o));

// SIM_CLASSES=priest,knight 처럼 주면 그 직업들만 (유물이 특정 직업에 얼마나 듣는지)
const CLASSES = process.env.SIM_CLASSES ? process.env.SIM_CLASSES.split(',') as typeof ALL_CLASSES : ALL_CLASSES;

if (positional[0] === 'relic') {
  const [, lvlS, runsS, seedS, idsS] = positional;
  const lvl = Number(lvlS ?? 5), runs = Number(runsS ?? 300), seed = Number(seedS ?? 8000000);
  const ids = idsS ? idsS.split(',') : RELIC_LIST.filter((r) => r.rarity === 'boss').map((r) => r.id);
  const jobs = ['', ...ids].filter((_, i) => i % sn === si);
  for (const id of jobs) {
    let win = 0, ch = 0;
    for (const cls of CLASSES) {
      const r = reportRuns(cls, runs, lvl, seed, id ? { relics: [id] } : undefined);
      win += r.winRate; ch += r.avgChapter;
    }
    const rarity = RELIC_LIST.find((r) => r.id === id)?.rarity ?? 'base';
    out({ kind: 'relic', id: id || 'BASE', rarity, runs: runs * CLASSES.length, win: win / CLASSES.length, chapter: ch / CLASSES.length });
  }
} else if (positional[0] === 'card') {
  const [, cls, lvlS, runsS, seedS, idsS] = positional;
  const lvl = Number(lvlS ?? 5), runs = Number(runsS ?? 1000), seed = Number(seedS ?? 8000000);
  const p = PREFIX[cls];
  const pool = ['COMMON', 'UNCOMMON', 'RARE'].flatMap((r) => A[`${p}${r}_CARDS`] ?? []);
  const ids = idsS ? idsS.split(',') : pool.map((c) => c.id);
  const jobs = ['', ...ids].filter((_, i) => i % sn === si);
  for (const id of jobs) {
    const r = reportRuns(cls as CharacterClass, runs, lvl, seed, id ? { cards: [id] } : undefined);
    const rarity = pool.find((c) => c.id === id)?.rarity ?? 'base';
    out({ kind: 'card', cls, id: id || 'BASE', rarity, runs, win: r.winRate, chapter: r.avgChapter });
  }
} else {
  console.error('사용법: power-sim relic <등반> <판수> <시드> [id,…] | card <직업> <등반> <판수> <시드> [id,…]  [--shard i/n]');
  process.exit(1);
}
