// 손패 설명 속 실제 숫자 (card-live-desc.ts)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat } from '../combat/combat';
import { applyStatus } from '../combat/statuses';
import { liveDesc } from './card-live-desc';
import { getEffectiveDef, CARD_DEFS } from '../content/cards';
import { setLang } from '../i18n';
import type { CombatState } from '../types';

function fight(): CombatState {
  startNewRun(1, 0, 'swordmaster');
  const s = startCombat(getRun().player, ['cultist'], 1);
  s.player.statuses = {};
  return s;
}
const nums = (n: HTMLElement) => [...n.querySelectorAll('.live-num')].map((x) => `${x.className.replace('live-num', '').trim() || '='}${x.textContent}`);

beforeEach(() => { localStorage.clear(); setLang('ko'); });
afterEach(() => setLang('ko'));

describe('손패 설명 속 실제 숫자', () => {
  it('힘은 피해를 올려 초록, 약화는 내려 빨강', () => {
    const s = fight();
    applyStatus(s.player, 'strength', 3);
    const up = liveDesc(getEffectiveDef({ uid: 'a', defId: 'strike' }), s);
    expect(up.node.textContent).toBe('9 데미지.');
    expect(nums(up.node)).toEqual(['up9']);
    expect(up.dmg).toEqual([9]);
    s.player.statuses = {};
    applyStatus(s.player, 'weak', 2);
    expect(nums(liveDesc(getEffectiveDef({ uid: 'a', defId: 'strike' }), s).node)).toEqual(['down4']);
  });

  it('방어도는 민첩·쇠약 — 취약 +2 같은 다른 숫자는 그대로', () => {
    const s = fight();
    applyStatus(s.player, 'dexterity', 2);
    expect(liveDesc(getEffectiveDef({ uid: 'b', defId: 'defend' }), s).node.textContent).toBe('방어도 +8.');
    applyStatus(s.player, 'strength', 1);
    const bash = liveDesc(getEffectiveDef({ uid: 'c', defId: 'bash' }), s);
    expect(bash.node.textContent).toBe('9 데미지. 취약 +2.');
    expect(nums(bash.node)).toEqual(['up9']);
  });

  it('바뀐 게 없으면 색 없이 그대로', () => {
    const s = fight();
    const d = liveDesc(getEffectiveDef({ uid: 'a', defId: 'strike' }), s);
    expect(d.node.textContent).toBe('6 데미지.');
    expect(nums(d.node)).toEqual(['=6']);
  });

  it('영어도 같은 자리를 바꾼다', () => {
    setLang('en');
    const s = fight();
    applyStatus(s.player, 'strength', 2);
    applyStatus(s.player, 'dexterity', 1);
    expect(liveDesc(getEffectiveDef({ uid: 'a', defId: 'strike' }), s).node.textContent).toBe('Deal 8 damage.');
    expect(liveDesc(getEffectiveDef({ uid: 'b', defId: 'defend' }), s).node.textContent).toBe('Gain 7 Block.');
  });

  it('피해·방어도 효과가 있는 카드는 두 언어 모두 설명에서 그 숫자를 찾는다', () => {
    const s = fight();
    applyStatus(s.player, 'strength', 1);
    applyStatus(s.player, 'dexterity', 1);
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const missed: string[] = [];
      for (const id of Object.keys(CARD_DEFS)) {
        for (const up of [0, 1]) {
          const def = getEffectiveDef({ uid: 'x', defId: id, upgraded: up });
          const plain = def.effects.some((e) => e.kind === 'damage' || e.kind === 'damage_all' || e.kind === 'block');
          if (!plain) continue;
          if (liveDesc(def, s).node.querySelectorAll('.live-num.up').length === 0) missed.push(`${id}${up ? '+' : ''}: ${def.description}`);
        }
      }
      expect(missed, lang).toEqual([]);
    }
  });
});
