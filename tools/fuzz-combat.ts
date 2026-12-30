// 무작위 전투 검사 — 아무 덱(강화·인장·숙련)·유물·물약·용병으로 아무 적과 싸우며 규칙이 깨지는 곳을 찾는다.
// 승률을 재는 시뮬이 아니다. 봇은 낼 수 있는 카드를 아무거나 낸다.
//
//   npm run sim:fuzz -- [판 수] [시드]      기본 10000판, 20초쯤. MODE=tower|endless|affix로 층 규칙·웨이브·엘리트 변종
//
// 보는 것: 예외, 소수·음수가 된 HP·방어도·상태, 최대를 넘은 HP, 사라지거나 겹친 카드, 손패 11장, 깨진 로그,
// 영어 로그의 한글, 그리고 "받을 피해" 예고(combat/preview.ts)와 실제로 잃은 HP.
//
// 2026-12-30 처음 돌려(12만 판) 찾은 것: 퇴마 사냥꾼의 '정화 + 8 데미지'가 예고에서 빠짐, 촛불 필경사·전투 깃발이 올린 힘을
// 예고가 못 셈, 점액 군주 새끼가 태어나자마자 침, HP를 내는 카드·가시로 쓰러질 때 불사조의 재가 안 터짐.
// 고친 뒤 기본 6만 판·tower·endless·affix 2만 판씩 0건.
import './shim';
import type { CardInstance, CharacterClass, CombatState, Enemy } from '../src/types';

const N = Number(process.argv[2] ?? 10000);
const SEED = Number(process.argv[3] ?? 1);
const MODE = process.env.MODE;

const { startNewRun, getRun, setCombat } = await import('../src/state');
const { startCombat, endPlayerTurn } = await import('../src/combat/combat');
const { playCard } = await import('../src/combat/effects');
const { previewEnemyTurn } = await import('../src/combat/preview');
const { logLine } = await import('../src/combat/log');
const { foesDown } = await import('../src/combat/foes');
const { CARD_DEFS, CARD_LIST, getEffectiveDef, canUpgrade } = await import('../src/content/cards');
const { RELIC_LIST } = await import('../src/content/relics');
const { POTION_LIST, POTION_DEFS } = await import('../src/content/potions');
const { SEAL_IDS, canSeal } = await import('../src/content/seals');
const { MASTERY_TUNING } = await import('../src/content/mastery');
const { COMPANION_IDS, hireCompanion } = await import('../src/content/companions');
const { FIELD_OBJECT_IDS } = await import('../src/content/field-objects');
const { ELITE_AFFIX_IDS } = await import('../src/content/elite-affixes');
const { CURRENT_IDS } = await import('../src/run/currents');
const E = await import('../src/content/enemies');
const R = await import('../src/run/rules');
const { makeRng } = await import('../src/rng');
const { CLASS_NAME } = await import('./shim');

const CLASSES = Object.keys(CLASS_NAME) as CharacterClass[];
const TABLES: [number, string[][]][] = [
  [1, E.EASY_ENCOUNTERS], [1, E.NORMAL_ENCOUNTERS], [1, E.ELITE_ENCOUNTERS], [1, E.BOSS_ENCOUNTERS],
  [2, E.CH2_NORMAL_ENCOUNTERS], [2, E.CH2_ELITE_ENCOUNTERS], [2, E.CH2_BOSS_ENCOUNTERS],
  ...Object.values(E.REGION_ENCOUNTERS).flatMap((r): [number, string[][]][] => [[2, r.normal], [2, r.elite], [2, r.boss]]),
  [3, E.CH3_NORMAL_ENCOUNTERS], [3, E.CH3_ELITE_ENCOUNTERS], [3, E.CH3_BOSS_ENCOUNTERS],
  [4, E.CH4_NORMAL_ENCOUNTERS], [4, E.CH4_ELITE_ENCOUNTERS], [4, E.CH4_BOSS_ENCOUNTERS],
];

const found = new Map<string, { n: number; ex: string }>();
function report(what: string, ex: string): void {
  const f = found.get(what);
  if (f) f.n++; else found.set(what, { n: 1, ex });
}
const sum = (o: Record<string, number> = {}) => Object.values(o).reduce((a, b) => a + b, 0);

let fights = 0, turns = 0, plays = 0;
for (let i = 0; i < N; i++) {
  const seed = SEED * 1000003 + i;
  const rng = makeRng(seed);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)];
  startNewRun(seed, 0, CLASSES[i % CLASSES.length]);
  const run = getRun();
  const p = run.player;

  // 덱·유물·물약
  if (rng() < 0.8) p.deck = p.deck.slice(0, Math.floor(rng() * 10));
  const cards = 5 + Math.floor(rng() * 20);
  for (let k = 0; k < cards; k++) {
    const c: CardInstance = { uid: `f${i}_${k}`, defId: (rng() < 0.08 ? pick(Object.values(CARD_DEFS)) : pick(CARD_LIST)).id };
    if (canUpgrade(c) && rng() < 0.5) c.upgraded = rng() < 0.7 ? 1 : 2;
    const seal = pick(SEAL_IDS);
    if (rng() < 0.15 && canSeal(c, seal, getEffectiveDef(c))) c.seal = seal;
    if (rng() < 0.2) c.plays = MASTERY_TUNING.plays;
    p.deck.push(c);
  }
  for (let k = Math.floor(rng() * 8); k > 0; k--) {
    const id = pick(RELIC_LIST).id;
    if (!p.relics.includes(id)) p.relics.push(id);
  }
  p.potions = [pick(POTION_LIST).id, pick(POTION_LIST).id, pick(POTION_LIST).id];

  // 적
  const [chapter, table] = pick(TABLES);
  run.chapter = chapter;
  let ids = pick(table).slice();
  if (rng() < 0.25) ids.push(pick(FIELD_OBJECT_IDS));
  if (rng() < 0.25) hireCompanion(run, pick(COMPANION_IDS));
  let tune: (s: CombatState) => void = () => {};
  if (MODE === 'tower' || MODE === 'endless') {
    const wave = 1 + Math.floor(rng() * (MODE === 'tower' ? 15 : 60));
    run.chapter = 3; run.companion = undefined;
    run.endless = { wave, score: 0, bonusStr: Math.floor(rng() * 4), bonusDex: Math.floor(rng() * 4), bonusDot: Math.floor(rng() * 3), bonusPlating: Math.floor(rng() * 3) };
    if (MODE === 'tower') { run.endless.tower = { level: 1 + Math.floor(rng() * 20), deckId: 'x' }; R.chooseTowerPath(run, wave, rng() < 0.5); }
    if (R.isRestWave(run, wave)) continue;
    ids = R.waveEncounterIds(run, wave);
    tune = (s) => R.applyEndlessScaling(run, s, wave);
  } else if (MODE === 'affix') {
    run.current = { ch: run.chapter, id: pick(CURRENT_IDS) };
    const affix = pick(ELITE_AFFIX_IDS);
    tune = (s) => R.applyNodeMods({ id: 'q', kind: 'elite', x: 0, y: 1, next: [], visited: true, affix }, s, run.chapter);
  }
  p.maxHp = p.hp = 60 + Math.floor(rng() * 120);

  const tag = () => `${run.characterClass} 시드 ${SEED}·${i} ${ids.join('+')} 유물 ${p.relics.join(',')}`;
  let doing = '시작';
  let cs!: CombatState;
  let seen = 0;
  const check = () => {
    for (const [name, o] of [['나', p], ...cs.enemies.map((e) => [e.defId, e])] as [string, typeof p | Enemy][]) {
      for (const [k, v] of Object.entries({ hp: o.hp, block: o.block, energy: (o as typeof p).energy ?? 0 })) {
        if (!Number.isInteger(v) || v < 0) report(`${name}의 ${k}가 ${v} (${doing})`, tag());
      }
      if (o.hp > o.maxHp) report(`${name}의 HP가 최대를 넘음 (${doing})`, `${o.hp}/${o.maxHp} ${tag()}`);
      for (const [k, v] of Object.entries(o.statuses)) {
        if (!Number.isInteger(v) || (v! < 0 && k !== 'strength' && k !== 'dexterity')) report(`${name}의 상태 ${k}가 ${v} (${doing})`, tag());
      }
    }
    if (p.hand.length > 10) report(`손패 ${p.hand.length}장 (${doing})`, tag());
    const uids = [...p.draw, ...p.hand, ...p.discard, ...p.exhaust].map((c) => c.uid);
    const all = new Set(uids);
    if (all.size !== uids.length) report(`카드가 겹침 (${doing})`, tag());
    const lost = p.deck.find((c) => !all.has(c.uid));
    if (lost) report(`덱 카드가 사라짐 (${doing})`, `${lost.defId} ${tag()}`);
    for (; seen < cs.log.length; seen++) {
      const l = cs.log[seen];
      if (/undefined|NaN|\[object|null/.test(l.ko + l.en)) report(`깨진 로그: ${l.ko}`, tag());
      if (/[가-힣]/.test(l.en)) report(`영어 로그에 한글: ${l.en.replace(/\d+/g, 'N')}`, l.ko);
    }
  };
  /** 내가 움직인 뒤 — 화면(combat-ui checkCombatEnd)과 같은 순서 */
  const ended = () => {
    if (p.hp <= 0) {
      cs.phase = 'lost';
      if (p.relics.includes('phoenix_ash') && !cs.flags.phoenixUsed) report('불사조의 재가 안 터짐', `${doing} ${tag()}`);
    } else if (foesDown(cs)) cs.phase = 'won';
    return cs.phase !== 'player';
  };

  try {
    cs = startCombat(p, ids, seed);
    tune(cs);
    setCombat(cs);
    fights++;
    check();
    for (let t = 0; t < 40 && cs.phase === 'player'; t++) {
      turns++;
      for (let guard = 0; guard < 25; guard++) {
        const alive = cs.enemies.filter((e) => e.hp > 0);
        if (p.potions.length && rng() < 0.06) {
          const id = pick(p.potions);
          doing = `물약 ${id}`;
          R.usePotion(cs, run, id, POTION_DEFS[id].target === 'enemy' ? pick(alive) : null);
          check();
          if (ended()) break;
          continue;
        }
        const hand = p.hand.filter((c) => { const d = getEffectiveDef(c); return d.cost >= 0 && d.cost <= p.energy; });
        if (!hand.length || rng() < 0.05) break;
        const card = pick(hand);
        const def = getEffectiveDef(card);
        doing = `카드 ${card.defId}`;
        p.energy -= def.cost;
        playCard(cs, card, def.target === 'enemy' ? pick(alive) : null, (make) => cs.log.push(logLine(make)));
        plays++;
        check();
        if (ended()) break;
      }
      if (cs.phase !== 'player') break;

      // 턴 끝 — 예고한 피해만큼 잃어야 한다. 용병과, 적이 여럿일 때 징벌의 성구는 적 턴 직전에 무작위로 쳐서 뺀다
      const random = !!run.companion || (p.relics.includes('verdict_scripture') && (p.statuses.regen ?? 0) > 0 && cs.enemies.filter((e) => e.hp > 0).length > 1);
      const pv = previewEnemyTurn(cs);
      const phoenix = cs.flags.phoenixUsed;
      const hurt = sum(cs.flags.hurtBy);
      const intents = cs.enemies.map((e) => `${e.defId}(${e.intent.label ?? ''})`).join(' ');
      doing = '턴 끝';
      endPlayerTurn(cs);
      check();
      const real = sum(cs.flags.hurtBy) - hurt;
      if (!random && p.hp > 0 && phoenix === cs.flags.phoenixUsed && real !== pv.after) {
        report(`예고보다 ${real > pv.after ? '더' : '덜'} 맞음: ${intents.replace(/\d+/g, 'N')}`, `예고 ${pv.after} 실제 ${real} ${intents} ${tag()}`);
      }
    }
  } catch (e) {
    report(`예외 ${(e as Error).message} (${doing})`, `${(e as Error).stack?.split('\n')[1]?.trim()} ${tag()}`);
  }
}

console.log(`${MODE ?? '기본'} — 전투 ${fights} · 턴 ${turns} · 카드 ${plays} · 이상 ${found.size}종`);
for (const [what, f] of [...found].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(`${f.n}번  ${what}\n      ${f.ex.slice(0, 300)}`);
if (found.size) process.exitCode = 1;
