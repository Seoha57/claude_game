// 리더보드 제출 검사 — 진짜 기록은 통과하고 말이 안 되는 기록만 걸러지는지 본다.

import { describe, it, expect } from 'vitest';
import { validateSubmission, maxPlausibleScore, LB_CLASSES, MAX_WAVE, validateTowerSubmission, mergeTowerEntry, lbKeys, ALL_LB_KEYS } from './leaderboard';
import type { TowerEntry } from './leaderboard';
import { ALL_CLASSES } from '../../src/sim/simulator';
import { calcEndlessScore } from '../../src/run/rules';
import type { RunState } from '../../src/types';

const ok = { nickname: '모험가', score: 3000, wave: 20, characterClass: 'gunner', title: '', ascension: 0 };
const check = (over: Record<string, unknown>) => validateSubmission({ ...ok, ...over }, 1);

describe('리더보드 제출 검사', () => {
  it('정상 기록은 그대로 저장된다', () => {
    expect(check({})).toEqual({
      entry: { nickname: '모험가', score: 3000, wave: 20, characterClass: 'gunner', ascension: 0, timestamp: 1 },
    });
  });

  it('등반 단계를 저장한다 — 안 보낸 예전 클라이언트 기록에는 넣지 않는다', () => {
    expect(check({ ascension: 10 })).toMatchObject({ entry: { ascension: 10 } });
    const old = check({ ascension: undefined }) as { entry: Record<string, unknown> };
    expect('ascension' in old.entry).toBe(false);
  });

  it('2026-11-30 실제 리더보드 기록은 A0이라고 쳐도 전부 통과한다', () => {
    for (const [score, wave] of [[12020, 50], [6054, 21], [5976, 50], [5810, 25], [4352, 24], [3390, 9], [2739, 10], [2618, 18], [1713, 15], [1423, 13]]) {
      expect(check({ score, wave, ascension: 0 }), `${score}점 ${wave}웨이브`).toHaveProperty('entry');
    }
  });

  it('게임 점수 공식이 넉넉한 상황에서도 상한을 넘지 않는다', () => {
    // 봇 최댓값(웨이브 외 1804)의 몇 배인 HP 300·골드 3000·유물 40개를 줘 본다.
    for (const wave of [1, 5, 20, 50, 100]) {
      for (const ascension of [0, 5, 10]) {
        const run = { endless: { wave }, ascension, player: { hp: 300, gold: 3000, relics: new Array(40).fill('x') } } as unknown as RunState;
        expect(calcEndlessScore(run), `${wave}웨이브 A${ascension}`).toBeLessThanOrEqual(maxPlausibleScore(wave, ascension));
      }
    }
  });

  it('공식으로 나올 수 없는 점수는 거른다', () => {
    expect(check({ score: 9_000_000_000_000 })).toEqual({ error: 'implausible score' });
    expect(check({ score: maxPlausibleScore(20, 0) + 1 })).toEqual({ error: 'implausible score' });
    expect(check({ score: maxPlausibleScore(20, 0) })).toHaveProperty('entry');
  });

  it('등반 단계가 높으면 상한도 그만큼 오른다', () => {
    const high = maxPlausibleScore(20, 0) + 1;
    expect(check({ score: high, ascension: 0 })).toEqual({ error: 'implausible score' });
    expect(check({ score: high, ascension: 10 })).toHaveProperty('entry');
    // 등반 단계를 안 보내는 예전 클라이언트는 A10으로 본다.
    expect(check({ score: high, ascension: undefined })).toHaveProperty('entry');
  });

  it('숫자가 아니거나 범위를 벗어난 값을 거른다', () => {
    expect(check({ score: '3000' })).toEqual({ error: 'invalid score' });
    expect(check({ score: 2.5 })).toEqual({ error: 'invalid score' });
    expect(check({ score: 0 })).toEqual({ error: 'invalid score' });
    expect(check({ score: 1e300 })).toEqual({ error: 'invalid score' });
    expect(check({ wave: 0 })).toEqual({ error: 'invalid wave' });
    expect(check({ wave: MAX_WAVE + 1 })).toEqual({ error: 'invalid wave' });
    expect(check({ ascension: 11 })).toEqual({ error: 'invalid ascension' });
    expect(check({ ascension: -1 })).toEqual({ error: 'invalid ascension' });
    expect(validateSubmission(null, 1)).toEqual({ error: 'invalid body' });
    expect(validateSubmission('x', 1)).toEqual({ error: 'invalid body' });
  });

  it('없는 직업은 거른다', () => {
    expect(check({ characterClass: 'admin' })).toEqual({ error: 'invalid class' });
    expect(check({ characterClass: undefined })).toEqual({ error: 'invalid class' });
  });

  it('닉네임·칭호는 자르고, 비면 기본 닉네임을 쓴다', () => {
    const r = check({ nickname: '  가나다라마바사아자차카타파하  ', title: '칭'.repeat(30) }) as { entry: { nickname: string; title: string } };
    expect(r.entry.nickname).toBe('가나다라마바사아자차카타');
    expect(r.entry.title).toHaveLength(20);
    expect((check({ nickname: '   ' }) as { entry: { nickname: string } }).entry.nickname).toBe('익명 모험가');
  });

  it('서버의 직업 목록이 게임과 같다', () => {
    expect([...LB_CLASSES]).toEqual(ALL_CLASSES);
  });
});

describe('시련의 탑 리더보드', () => {
  const tw = { board: 'tower', nickname: '탑꾼', level: 7, wave: 30, characterClass: 'thief', score: 999999 };
  it('점수는 서버가 단계 × 100 + 웨이브로 계산한다 — 보낸 점수는 무시', () => {
    expect(validateTowerSubmission(tw, 5)).toEqual({ entry: { nickname: '탑꾼', score: 730, level: 7, wave: 30, characterClass: 'thief', timestamp: 5 } });
  });
  it('없는 단계·웨이브·직업은 거른다', () => {
    for (const bad of [{ level: 0 }, { level: 21 }, { wave: 0 }, { wave: 31 }, { level: 2.5 }, { characterClass: 'x' }]) {
      expect(validateTowerSubmission({ ...tw, ...bad }, 1), JSON.stringify(bad)).toHaveProperty('error');
    }
  });
  it('닉네임마다 최고 기록 하나, 더 높은 단계에서 진 기록이 낮은 단계 클리어보다 위', () => {
    const mk = (nickname: string, level: number, wave: number, timestamp = 1) =>
      (validateTowerSubmission({ ...tw, nickname, level, wave }, timestamp) as { entry: TowerEntry }).entry;
    let list: TowerEntry[] = [];
    list = mergeTowerEntry(list, mk('a', 5, 30), 50).list;
    list = mergeTowerEntry(list, mk('b', 6, 12), 50).list;
    list = mergeTowerEntry(list, mk('a', 3, 30), 50).list; // a의 더 낮은 기록은 버린다
    expect(list.map((e) => [e.nickname, e.score])).toEqual([['b', 612], ['a', 530]]);
    list = mergeTowerEntry(list, mk('a', 7, 2), 50).list; // a가 올라감
    expect(list.map((e) => [e.nickname, e.score])).toEqual([['a', 702], ['b', 612]]);
  });
});

describe('개발 서버', () => {
  it('미리보기 주소(dev.…pages.dev)에서는 못 올리고, 운영 주소와 로컬은 된다', async () => {
    const { isDevHost } = await import('./leaderboard');
    expect(isDevHost('dev.deck-of-dungeon.pages.dev')).toBe(true);
    expect(isDevHost('3f2a1b.deck-of-dungeon.pages.dev')).toBe(true);
    expect(isDevHost('deck-of-dungeon.pages.dev')).toBe(false);
    expect(isDevHost('localhost')).toBe(false);
  });
});

describe('정식 출시에 새 판 (2026-12-28)', () => {
  it('2026-12-31 0시(한국 시간)부터 v3 키, 그 전엔 테스트 판 v2 — 닉네임·계정 삭제는 둘 다', () => {
    const at = Date.parse('2026-12-31T00:00:00+09:00');
    expect(lbKeys(at - 1)).toEqual({ endless: 'leaderboard:v2:endless', tower: 'leaderboard:v2:tower' });
    expect(lbKeys(at)).toEqual({ endless: 'leaderboard:v3:endless', tower: 'leaderboard:v3:tower' });
    expect(ALL_LB_KEYS).toEqual(expect.arrayContaining([...Object.values(lbKeys(at - 1)), ...Object.values(lbKeys(at))]));
  });
});
