// 음유시인 — 음표·선율·화음 (2026-12-10)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, starterDeck, makeCard } from '../state';
import { startCombat, endPlayerTurn, beginPlayerTurn } from '../combat/combat';
import { playCard, melodyOutcome, nextNote, OLD_LUTE_DAMAGE, OLD_LUTE_HEAL } from '../combat/effects';
import { applyStatus, getStatus, getStatusTooltip } from '../combat/statuses';
import { getEffectiveDef, canUpgrade } from './cards';
import { BARD_CARD_DEFS, BARD_COMMON_CARDS, BARD_UNCOMMON_CARDS, BARD_RARE_CARDS } from './bard-cards';
import { RELIC_DEFS } from './relics';
import { setLang, tName } from '../i18n';
import { tDesc } from '../i18n-desc';
import type { CardInstance, CombatState } from '../types';

beforeEach(() => localStorage.clear());
afterEach(() => setLang('ko'));

function fight(): CombatState {
  startNewRun(1, 0, 'bard');
  const s = startCombat(getRun().player, ['jaw_worm'], 1);
  for (const e of s.enemies) e.hp = e.maxHp = 9999; // 죽지 않게 — 규칙만 본다
  s.player.energy = 99;
  return s;
}
/** 손패에 카드를 넣고 바로 낸다 */
function play(s: CombatState, defId: string, upgraded = 0): CardInstance {
  const c = { ...makeCard(defId), upgraded };
  s.player.hand.push(c);
  playCard(s, c, s.enemies[0], () => {});
  return c;
}
const hpOf = (s: CombatState) => s.enemies[0].hp;

describe('음유시인 — 선율', () => {
  it('도→미→솔 순서로 내면 선율이 한 음씩 나아가고 솔에서 화음이 된다', () => {
    const s = fight();
    expect(nextNote(s)).toBe('do');
    play(s, 'r_strum');
    expect(nextNote(s)).toBe('mi');
    play(s, 'r_hum');
    expect(nextNote(s)).toBe('sol');
    expect(s.flags.chords ?? 0).toBe(0);
    play(s, 'r_high_note');
    expect(s.flags.chords).toBe(1);
    expect(nextNote(s)).toBe('do');
  });

  it('순서가 아닌 음과 음표 없는 카드는 선율을 끊지도 잇지도 않는다', () => {
    const s = fight();
    play(s, 'r_strum'); // 도 → 다음 미
    play(s, 'r_high_note'); // 솔: 순서가 아니다
    expect(nextNote(s)).toBe('mi');
    play(s, 'r_resonance'); // 음표 없음
    expect(nextNote(s)).toBe('mi');
    play(s, 'r_hum');
    expect(nextNote(s)).toBe('sol');
  });

  it('자유(♪)는 어느 자리든 잇는다', () => {
    const s = fight();
    play(s, 'r_improv');
    play(s, 'r_improv');
    play(s, 'r_improv');
    expect(s.flags.chords).toBe(1);
  });

  it('선율은 턴이 넘어가도 이어진다', () => {
    const s = fight();
    play(s, 'r_strum');
    play(s, 'r_hum');
    for (const e of s.enemies) applyStatus(e, 'freeze', 5);
    endPlayerTurn(s);
    if (s.phase !== 'player') beginPlayerTurn(s);
    expect(nextNote(s)).toBe('sol');
  });

  it('"선율:"은 이 카드가 선율을 이었을 때만, "화음:"은 이 카드로 화음을 완성했을 때만 붙는다', () => {
    const s = fight();
    // 고음(솔) 단독: 화음 아님 → 6 데미지만
    let before = hpOf(s);
    play(s, 'r_high_note');
    expect(before - hpOf(s)).toBe(6);
    // 도·미 뒤 고음: 6 + 화음 6 + 낡은 류트 4
    play(s, 'r_strum');
    play(s, 'r_hum');
    before = hpOf(s);
    play(s, 'r_high_note');
    expect(before - hpOf(s)).toBe(6 + 6 + OLD_LUTE_DAMAGE);
    // 발라드(미): 다음 음이 도일 때 내면 선율이 아니다 → 방어도 7만
    s.player.block = 0;
    play(s, 'r_ballad');
    expect(s.player.block).toBe(7);
    play(s, 'r_strum');
    s.player.block = 0;
    play(s, 'r_ballad');
    expect(s.player.block).toBe(7 + 3);
  });

  it('화음이 되면 낡은 류트가 회복하고 모든 적을 친다, 조율 소리굽쇠는 턴마다 에너지 한 번', () => {
    const s = fight();
    s.player.hp = 20;
    const e0 = s.player.energy;
    for (let i = 0; i < 2; i++) { play(s, 'r_strum'); play(s, 'r_hum'); play(s, 'r_improv'); }
    expect(s.flags.chords).toBe(2);
    expect(s.player.hp).toBe(20 + OLD_LUTE_HEAL * 2);
    // 6장 냈지만 비용은 playCard가 빼지 않으니 에너지 변화는 소리굽쇠(한 턴에 한 번)와
    // 화음을 완성한 즉흥 연주(화음: 에너지 +1, 두 번)뿐
    expect(s.player.energy).toBe(e0 + 1 + 2);
  });

  it('화음 파워(울림·화음 방벽·교향곡·앙코르)와 선율 파워(박자 타기·마에스트로)', () => {
    const s = fight();
    play(s, 'r_resonance');
    play(s, 'r_harmony_wall');
    play(s, 'r_symphony');
    play(s, 'r_encore');
    play(s, 'r_rhythm');
    s.player.block = 0;
    const hand = s.player.hand.length;
    const before = hpOf(s);
    play(s, 'r_improv'); // 선율 1 — 박자 타기 2 + 즉흥 6
    expect(s.player.block).toBe(6 + 2);
    play(s, 'r_improv');
    play(s, 'r_improv'); // 화음
    expect(getStatus(s.player.statuses, 'strength')).toBe(1);
    expect(s.player.block).toBe(6 * 3 + 2 * 3 + 7);
    expect(before - hpOf(s)).toBe(5 + OLD_LUTE_DAMAGE);
    expect(s.player.hand.length).toBe(hand + 1);
  });

  it('절대 음감이면 음이 틀려도 잇고, 기립 박수는 화음을 바로 완성한다, 피날레는 화음 수만큼 세진다', () => {
    const s = fight();
    play(s, 'r_perfect_pitch');
    play(s, 'r_high_note');
    play(s, 'r_high_note');
    expect(nextNote(s)).toBe('sol');
    play(s, 'r_ovation');
    expect(s.flags.chords).toBe(1);
    play(s, 'r_ovation');
    expect(s.flags.chords).toBe(2);
    const before = hpOf(s);
    s.flags.melody = 0; // 피날레(솔)가 화음을 만들지 않게 — 절대 음감이라 이어지긴 한다
    play(s, 'r_finale');
    expect(before - hpOf(s)).toBe(24 + 5 * 2);
  });

  it('미리보기 판정은 실제 규칙과 같다', () => {
    const s = fight();
    expect(melodyOutcome(s, 'do')).toEqual({ inMelody: true, chord: false });
    expect(melodyOutcome(s, 'sol')).toEqual({ inMelody: false, chord: false });
    expect(melodyOutcome(s, undefined)).toEqual({ inMelody: false, chord: false });
    s.flags.melody = 2;
    expect(melodyOutcome(s, 'sol')).toEqual({ inMelody: true, chord: true });
    expect(melodyOutcome(s, 'any')).toEqual({ inMelody: true, chord: true });
  });
});

describe('음유시인 — 정의', () => {
  it('시작 덱은 도 4 · 미 4 · 솔 2, 카드 36장(스타터 3·커먼 12·언커먼 14·레어 7)', () => {
    const notes = starterDeck('bard').map((c) => getEffectiveDef(c).note);
    expect(notes.filter((n) => n === 'do')).toHaveLength(4);
    expect(notes.filter((n) => n === 'mi')).toHaveLength(4);
    expect(notes.filter((n) => n === 'sol')).toHaveLength(2);
    expect(Object.keys(BARD_CARD_DEFS)).toHaveLength(36);
    expect([BARD_COMMON_CARDS.length, BARD_UNCOMMON_CARDS.length, BARD_RARE_CARDS.length]).toEqual([12, 14, 7]);
  });

  it('모든 카드가 두 번 강화되고, 음표는 강화해도 그대로', () => {
    for (const id of Object.keys(BARD_CARD_DEFS)) {
      expect(canUpgrade({ uid: id, defId: id }), id).toBe(true);
      expect(canUpgrade({ uid: id, defId: id, upgraded: 1 }), id).toBe(true);
      const notes = [0, 1, 2].map((upgraded) => getEffectiveDef({ uid: id, defId: id, upgraded }).note);
      expect(new Set(notes).size, id).toBe(1);
    }
  });

  it('영어 모드에서 카드(강화 셋 다)·유물·상태 설명에 한글이 없다', () => {
    setLang('en');
    const hangul = /[가-힣]/;
    for (const id of Object.keys(BARD_CARD_DEFS)) {
      for (const upgraded of [0, 1, 2]) {
        const d = getEffectiveDef({ uid: id, defId: id, upgraded });
        expect(d.name, id).not.toMatch(hangul);
        expect(d.description, `${id}+${upgraded}: ${d.description}`).not.toMatch(hangul);
      }
    }
    for (const id of ['old_lute', 'tuning_fork']) {
      expect(tName(RELIC_DEFS[id].name)).not.toMatch(hangul);
      expect(tDesc(RELIC_DEFS[id].description)).not.toMatch(hangul);
    }
    for (const k of ['chord_damage', 'chord_block', 'chord_draw', 'chord_strength', 'rhythm', 'melody_strike', 'perfect_pitch'] as const) {
      expect(getStatusTooltip(k, 3)).not.toMatch(hangul);
    }
  });

  it('유물 설명의 숫자가 규칙과 같다', () => {
    expect(RELIC_DEFS.old_lute.description).toContain(`HP ${OLD_LUTE_HEAL} 회복`);
    expect(RELIC_DEFS.old_lute.description).toContain(`${OLD_LUTE_DAMAGE} 데미지`);
  });
});
