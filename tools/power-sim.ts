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
//     → 같은 날 깎았다(아래).
//
// 2026-12-16 둘째 — 센 카드 너프. 위 결과에서 희귀도 평균보다 5%p 넘게 센 33장을 처음 보는 시드 14000000(1500판)으로
//   다시 재서 7%p 넘게 남은 것만 깎았다. 깎은 뒤 시드 15000000(1500판) — 카드 +%p(희귀도 평균):
//   - 활력 순환 +16.0 → +13.3(-1.0) 재생 3+2 → 2+2. 0코 재생은 시작 덱에 넣으면 전투마다 공짜 회복이라 크게 깎아도 높다.
//   - 재생의 숨결 +11.2 → +10.1(+2.9) 재생 4 → 3. 불사 +13.3 → +11.5(+2.9) 재생 4 → 2.
//   - 징벌 +10.2 → +11.1(+3.1) 14 → 12 데미지 — 잡음 안. 심판의 기사 +9.9 → +7.7 힘 3 → 2.
//   - 강철의 비 +7.7 → +3.6(-0.4) 영구 +2 → +1.
//   - 실패: 무기 보정에서 선천을 빼자 +7.9 → -0.3. 총잡이 레어가 약해(평균 -1.1) 이게 직업을 떠받쳤다 — 되돌렸다.
//   - 안 나온 직업: 갬블러 판돈 올리기·행운의 드로우·프로스트 벳 +11~14로 깎아도 높다(주사위 고정이 그만큼 세다),
//     기울어진 판 +13.0 → +2.7, 헤지 베팅 +13.0 → +7.1. 혈술사 흡혈 카드 +8~16 → +8~12. 기사의 서약 +10.1 → +5.4.
//   - 이 카드들이 직업을 떠받쳐서 깎으면 직업 승률이 4~8%p 빠진다 — state.ts BASE_HP 주석대로 HP로 돌려줬다.
//   - 같이: 혈술사 수혈·선혈의 참격, 도적 급소 찌르기·기선 제압이 설명까지 똑같은 카드였다(앞의 숫자만 다른 카드 검사는
//     같은 직업 안 완전히 같은 쌍을 놓쳤다). 선혈의 참격은 HP -2·9 흡혈, 기선 제압은 첫 카드면 드로우로 바꿨다.

// 2026-12-16 셋째 — 유물 다시 재기와 갬블러 주사위.
//   유물 69개(시작 유물 뺌), A5, 열두 직업 × 600판, 시드 21000000. 기준 33.6%. 등급 평균: 커먼 +5.9, 언커먼 +9.2,
//   레어 +13.4, 보스 +16.7(공용 풀 평균 +10.8). 엘리트 유물은 대부분 한 직업 전용(forClass)인데 RunExtras는 아무
//   직업에나 쥐여 주므로 열두 직업 평균은 뜻이 없다 — 다음에 잴 때는 SIM_CLASSES로 그 직업만.
//   깎은 것 → 처음 보는 시드 22000000(바꾸기 전 → 뒤): 서리의 핵 매 턴→짝수 턴 +23.0 → +14.3, 철의 의지 엘리트·보스 힘 4→3
//   +24.8 → +19.2, 약초 주머니 최대 HP +1을 엘리트·보스만 +17.6 → +10.1(매번이면 희귀 전쟁 연대기 +15보다 셌다),
//   박자기 4장째→5장째 +16.4 → +8.0, 폭풍의 깃발 매 턴 +2→짝수 턴 +3 +16.0 → +13.5, 영원한 모래시계 2장→1장 +19.2 → +17.3.
//   올린 것: 용의 비늘 금속화 2→3 +13.7 → +16.9, 아드레날린 드로우 1→2 +13.3 → +14.3. 봇이 잘 못 쓰는 것(신성한 부적 드로우
//   2→3, 부자의 인장 골드 8→15, 뼈다귀 고기 12→18, 6주차 야전 식량 10→20·흡혈 송곳니 4→6·절제의 부적 6→8)은 시뮬에서
//   ±1 안쪽이었다 — 사람이 쓰는 몫으로 올렸다. 갬블러를 빼면 열한 직업 평균 A5 32.8 → 32.5, A0 55.2 → 55.0(풀 난이도 그대로).
//   - 실패/남김: 모래 주머니 +20.9는 총잡이 시작 유물이라 그대로. 모래시계·폭풍의 깃발은 아직 등급 평균 +4쯤 위.
//   갬블러: "다음 턴 🎲 → 4~6" 고정이 자연 최대(3)를 넘어서 굴림을 지우고 최솟값·리롤과도 따로 놀았다. "다음 턴 🎲 +N"(굴린 뒤
//   더함, 고정값 −3)으로 바꿨다(외상 베팅 →1·슬라이트 →2는 손해 쪽이라 고정 그대로). 프로스트 벳 빙결은 🎲 3 이상일 때만.
//   갬블러 짝 비교 A5 1500판, 시드 23000000(전 → 후): 프로스트 벳 +12.6 → +1.7, 판돈 올리기 +10.4 → +9.2, 행운의 드로우 +10.5 → +8.5.
//   - 직업 기준이 32.5 → 24.3으로 무너졌다. 나눠 재니(3000판, 시드 25000000, 기준 23.8%): 프로스트 벳만 되돌리면 31.0,
//     고정만 되돌리면 27.5 — 빙결 한 장이 직업을 떠받쳤다. 🎲 2 이상이면 빙결은 카드 +12.8·기준 31.0으로 안 깎이고(2/3이면
//     충분), 2코스트 무조건은 카드 −0.3. 🎲 3 이상(+3.0, 언커먼 평균 +2.1)으로 두었다.
//   - 판돈 올리기 +2→+1은 카드 +11.2 → +6.2·기준 −3.4, 행운의 드로우 1코스트는 카드 +2.6·기준 −5.4(안 했다). 판돈만 +1로 하고
//     −2~−3이던 커먼 넷(와일드 카드 4→5, 칩 샷 3→4, 카드 트릭 3→4, 스네이크 아이즈 3→4)을 한 칸씩 올렸다.
//     시드 30000000: 커먼 평균 +2.0(행운의 드로우 +12.1 · 페인트 +6.7 · 판돈 +5.4 · 나머지 −2.2~+3.5), 언커먼 +3.2(카드
//     카운팅 +12.0 · 마킹된 카드 +10.7), 레어 +2.5. 남은 셋이 다음 후보 — 카드 카운팅은 0코스트 재생 소멸(다른 직업에서 깎은 꼴).
//   - 직업 승률은 시작 HP 65→76, A10 보정 −1→+5로 돌려줬다(state.ts BASE_HP 주석).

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
