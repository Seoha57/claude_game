// 2026-12-03 실시간 피드백: 물약은 누르면 골라 창을 띄우고(바로 마시지 않는다), 적 물약은 적을 누르라고 알려 준다.
// 지도 유물은 버튼 하나 → 목록 팝업(설명·시너지).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { startNewRun, getRun, setCombat, setScreen, setRenderer } from '../state';
import { startCombat } from '../combat/combat';
import { setLang } from '../i18n';
import { render } from './router';

beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; setLang('ko'); setRenderer(render); });

const app = () => document.getElementById('app')!;
const q = (sel: string) => document.querySelector(sel) as HTMLElement | null;

// 물약을 마신 직후 0.4초는 물약 칸 탭을 무시한다(밀려온 다음 물약을 연달아 마시지 않게) — 테스트 사이에 기다린다
const settle = () => new Promise((r) => setTimeout(r, 420));

function combatWith(potions: string[], enemies: string[]) {
  startNewRun(5, 0, 'swordmaster');
  const run = getRun();
  run.player.potions = potions;
  const cs = startCombat(run.player, enemies, 7);
  setCombat(cs);
  setScreen('combat');
  render();
  return cs;
}

describe('물약 창', () => {
  it('내 몸에 쓰는 물약은 눌러도 바로 마시지 않고, "마시기"로 쓴다', () => {
    const cs = combatWith(['block_potion'], ['jaw_worm', 'cultist']);
    q('#app .potion-slot.filled')!.click();
    expect(getRun().player.potions).toEqual(['block_potion']);
    expect(q('.potion-panel')?.textContent).toContain('방어 물약');
    expect(q('.combat-screen')!.classList.contains('targeting')).toBe(false);
    // 적을 눌러도 쓰이지 않는다
    (app().querySelector('[data-enemy-uid]') as HTMLElement).click();
    expect(getRun().player.potions).toEqual(['block_potion']);
    q('.potion-panel .pp-use')!.click();
    expect(getRun().player.potions).toEqual([]);
    expect(cs.player.block).toBeGreaterThanOrEqual(15);
    expect(q('.potion-panel')).toBeNull();
  });

  it('적에게 쓰는 물약은 적을 고르라고 알려 주고, 누른 적에게 쓴다', async () => {
    await settle();
    const cs = combatWith(['fire_potion'], ['jaw_worm', 'cultist']);
    q('#app .potion-slot.filled')!.click();
    expect(q('.combat-screen')!.classList.contains('targeting')).toBe(true);
    expect(app().querySelectorAll('.enemy.targetable').length).toBe(2);
    expect(q('.potion-panel .pp-hint')?.textContent).toContain('쓸 적을 누르세요');
    expect(q('.potion-panel .pp-use')).toBeNull(); // 적이 둘이면 적을 눌러야 한다
    const target = cs.enemies[1];
    const hp = target.hp;
    (app().querySelector(`[data-enemy-uid="${target.uid}"]`) as HTMLElement).click();
    expect(target.hp).toBeLessThan(hp);
    expect(getRun().player.potions).toEqual([]);
  });

  it('적이 하나면 "던지기"로도 쓴다, "취소"하면 그대로', async () => {
    await settle();
    const cs = combatWith(['fire_potion'], ['jaw_worm']);
    q('#app .potion-slot.filled')!.click();
    q('.potion-panel .pp-cancel')!.click();
    expect(q('.potion-panel')).toBeNull();
    expect(getRun().player.potions).toEqual(['fire_potion']);
    q('#app .potion-slot.filled')!.click();
    const hp = cs.enemies[0].hp;
    q('.potion-panel .pp-use')!.click();
    expect(cs.enemies[0].hp).toBeLessThan(hp);
  });
});

describe('지도 유물 목록', () => {
  it('머리에는 버튼 하나, 누르면 유물 설명과 켜진 시너지·짝 유물이 보인다', async () => {
    startNewRun(5, 0, 'swordmaster');
    const run = getRun();
    run.player.relics = ['burning_blood', 'meat_on_the_bone', 'vajra'];
    setScreen('map');
    render();
    const btn = q('#app .relic-summary-btn')!;
    expect(btn.textContent).toContain('3');
    expect(app().querySelector('.relic-chip')).toBeNull();
    btn.click();
    const box = q('.relic-list-overlay')!;
    expect(box.querySelectorAll('.rl-item')).toHaveLength(3);
    expect(box.querySelector('.rl-synergies')?.textContent).toContain('불굴의 생명력');
    expect(box.querySelector('.rl-item.synergy')).not.toBeNull();
    (box.querySelector('.rl-close') as HTMLElement).click();
    expect(q('.relic-list-overlay')).toBeNull();
  });

  it('영어로 열면 한글이 없다', () => {
    setLang('en');
    startNewRun(5, 0, 'swordmaster');
    getRun().player.relics = ['burning_blood', 'meat_on_the_bone', 'vajra', 'anchor'];
    setScreen('map');
    render();
    q('#app .relic-summary-btn')!.click();
    expect(q('.relic-list-overlay')!.textContent).not.toMatch(/[가-힣]/);
  });
});

// 2026-12-03 실시간 피드백: 앱·폰에선 단축키(1~9, E) 표시가 쓸모없다 — 터치 전용 기기에선 안 그린다
describe('터치 기기의 단축키 표시', () => {
  const touch = (on: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('hover: none'), media: q, addEventListener() {}, removeEventListener() {} }));
  afterEach(() => vi.unstubAllGlobals());

  it('터치 전용이면 카드 숫자·(E)·도움말 핫키 칸이 없고, PC면 있다', async () => {
    const { renderHelp } = await import('./help-ui');
    touch(true);
    combatWith([], ['jaw_worm', 'cultist']);
    expect(app().querySelector('.card-hotkey')).toBeNull();
    expect(app().querySelector('.kbd-hint')).toBeNull();
    expect(renderHelp().textContent).not.toContain('Tab —');
    touch(false);
    render();
    expect(app().querySelector('.card-hotkey')).not.toBeNull();
    expect(app().querySelector('.kbd-hint')).not.toBeNull();
    expect(renderHelp().textContent).toContain('Tab —');
  });

  it('터치 전용 영어 도움말에도 한글이 없다', async () => {
    const { renderHelp } = await import('./help-ui');
    touch(true);
    setLang('en');
    expect(renderHelp().textContent).not.toMatch(/[가-힣]/);
  });
});
