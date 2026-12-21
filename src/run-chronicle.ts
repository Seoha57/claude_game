// 런 기록 (2026-12-18) — 끝난 런의 결과 화면·공유 그림에 "덱이 어떻게 변했나·가장 많이 낸 카드·가장 아팠던 적"을 그린다.
// 덱은 화면이 바뀔 때마다(state.ts setScreen) 지난번 모습과 비교해 바뀐 것만 층에 적는다 — 카드를 얻고 버리는 곳
// (보상·상점·이벤트·모닥불·네오·보스 유물…)마다 따로 걸지 않아도 빠짐이 없다. 전투 수치는 엔진이 전투마다
// state.flags에 세고(effects.ts), 전투 화면을 떠날 때 여기 더한다.
import type { CombatState, RunChronicle, RunState } from './types';
import { recordBestHit } from './stats';

function deckSnap(run: RunState): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const c of run.player.deck) snap[c.uid] = `${c.defId}:${c.upgraded ?? 0}`;
  return snap;
}

/** 런의 기록 — 없으면(새 런·예전 저장) 지금 덱을 출발점으로 만든다 */
export function ensureChronicle(run: RunState): RunChronicle {
  if (!run.chronicle) run.chronicle = { log: [], snap: deckSnap(run), plays: {}, hurt: {} };
  return run.chronicle;
}

/** 지난번 이후 덱이 바뀌었으면 지금 층에 적는다 */
export function recordDeckChanges(run: RunState): void {
  const ch = ensureChronicle(run);
  const now = deckSnap(run);
  const add: string[] = [];
  const remove: string[] = [];
  const up: string[] = [];
  for (const [uid, v] of Object.entries(now)) {
    const was = ch.snap[uid];
    if (was === undefined) add.push(v.split(':')[0]);
    else if (was !== v && was.split(':')[0] === v.split(':')[0]) up.push(v.split(':')[0]);
    else if (was !== v) { remove.push(was.split(':')[0]); add.push(v.split(':')[0]); } // 다른 카드로 바뀜(변환)
  }
  for (const [uid, was] of Object.entries(ch.snap)) if (!(uid in now)) remove.push(was.split(':')[0]);
  ch.snap = now;
  if (!add.length && !remove.length && !up.length) return;
  const fl = run.endless ? run.endless.wave : run.floor;
  let entry = ch.log[ch.log.length - 1];
  if (!entry || entry.ch !== run.chapter || entry.fl !== fl) {
    entry = { ch: run.chapter, fl };
    ch.log.push(entry);
  }
  if (add.length) entry.add = [...(entry.add ?? []), ...add];
  if (remove.length) entry.remove = [...(entry.remove ?? []), ...remove];
  if (up.length) entry.up = [...(entry.up ?? []), ...up];
}

/** 전투를 떠날 때 — 그 전투에서 낸 카드·받은 피해를 런 기록에 더한다 (같은 전투를 두 번 더하지 않게 비운다) */
export function recordCombat(run: RunState, cs: CombatState): void {
  const ch = ensureChronicle(run);
  for (const [id, n] of Object.entries(cs.flags.plays ?? {})) ch.plays[id] = (ch.plays[id] ?? 0) + n;
  for (const [id, n] of Object.entries(cs.flags.hurtBy ?? {})) ch.hurt[id] = (ch.hurt[id] ?? 0) + n;
  cs.flags.plays = {};
  cs.flags.hurtBy = {};
  const hit = cs.flags.bestHit;
  if (hit) {
    if (!ch.best || hit.n > ch.best.n) ch.best = { ...hit };
    recordBestHit(hit.n, hit.card, run.characterClass);
    cs.flags.bestHit = undefined;
  }
}

function top(rec: Record<string, number>): { id: string; n: number } | null {
  let best: { id: string; n: number } | null = null;
  for (const [id, n] of Object.entries(rec)) if (n > 0 && (!best || n > best.n)) best = { id, n };
  return best;
}

export interface ChronicleSummary {
  mostPlayed: { id: string; n: number } | null;
  /** 런에서 가장 큰 한 대 */
  best: { n: number; card?: string } | null;
  cruelest: { id: string; n: number } | null;
  log: RunChronicle['log'];
  /** 런 동안 얻은·없앤·강화한 카드 수 */
  added: number;
  removed: number;
  upgraded: number;
}

export function chronicleSummary(run: RunState): ChronicleSummary {
  const ch = run.chronicle ?? { log: [], snap: {}, plays: {}, hurt: {} };
  const count = (k: 'add' | 'remove' | 'up') => ch.log.reduce((s, e) => s + (e[k]?.length ?? 0), 0);
  return {
    mostPlayed: top(ch.plays),
    best: ch.best ?? null,
    cruelest: top(ch.hurt),
    log: ch.log,
    added: count('add'),
    removed: count('remove'),
    upgraded: count('up'),
  };
}
