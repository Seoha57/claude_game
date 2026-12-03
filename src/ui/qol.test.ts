// 2026-12-01 편의 패치: 받을 피해 합계, 같은 직업으로 다시, 마지막 직업 기억.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { startNewRun, getRun, setCombat, setScreen, getScreen, getRunOrNull } from '../state';
import { startCombat } from '../combat/combat';
import { modifiedAttackDamage } from '../combat/statuses';

beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; localStorage.removeItem('dod_last_class'); });

describe('이번 턴 받을 피해 합계', () => {
  it('공격하는 적의 예고 피해를 더하고, 방어도로 다 막히면 초록으로 바뀐다', async () => {
    const { renderCombat } = await import('./combat-ui');
    startNewRun(5, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['jaw_worm', 'cultist'], 7);
    setCombat(cs);
    const expected = cs.enemies.reduce((a, e) => {
      const it = e.intent;
      const atk = (it.kind === 'attack' || it.kind === 'attack_block' || it.kind === 'attack_buff') && it.damage !== undefined;
      return a + (atk ? modifiedAttackDamage(it.damage!, e, cs.player) * (it.hits ?? 1) : 0);
    }, 0);
    let badge = renderCombat().querySelector('.incoming-badge');
    if (expected === 0) { expect(badge).toBeNull(); return; }
    expect(badge?.textContent).toContain(String(expected));
    expect(badge?.classList.contains('safe')).toBe(false);
    cs.player.block = expected + 5;
    badge = renderCombat().querySelector('.incoming-badge');
    expect(badge?.classList.contains('safe')).toBe(true);
  });
});

describe('적 예고의 ✓(다 막힘)', () => {
  it('적 하나가 아니라 이번 턴 공격 합계를 방어도로 다 막을 때만 붙는다', async () => {
    const { renderCombat } = await import('./combat-ui');
    startNewRun(5, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['jaw_worm', 'jaw_worm'], 7);
    for (const e of cs.enemies) e.intent = { kind: 'attack', damage: 9 } as typeof e.intent;
    setCombat(cs);
    const one = modifiedAttackDamage(9, cs.enemies[0], cs.player);
    cs.player.block = one + 2; // 하나씩은 막지만 둘 합은 못 막는다 (제보: 9·8에 방어도 11)
    expect(renderCombat().querySelectorAll('.guard-mark').length).toBe(0);
    cs.player.block = one * 2;
    expect(renderCombat().querySelectorAll('.guard-mark').length).toBe(2);
  });
});

describe('빙결된 적의 예고', () => {
  it('행동하지 않으니 빙결 표시를 달고, ✓·큰 한방 표시도 받을 피해 합계도 없다', async () => {
    const { renderCombat } = await import('./combat-ui');
    startNewRun(5, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['jaw_worm'], 7);
    cs.enemies[0].intent = { kind: 'attack', damage: 30 } as typeof cs.enemies[0]['intent'];
    cs.enemies[0].statuses.freeze = 1;
    setCombat(cs);
    let root = renderCombat();
    const intent = root.querySelector('.intent')!;
    expect(intent.classList.contains('frozen')).toBe(true);
    expect(intent.classList.contains('danger-hit')).toBe(false);
    expect(root.querySelector('.incoming-badge')).toBeNull();
    cs.enemies[0].statuses.freeze = 0;
    root = renderCombat();
    expect(root.querySelector('.intent')!.classList.contains('frozen')).toBe(false);
    expect(root.querySelector('.incoming-badge')).not.toBeNull();
  });
});

describe('같은 직업으로 다시', () => {
  it('패배 화면에서 같은 직업·같은 등반으로 바로 새 런을 시작한다', async () => {
    const { renderLose } = await import('./end-ui');
    startNewRun(9, 3, 'thief');
    getRun().player.hp = 0;
    setScreen('lose');
    const btn = renderLose().querySelector<HTMLButtonElement>('.again-btn')!;
    expect(btn).toBeTruthy();
    btn.click();
    expect(getScreen()).toBe('neow_blessing');
    expect(getRunOrNull()?.characterClass).toBe('thief');
    expect(getRunOrNull()?.ascension).toBe(3);
  });
});

describe('마지막 직업 기억', () => {
  it('지난번에 시작한 직업이 골라진 채로 캐릭터 선택이 열린다', async () => {
    const { renderCharacterSelect } = await import('./character-select-ui');
    let root = renderCharacterSelect(1, 0);
    const gunner = [...root.querySelectorAll<HTMLElement>('.cs-item')][1];
    gunner.click();
    root.querySelector<HTMLButtonElement>('.cs-start-btn')!.click();
    expect(getRun().characterClass).toBe('gunner');
    root = renderCharacterSelect(2, 0);
    expect([...root.querySelectorAll('.cs-item')].findIndex((e) => e.classList.contains('cs-item--active'))).toBe(1);
  });
});

// 2026-12-03 피드백: 혈술사가 HP를 잃는 공격으로 마지막 적을 쓰러뜨리면 HP가 안 깎인 것처럼 보였다.
// 엔진은 깎았지만 바로 승리 화면으로 넘어가 HP 변화가 그려질 자리가 없었다.
describe('마지막 일격', () => {
  it('HP를 잃는 공격으로 마지막 적을 쓰러뜨려도 HP를 잃는다', async () => {
    const { playCard } = await import('../combat/effects');
    startNewRun(11, 0, 'blood_mage');
    const cs = startCombat(getRun().player, ['jaw_worm'], 3);
    cs.enemies[0].hp = 1; cs.enemies[0].block = 0;
    const before = cs.player.hp;
    const card = { uid: 'bs', defId: 'v_blood_strike' } as typeof cs.player.hand[0];
    cs.player.hand.push(card);
    playCard(cs, card, cs.enemies[0], () => {});
    expect(cs.enemies[0].hp).toBe(0);
    expect(getRun().player.hp).toBe(before - 2);
  });

  it('쓰러뜨린 장면을 잠깐 보여 준 뒤 승리 화면 — 승리 화면에 HP가 나온다', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    try {
      const { renderCombat, resetCombatUiState } = await import('./combat-ui');
      resetCombatUiState();
      startNewRun(12, 0, 'blood_mage');
      const cs = startCombat(getRun().player, ['jaw_worm'], 3);
      setCombat(cs);
      cs.enemies[0].hp = 0;
      cs.phase = 'won';
      let root = renderCombat();
      expect(root.classList.contains('combat-won-hold')).toBe(true);
      expect(root.querySelector('.victory-panel')).toBeNull();
      vi.advanceTimersByTime(1000);
      root = renderCombat();
      expect(root.querySelector('.victory-panel')).not.toBeNull();
      expect(root.querySelector('.victory-hp')?.textContent).toContain(`${getRun().player.hp}/${getRun().player.maxHp}`);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
