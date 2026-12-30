import { activeRegion, REGION_DEFS, type RegionId } from '../run/regions';
import { ELITE_AFFIXES, ELITE_AFFIX_TUNING, type EliteAffix } from '../content/elite-affixes';
import { el, isTouchOnly } from './dom';
import { t } from '../i18n';
import { playSfx } from '../audio';
import { getRun, setScreen, setCombat, getScreen } from '../state';
import { openDeckOverlay } from './deck-overlay';
import { encounterFor, combatSeedFor, applyNodeMods, MAP_NODE_TUNING } from '../run/rules';
import { activeCurrent, CURRENT_DEFS } from '../run/currents';
import { activeCompanion, COMPANION_DEFS } from '../content/companions';
import { ensureGoal, goalOnEnter, goalProgressText, GOAL_DEFS, GOAL_TUNING } from '../run/chapter-goals';
import { nodeById } from '../map/map';
import { startCombat } from '../combat/combat';
import { BOSS_ENCOUNTERS, CH2_BOSS_ENCOUNTERS, CH3_BOSS_ENCOUNTERS, CH4_BOSS_ENCOUNTERS, REGION_ENCOUNTERS, enemyName } from '../content/enemies';
import type { MapNode, RunState } from '../types';
import { relicSummaryButton } from './relic-overlay';
import { ENEMY_DEFS } from '../content/enemies';
import { ENEMY_ART, resetCombatUiState } from './combat-ui';
import { showBossIntro } from './splash-overlay';
import { bossIntroFlavor } from '../content/lore';
import { MAP_NODE_SVG, ic } from './art';
import { routeFor, togglePin } from '../map/route-pins';

// 핀 (src/map/route-pins.ts) — 이 런·챕터의 지도에서만 산다
let pins: string[] = [];
let pinKey = '';

// 특수 칸 표시 (2026-12-18) — 칸 오른쪽 위 작은 원. 강한 엘리트 = 불꽃, 잠긴 상자 = 자물쇠
const NODE_BADGE_SVG: Record<'strong' | 'vault', string> = {
  strong: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.5" fill="#3a1010" stroke="#ff7040" stroke-width="1.2"/><path d="M10 3.5 C13 7 14.5 9 14 12 C13.6 14.6 11.8 16 10 16 C8.2 16 6.4 14.6 6 12 C5.7 9.8 7 8.6 7.6 7.4 C8 9 8.8 9.6 9.4 9.8 C9.2 7.6 9.4 5.6 10 3.5Z" fill="#ff8a3a"/><path d="M10 9.5 C11.6 11.2 12 12.4 11.7 13.4 C11.4 14.4 10.8 14.9 10 14.9 C9.2 14.9 8.5 14.4 8.3 13.4 C8.1 12.4 8.8 11 10 9.5Z" fill="#ffe080"/></svg>',
  vault: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9.5" fill="#1c1a24" stroke="#c8b070" stroke-width="1.2"/><path d="M6.6 9 V7.2 a3.4 3.4 0 0 1 6.8 0 V9" fill="none" stroke="#d8d0c0" stroke-width="1.6"/><rect x="5.2" y="8.8" width="9.6" height="7" rx="1.4" fill="#e0b040"/><circle cx="10" cy="11.8" r="1.1" fill="#3a2a10"/><rect x="9.5" y="12.2" width="1" height="2.2" fill="#3a2a10"/></svg>',
};

// 엘리트 변종 표시 (2026-12-18) — 보라 테두리 원 안에 변종 모양. 강한 엘리트(주황)와 다른 색.
const RING = '<circle cx="10" cy="10" r="9.5" fill="#1e1430" stroke="#b48cff" stroke-width="1.2"/>';
const AFFIX_BADGE_SVG: Record<EliteAffix, string> = {
  regen: `<svg viewBox="0 0 20 20">${RING}<path d="M10 16 C5 12.4 4 10 4.6 8 C5.4 5.6 8.4 5.2 10 7.6 C11.6 5.2 14.6 5.6 15.4 8 C16 10 15 12.4 10 16Z" fill="#8ee0a0"/><path d="M10 8.6 V13.4 M7.6 11 H12.4" stroke="#1e1430" stroke-width="1.5"/></svg>`,
  armored: `<svg viewBox="0 0 20 20">${RING}<path d="M10 4 L15 6 V10 C15 13 12.8 15.2 10 16.2 C7.2 15.2 5 13 5 10 V6Z" fill="#a8b4c8"/><path d="M10 5.6 V14.6" stroke="#5a6478" stroke-width="1.2"/></svg>`,
  zealous: `<svg viewBox="0 0 20 20">${RING}<path d="M3.6 10 Q10 3.6 16.4 10 Q10 16.4 3.6 10Z" fill="#f0e0ff"/><circle cx="10" cy="10" r="2.8" fill="#9a40e0"/><circle cx="10" cy="10" r="1.2" fill="#1e1430"/></svg>`,
  giant: `<svg viewBox="0 0 20 20">${RING}<path d="M5 11 L10 5.6 L15 11 M5 15.4 L10 10 L15 15.4" fill="none" stroke="#d8c8ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  savage: `<svg viewBox="0 0 20 20">${RING}<path d="M6 4.6 Q8.6 9 7 15.6 M10 4 Q12.6 9 11 15.8 M14 4.6 Q16.2 9 15 15" fill="none" stroke="#ff8aa8" stroke-width="1.8" stroke-linecap="round"/></svg>`,
};

// 지도 확대 비율 — 다시 그려도(전투 뒤 지도로) 그대로, 앱을 다시 켜도 그대로
const MAP_ZOOM_KEY = 'dod_map_zoom';
let savedMapZoom: number | null = (() => {
  try { const v = Number(localStorage.getItem(MAP_ZOOM_KEY)); return v > 0 ? v : null; } catch { return null; }
})();
function saveMapZoom(z: number): void { try { localStorage.setItem(MAP_ZOOM_KEY, z.toFixed(3)); } catch { /* ignore */ } }
let pinchActive = false;

const COL_WIDTH = 120;
const ROW_HEIGHT = 96;
const COLS = 4;
const PADDING_X = 60;
const PADDING_Y = 60;

/** 챕터 도전 과제 한 줄 (run/chapter-goals.ts) — 누르면 설명 */
function goalBar(run: RunState): HTMLElement[] {
  const g = ensureGoal(run);
  if (!g) return [];
  const def = GOAL_DEFS[g.id];
  const reward = def.reward === 'relic' ? t('유물 하나') : `${t('골드')} +${GOAL_TUNING.gold}`;
  const state = g.failed ? 'failed' : g.done ? 'done' : '';
  return [el('div', {
    class: `map-goal ${state}`,
    'data-tooltip': t('챕터 도전 과제: 이루고 보스를 잡으면 보상을 더 받습니다. 못 해도 손해는 없습니다.'),
  },
    el('span', { class: 'mg-icon' }, '🎯'),
    el('span', { class: 'mg-name' }, def.name),
    el('span', { class: 'mg-prog' }, goalProgressText(g)),
    el('span', { class: 'mg-reward' }, `→ ${reward}`),
  )];
}

/** 챕터 기류 한 줄 (run/currents.ts) — 이 챕터 내내 걸리는 조건 */
function currentBar(run: RunState): HTMLElement[] {
  const id = activeCurrent(run);
  if (!id) return [];
  const def = CURRENT_DEFS[id];
  return [el('div', {
    class: `map-current cur-${id}`,
    'data-tooltip': t('챕터 기류: 이 챕터 내내 걸리는 조건입니다. 다음 챕터에서 바뀝니다.'),
  },
    el('span', { class: 'mc-icon' }, def.icon),
    el('span', { class: 'mc-name' }, def.name),
    el('span', { class: 'mc-desc' }, def.desc),
  )];
}

/** 동행 용병 한 줄 (content/companions.ts) */
function companionBar(run: RunState): HTMLElement[] {
  const id = activeCompanion(run);
  if (!id || !run.companion) return [];
  const def = COMPANION_DEFS[id];
  return [el('div', {
    class: `map-current map-companion comp-${id}`,
    'data-tooltip': t('동행 용병: 정한 전투 수만큼 함께 싸우고 떠납니다. 새로 고용하면 바뀝니다.'),
  },
    el('span', { class: 'mc-icon' }, def.icon),
    el('span', { class: 'mc-name' }, def.name),
    el('span', { class: 'mc-desc' }, `${def.desc} · ${t('전투 {n}번 남음').replace('{n}', String(run.companion.left))}`),
  )];
}

export function renderMap(): HTMLElement {
  const run = getRun();
  const key = `${run.seed}:${run.chapter}`;
  if (key !== pinKey) { pins = []; pinKey = key; }
  const cur = run.currentNodeId ? nodeById(run.map, run.currentNodeId) : null;
  const origin = cur?.id ?? run.map.reduce((a, b) => (b.y < a.y ? b : a)).id;
  let route = routeFor(run.map, origin, pins);
  pins = route.pins;
  const accessibleIds = new Set<string>();
  if (cur) for (const n of cur.next) accessibleIds.add(n);

  // 제목으로 (2026-12-10 테스터: 지도에서 잠깐 그만두고 싶을 때 나갈 버튼이 없었다). 런은 지도에 올 때마다
  // 저장돼 있어서 제목의 "이어하기"로 그 자리에 돌아온다. 안드로이드 뒤로 가기(back-nav.ts)도 이 버튼을 누른다.
  const header = el(
    'div',
    { class: 'map-header' },
    el('button', {
      class: 'map-back',
      title: t('제목으로'),
      onClick: () => { playSfx('click'); setScreen('title'); },
    }, t('← 제목으로')),
    el(
      'div',
      { class: 'info' },
      el('span', {}, `${t('챕터')} ${run.chapter}`),
      ...(activeRegion(run) ? [el('span', { class: 'map-region' }, REGION_DEFS[activeRegion(run)!].name)] : []),
      el('span', {}, `${t('층')}: ${run.floor}`),
      run.dailyConfig
        ? (() => { const s = el('span', { style: { color: 'var(--accent)' }, title: t('오늘의 도전') }); s.innerHTML = `${ic('daily')} ${t('데일리')}`; return s; })()
        : (() => {
            const s = el('span', {
              style: { color: run.ascension > 0 ? 'var(--bad)' : 'var(--muted)' },
              title: run.ascension > 0 ? `${t('등반 난이도')} A${run.ascension}` : t('기본 난이도'),
            });
            if (run.ascension > 0) s.innerHTML = `${ic('mountain')} A${run.ascension}`;
            else s.textContent = t('기본');
            return s;
          })(),
      (() => { const s = el('span', {}); s.innerHTML = `${ic('heart')} ${run.player.hp}/${run.player.maxHp}`; return s; })(),
      (() => { const s = el('span', {}); s.innerHTML = `${ic('gold')} ${run.player.gold}`; return s; })(),
      el('span', {
        style: { cursor: 'pointer', textDecoration: 'underline', color: 'var(--accent)' },
        onClick: () => openDeckOverlay(run.player.deck),
      }, `${t('덱')} ${run.player.deck.length}${t('장')}`),
      // 유물은 버튼 하나 — 누르면 목록 팝업(설명·시너지). 줄줄이 늘어놓으면 유물이 늘수록 머리가 끝없이
      // 길어졌다 (2026-12-03 실시간 피드백, relic-overlay.ts)
      ...(run.player.relics.length ? [relicSummaryButton(run.player.relics)] : []),
      ...(run.player.keys.length > 0
        ? [
            (() => {
              const s = el('span', {
                style: { color: 'var(--accent)', fontWeight: 'bold' },
                title: run.player.keys
                  .map((k) => k === 'will' ? t('의지의 열쇠') : k === 'emotion' ? t('감정의 열쇠') : t('육체의 열쇠'))
                  .join(', '),
              });
              s.innerHTML = `${ic('key')} ${run.player.keys.length}/3`;
              return s;
            })(),
          ]
        : []),
      el('span', {
        style: { cursor: 'pointer', color: 'var(--accent)', fontWeight: 'bold' },
        onClick: () => setScreen('help'),
        title: t('도움말'),
      }, '?'),
    ),
  );

  const maxFloor = Math.max(...run.map.map((n) => n.y));
  const width = PADDING_X * 2 + (COLS - 1) * COL_WIDTH;
  const height = PADDING_Y * 2 + maxFloor * ROW_HEIGHT;

  const canvas = el('div', {
    class: 'map-canvas',
    style: { width: `${width}px`, height: `${height}px` },
  });

  // SVG edges (drawn first, behind nodes)
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'map-edges');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));

  // 핀까지 가는 길의 형광펜 — 길 선 뒤에 굵고 흐린 선을 깔아 둔다
  const glowLayer = document.createElementNS(svgNS, 'g');
  glowLayer.setAttribute('class', 'map-route-glow');
  svg.appendChild(glowLayer);
  const glowByPair = new Map<string, SVGLineElement>();
  for (const n of run.map) {
    for (const nextId of n.next) {
      const nb = nodeById(run.map, nextId);
      const [x1, y1] = nodePos(n, height);
      const [x2, y2] = nodePos(nb, height);
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(x1));
      line.setAttribute('y1', String(y1));
      line.setAttribute('x2', String(x2));
      line.setAttribute('y2', String(y2));
      let cls = 'edge-line';
      const isTraveled = n.visited && nb.visited;
      const isAccEdge = run.currentNodeId === n.id && accessibleIds.has(nb.id);
      if (isTraveled) cls += ' traveled';
      else if (isAccEdge) cls += ' accessible';
      line.setAttribute('class', cls);
      svg.appendChild(line);
      const glow = line.cloneNode() as SVGLineElement;
      glow.setAttribute('class', 'edge-glow');
      glowLayer.appendChild(glow);
      glowByPair.set(`${n.id}|${nextId}`, glow);
    }
  }
  canvas.appendChild(svg);

  const nodeEls = new Map<string, HTMLElement>();
  const originY = nodeById(run.map, origin).y;

  const refreshRoute = () => {
    for (const [k, glow] of glowByPair) glow.classList.toggle('on', route.edges.has(k));
    for (const [id, dom] of nodeEls) {
      dom.classList.toggle('route', route.nodes.has(id) && nodeById(run.map, id).y > originY);
      dom.classList.toggle('pinned', pins.includes(id));
    }
  };
  const pinAt = (id: string) => {
    const before = pins.join();
    pins = togglePin(run.map, origin, pins, id);
    if (pins.join() === before) return false;
    markPinHintSeen();
    route = routeFor(run.map, origin, pins);
    playSfx('click');
    refreshRoute();
    return true;
  };

  // 휴대폰은 갈 수 있는 칸을 눌러도 바로 들어가지 않고 설명 창부터 띄운다 (2026-12-08 테스터: 설명을 보려면
  // 꾹 눌러야 했는데 자꾸 잊고 그냥 눌러 들어가 버렸다). 창의 "들어가기"나 같은 칸을 한 번 더 누르면 들어간다.
  // 마우스는 올리기만 해도 설명이 떠서 그대로 바로 들어간다.
  const preview = isTouchOnly();
  const wrapper = el('div', { class: 'map-screen' }, header, ...currentBar(run), ...companionBar(run), ...goalBar(run));
  let sheet: HTMLElement | null = null;
  let sheetFor: string | null = null;
  const closeSheet = () => {
    sheet?.remove(); sheet = null;
    if (sheetFor) nodeEls.get(sheetFor)?.classList.remove('picked');
    sheetFor = null;
  };
  const openSheet = (n: MapNode, label: string) => {
    closeSheet();
    const [title, ...rest] = label.split('\n');
    const icon = el('span', { class: 'mns-icon' });
    icon.innerHTML = MAP_NODE_SVG[n.kind] ?? '';
    sheet = el('div', { class: `map-node-sheet ${n.kind}`, role: 'dialog' },
      el('div', { class: 'mns-head' }, icon, el('span', { class: 'mns-title' }, title)),
      ...rest.map((line) => el('div', { class: 'mns-desc' }, line)),
      el('div', { class: 'mns-actions' },
        el('button', { class: 'mns-cancel', onClick: () => { playSfx('click'); closeSheet(); } }, t('닫기')),
        el('button', { class: 'primary mns-enter', onClick: () => { closeSheet(); playSfx('map_node'); enterNode(n); } }, t('들어가기')),
      ),
    );
    sheetFor = n.id;
    nodeEls.get(n.id)?.classList.add('picked');
    wrapper.appendChild(sheet);
  };

  // Nodes
  for (const n of run.map) {
    const isAccessible = accessibleIds.has(n.id);
    const isCurrent = run.currentNodeId === n.id;
    const [x, y] = nodePos(n, height);
    const toggleMark = () => { pinAt(n.id); };
    const shopBlocked = n.kind === 'shop' && !!run.dailyConfig?.noShop;
    let longPressed = false;
    const label = shopBlocked ? `${t('상점 폐쇄')}\n${t('오늘의 도전')}: ${t('상점 이용 불가')}` : nodeLabel(n, run.chapter, activeRegion(run));
    const nodeEl = el(
      'div',
      {
        class: `map-node ${n.kind} ${n.mod ? `mod-${n.mod}` : n.affix && n.kind === 'elite' ? 'mod-affix' : ''} ${isAccessible ? 'accessible' : ''} ${
          n.visited && !isCurrent ? 'visited' : ''
        } ${isCurrent ? 'current' : ''} ${shopBlocked ? 'disabled' : ''}`,
        style: { left: `${x}px`, top: `${y}px` },
        'data-node': n.id,
        'data-floor': n.y,
        // 휴대폰의 갈 수 있는 칸은 아래 설명 창이 같은 글을 보여 준다 — 떠 있는 설명까지 겹쳐 띄우지 않는다
        'data-tooltip': preview && isAccessible ? undefined : label,
        // 상점 폐쇄 도전에서도 닫힌 상점은 지나갈 수 있다. 출구가 상점뿐인 칸이 흔해서(약 65% 지도) 막으면 런이 멈춘다.
        onClick: () => {
          if (longPressed) { longPressed = false; return; } // 길게 눌러 표시한 손을 뗀 것 — 들어가지 않는다
          if (pinchActive) return; // 두 손가락 확대를 끝낸 손 — 칸을 누른 게 아니다
          if (isAccessible && preview && sheetFor !== n.id) { playSfx('click'); openSheet(n, label); return; }
          if (isAccessible) { closeSheet(); playSfx('map_node'); enterNode(n); return; }
          closeSheet();
          // 바로 갈 수 없는 위쪽 칸을 누르면 핀 — 그 칸까지 가는 길이 빛난다
          pinAt(n.id);
        },
        onContextmenu: (e: Event) => { e.preventDefault(); if (!longPressed) toggleMark(); },
      },
    );
    const svg = MAP_NODE_SVG[n.kind];
    if (svg) nodeEl.innerHTML = svg;
    else nodeEl.textContent = '?';
    if (n.mod) { const badge = el('span', { class: 'map-node-badge' }); badge.innerHTML = NODE_BADGE_SVG[n.mod]; nodeEl.appendChild(badge); }
    else if (n.affix && n.kind === 'elite') { const badge = el('span', { class: 'map-node-badge' }); badge.innerHTML = AFFIX_BADGE_SVG[n.affix]; nodeEl.appendChild(badge); }
    // 지금 칸 표시 (2026-12-03 실시간 피드백 — 초록 테두리만으로는 어느 칸이 지금인지 헷갈렸다).
    // 갈 수 있는 칸이 금색으로 더 밝게 빛나서 눈이 그쪽으로 갔다.
    if (isCurrent) nodeEl.appendChild(el('div', { class: 'map-you' }, t('현재 위치')));
    // Long press for mobile. 길게 누르면 브라우저도 contextmenu를 쏘고, 400~500ms에 떼면 click도 온다.
    // 둘 다 무시해야 표시가 켜졌다 바로 꺼지거나 노드에 들어가 버리지 않는다.
    let lpTimer = 0;
    nodeEl.addEventListener('touchstart', (e) => {
      longPressed = false;
      clearTimeout(lpTimer);
      if (e.touches.length > 1) return; // 두 손가락이면 확대 — 길게 누르기가 아니다
      lpTimer = window.setTimeout(() => { e.preventDefault(); longPressed = true; toggleMark(); }, 400);
    }, { passive: false });
    nodeEl.addEventListener('touchend', () => clearTimeout(lpTimer));
    nodeEl.addEventListener('touchmove', () => clearTimeout(lpTimer));
    nodeEls.set(n.id, nodeEl);
    canvas.appendChild(nodeEl);
  }

  refreshRoute();
  // 확대·축소 (2026-12-18 피드백: 휴대폰에서 오른쪽 줄이 화면 밖이라 옆으로 밀어야 보였다). CSS transform만 걸면
  // 레이아웃 크기는 그대로라 스크롤 폭이 틀어지므로, 줄인 크기의 상자(sizer) 안에 지도를 줄여 넣는다.
  // 가장 크게 = 원래 크기(휴대폰 ×0.85), 가장 작게 = 한 줄이 화면 폭에 다 들어가는 크기. 처음엔 가장 작게.
  const sizer = el('div', { class: 'map-sizer' }, canvas);
  const board = el('div', { class: 'map-board' }, sizer);
  let zoom = 1;
  let zoomMin = 1;
  let zoomMax = 1;
  const applyZoom = (z: number, focusX?: number, focusY?: number) => {
    const prev = zoom;
    zoom = Math.max(zoomMin, Math.min(zoomMax, z));
    // 손가락 사이(focus, 보드 안 좌표)가 가리키던 지도 위 점을 그대로 두고 키운다
    const fx = focusX ?? board.clientWidth / 2;
    const fy = focusY ?? board.clientHeight / 2;
    const mapX = (board.scrollLeft + fx - sizer.offsetLeft) / prev;
    const mapY = (board.scrollTop + fy - sizer.offsetTop) / prev;
    canvas.style.transform = `scale(${zoom})`;
    sizer.style.width = `${width * zoom}px`;
    sizer.style.height = `${height * zoom}px`;
    board.scrollLeft = mapX * zoom + sizer.offsetLeft - fx;
    board.scrollTop = mapY * zoom + sizer.offsetTop - fy;
  };
  const fitZoom = () => {
    zoomMax = window.innerWidth <= 600 ? 0.85 : 1;
    zoomMin = Math.min(zoomMax, Math.max(0.4, (board.clientWidth - 8) / width));
    zoom = Math.max(zoomMin, Math.min(zoomMax, savedMapZoom ?? zoomMin));
    canvas.style.transform = `scale(${zoom})`;
    sizer.style.width = `${width * zoom}px`;
    sizer.style.height = `${height * zoom}px`;
  };
  // 두 손가락으로 벌리고 오므리기. 지도에서는 브라우저 확대를 막고(touch-action) 직접 키운다.
  let pinch: { d: number; z: number } | null = null;
  const touchDist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  const touchMid = (e: TouchEvent) => {
    const b = board.getBoundingClientRect();
    return [(e.touches[0].clientX + e.touches[1].clientX) / 2 - b.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - b.top];
  };
  board.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) { pinch = { d: touchDist(e), z: zoom }; pinchActive = true; }
  }, { passive: true });
  board.addEventListener('touchmove', (e) => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    const [mx, my] = touchMid(e);
    applyZoom(pinch.z * (touchDist(e) / pinch.d), mx, my);
  }, { passive: false });
  board.addEventListener('touchend', (e) => {
    if (pinch && e.touches.length < 2) {
      pinch = null;
      savedMapZoom = zoom; saveMapZoom(zoom);
      // 손가락을 떼는 순간의 click이 칸에 들어가지 않게 잠깐 막는다
      setTimeout(() => { pinchActive = false; }, 350);
    }
  });
  // 노트북 터치패드 핀치·Ctrl+휠도 같은 확대
  board.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || zoomMin >= zoomMax) return; // 넓은 화면은 지도 확대가 없다 — 브라우저 확대를 막지 않는다
    e.preventDefault();
    const b = board.getBoundingClientRect();
    applyZoom(zoom * Math.exp(-e.deltaY / 200), e.clientX - b.left, e.clientY - b.top);
    savedMapZoom = zoom; saveMapZoom(zoom);
  }, { passive: false });
  // 칸 밖(빈 지도)을 누르면 설명 창을 닫는다
  wrapper.appendChild(board);
  board.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest?.('.map-node')) closeSheet(); });

  // 지금 칸을 화면 세로 가운데로 (2026-12-03 피드백). 시작 칸(맨 아래)·보스 앞(맨 위)도 가운데에 오게
  // 지도 위아래에 화면 절반만큼 빈 자리를 둔다. 휴대폰은 지도를 줄여 그려서(transform) 실제 위치로 잰다.
  const curEl = cur ? nodeEls.get(cur.id) : null;
  requestAnimationFrame(() => {
    fitZoom();
    if (!curEl) return;
    const half = Math.round(board.clientHeight / 2);
    sizer.style.marginTop = `${half}px`;
    sizer.style.marginBottom = `${half}px`;
    const b = board.getBoundingClientRect();
    const c = curEl.getBoundingClientRect();
    board.scrollTop += (c.top + c.height / 2) - (b.top + board.clientHeight / 2);
    board.scrollLeft += (c.left + c.width / 2) - (b.left + board.clientWidth / 2);
  });


  if (!isMapGuideDismissed()) {
    const guide = el('div', { class: 'map-guide' });
    const legendItems = [
      [MAP_NODE_SVG.combat, t('전투')],
      [MAP_NODE_SVG.elite, t('엘리트')],
      [MAP_NODE_SVG.elite + `<span class="map-node-badge">${NODE_BADGE_SVG.strong}</span>`, t('강한 엘리트')],
      [MAP_NODE_SVG.elite + `<span class="map-node-badge">${AFFIX_BADGE_SVG.regen}</span>`, t('변종 엘리트')],
      [MAP_NODE_SVG.rest, t('모닥불')],
      [MAP_NODE_SVG.reward, t('보물')],
      [MAP_NODE_SVG.reward + `<span class="map-node-badge">${NODE_BADGE_SVG.vault}</span>`, t('잠긴 상자')],
      [MAP_NODE_SVG.shop, t('상점')],
      [MAP_NODE_SVG.event, t('이벤트')],
      [MAP_NODE_SVG.boss, t('보스')],
    ];
    const legend = el('div', { class: 'map-guide-legend' });
    for (const [svg, label] of legendItems) {
      const item = el('span', { class: 'map-guide-item' });
      item.innerHTML = `<span class="map-guide-icon">${svg}</span>${label}`;
      legend.appendChild(item);
    }
    guide.appendChild(el('div', { style: { fontWeight: 'bold', color: 'var(--accent)', marginBottom: '6px' } }, t(isTouchOnly() ? '노드를 눌러 이동하세요' : '노드를 클릭해서 이동하세요')));
    guide.appendChild(el('div', { class: 'map-guide-pin' }, t('먼 칸을 누르면 핀이 꽂히고 그 칸까지 가는 길이 빛납니다.')));
    if (isTouchOnly()) guide.appendChild(el('div', { class: 'map-guide-pin' }, t('두 손가락으로 벌리면 지도가 커집니다.')));
    guide.appendChild(legend);
    const dismiss = el('button', {
      class: 'map-guide-close',
      onClick: () => { dismissMapGuide(); markPinHintSeen(); guide.remove(); },
    }, t('확인'));
    guide.appendChild(dismiss);
    wrapper.appendChild(guide);
  }

  else if (!pinHintSeen()) {
    // 지도 안내를 핀이 생기기 전에 닫은 사람에게 한 번 (2026-12-03). 핀을 꽂거나 닫으면 다시 안 뜬다.
    const hint = el('div', { class: 'map-pin-hint' });
    hint.appendChild(el('span', {}, `📌 ${t('먼 칸을 누르면 핀이 꽂히고 그 칸까지 가는 길이 빛납니다.')}`));
    hint.appendChild(el('button', { onClick: () => { markPinHintSeen(); hint.remove(); } }, t('확인')));
    wrapper.appendChild(hint);
  }

  return wrapper;
}

const PIN_HINT_KEY = 'dod_map_pin_hint';
function pinHintSeen(): boolean {
  try { return localStorage.getItem(PIN_HINT_KEY) === '1'; } catch { return true; }
}
function markPinHintSeen(): void {
  try { localStorage.setItem(PIN_HINT_KEY, '1'); } catch { /* noop */ }
  document.querySelector('.map-pin-hint')?.remove();
}

const MAP_GUIDE_KEY = 'dod_map_guide_done';
function isMapGuideDismissed(): boolean {
  try { return localStorage.getItem(MAP_GUIDE_KEY) === '1'; } catch { return true; }
}
function dismissMapGuide(): void {
  try { localStorage.setItem(MAP_GUIDE_KEY, '1'); } catch { /* noop */ }
}

function nodePos(n: MapNode, totalHeight: number): [number, number] {
  const x = PADDING_X + n.x * COL_WIDTH;
  // y=0 is start (bottom); top of canvas is the boss. Flip y.
  const y = totalHeight - PADDING_Y - n.y * ROW_HEIGHT;
  return [x, y];
}

function nodeLabel(n: MapNode, chapter?: number, region?: RegionId | null): string {
  switch (n.kind) {
    case 'start':   return t('시작 지점');
    case 'combat':  return `${t('전투')}\n${t('몬스터와 싸워 골드와 카드 보상을 획득합니다.')}`;
    case 'elite':   return n.mod === 'strong'
      ? `${t('강한 엘리트')}\n${t('더 강한 엘리트 — HP ×{h}, 힘 +{s}. 쓰러뜨리면 유물을 두 개 얻습니다.').replace('{h}', String(MAP_NODE_TUNING.strongHpMult)).replace('{s}', String(MAP_NODE_TUNING.strongStr))}`
      : n.affix
        ? `${t('엘리트')} · ${ELITE_AFFIXES[n.affix].name}\n${ELITE_AFFIXES[n.affix].desc(chapter ?? 1)}\n${t('강력한 적. 쓰러뜨리면 희귀 유물을 얻습니다.')} ${t('골드 +{n}').replace('{n}', String(ELITE_AFFIX_TUNING.gold))}`
        : `${t('엘리트')}\n${t('강력한 적. 쓰러뜨리면 희귀 유물을 얻습니다.')}`;
    case 'rest':    return `${t('모닥불')}\n${t('HP를 회복하거나 카드를 강화할 수 있습니다.')}`;
    case 'reward':  return n.mod === 'vault'
      ? `${t('잠긴 상자')}\n${t('골드와 카드 선택 보상을 받습니다.')}\n${t('최대 HP의 {p}%를 내면 잠긴 상자를 열어 유물을 얻습니다.').replace('{p}', String(Math.round(MAP_NODE_TUNING.vaultHpCost * 100)))}`
      : `${t('보물')}\n${t('골드와 카드 선택 보상을 받습니다.')}`;
    case 'shop':    return `${t('상점')}\n${t('카드·유물 구매 및 카드 제거 서비스.')}`;
    case 'boss': {
      const table =
        chapter === 4 ? CH4_BOSS_ENCOUNTERS :
        chapter === 3 ? CH3_BOSS_ENCOUNTERS :
        chapter === 2 ? (region ? REGION_ENCOUNTERS[region].boss : CH2_BOSS_ENCOUNTERS) : BOSS_ENCOUNTERS;
      const names = table.map((ids) => ids.map(enemyName).join(' & ')).join(' / ');
      return `${t('보스')}\n${t('후보')}: ${names}`;
    }
    case 'event':   return `${t('이벤트')}\n${t('예상치 못한 만남. 선택에 따라 다른 결과가...')}`;
  }
}

let enteringNode = false;

/** 이 칸의 전투를 세워 전투 화면으로 — 칸에 들어갈 때, 광고로 다시 일어설 때(combat-ui.ts). 시드가 칸으로 정해져 같은 전투다 */
export function startNodeBattle(run: RunState, n: MapNode, enemyIds: string[]): void {
  resetCombatUiState();
  const cs = startCombat(run.player, enemyIds, combatSeedFor(run, n));
  applyNodeMods(n, cs, run.chapter); // 강한 엘리트·엘리트 변종
  setCombat(cs);
  setScreen('combat');
}

function enterNode(n: MapNode): void {
  // 더블클릭/분리된 DOM 재발동 방어: 노드 진입 처리 중이거나
  // 이미 맵을 떠났으면 무시 (전투 재생성/중복 진입 차단)
  if (enteringNode || getScreen() !== 'map') return;
  enteringNode = true;
  // 다음 틱에 해제 — 같은 클릭 버스트만 막고 정상 흐름은 통과
  setTimeout(() => { enteringNode = false; }, 0);

  const run = getRun();
  if (run.currentNodeId) {
    const cur = nodeById(run.map, run.currentNodeId);
    cur.visited = true;
  }
  run.currentNodeId = n.id;
  run.floor = n.y;
  n.visited = true;
  if (!(n.kind === 'shop' && run.dailyConfig?.noShop)) goalOnEnter(run, n.kind);

  if (n.kind === 'combat' || n.kind === 'elite' || n.kind === 'boss') {
    const ch = run.chapter;
    const enemyIds = encounterFor(run, n);
    // Remember for defeat screen ("X에게 쓰러졌다")
    run.combatEnemyDefIds = enemyIds.slice();

    const startBattle = () => {
      try {
        startNodeBattle(run, n, enemyIds);
      } catch (e) {
        console.error('startBattle failed', e);
        setScreen('map');
      }
    };

    // Show boss intro before battle
    if (n.kind === 'boss') {
      const bossId = enemyIds[0];
      const bossDef = ENEMY_DEFS[bossId];
      if (bossDef) {
        const avgHp = Math.floor((bossDef.hpRange[0] + bossDef.hpRange[1]) / 2);
        showBossIntro(
          {
            name: enemyName(bossId),
            emoji: ENEMY_ART[bossId] ?? '👑',
            hp: avgHp,
            flavor: bossIntroFlavor(bossId, ch),
          },
          startBattle,
        );
        return;
      }
    }

    startBattle();
  } else if (n.kind === 'rest') {
    setScreen('rest');
  } else if (n.kind === 'reward') {
    setScreen('reward');
  } else if (n.kind === 'shop') {
    if (run.dailyConfig?.noShop) {
      setScreen('map');
      return;
    }
    setScreen('shop');
  } else if (n.kind === 'event') {
    setScreen('event');
  }
}
