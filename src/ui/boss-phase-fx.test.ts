// 보스 페이즈 연출 (2026-12-21) — HP 막대 절반 눈금, 깨어날 때 말풍선, 깨어난 뒤 붉은 빛
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, setCombat, setScreen } from '../state';
import { startCombat } from '../combat/combat';
import { dealDamage } from '../combat/effects';
import { ENEMY_DEFS } from '../content/enemies';
import { renderCombat } from './combat-ui';
import { snapshotFx, detectFx, flushFx, triggerPhaseBurst, resetFx } from './combat-fx';
import { setLang, t } from '../i18n';
import type { CombatState } from '../types';

const PHASED = Object.values(ENEMY_DEFS).filter((d) => d.onHalfHp).map((d) => d.id);

function fight(id: string): CombatState {
  startNewRun(1, 0, 'swordmaster');
  const p = getRun().player; p.maxHp = 999; p.hp = 999;
  const cs = startCombat(p, [id], 1);
  setCombat(cs);
  setScreen('combat');
  return cs;
}
function mount(): HTMLElement {
  document.body.innerHTML = '<div id="app"></div>';
  const root = renderCombat();
  document.getElementById('app')!.appendChild(root);
  return root;
}

beforeEach(() => { localStorage.clear(); setLang('ko'); resetFx(); });
afterEach(() => setLang('ko'));

describe('보스 페이즈 연출', () => {
  it('보스 13종 모두 페이즈가 있다', () => {
    const bosses = Object.values(ENEMY_DEFS).filter((d) => d.isBoss).map((d) => d.id);
    const missing = bosses.filter((id) => !ENEMY_DEFS[id].onHalfHp);
    expect(missing).toEqual([]);
    expect(PHASED.length).toBeGreaterThanOrEqual(13);
  });

  it('깨어나기 전엔 HP 막대에 절반 눈금, 깨어난 뒤엔 눈금 대신 붉은 빛', () => {
    const cs = fight('hexaghost');
    let root = mount();
    expect(root.querySelector('.enemy .hp-bar .phase-tick')).not.toBeNull();
    expect(root.querySelector('.enemy.enraged')).toBeNull();
    const b = cs.enemies[0];
    const before = snapshotFx(cs);
    dealDamage(cs, cs.player, b, b.hp - Math.floor(b.maxHp / 2) + 1, true);
    expect(b.phaseTriggered).toBe(true);
    expect(b.phaseLine).toBe('6개의 영혼이 깨어났다! (힘 +3, 의식 +1)');
    detectFx(cs, before);
    root = mount();
    flushFx();
    expect(root.querySelector('.enemy .phase-tick')).toBeNull();
    expect(root.querySelector('.enemy.enraged')).not.toBeNull();
  });

  it('말풍선은 대사와 수치를 나눠 보이고, 다시 그려도 남는다', () => {
    const cs = fight('hexaghost');
    mount();
    triggerPhaseBurst(cs.enemies[0].uid, '6개의 영혼이 깨어났다! (힘 +3, 의식 +1)');
    const bubble = document.querySelector('.phase-bubble')!;
    expect(bubble.querySelector('.phase-say')!.textContent).toBe('6개의 영혼이 깨어났다!');
    expect(bubble.querySelector('.phase-detail')!.textContent).toBe('힘 +3, 의식 +1');
    expect(bubble.classList.contains('fresh')).toBe(true);
    const again = mount().querySelector('.phase-bubble')!;
    expect(again.querySelector('.phase-say')!.textContent).toBe('6개의 영혼이 깨어났다!');
    expect(again.classList.contains('fresh')).toBe(false); // 다시 그릴 때 튀어나오는 연출은 반복하지 않는다
  });

  it('모든 페이즈 대사는 영어가 있고, 영어 말풍선에 한글이 없다', () => {
    const lines: string[] = [];
    for (const id of PHASED) {
      const cs = fight(id);
      const e = cs.enemies.find((x) => x.defId === id)!;
      dealDamage(cs, cs.player, e, e.hp - Math.floor(e.maxHp / 2) + 1, true);
      expect(e.phaseLine, id).toBeTruthy();
      lines.push(e.phaseLine!);
    }
    setLang('en');
    const untranslated = lines.filter((l) => /[가-힣]/.test(t(l)));
    expect(untranslated).toEqual([]);
    const cs = fight('hexaghost');
    mount();
    triggerPhaseBurst(cs.enemies[0].uid, lines[0]);
    expect(document.querySelector('.phase-bubble')!.textContent).not.toMatch(/[가-힣]/);
    expect(document.querySelector('.hp-bar')?.getAttribute('data-tooltip') ?? '').not.toMatch(/[가-힣]/);
  });
});
