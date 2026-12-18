// 엘리트 변종 (2026-12-18)
import { describe, it, expect, beforeEach } from 'vitest';
import { generateMap, MAP_AFFIX } from '../map/map';
import { makeRng } from '../rng';
import { startNewRun, getRun } from '../state';
import { startCombat } from '../combat/combat';
import { applyNodeMods, rollReward } from '../run/rules';
import { ELITE_AFFIX_IDS, ELITE_AFFIX_TUNING, ELITE_AFFIXES } from './elite-affixes';
import type { MapNode } from '../types';

beforeEach(() => localStorage.clear());

describe('엘리트 변종', () => {
  it('챕터 1~3의 보통 엘리트마다 하나 붙고, 강한 엘리트·4챕터에는 없다', () => {
    const seen = new Set<string>();
    for (let s = 1; s <= 40; s++) {
      for (const ch of [1, 2, 3]) {
        for (const n of generateMap(makeRng(s), ch)) {
          if (n.kind !== 'elite') { expect(n.affix).toBeUndefined(); continue; }
          if (n.mod === 'strong') expect(n.affix).toBeUndefined();
          else { expect(ELITE_AFFIX_IDS).toContain(n.affix); seen.add(n.affix!); }
        }
      }
      for (const n of generateMap(makeRng(s), 4)) expect(n.affix).toBeUndefined();
    }
    expect([...seen].sort()).toEqual([...ELITE_AFFIX_IDS].sort());
  });

  it('지도 배치(칸·강한 엘리트·잠긴 상자)는 변종이 없을 때와 같다', () => {
    for (let s = 1; s <= 20; s++) {
      const on = generateMap(makeRng(s), 2);
      MAP_AFFIX.on = false;
      try {
        const off = generateMap(makeRng(s), 2);
        expect(on.map((n) => ({ ...n, affix: undefined }))).toEqual(off.map((n) => ({ ...n, affix: undefined })));
      } finally { MAP_AFFIX.on = true; }
    }
  });

  it('전투를 시작하면 적에게 걸리고, 이기면 골드를 더 준다', () => {
    startNewRun(3, 0, 'swordmaster');
    const run = getRun();
    const node = { id: 'e', kind: 'elite', x: 0, y: 5, next: [], visited: false } as MapNode;
    const base = startCombat(run.player, ['jaw_worm'], 1).enemies[0];
    for (const affix of ELITE_AFFIX_IDS) {
      const cs = startCombat(run.player, ['jaw_worm'], 1);
      applyNodeMods({ ...node, affix }, cs, 2);
      const e = cs.enemies[0];
      expect(e.affix).toBe(affix);
      if (affix === 'giant') expect(e.maxHp).toBe(Math.round(base.maxHp * ELITE_AFFIX_TUNING.giantHpMult));
      else expect(e.statuses[ELITE_AFFIXES[affix].status!]).toBeGreaterThan(0);
      expect(ELITE_AFFIXES[affix].desc(2)).not.toContain('{n}');
    }
    const plain = rollReward(run, true, false, false).gold;
    expect(rollReward(run, true, false, true).gold).toBe(plain + ELITE_AFFIX_TUNING.gold);
  });

  it('전투 화면 꼬리표가 영어로 나온다', async () => {
    const i18n = await import('../i18n');
    const { setCombat, setScreen } = await import('../state');
    const { renderCombat } = await import('../ui/combat-ui');
    startNewRun(4, 0, 'swordmaster');
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    applyNodeMods({ id: 'e', kind: 'elite', x: 0, y: 5, next: [], visited: false, affix: 'regen' }, cs, 1);
    setCombat(cs);
    setScreen('combat');
    i18n.setLang('en');
    try {
      document.body.innerHTML = '<div id="app"></div>';
      const root = renderCombat();
      document.getElementById('app')!.appendChild(root);
      const tag = root.querySelector('.enemy-affix')!;
      expect(tag.textContent).toBe('Regenerating');
      expect(tag.getAttribute('data-tooltip')).toMatch(/^Regenerating\nRegen 6 — heals every turn/);
    } finally { i18n.setLang('ko'); }
  });
});
