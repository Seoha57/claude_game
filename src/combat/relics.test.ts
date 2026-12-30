import { SYNERGY_SETS, getActiveSynergies } from '../content/relics';
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, makeCard } from '../state';
import { startCombat, beginPlayerTurn, endPlayerTurn } from './combat';
import { playCard } from './effects';
import { applyStatus, getStatus } from './statuses';
import { GOLEM_THORNS_CAP, ENEMY_DEFS } from '../content/enemies';
import type { CombatState } from '../types';

beforeEach(() => localStorage.clear());

/** 해당 캐릭터로 런을 시작하고 전투에 들어간다. (시작 유물은 캐릭터마다 고정) */
function fight(cls: Parameters<typeof startNewRun>[2], enemies = ['jaw_worm']): CombatState {
  startNewRun(1, 0, cls);
  return startCombat(getRun().player, enemies, 1);
}

describe('매 턴 회복 유물', () => {
  it('전사의 붕대(검사)는 턴마다 2 회복한다', () => {
    const s = fight('swordmaster');
    s.player.hp = s.player.maxHp - 10;
    const before = s.player.hp;
    beginPlayerTurn(s);
    expect(s.player.hp - before).toBe(2);
  });

  it('피의 성배(혈술사)는 1만 회복한다 — 흡혈과 중첩되지 않도록', () => {
    const s = fight('blood_mage');
    s.player.hp = s.player.maxHp - 10;
    const before = s.player.hp;
    beginPlayerTurn(s);
    expect(s.player.hp - before).toBe(1);
  });

  it.each(['gunner', 'thief'] as const)(
    '%s의 시그니처 유물도 턴마다 2 회복한다 — 지속력이 없어 최하위였다',
    (cls) => {
      const s = fight(cls);
      s.player.hp = s.player.maxHp - 10;
      const before = s.player.hp;
      beginPlayerTurn(s);
      expect(s.player.hp - before).toBe(2);
    },
  );

  it('정령술사는 등불 2 + 정령 계약서 2로 턴마다 4 회복한다', () => {
    const s = fight('summoner');
    s.player.hp = s.player.maxHp - 10;
    const before = s.player.hp;
    beginPlayerTurn(s);
    expect(s.player.hp - before).toBe(4);
  });

  it('최대 HP를 넘겨 회복하지 않는다', () => {
    const s = fight('swordmaster');
    s.player.hp = s.player.maxHp;
    beginPlayerTurn(s);
    expect(s.player.hp).toBe(s.player.maxHp);
  });
});

describe('독니 (도적 시그니처)', () => {
  it('매 턴 첫 공격에만 중독 5를 얹는다', () => {
    const s = fight('thief');
    beginPlayerTurn(s);
    const enemy = s.enemies[0];
    const slicer = s.player.hand.find((c) => c.defId === 't_slicer')
      ?? (s.player.hand.push(makeCard('t_slicer')), s.player.hand[s.player.hand.length - 1]);
    playCard(s, slicer, enemy, () => {});
    expect(getStatus(enemy.statuses, 'poison')).toBe(5);

    const second = makeCard('t_slicer');
    s.player.hand.push(second);
    playCard(s, second, enemy, () => {});
    expect(getStatus(enemy.statuses, 'poison'), '같은 턴 두 번째 공격은 안 얹는다').toBe(5);
  });
});

describe('혈술의 핵 (혈술사 시그니처)', () => {
  it('HP를 잃는 카드를 내면 방어도 +3을 준다 (드로우는 고단계에서 너무 세서 뺐다)', () => {
    const s = fight('blood_mage');
    s.player.block = 0;
    const strike = s.player.hand.find((c) => c.defId === 'v_blood_strike')
      ?? s.player.draw.find((c) => c.defId === 'v_blood_strike')!;
    if (!s.player.hand.includes(strike)) s.player.hand.push(strike);
    const handBefore = s.player.hand.length;

    playCard(s, strike, s.enemies[0], () => {});

    expect(s.player.block).toBe(3);
    // 낸 카드만 손에서 빠진다 (뽑지 않는다)
    expect(s.player.hand.length).toBe(handBefore - 1);
  });

  it('턴당 한 번만 발동한다', () => {
    const s = fight('blood_mage');
    s.player.block = 0;
    const strikes = [...s.player.hand, ...s.player.draw].filter((c) => c.defId === 'v_blood_strike').slice(0, 2);
    expect(strikes.length).toBe(2);
    for (const c of strikes) if (!s.player.hand.includes(c)) s.player.hand.push(c);

    playCard(s, strikes[0], s.enemies[0], () => {});
    playCard(s, strikes[1], s.enemies[0], () => {});

    expect(s.player.block).toBe(3);  // 두 번째는 방어도를 주지 않는다
  });
});

describe('모래 주머니 (총잡이 시작 유물)', () => {
  it('매 턴 적에게 취약을 걸어 끊기지 않게 한다', () => {
    const s = fight('gunner');
    expect(getStatus(s.enemies[0].statuses, 'vulnerable')).toBeGreaterThan(0);
    endPlayerTurn(s);   // 턴이 끝나면 취약이 1 깎이지만 다음 턴에 다시 붙는다
    expect(getStatus(s.enemies[0].statuses, 'vulnerable')).toBeGreaterThan(0);
  });
});

describe('탄창 (총잡이 시그니처)', () => {
  // 원래 3번째 공격마다 +5 데미지였다. 평평해서 적 HP가 불어나는 무한 던전·고단계에서
  // 값이 떨어졌다 — 힘으로 바꾸면 짧은 전투에서는 약간 약하고 긴 전투에서 쌓인다.
  it('공격 카드 3장마다 힘이 1씩 쌓인다', () => {
    const s = fight('gunner');
    beginPlayerTurn(s);
    const shoot = () => {
      const card = makeCard('g_rising_shot');
      s.player.hand.push(card);
      s.player.energy = 9;
      playCard(s, card, s.enemies[0], () => { /* 로그 무시 */ });
    };

    shoot(); shoot();
    expect(getStatus(s.player.statuses, 'strength')).toBe(0);
    shoot();
    expect(getStatus(s.player.statuses, 'strength'), '3장째에 +1').toBe(1);
    shoot(); shoot(); shoot();
    expect(getStatus(s.player.statuses, 'strength'), '6장째에 +1 더').toBe(2);
  });
});

describe('새 유물 (2026-11-10)', () => {
  /** 시작 유물 외에 유물을 끼운 전투를 만든다. */
  function fightWith(extra: string[], enemies = ['jaw_worm']): CombatState {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push(...extra);
    return startCombat(run.player, enemies, 1);
  }

  it('보복의 갑주는 전투 시작 시 가시를 준다', () => {
    const s = fightWith(['thorn_mail']);
    expect(getStatus(s.player.statuses, 'thorns')).toBe(3);
    expect(getStatus(s.player.statuses, 'metallicize')).toBe(3);
  });

  it('못 박힌 방패는 방어도와 가시를 같이 준다', () => {
    const s = fightWith(['spiked_shield']);
    expect(s.player.block).toBe(6);
    expect(getStatus(s.player.statuses, 'thorns')).toBe(2);
  });

  it('불씨 돌은 모든 적에게 화상을 건다', () => {
    const s = fightWith(['ember_stone'], ['jaw_worm', 'jaw_worm']);
    for (const e of s.enemies) expect(getStatus(e.statuses, 'burn')).toBe(4);
  });

  it('광전사의 가면은 전투 시작 시 힘을 준다', () => {
    const s = fightWith(['berserk_mask']);
    expect(getStatus(s.player.statuses, 'strength')).toBe(3);
  });

  it('전투 시작 방어도 유물이 1턴째에 살아 있다 (지워지던 버그)', () => {
    for (const [relic, amount] of [['anchor', 10], ['dragon_scale', 20], ['sturdy_boots', 5], ['golden_chip', 12]] as const) {
      expect(fightWith([relic]).player.block, relic).toBe(amount);
    }
  });

  it('영원한 불꽃은 턴마다 2 회복한다', () => {
    const s = fightWith(['eternal_flame']);
    s.player.hp = s.player.maxHp - 10;
    const before = s.player.hp;
    beginPlayerTurn(s);
    expect(s.player.hp - before, '전사의 붕대 2 + 영원한 불꽃 2').toBe(4);
  });

  it('전투 나팔은 공격 5장마다 힘 +1', () => {
    const s = fightWith(['battle_horn']);
    beginPlayerTurn(s);
    const shoot = () => {
      const card = makeCard('strike');
      s.player.hand.push(card);
      s.player.energy = 9;
      playCard(s, card, s.enemies[0], () => { /* 로그 무시 */ });
    };
    for (let i = 0; i < 4; i++) shoot();
    expect(getStatus(s.player.statuses, 'strength')).toBe(0);
    shoot();
    expect(getStatus(s.player.statuses, 'strength')).toBe(1);
  });
});

describe('성배 (성직자 시작 유물)', () => {
  it('재생이 소모돼도 매 턴 3으로 되돌아온다', () => {
    const s = fight('priest');
    expect(getStatus(s.player.statuses, 'regen')).toBe(3);
    endPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'regen')).toBe(3);
  });
});

describe('상태이상 감소', () => {
  it('재생은 턴마다 1씩 줄어든다', () => {
    const s = fight('swordmaster');   // 재생을 유지시키는 유물이 없는 캐릭터
    applyStatus(s.player, 'regen', 3);
    endPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'regen')).toBe(2);
  });

  it('취약·약화는 턴이 끝나면 줄어든다', () => {
    const s = fight('swordmaster');
    applyStatus(s.player, 'weak', 2);
    applyStatus(s.enemies[0], 'vulnerable', 2);
    endPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'weak')).toBe(1);
    expect(getStatus(s.enemies[0].statuses, 'vulnerable')).toBe(1);
  });

  it('힘은 줄어들지 않는다', () => {
    const s = fight('swordmaster');
    applyStatus(s.player, 'strength', 3);
    endPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'strength')).toBe(3);
  });
});

describe('시작 유물', () => {
  it('모든 캐릭터가 기본 유물과 시그니처 유물을 들고 시작한다', () => {
    const classes = ['swordmaster', 'gunner', 'fighter', 'magician', 'priest',
      'thief', 'summoner', 'engineer', 'gambler', 'blood_mage'] as const;
    const seen = new Set<string>();
    for (const cls of classes) {
      startNewRun(1, 0, cls);
      const relics = getRun().player.relics;
      expect(relics.length, cls).toBe(2);
      expect(new Set(relics).size, `${cls} 유물이 중복`).toBe(2);
      relics.forEach((r) => seen.add(r));
    }
    // 캐릭터마다 다른 유물 조합을 가진다
    expect(seen.size).toBe(classes.length * 2);
  });
});

describe('램프형 시그니처 (2026-11-10)', () => {
  // 600런에서 "A0만 오른다"고 읽고 한 번 되돌렸던 변경이다. 1,200런으로 다시
  // 재보니 A10에서도 올랐다 (격투가 6.8 → 7.8%, 마법사 7.8 → 9.5%).
  it('투혼은 5턴째부터 매 턴 힘이 쌓인다', () => {
    startNewRun(1, 0, 'fighter');
    const s = startCombat(getRun().player, ['jaw_worm'], 1);
    expect(getStatus(s.player.statuses, 'strength'), '전투 시작 +1').toBe(1);
    for (let turn = 2; turn <= 4; turn++) beginPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'strength'), '4턴까지는 그대로').toBe(1);
    beginPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'strength'), '5턴째 +1').toBe(2);
    beginPlayerTurn(s);
    expect(getStatus(s.player.statuses, 'strength')).toBe(3);
  });

  it('마탑의 결정은 4턴째부터 데미지가 커진다', () => {
    startNewRun(1, 0, 'magician');
    const run = getRun();
    const s = startCombat(run.player, ['jaw_worm'], 1);
    const dmg = () => {
      const before = s.enemies[0].hp;
      beginPlayerTurn(s);
      return before - s.enemies[0].hp;
    };
    // startCombat이 1턴을 이미 돌렸으므로 여기서부터 2·3·4·5턴
    expect(dmg(), '2턴').toBe(4);
    expect(dmg(), '3턴').toBe(4);
    expect(dmg(), '4턴').toBe(5);
    expect(dmg(), '5턴').toBe(6);
  });
});

describe('마법사 시작 유물', () => {
  it('마탑의 결정은 턴마다 적을 때리고 HP를 돌려준다', () => {
    startNewRun(1, 0, 'magician');
    const run = getRun();
    run.player.hp = run.player.maxHp - 20;
    const s = startCombat(run.player, ['jaw_worm'], 1);
    const hp = s.player.hp;
    const ehp = s.enemies[0].hp;
    beginPlayerTurn(s);
    expect(ehp - s.enemies[0].hp, '적을 안 때렸다').toBe(4);
    expect(s.player.hp - hp, '회복이 안 됐다').toBe(2);
  });

  it('회복은 최대 HP를 넘지 않는다', () => {
    startNewRun(1, 0, 'magician');
    const run = getRun();
    const s = startCombat(run.player, ['jaw_worm'], 1);
    beginPlayerTurn(s);
    expect(s.player.hp).toBe(s.player.maxHp);
  });

  it('원소 공명은 방어 카드에 드로우와 방어도를 준다 (턴당 1회)', () => {
    startNewRun(1, 0, 'magician');
    const run = getRun();
    const s = startCombat(run.player, ['jaw_worm'], 1);
    const shield = s.player.hand.find((c) => c.defId === 'm_aura_shield')
      ?? (() => { const c = makeCard('m_aura_shield'); s.player.hand.push(c); return c; })();

    const hand = s.player.hand.length;
    const block = s.player.block;
    playCard(s, shield, null, () => {});
    // 마력 방벽 5 + 공명 3, 그리고 낸 카드 1장이 빠지고 1장을 뽑는다
    expect(s.player.block).toBe(block + 8);
    expect(s.player.hand.length).toBe(hand - 1 + 1);

    // 같은 턴에 한 번 더 내면 공명은 안 붙는다
    const second = s.player.hand.find((c) => c.defId === 'm_aura_shield');
    if (second) {
      const b2 = s.player.block;
      playCard(s, second, null, () => {});
      expect(s.player.block).toBe(b2 + 5);
    }
  });

  it('시작 덱에 광역 카드가 있다', () => {
    startNewRun(1, 0, 'magician');
    expect(getRun().player.deck.some((c) => c.defId === 'm_petal')).toBe(true);
  });
});

describe('흑요암 골렘 가시', () => {
  it('상한을 넘겨 쌓이지 않는다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const s = startCombat(run.player, ['obsidian_golem'], 1);
    const golem = s.enemies[0];

    for (let turn = 0; turn < 20; turn++) {
      if (s.phase !== 'player') break;
      golem.hp = golem.maxHp;          // 반피 각성을 배제하고 쌓이는 것만 본다
      endPlayerTurn(s);
      expect(getStatus(golem.statuses, 'thorns'), `${turn}턴`).toBeLessThanOrEqual(GOLEM_THORNS_CAP);
    }
  });

  it('각성하면 상한 위로 한 번 더 붙는다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const s = startCombat(run.player, ['obsidian_golem'], 1);
    const golem = s.enemies[0];
    applyStatus(golem, 'thorns', GOLEM_THORNS_CAP);
    ENEMY_DEFS.obsidian_golem.onHalfHp!(s, golem);
    expect(getStatus(golem.statuses, 'thorns')).toBeGreaterThan(GOLEM_THORNS_CAP);
  });

  it('가시가 상한에 닿으면 버프 대신 방어를 한다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const s = startCombat(run.player, ['obsidian_golem'], 1);
    const golem = s.enemies[0];
    applyStatus(golem, 'thorns', GOLEM_THORNS_CAP);
    // turn 0은 원래 가시 버프 턴이다
    const intent = ENEMY_DEFS.obsidian_golem.decideIntent!(s, golem, 0);
    expect(intent.kind).toBe('block');
  });
});

describe('공용 유물·물약 (2026-11-30)', () => {
  function fightWith(extra: string[], enemies = ['jaw_worm']): CombatState {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push(...extra);
    return startCombat(run.player, enemies, 1);
  }
  const giveHand = (s: CombatState, ids: string[]) => {
    s.player.hand = ids.map((id) => makeCard(id));
    s.player.energy = 10;
  };

  it('불씨 부적: 턴마다 무작위 적 하나에 화상 +2', () => {
    const s = fightWith(['ember_charm'], ['jaw_worm', 'cultist']);
    const burn = () => s.enemies.reduce((n, e) => n + getStatus(e.statuses, 'burn'), 0);
    const before = burn();
    beginPlayerTurn(s);
    expect(burn() - before).toBe(2);
  });

  it('단단한 장갑: 방어 카드마다 방어도 +2, 공격 카드는 아니다', () => {
    // 유물 없이 같은 카드를 낸 방어도와 비교한다.
    const plain = fightWith([]);
    giveHand(plain, ['defend']);
    plain.player.block = 0;
    playCard(plain, plain.player.hand[0], null, () => {});
    const s = fightWith(['steady_gloves']);
    giveHand(s, ['defend', 'strike']);
    s.player.block = 0;
    playCard(s, s.player.hand[0], null, () => {});
    expect(s.player.block).toBe(plain.player.block + 2);
    s.player.block = 0;
    playCard(s, s.player.hand[0], s.enemies[0], () => {});
    expect(s.player.block).toBe(0);
  });

  it('박자기: 한 턴의 5번째 카드에만 에너지 +1', () => {
    const s = fightWith(['metronome']);
    giveHand(s, ['defend', 'defend', 'defend', 'defend', 'defend', 'defend']);
    const energyAfter: number[] = [];
    for (let i = 0; i < 6; i++) { playCard(s, s.player.hand[0], null, () => {}); energyAfter.push(s.player.energy); }
    // playCard는 에너지를 쓰지 않는다 (호출하는 쪽이 뺀다). 박자기가 더한 것만 보인다.
    expect(energyAfter).toEqual([10, 10, 10, 10, 11, 11]);
  });

  it('사냥꾼의 표식: 엘리트·보스 전투에서만 취약 +3', async () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push('hunters_mark');
    const node = run.map.find((n) => n.kind === 'combat')!;
    run.currentNodeId = node.id;
    expect(getStatus(startCombat(run.player, ['jaw_worm'], 1).enemies[0].statuses, 'vulnerable')).toBe(0);
    node.kind = 'elite';
    expect(getStatus(startCombat(run.player, ['jaw_worm'], 1).enemies[0].statuses, 'vulnerable')).toBe(3);
    run.endless = { wave: 10, score: 0 };
    expect(getStatus(startCombat(run.player, ['jaw_worm'], 1).enemies[0].statuses, 'vulnerable')).toBe(3);
    run.endless = { wave: 11, score: 0 };
    expect(getStatus(startCombat(run.player, ['jaw_worm'], 1).enemies[0].statuses, 'vulnerable')).toBe(0);
  });

  it('거울 파편: 전투마다 처음 받는 공격 한 대만 0', async () => {
    const { dealDamage } = await import('./effects');
    const s = fightWith(['mirror_shard']);
    s.player.block = 0;
    const hp = s.player.hp;
    dealDamage(s, s.enemies[0], s.player, 10, true);
    expect(s.player.hp).toBe(hp);
    dealDamage(s, s.enemies[0], s.player, 10, true);
    expect(s.player.hp).toBe(hp - 10);
    const next = startCombat(getRun().player, ['jaw_worm'], 2);
    next.player.block = 0;
    const hp2 = next.player.hp;
    dealDamage(next, next.enemies[0], next.player, 7, true);
    expect(next.player.hp, '다음 전투에서 다시 막는다').toBe(hp2);
  });

  it('전쟁 연대기: 이길 때마다 최대 HP +1', async () => {
    const { applyVictoryRewards } = await import('../run/rules');
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push('war_chronicle');
    const max = run.player.maxHp;
    applyVictoryRewards(run, null);
    applyVictoryRewards(run, null);
    expect(run.player.maxHp).toBe(max + 2);
  });

  it('단골 증표: 상점 가격 30% 할인', async () => {
    const { buildShopItems } = await import('../run/rules');
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    const full = buildShopItems(run).map((i) => i.price);
    run.player.relics.push('regulars_token');
    const cheap = buildShopItems(run).map((i) => i.price);
    expect(cheap).toEqual(full.map((p) => Math.round(p * 0.7)));
  });

  it('새 물약 여섯 가지와 물약 벨트', async () => {
    const { usePotion } = await import('../run/rules');
    const s = fightWith(['potion_belt'], ['jaw_worm', 'cultist']);
    const run = getRun();
    const drink = (id: string) => { run.player.potions = [id]; expect(usePotion(s, run, id, null), id).toBe(true); };

    const hand = s.player.hand.length;
    const energy = s.player.energy;
    s.player.block = 0;
    drink('draw_potion');
    expect(s.player.hand.length, '지혜: 3장 + 벨트 2장').toBe(hand + 5);
    expect(s.player.energy, '지혜: 에너지 +1').toBe(energy + 1);
    expect(s.player.block, '벨트 방어도').toBe(10);

    drink('dex_potion'); expect(getStatus(s.player.statuses, 'dexterity')).toBe(5);
    drink('regen_potion'); expect(getStatus(s.player.statuses, 'regen')).toBe(6);
    s.player.block = 0;
    drink('thorns_potion');
    expect(getStatus(s.player.statuses, 'thorns')).toBe(6);
    expect(s.player.block, '가시 물약 8 + 벨트 10').toBe(18);

    for (const k of ['weak', 'vulnerable', 'frail', 'poison', 'burn'] as const) applyStatus(s.player, k, 2);
    applyStatus(s.player, 'strength', 2);
    run.player.hp = 20;
    drink('cleanse_potion');
    expect(run.player.hp, '정화: HP 10').toBe(30);
    for (const k of ['weak', 'vulnerable', 'frail', 'poison', 'burn'] as const) expect(getStatus(s.player.statuses, k), k).toBe(0);
    expect(getStatus(s.player.statuses, 'strength'), '버프는 남긴다').toBe(2);

    s.enemies[0].block = 5;
    const hps = s.enemies.map((e) => e.hp);
    drink('explosive_potion');
    expect(s.enemies.map((e) => e.hp)).toEqual([hps[0] - 13, hps[1] - 18]);
  });
});

describe('새 시너지·이벤트 (2026-11-30)', () => {
  function fightWith(extra: string[], enemies = ['jaw_worm']): CombatState {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push(...extra);
    return startCombat(run.player, enemies, 1);
  }

  it('완벽한 박자: 카드 2장 더 뽑는다', () => {
    const plain = fightWith(['metronome']).player.hand.length;
    expect(fightWith(['metronome', 'pen_nib']).player.hand.length).toBe(plain + 2);
  });

  it('최상위 포식자·들불: 모든 적에게 약화 +2 / 화상 +4', () => {
    const s = fightWith(['hunters_mark', 'war_drum', 'ember_charm', 'ember_stone'], ['jaw_worm', 'cultist']);
    for (const e of s.enemies) expect(getStatus(e.statuses, 'weak')).toBe(1 + 2); // 전쟁의 북 1 + 시너지 2
    // 불씨 돌 4 + 시너지 4를 둘 다, 불씨 부적 2는 1턴 시작에 한 마리만
    expect(s.enemies.reduce((n, e) => n + getStatus(e.statuses, 'burn'), 0)).toBe((4 + 4) * 2 + 2);
  });

  it('연금술의 대가: 물약 칸이 비어 있으면 하나 채운다', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push('potion_belt', 'alchemist_kit');
    run.player.potions = [];
    startCombat(run.player, ['jaw_worm'], 1);
    expect(run.player.potions.length).toBe(1);
    run.player.potions = ['health_potion', 'health_potion', 'health_potion'];
    startCombat(run.player, ['jaw_worm'], 1);
    expect(run.player.potions.length, '가득 차 있으면 그대로').toBe(3);
  });

  it('유물 감정사: 가진 유물과 짝이 맞는 유물을 준다', async () => {
    const { applyEventEffects } = await import('../run/rules');
    const { getActiveSynergies } = await import('../content/relics');
    // 격노의 깃발은 고급 유물이라 첫 승리 뒤에 풀린다. 잠긴 유물은 감정사도 안 준다.
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalRuns: 3, totalWins: 3, totalTrueWins: 0, totalLosses: 0, perCharacter: {} }));
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push('vajra'); // 짝: 격노의 깃발. 검사의 전사의 붕대도 말린 육포와 짝이다.
    const before = getActiveSynergies(run.player.relics).length;
    const gains = applyEventEffects(run, [{ kind: 'add_synergy_relic' }]);
    expect(['fury_banner', 'meat_on_the_bone']).toContain(gains.relicId);
    expect(getActiveSynergies(run.player.relics).length).toBe(before + 1);
  });
});

describe('새 적 (2026-11-30)', () => {
  const fightAgainst = (ids: string[]) => {
    startNewRun(1, 0, 'swordmaster');
    return startCombat(getRun().player, ids, 1);
  };
  const act = async (s: CombatState, i = 0) => {
    const { ENEMY_DEFS } = await import('../content/enemies');
    const e = s.enemies[i];
    ENEMY_DEFS[e.defId].act(s, e);
  };

  it('가시 두꺼비: 짝수 턴엔 때리면서 가시가 붙는다', async () => {
    const s = fightAgainst(['thorn_toad']);
    expect(s.enemies[0].intent.label).toBe('6 + 가시 +2');
    await act(s);
    expect(getStatus(s.enemies[0].statuses, 'thorns')).toBe(2);
  });

  it('영혼 거머리: 실제로 들어간 피해만큼 회복한다 (방어도로 막은 건 빼고)', async () => {
    const s = fightAgainst(['soul_leech']);
    const e = s.enemies[0];
    e.hp = e.maxHp - 20;
    s.player.block = 5;
    const hp = s.player.hp;
    await act(s);
    const dealt = hp - s.player.hp;
    expect(dealt).toBe(11 - 5);
    expect(e.hp).toBe(e.maxHp - 20 + dealt);
  });

  it('거울 여왕: 반피에 디버프를 털고 힘 +4', async () => {
    const { ENEMY_DEFS } = await import('../content/enemies');
    const s = fightAgainst(['mirror_queen']);
    const q = s.enemies[0];
    applyStatus(q, 'weak', 3); applyStatus(q, 'vulnerable', 2); applyStatus(q, 'poison', 5);
    const line = ENEMY_DEFS.mirror_queen.onHalfHp!(s, q);
    expect(getStatus(q.statuses, 'weak') + getStatus(q.statuses, 'vulnerable') + getStatus(q.statuses, 'poison')).toBe(0);
    expect(getStatus(q.statuses, 'strength')).toBe(4);
    expect(line).toContain('거울');
  });

  it('새 적은 모두 조우표에 있어 도감 챕터가 정해진다', async () => {
    const { ENEMY_INDEX } = await import('../content/enemies');
    for (const id of ['thorn_toad', 'bone_archer', 'soul_leech', 'iron_warden', 'mirror_queen']) {
      expect(ENEMY_INDEX[id].chapter, id).toBeGreaterThan(0);
    }
    expect(ENEMY_INDEX.mirror_queen.kind).toBe('boss');
    expect(ENEMY_INDEX.iron_warden.kind).toBe('elite');
  });
});

describe('무한 던전 보스 웨이브', () => {
  it('거울 여왕은 본편 챕터 2 보스지만 무한 던전 보스 웨이브에는 안 나온다', async () => {
    const { endlessEncounterTable } = await import('../run/rules');
    const { CH2_BOSS_ENCOUNTERS } = await import('../content/enemies');
    expect(CH2_BOSS_ENCOUNTERS.flat()).toContain('mirror_queen');
    for (const w of [10, 20, 30, 40, 50]) expect(endlessEncounterTable(w).flat(), `W${w}`).not.toContain('mirror_queen');
  });

  it('웨이브 30에서 이길 수 없던 보스 셋은 웨이브 40부터 나온다', async () => {
    const { endlessEncounterTable } = await import('../run/rules');
    const late = ['death_apostle', 'plague_doctor', 'void_heart'];
    for (const id of late) {
      expect(endlessEncounterTable(30).flat(), id).not.toContain(id);
      expect(endlessEncounterTable(40).flat(), id).toContain(id);
    }
    expect(endlessEncounterTable(30).flat()).toContain('isaris_overlord');
  });

  it('보스별 HP 보정은 그 보스가 나오는 웨이브(층)에만 붙고 화면 배수와 같다', async () => {
    const R = await import('../run/rules');
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.endless = { wave: 0 } as never;
    // 카르낙이 나오는 보스 웨이브를 하나 찾는다
    let found = 0;
    for (let seed = 1; seed < 400 && !found; seed++) {
      run.seed = seed;
      for (const w of [10, 20, 30]) if (R.endlessEncounterIds(run, w)[0] === 'karnak_runemaster') { found = w; break; }
    }
    expect(found).toBeGreaterThan(0);
    expect(R.endlessWaveHpMult(run, found)).toBeCloseTo(R.endlessHpMult(found) * R.ENDLESS_BOSS_HP.karnak_runemaster);
    expect(R.endlessWaveHpMult(run, found - 1)).toBeCloseTo(R.endlessHpMult(found - 1));
    // 탑: 죽음의 사도가 15층 보스인 단계는 배수에 사도 보정이 곱해진다
    const lv = Array.from({ length: 20 }, (_, i) => i + 1).find((l) => R.towerBossEncounter(l, 15)[0] === 'death_apostle')!;
    const other = Array.from({ length: 20 }, (_, i) => i + 1).find((l) => R.towerBossEncounter(l, 15)[0] !== 'death_apostle')!;
    expect(R.towerEnemyHpMult(lv, 15) / R.towerEnemyHpMult(lv, 14)).toBeCloseTo((R.endlessHpMult(Math.round(15 * 1.1)) / R.endlessHpMult(Math.round(14 * 1.1))) * R.TOWER_BOSS_HP.death_apostle);
    expect(R.towerEnemyHpMult(other, 15) / R.towerEnemyHpMult(other, 14)).toBeCloseTo(R.endlessHpMult(Math.round(15 * 1.1)) / R.endlessHpMult(Math.round(14 * 1.1)));
  });

  it('탑 층 손잡이(엘리트·15층 HP, 층·엘리트 힘)는 기본값이면 아무것도 안 바꾸고, 켜면 그 층 전투에만 붙는다', async () => {
    const R = await import('../run/rules');
    const F = await import('../tower-floors');
    const T = await import('../tower');
    const saved = { ...F.TOWER_FLOOR_TUNING };
    try {
      for (const f of [1, 3, 5, 15]) expect(R.towerEnemyStr(10, f)).toBe(R.endlessStrBonus(F.towerEquivWave(f)) + T.towerStrBonus(10));
      const before = [1, 3, 5, 15].map((f) => R.towerEnemyHpMult(10, f));
      Object.assign(F.TOWER_FLOOR_TUNING, { eliteHpMult: 2, lastBossHpMult: 0.5, floorStr: 3, eliteStr: 4 });
      const after = [1, 3, 5, 15].map((f) => R.towerEnemyHpMult(10, f));
      expect(after.map((a, i) => a / before[i])).toEqual([1, 2, 1, 0.5]);
      const base = (f: number) => R.endlessStrBonus(F.towerEquivWave(f)) + T.towerStrBonus(10);
      expect([1, 3, 5, 15].map((f) => R.towerEnemyStr(10, f) - base(f))).toEqual([3, 7, 0, 0]);
      // 전투에도 같은 힘이 붙는다 — 일반 층 1층
      startNewRun(1, 0, 'swordmaster');
      const run = getRun();
      run.endless = { wave: 1, tower: { level: 10 } } as never;
      const cs = startCombat(run.player, ['jaw_worm'], 1);
      cs.enemies.forEach((e) => { e.statuses = {}; });
      R.applyEndlessScaling(run, cs, 1);
      expect(cs.enemies[0].statuses.strength ?? 0).toBe(Math.max(0, R.towerEnemyStr(10, 1)));
    } finally {
      Object.assign(F.TOWER_FLOOR_TUNING, saved);
    }
  });
});

describe('새 보스 셋 (2026-11-30)', () => {
  const fightAgainst = (ids: string[]) => {
    startNewRun(1, 0, 'swordmaster');
    return startCombat(getRun().player, ids, 1);
  };
  const actAt = async (s: CombatState, turn: number) => {
    const { ENEMY_DEFS } = await import('../content/enemies');
    const e = s.enemies[0];
    e.turn = turn;
    e.intent = ENEMY_DEFS[e.defId].decideIntent(s, e, turn);
    ENEMY_DEFS[e.defId].act(s, e);
    return e;
  };

  it('역병 의사: 때리는 턴에 중독 +5, 독 턴에 중독 +10', async () => {
    const s = fightAgainst(['plague_doctor']);
    await actAt(s, 1);
    expect(getStatus(s.player.statuses, 'poison')).toBe(5);
    await actAt(s, 2);
    expect(getStatus(s.player.statuses, 'poison')).toBe(15);
  });

  it('별을 삼키는 자: 방어 턴마다 힘이 쌓인다', async () => {
    const s = fightAgainst(['star_devourer']);
    await actAt(s, 4);
    await actAt(s, 8);
    const { TRUE_BOSS_TUNING } = await import('../content/enemies');
    expect(getStatus(s.enemies[0].statuses, 'strength')).toBe(TRUE_BOSS_TUNING.starCycleStr * 2);
  });

  it('진엔딩 보스: 예고와 반피 대사에 적힌 숫자가 실제로 붙는 숫자와 같다', async () => {
    const { ENEMY_DEFS, CH4_BOSS_ENCOUNTERS } = await import('../content/enemies');
    const KEY: Record<string, string> = { 힘: 'strength', 가시: 'thorns', 금속화: 'metallicize', 의식: 'ritual', 취약: 'vulnerable', 약화: 'weak', 쇠약: 'frail' };
    const nums = (text: string) => [...text.matchAll(/(힘|가시|금속화|의식|취약|약화|쇠약) ?\+(\d+)/g)].map((m) => [KEY[m[1]], Number(m[2])] as const);
    for (const [id] of CH4_BOSS_ENCOUNTERS) {
      const def = ENEMY_DEFS[id];
      for (let turn = 0; turn < 7; turn++) {
        const s = fightAgainst([id]);
        const e = s.enemies[0];
        e.turn = turn;
        e.statuses = {};
        s.player.statuses = {};
        e.intent = def.decideIntent(s, e, turn);
        if (!('label' in e.intent) || e.intent.kind === 'attack' || e.intent.kind === 'attack_block') continue;
        const target = e.intent.kind === 'debuff' ? s.player : e;
        const want = nums(e.intent.label ?? '');
        expect(want.length, `${id} ${turn}`).toBeGreaterThan(0);
        def.act(s, e);
        for (const [k, v] of want) expect(getStatus(target.statuses, k as never), `${id} ${turn} ${k}`).toBe(v);
      }
      const s = fightAgainst([id]);
      const e = s.enemies[0];
      e.statuses = {};
      s.player.statuses = {};
      const [own, mine = ''] = def.onHalfHp!(s, e).split('플레이어');
      for (const [k, v] of nums(own)) expect(getStatus(e.statuses, k as never), `${id} 반피 ${k}`).toBe(v);
      for (const [k, v] of nums(mine)) expect(getStatus(s.player.statuses, k as never), `${id} 반피 ${k}`).toBe(v);
    }
  });

  it('반피 대사와 효과', async () => {
    const { ENEMY_DEFS } = await import('../content/enemies');
    for (const [id, check] of [
      ['goblin_king', (s: CombatState) => getStatus(s.enemies[0].statuses, 'strength') === 5],
      ['plague_doctor', (s: CombatState) => getStatus(s.player.statuses, 'poison') === 6 && getStatus(s.enemies[0].statuses, 'regen') >= 4],
      ['star_devourer', (s: CombatState) => getStatus(s.enemies[0].statuses, 'strength') === 8 && s.enemies[0].block >= 30],
    ] as const) {
      const s = fightAgainst([id]);
      s.enemies[0].block = 0;
      const line = ENEMY_DEFS[id].onHalfHp!(s, s.enemies[0]);
      expect(line.length, id).toBeGreaterThan(5);
      expect(check(s), id).toBe(true);
    }
  });

  it('챕터마다 보스가 4종 이상이다 (10주차에 챕터 2가 5종)', async () => {
    const e = await import('../content/enemies');
    for (const t of [e.BOSS_ENCOUNTERS, e.CH2_BOSS_ENCOUNTERS, e.CH3_BOSS_ENCOUNTERS, e.CH4_BOSS_ENCOUNTERS]) expect(t.length).toBeGreaterThanOrEqual(4);
  });
});

describe('시너지는 설명대로 켜진다 (2026-12-11)', () => {
  function fightWith(extra: string[], enemies = ['jaw_worm']): CombatState {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    run.player.relics.push(...extra);
    return startCombat(run.player, enemies, 1);
  }

  it('폭풍의 눈: 매 턴 시작 시 모든 적에게 취약 +1 — 전에는 전투 시작에 한 번뿐이었다', () => {
    const s = fightWith(['storm_banner', 'storm_core'], ['jaw_worm', 'jaw_worm']);
    for (const e of s.enemies) e.hp = e.maxHp = 999;
    const before = s.enemies.map((e) => getStatus(e.statuses, 'vulnerable'));
    beginPlayerTurn(s);
    s.enemies.forEach((e, i) => expect(getStatus(e.statuses, 'vulnerable')).toBe(before[i] + 1));
    const alone = fightWith(['storm_banner'], ['jaw_worm']);
    beginPlayerTurn(alone);
    expect(getStatus(alone.enemies[0].statuses, 'vulnerable')).toBe(0);
  });

  it('전투 시작 시너지는 두 유물을 다 가지면 켜져 로그에 남는다', () => {
    for (const syn of SYNERGY_SETS.filter((x) => x.timing === 'combat_start')) {
      const both = fightWith([...syn.relics]);
      expect(both.log.some((l) => typeof l === 'object' && l !== null && 'ko' in l && String((l as { ko: string }).ko).includes(syn.name)), syn.id).toBe(true);
      expect(getActiveSynergies([syn.relics[0]]).map((x) => x.id), syn.id).not.toContain(syn.id);
    }
  });
});
