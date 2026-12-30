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

// 2026-12-07 테스터: A10을 고른 뒤 제목이 다시 그려지면(그림 로딩·계정 갱신) 말없이 "기본"으로 돌아가 A0 런이 됐다.
describe('제목 등반 선택', () => {
  it('고른 등반은 제목을 다시 그려도 남고, 새 게임에 그대로 넘어간다', async () => {
    localStorage.removeItem('dod_last_asc');
    localStorage.removeItem('dod_save'); // 앞 테스트의 런이 남으면 "새 게임"이 덮어쓰기를 묻는다
    localStorage.setItem('dod_ascension', '10');
    const { renderTitle, getPendingRunParams } = await import('./title-ui');
    const btnText = (root: HTMLElement, txt: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === txt);
    let root = renderTitle();
    document.getElementById('app')!.replaceChildren(root);
    btnText(root, 'A10')!.click();
    root = renderTitle(); // 다시 그리기 (main.ts의 render)
    const start = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.startsWith('새 게임 시작'))!;
    expect(start.textContent).toContain('A10');
    start.click();
    expect(getPendingRunParams().ascension).toBe(10);
    // 연 단계보다 높게 기억돼 있으면 연 데까지만
    localStorage.setItem('dod_ascension', '3');
    root = renderTitle();
    expect([...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith('새 게임 시작'))!.textContent).toContain('A3');
    localStorage.removeItem('dod_last_asc');
  });
});

describe('적 위 데미지 미리보기', () => {
  // 2026-12-08 테스터: 휴대폰에서 카드를 눌렀다 취소해도 데미지 표시가 남아 적의 다음 행동을 가렸다.
  // 탭 뒤에 오는 가짜 mouseenter로 켜지고 mouseleave가 안 와서 남았다.
  const setup = async () => {
    const { renderCombat } = await import('./combat-ui');
    startNewRun(5, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['jaw_worm'], 7);
    setCombat(cs);
    const root = renderCombat();
    document.getElementById('app')!.appendChild(root);
    return root.querySelector('.hand-cards .card.attack') as HTMLElement;
  };

  it('휴대폰은 올린(가짜 마우스) 카드로 미리보기를 띄우지 않는다', async () => {
    (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: q.includes('hover: none'), addEventListener() {}, removeEventListener() {} });
    try {
      const card = await setup();
      card.dispatchEvent(new MouseEvent('mouseenter'));
      expect(document.querySelectorAll('.dmg-preview').length).toBe(0);
    } finally { (window as unknown as { matchMedia: unknown }).matchMedia = undefined; }
  });

  it('마우스는 올린 카드의 미리보기를 띄우고 내리면 지운다', async () => {
    const card = await setup();
    card.dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.querySelectorAll('.dmg-preview').length).toBe(1);
    card.dispatchEvent(new MouseEvent('mouseleave'));
    expect(document.querySelectorAll('.dmg-preview').length).toBe(0);
  });
});

describe('전투 단축키 (2026-12-30)', () => {
  async function combat() {
    await import('./combat-ui');
    startNewRun(5, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['jaw_worm'], 7);
    cs.player.hp = cs.player.maxHp = 500;
    cs.enemies[0].hp = cs.enemies[0].maxHp = 500;
    setCombat(cs);
    setScreen('combat');
    return cs;
  }
  const press = (key: string, code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, code }));

  it('유물·적 상세 창을 연 채로는 턴이 끝나지 않는다', async () => {
    const cs = await combat();
    for (const cls of ['relic-list-overlay', 'enemy-detail-overlay']) {
      const o = document.createElement('div'); o.className = cls; document.body.appendChild(o);
      const turn = cs.turn;
      press(' ', 'Space');
      expect(cs.turn).toBe(turn);
      o.remove();
    }
    const turn = cs.turn;
    press(' ', 'Space');
    expect(cs.turn).toBe(turn + 1);
  });

  it('한글 입력 상태의 E 자리로도 턴을 끝낸다', async () => {
    const cs = await combat();
    const turn = cs.turn;
    press('ㄷ', 'KeyE');
    expect(cs.turn).toBe(turn + 1);
  });

  it('자동 턴 종료는 단축키로 카드를 내도 걸린다', async () => {
    const { setSetting } = await import('../game-settings');
    setSetting('autoEndTurn', true);
    vi.useFakeTimers();
    try {
      const cs = await combat();
      cs.player.hand = cs.player.hand.slice(0, 1);
      cs.player.hand[0] = { uid: 'k1', defId: 'strike' };
      cs.player.energy = 1;
      const turn = cs.turn;
      press('1', 'Digit1');
      expect(cs.player.hand).toHaveLength(0);
      vi.advanceTimersByTime(500);
      expect(cs.turn).toBe(turn + 1);
    } finally { vi.useRealTimers(); setSetting('autoEndTurn', false); }
  });
});
