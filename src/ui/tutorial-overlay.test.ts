// 튜토리얼을 건너뛰는 조건 — 2026-12-01~03에는 첫 런을 시작하는 순간(totalRuns 1) "해 본 사람"이 되어
// 새 플레이어에게 전투·보상·모닥불 안내가 하나도 안 떴다. 끝낸 판이 있어야 건너뛴다.
import { describe, it, expect, beforeEach } from 'vitest';
import { isTutorialDone } from './tutorial-overlay';
import { recordRunStart, recordLoss } from '../stats';

describe('튜토리얼을 건너뛰는 조건', () => {
  beforeEach(() => localStorage.clear());

  it('처음 켠 사람은 본다', () => {
    expect(isTutorialDone()).toBe(false);
  });

  it('첫 런을 시작해도 아직 본다', () => {
    recordRunStart('swordmaster');
    expect(isTutorialDone()).toBe(false);
  });

  it('한 판을 끝낸 기록이 있으면(다른 기기에서 넘어온 경우) 건너뛴다', () => {
    recordRunStart('swordmaster');
    recordLoss('swordmaster');
    expect(isTutorialDone()).toBe(true);
  });

  it('안내를 끝까지 본 표시가 있으면 건너뛴다', () => {
    localStorage.setItem('dod_tut_combat', '1');
    expect(isTutorialDone()).toBe(true);
  });
});
