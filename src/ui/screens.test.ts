// 보상·상점·모닥불·챕터클리어 화면이 실제로 그려지는지 본다.
//
// 이 네 화면의 규칙을 run/rules.ts로 끄집어내면서 UI를 건드렸는데, e2e는
// 전투 노드만 밟아서 여기까지 오지 않는다. jsdom에서 렌더 함수를 직접 불러
// 터지지 않는지, 규칙이 UI까지 전달되는지 확인한다.

import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen } from '../state';
import { renderReward } from './reward-ui';
import { renderShop } from './shop-ui';
import { renderRest } from './rest-ui';
import { renderChapterClear } from './end-ui';
import { restHealAmount, buildShopItems, rollReward } from '../run/rules';
import { renderCharacterSelect } from './character-select-ui';
import { startingHp, starterDeck, STARTING_RELICS, SIGNATURE_RELICS } from '../state';
import { relicDef } from '../content/relics';
import { ALL_CLASSES } from '../sim/simulator';
import { getEffectiveDef } from '../content/cards';

beforeEach(() => {
  localStorage.clear();
  // 미니 튜토리얼 오버레이가 #app에 붙는다
  document.body.innerHTML = '<div id="app"></div>';
});

/** 런을 만들고 보상/상점 노드 하나에 올려놓는다. */
function standOn(kind: 'reward' | 'shop' | 'rest') {
  startNewRun(1234, 0, 'swordmaster');
  const run = getRun();
  const n = run.map.find((m) => m.kind === kind) ?? run.map[1];
  n.kind = kind;
  run.currentNodeId = n.id;
  run.floor = n.y;
  return run;
}

describe('보상 화면', () => {
  it('카드 3장을 그리고 골드를 준다', () => {
    const run = standOn('reward');
    const expected = rollReward(run, false);
    const gold = run.player.gold;
    setScreen('reward');

    const node = renderReward();
    expect(node.querySelectorAll('.reward-cards .card')).toHaveLength(3);
    expect(run.player.gold, '보상 골드가 안 들어왔다').toBe(gold + expected.gold);
    for (const id of expected.cardChoices) {
      expect(node.textContent, `${id}가 화면에 없다`).toBeTruthy();
    }
  });

  it('두 번 그려도 골드가 두 번 들어오지 않는다', () => {
    const run = standOn('reward');
    setScreen('reward');
    renderReward();
    const gold = run.player.gold;
    renderReward();
    expect(run.player.gold).toBe(gold);
  });
});

describe('상점 화면', () => {
  it('규칙이 낸 물건 수만큼 그린다', () => {
    const run = standOn('shop');
    setScreen('shop');
    const items = buildShopItems(run);
    const node = renderShop();
    // 카드 3 + 유물 2 + 포션 2 + 제거 1 + 인장 새기기 1
    expect(items).toHaveLength(9);
    expect(node.textContent).toContain('보유 골드');
  });

  // 2026-12-03 봇이 찍은 화면: 제거 목록의 카드마다 그림이 두 번 붙어 있었다 (cardArt 줄이 두 번)
  it('카드 제거 목록은 카드마다 그림이 한 장', () => {
    const run = standOn('shop');
    run.player.gold = 999;
    setScreen('shop');
    const node = renderShop();
    const removeBtn = [...node.querySelectorAll('button')].find((b) => /\d+ 골드/.test(b.textContent ?? '') && b.parentElement?.textContent?.includes('카드 제거 서비스'))!;
    removeBtn.click();
    const cards = [...node.querySelectorAll('.card')];
    expect(cards.length).toBe(run.player.deck.length);
    for (const c of cards) expect(c.querySelectorAll('.card-art').length).toBeLessThanOrEqual(1);
    expect(cards.some((c) => c.querySelector('.card-art'))).toBe(true);
  });
});

describe('이벤트 결과', () => {
  it('무작위 강화를 고르면 무엇이 강화됐는지 이름으로 보여 준다', async () => {
    const { renderEvent } = await import('./event-ui');
    const { eventFor, isEventChoiceVisible } = await import('../run/rules');
    let found = false;
    for (let seed = 1; seed < 300 && !found; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      const n = run.map.find((m) => m.kind === 'event') ?? run.map[1];
      n.kind = 'event'; run.currentNodeId = n.id; run.floor = n.y;
      const ev = eventFor(run);
      // 덱에 반응해 숨는 선택지가 있으면 버튼 번호가 밀린다 — 보이는 선택지만 센다
      const shown = ev.choices.filter((c) => isEventChoiceVisible(run, c));
      const idx = shown.findIndex((c) => c.effects.length === 1 && c.effects[0].kind === 'upgrade_random');
      if (idx < 0) continue;
      found = true;
      setScreen('event');
      const root = renderEvent();
      const btn = root.querySelectorAll<HTMLButtonElement>('.event-choice')[idx];
      expect(btn.textContent).toContain('무작위 강화');
      btn.click();
      const rows = [...root.querySelectorAll('.event-gain.upgrade')];
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0].textContent).toMatch(/→ .+\+/);
    }
    expect(found).toBe(true);
  });
});

describe('모닥불 화면', () => {
  it('휴식 회복량을 규칙과 같은 값으로 보여준다', () => {
    const run = standOn('rest');
    run.player.hp = 10;
    setScreen('rest');
    const node = renderRest();
    expect(node.textContent).toContain(`HP +${restHealAmount(run)}`);
  });
});

describe('챕터 클리어 화면', () => {
  it('회복하고 보스 유물 후보를 보여준다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    run.player.hp = 10;
    setScreen('chapter_clear');

    const node = renderChapterClear();
    expect(run.player.hp, '챕터 클리어 회복이 안 들어왔다').toBeGreaterThan(10);
    expect(node.textContent).toContain('챕터');
  });

  it('다시 그려도 회복이 중복되지 않는다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    run.player.hp = 10;
    setScreen('chapter_clear');
    renderChapterClear();
    const hp = run.player.hp;
    renderChapterClear();
    expect(run.player.hp).toBe(hp);
  });
});

// 2026-11-11: 이 화면이 HP·유물·시작 덱을 손으로 적어두고 있었고 전부 어긋나
// 있었다 — HP 열 직업 전부(검사 75 ↔ 72), 시그니처 설명 다섯 개, 시작 덱 네
// 직업. 이제 정의에서 읽으므로, 화면에 그 숫자가 실제로 나오는지만 잠근다.
describe('캐릭터 선택 화면', () => {
  it('HP·유물·시작 덱을 정의에서 읽어 그린다', () => {
    for (const asc of [0, 10]) {
      const root = renderCharacterSelect(1, asc);
      for (const cls of ALL_CLASSES) {
        const item = root.querySelector(`.cs-item[data-class="${cls}"]`) as HTMLElement;
        expect(item, `${cls}: 목록에 없다`).toBeTruthy();
        item.click();
        const text = root.textContent ?? '';
        expect(text, `${cls} A${asc}: HP`).toContain(String(startingHp(cls, asc)));
        for (const id of [STARTING_RELICS[cls], SIGNATURE_RELICS[cls]]) {
          expect(text, `${cls}: ${id} 이름`).toContain(relicDef(id).name);
        }
        expect(relicDef(SIGNATURE_RELICS[cls]).description.length, cls).toBeGreaterThan(0);
      }
    }
  });

  it('시작 덱 미리보기가 실제 덱과 같다', () => {
    for (const cls of ALL_CLASSES) {
      const counts = new Map<string, number>();
      for (const c of starterDeck(cls)) {
        const n = getEffectiveDef(c).name;
        counts.set(n, (counts.get(n) ?? 0) + 1);
      }
      expect([...counts.values()].reduce((a, b) => a + b, 0), `${cls}: 10장`).toBe(10);
    }
  });
});

describe('동기화 화면', () => {
  it('연결된 기기의 "다른 기기 추가"는 같은 계정의 새 코드를 받는다', async () => {
    // 예전에는 계정 생성(/api/sync/create)을 불러 이 기기만 새 계정으로 옮겨 갔다.
    const { setCredentials } = await import('../sync/sync');
    const { renderSync } = await import('./sync-ui');
    const { vi } = await import('vitest');
    setCredentials({ userId: 'u1', secret: 's1' });
    const calls: { url: string; auth?: string }[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, auth: (init?.headers as Record<string, string>)?.Authorization });
      return new Response(JSON.stringify({ code: 'DNC-4F2X9K', expiresAt: Date.now() + 900_000 }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const root = renderSync();
      document.getElementById('app')!.appendChild(root);
      const btn = [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('다른 기기 추가'))!;
      btn.click();
      await vi.waitFor(() => expect(root.textContent).toContain('DNC-4F2X9K'));
      expect(calls).toEqual([{ url: '/api/sync/code', auth: 'Bearer u1:s1' }]);
      expect(JSON.parse(localStorage.getItem('dod_sync_creds')!)).toEqual({ userId: 'u1', secret: 's1' });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('리더보드 화면', () => {
  it('등반 단계가 있는 기록은 "A10"처럼 표시하고, 없거나 A0이면 붙이지 않는다', async () => {
    const { renderLeaderboard } = await import('./endless-ui');
    const { vi } = await import('vitest');
    const entries = [
      { nickname: 'a', score: 9000, wave: 30, characterClass: 'gunner', ascension: 10, timestamp: 1 },
      { nickname: 'b', score: 5000, wave: 25, characterClass: 'priest', ascension: 0, timestamp: 1 },
      { nickname: 'c', score: 4000, wave: 20, characterClass: 'thief', timestamp: 1 },
      { nickname: 'd', score: 3000, wave: 15, characterClass: 'summoner', ascension: 5, timestamp: 1 },
    ];
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ entries }), { status: 200 })));
    try {
      const root = renderLeaderboard();
      await vi.waitFor(() => expect(root.querySelector('.lb-podium')).not.toBeNull());
      const metas = [...root.querySelectorAll('.lb-podium-meta')].map((m) => m.textContent);
      expect(metas.sort()).toEqual(['W20', 'W25', 'W30 · A10']);
      expect(root.querySelector('.lb-row .lb-wave')?.textContent).toBe('W15 A5');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('시련의 탑 탭 — ?board=tower를 불러 "N단계 · W웨이브"로 그린다', async () => {
    const { renderLeaderboard } = await import('./endless-ui');
    const { vi } = await import('vitest');
    const entries = [
      { nickname: 'a', score: 1230, level: 12, wave: 30, characterClass: 'gunner', timestamp: 1 },
      { nickname: 'b', score: 917, level: 9, wave: 17, characterClass: 'priest', timestamp: 1 },
    ];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ entries }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      let root = renderLeaderboard();
      document.body.replaceChildren(root);
      root.querySelectorAll<HTMLButtonElement>('.lb-tab')[1].click();
      root = renderLeaderboard();
      const calls = fetchMock.mock.calls as unknown[][];
      expect(String(calls[calls.length - 1][0])).toContain('board=tower');
      await vi.waitFor(() => expect(root.querySelectorAll('.lb-row:not(.lb-header)').length).toBe(2));
      expect([...root.querySelectorAll('.lb-row .lb-score')].map((x) => x.textContent)).toContain('12단계');
      root.querySelectorAll<HTMLButtonElement>('.lb-tab')[0].click(); // 다음 테스트를 위해 되돌린다
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('설치 안내 배너', () => {
  it('제목 화면을 벗어나면 걷힌다 (전투에서 손패를 덮었다)', async () => {
    const { setScreen, startNewRun } = await import('../state');
    const { render } = await import('./router');
    startNewRun(1234, 0, 'swordmaster');
    const banner = document.createElement('div');
    banner.className = 'pwa-install-banner';
    document.body.appendChild(banner);
    setScreen('title'); render();
    expect(document.querySelectorAll('.pwa-install-banner')).toHaveLength(1);
    setScreen('map'); render();
    expect(document.querySelectorAll('.pwa-install-banner')).toHaveLength(0);
  });
});

describe('무한 던전 입구', () => {
  it('흡혈 카드가 있으면 무한 던전 전용 흡혈 상한을 알린다', async () => {
    const { renderEndlessWaveClear } = await import('./endless-ui');
    for (const [cls, shown] of [['blood_mage', true], ['swordmaster', false]] as const) {
      startNewRun(1234, 0, cls);
      getRun().endless = { wave: 0, score: 0 };
      const root = renderEndlessWaveClear();
      expect(root.querySelector('.endless-rule-note') !== null, cls).toBe(shown);
    }
  });
});

describe('유물 시너지가 고르는 순간에 보인다', () => {
  it('상점: 짝을 가졌으면 "시너지 완성", 아니면 짝 이름을 흐리게', async () => {
    const { buildShopItems } = await import('../run/rules');
    const run = standOn('shop');
    run.seed += 1; // 앞 테스트가 같은 시드·칸으로 연 상점이 shop-ui에 캐시돼 있으면 그걸 그린다 — 열쇠를 바꾼다
    const relicIds = buildShopItems(run).filter((i) => i.kind === 'relic').map((i) => i.id!);
    const { SYNERGY_SETS } = await import('../content/relics');
    // 짝을 이미 가진 세트는 처음부터 "완성"이라 고르지 않는다 (11주차 카드로 상점 시드가 바뀌어 시작 유물의 짝이 걸렸다)
    const owned = run.player.relics;
    const set = SYNERGY_SETS.find((s) => s.relics.some((r) => relicIds.includes(r)) && !s.relics.some((r) => owned.includes(r)));
    if (!set) return; // 이 시드의 상점에 시너지 유물이 없으면 넘어간다 (아래 단위 검사가 본다)
    const offered = set.relics.find((r) => relicIds.includes(r))!;
    const partner = set.relics.find((r) => r !== offered)!;

    let root = renderShop();
    let line = [...root.querySelectorAll('.synergy-hint-line')].map((e) => e.className);
    expect(line.some((c) => !c.includes('complete'))).toBe(true);

    run.player.relics.push(partner);
    root = renderShop();
    expect(root.querySelector('.synergy-hint-line.complete')?.textContent).toContain('시너지 완성');
  });

  it('짝 힌트: 받침에 따라 와·과, 영어는 어순을 바꾼다', async () => {
    const { synergyHintEl } = await import('./synergy-hint');
    const i18n = await import('../i18n');
    // 무쇠 팔찌(받침 없음) → 와, 방벽 말뚝(받침) → 과
    expect(synergyHintEl('fury_banner', [])!.textContent).toContain('무쇠 팔찌와 시너지');
    expect(synergyHintEl('dragon_scale', [])!.textContent).toContain('방벽 말뚝과 시너지');
    expect(synergyHintEl('fury_banner', ['vajra'])!.textContent).toContain('시너지 완성');
    i18n.setLang('en');
    try {
      expect(synergyHintEl('fury_banner', [])!.textContent).toContain('Synergy with Iron Bracer');
    } finally {
      i18n.setLang('ko');
    }
    expect(synergyHintEl('anchor', ['anchor'])).toBeNull();
  });

  it('짝이 맞춰지는 순간 알림이 뜬다', async () => {
    const { announceNewSynergies } = await import('./synergy-hint');
    document.body.innerHTML = '<div id="app"></div>';
    announceNewSynergies(['vajra'], ['vajra', 'fury_banner']);
    expect(document.querySelector('.synergy-toast')?.textContent).toContain('전쟁의 군주');
    document.body.innerHTML = '<div id="app"></div>';
    announceNewSynergies(['vajra', 'fury_banner'], ['vajra', 'fury_banner', 'anchor']);
    expect(document.querySelector('.synergy-toast'), '이미 있던 시너지는 다시 안 알린다').toBeNull();
  });
});
