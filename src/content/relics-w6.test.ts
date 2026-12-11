// 6주차(정령술사와 같이) 새 유물·시너지 (2026-12-08) — 발동 자리마다 하나씩.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, makeCard } from '../state';
import { startCombat, beginPlayerTurn, endPlayerTurn, POCKET_WATCH_DRAW, TEMPERANCE_BLOCK } from '../combat/combat';
import { playCard, dealDamage, WHETSTONE_BONUS, CHAIN_LINK_BLOCK, VAMPIRE_FANG_HEAL, TOXIC_VIAL_BONUS, PHOENIX_ASH_HP } from '../combat/effects';
import { applyStatus, getStatus } from '../combat/statuses';
import { restHealAmount, FIELD_RATIONS_HEAL, applyVictoryRewards } from '../run/rules';
import { getActiveSynergies } from './relics';
import type { CombatState } from '../types';

beforeEach(() => localStorage.clear());

function fight(relics: string[], enemies = ['jaw_worm']): CombatState {
  startNewRun(1, 0, 'swordmaster');
  getRun().player.relics = relics;
  const s = startCombat(getRun().player, enemies, 1);
  for (const e of s.enemies) e.hp = e.maxHp = 999;
  return s;
}
/** 손에 카드를 쥐여 주고 낸다 */
function play(s: CombatState, defId: string, target = s.enemies[0]): void {
  const c = makeCard(defId);
  s.player.hand.push(c);
  s.player.energy = 9;
  playCard(s, c, target, () => {});
}
const strikeDamage = (relics: string[]) => {
  const s = fight(relics);
  const hp = s.enemies[0].hp;
  play(s, 'strike');
  const first = hp - s.enemies[0].hp;
  play(s, 'strike');
  return [first, hp - first - s.enemies[0].hp];
};

describe('6주차 유물', () => {
  it('숫돌: 전투의 첫 공격 카드만 +8', () => {
    const [plain] = strikeDamage([]);
    const [first, second] = strikeDamage(['whetstone']);
    expect(first).toBe(plain + WHETSTONE_BONUS);
    expect(second).toBe(plain);
  });

  it('회중시계: 3의 배수 턴에 2장 더 뽑는다', () => {
    const hands = (relics: string[]) => {
      const s = fight(relics);
      s.turn = 2; // 다음 beginPlayerTurn이 3턴
      s.player.draw.push(...s.player.hand);
      s.player.hand = [];
      beginPlayerTurn(s);
      return s.player.hand.length;
    };
    expect(hands(['pocket_watch'])).toBe(hands([]) + POCKET_WATCH_DRAW);
  });

  it('비상식량: 휴식 회복 +10', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const base = restHealAmount(run);
    run.player.relics.push('field_rations');
    expect(restHealAmount(run)).toBe(base + FIELD_RATIONS_HEAL);
  });

  it('흡혈 송곳니: 카드로 쓰러뜨리면 회복', () => {
    const s = fight(['vampire_fang'], ['jaw_worm', 'jaw_worm']);
    s.enemies[0].hp = 3;
    s.player.hp = 20;
    play(s, 'strike');
    expect(s.enemies[0].hp).toBe(0);
    expect(s.player.hp).toBe(20 + VAMPIRE_FANG_HEAL);
  });

  it('사슬 고리: 이번 턴 세 번째 공격에 방어도 +6, 다음 턴에 다시 센다', () => {
    const s = fight(['chain_link']);
    play(s, 'strike'); play(s, 'strike');
    expect(s.player.block).toBe(0);
    play(s, 'strike');
    expect(s.player.block).toBe(CHAIN_LINK_BLOCK);
    play(s, 'strike');
    expect(s.player.block).toBe(CHAIN_LINK_BLOCK);
    beginPlayerTurn(s);
    expect(s.flags.attacksThisTurn).toBe(0);
  });

  it('독 약병: 카드로 거는 중독 +2', () => {
    const s = fight(['toxic_vial']);
    play(s, 't_dark_soul');
    expect(getStatus(s.enemies[0].statuses, 'poison')).toBe(3 + TOXIC_VIAL_BONUS);
  });

  it('불사조의 재: 전투마다 한 번 HP 10으로 일어선다', () => {
    const s = fight(['phoenix_ash']);
    s.player.hp = 5; s.player.block = 0;
    dealDamage(s, s.enemies[0], s.player, 50, false);
    expect(s.player.hp).toBe(PHOENIX_ASH_HP);
    dealDamage(s, s.enemies[0], s.player, 50, false);
    expect(s.player.hp).toBe(0);
  });

  it('불사조의 재: 중독으로 쓰러져도 일어선다', () => {
    const s = fight(['phoenix_ash']);
    for (const e of s.enemies) applyStatus(e, 'freeze', 5);
    s.player.hp = 3;
    applyStatus(s.player, 'poison', 10);
    endPlayerTurn(s);
    expect(s.phase).toBe('player');
    expect(s.player.hp).toBe(PHOENIX_ASH_HP);
  });

  it('절제의 부적: 남긴 에너지 1당 방어도 +6 (적 턴을 막는다)', () => {
    const s = fight(['temperance_charm']);
    for (const e of s.enemies) applyStatus(e, 'freeze', 5);
    s.player.energy = 2;
    s.player.block = 0;
    s.player.hand = [];
    endPlayerTurn(s);
    // 적 턴이 지나 다음 턴이 되면 방어도는 0이 되므로, 로그로 본다
    expect(s.log.map((l) => l.ko).join('\n')).toContain(`절제의 부적 → 방어도 +${2 * TEMPERANCE_BLOCK}`);
  });
});

describe('전투 시작 에너지 유물 (2026-12-08 고침)', () => {
  it('행운의 주사위·아드레날린의 에너지가 첫 턴에 남는다 — 전에는 첫 턴 에너지 채우기가 지웠다', () => {
    const base = fight([]).player.energy;
    expect(fight(['lucky_die']).player.energy).toBe(base + 1);
    expect(fight(['adrenaline_surge']).player.energy).toBe(base + 2);
    expect(fight(['soul_crystal']).player.energy).toBe(base + 1);
    expect(fight(['void_crown']).player.energy).toBe(base + 1);
    expect(fight(['hourglass', 'eternal_hourglass']).player.energy).toBe(base + 1);
  });
});

describe('6주차 시너지', () => {
  it('짝을 맞추면 켜진다', () => {
    expect(getActiveSynergies(['vampire_fang', 'blood_vial']).map((s) => s.id)).toEqual(['blood_feast']);
    expect(getActiveSynergies(['pocket_watch', 'metronome']).map((s) => s.id)).toEqual(['clockwork']);
  });

  it('태엽 장치: 전투 시작 에너지 +1, 흔들림 없는 수비: 금속화 +3, 맹독 연구: 중독 +4', () => {
    const base = fight([]).player.energy;
    expect(fight(['pocket_watch', 'metronome']).player.energy).toBe(base + 1);
    expect(getStatus(fight(['temperance_charm', 'anchor']).player.statuses, 'metallicize')).toBe(3);
    expect(getStatus(fight(['toxic_vial', 'frozen_dart']).enemies[0].statuses, 'poison')).toBe(4);
  });

  it('피의 잔치: 전투 종료 시 6 더 회복', () => {
    const healed = (relics: string[]) => {
      startNewRun(1, 0, 'swordmaster');
      const run = getRun();
      run.player.relics = relics;
      run.player.hp = 10;
      applyVictoryRewards(run, null);
      return run.player.hp;
    };
    expect(healed(['vampire_fang', 'blood_vial']) - healed(['blood_vial'])).toBe(6);
  });
});
