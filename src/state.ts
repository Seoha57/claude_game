import type { RegionId } from './run/regions';
import { ALT_STARTS, altHpDelta, isAltStartUnlocked, type StartId } from './content/alt-starts';
import type { CardInstance, CharacterClass, CombatState, Player, RunState, Screen } from './types';
import { ensureChronicle, recordCombat, recordDeckChanges } from './run-chronicle';
import { CARD_DEFS } from './content/cards';
import { generateMap, startNode } from './map/map';
import { uid } from './rng';
import { getModifiers, unlockAfterWin } from './ascension';
import { recordTowerClear, loadSavedDecks, TOWER_FLOORS } from './tower';
import { unlockedModes, modeName } from './mode-unlocks';
import { unlockedClasses } from './class-unlocks';
import type { GameMode } from './mode-unlocks';
import type { SavedDeck } from './tower';
import { recordRunStart, recordWin, recordTrueWin, recordLoss, recordDeckResult } from './stats';
import { checkWin, checkTrueWin, getUnlockedCount } from './achievements';
import { updateFirstQuests, doneQuests, FIRST_QUESTS, QUEST_TITLE_AT, type markQuest } from './first-quests';
import { recordCards, recordRelic, getCodexCounts, recordPotions } from './codex';
import { playBgm, stopBgm } from './audio';
import type { BgmTrack } from './audio';
import { markDirty } from './sync/sync';
import type { DailyConstraint, DailyOutcome } from './daily';
import { setDailyResult, getDailyResult } from './daily';
import { funnelScreen } from './funnel';
import { newUnlocksAfterWin } from './unlocks';
import { loadStats } from './stats';
import { recordRunHistory } from './run-history';
import type { RunOutcome } from './run-history';
import { ENEMY_DEFS } from './content/enemies';
import { killerNames } from './combat/foes';
import { RELIC_LIST, PICKABLE_RELICS } from './content/relics';
import { POTION_LIST } from './content/potions';
import { makeRng } from './rng';
import { rollCurrent } from './run/currents';
import { isRelicScheduled } from './release';
import { isCurseLike } from './ui/deck-overlay';
import { showAchievementToast } from './ui/achievement-toast';
import { t } from './i18n';

let runState: RunState | null = null;
let combatState: CombatState | null = null;
let currentScreen: Screen = 'title';
let renderFn: (() => void) | null = null;

const SAVE_KEY = 'dod_save';
const SAVE_VERSION = 2; // v2: card.upgraded is number (0/1/2)

interface SaveData {
  version: number;
  runState: RunState;
}

export function saveRun(): void {
  if (!runState) return;
  try {
    const data: SaveData = { version: SAVE_VERSION, runState };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    // 물약 도감 — 물약을 얻는 곳이 열 군데가 넘어서 저장할 때 한 번에 남긴다 (2026-12-22)
    recordPotions(runState.player.potions);
    markDirty(runState.floor === 0); // 새 판의 첫 저장은 바로 — 클라우드에 남은 옛 판이 더 멀리 갔다고 되돌아오지 않게
  } catch (e) {
    console.warn('save failed', e);
  }
}

export function loadRun(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== SAVE_VERSION) {
      clearSave();
      return false;
    }
    runState = data.runState;
    combatState = null;
    return true;
  } catch (e) {
    console.warn('load failed', e);
    return false;
  }
}

export function hasSave(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw) as SaveData;
    return data.version === SAVE_VERSION;
  } catch {
    return false;
  }
}

export function clearSave(): void {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  markDirty(true); // 끝난 판이 다른 기기·다음 실행에서 되살아나지 않게 바로 올린다
}

export function setRenderer(fn: () => void): void {
  renderFn = fn;
}

export function rerender(): void {
  if (renderFn) renderFn();
}

export function getRun(): RunState {
  if (!runState) throw new Error('run not started');
  return runState;
}

export function getRunOrNull(): RunState | null {
  return runState;
}

export function getCombat(): CombatState {
  if (!combatState) throw new Error('no combat');
  return combatState;
}

export function getCombatOrNull(): CombatState | null {
  return combatState;
}

export function setCombat(c: CombatState | null): void {
  // 전투를 떠날 때 그 전투에서 낸 카드·받은 피해를 런 기록에 더한다 (run-chronicle.ts)
  if (combatState && runState && combatState !== c) recordCombat(runState, combatState);
  combatState = c;
}

export function getScreen(): Screen {
  return currentScreen;
}

export function setScreen(s: Screen): void {
  const prevScreen = currentScreen;
  currentScreen = s;
  // 런 기록: 화면이 바뀔 때마다 덱이 바뀐 것을 지금 층에 적는다 — 저장 전에 (run-chronicle.ts)
  if (runState) {
    if (combatState && s !== 'combat') recordCombat(runState, combatState);
    recordDeckChanges(runState);
  }
  // Auto-save when entering a stable state. Map / endless wave clear = checkpoint.
  if ((s === 'map' || s === 'endless_wave_clear') && runState) saveRun();
  // Stats — record run outcomes once on entry to terminal screens
  // 같은 결과 화면으로 다시 들어오는 렌더(패배 타이머 중복 등)는 한 번만 센다.
  if (runState && prevScreen !== s) {
    if (s === 'win' || s === 'true_ending_choice') {
      // true_ending_choice = 챕터 3 보스 클리어 후 진엔딩 도전 진입 → 일반 win 먼저 기록.
      // 거기서 "여기서 멈춘다"로 win에 오면 승리는 이미 센 것이므로 기록(히스토리)만 남긴다.
      if (!runState.winRecorded) {
        runState.winRecorded = true;
        const prev = snapshotWins();
        // 등반 해금은 여기서 한다. 승리 화면에서 하면 진엔딩 도전 중 죽을 때 안 열린다.
        const opened = unlockAfterWin(runState.ascension);
        if (opened > 0) runState.unlockedAscension = opened;
        const modesBefore = unlockedModes();
        const classesBefore = unlockedClasses();
        const altBefore = isAltStartUnlocked(runState.characterClass);
        recordWin(runState.characterClass, runState.ascension);
        maybeShowModeToast(modesBefore);
        maybeShowClassToast(classesBefore);
        if (!altBefore && isAltStartUnlocked(runState.characterClass)) showAltStartToast(runState.characterClass);
        checkWin(runState.characterClass, runState.ascension, runState);
        maybeRecordDaily(runState, 'won');
        maybeShowUnlockToast(prev);
      }
      if (s === 'win') recordHistory(runState, 'won');
    } else if (s === 'true_win') {
      const prev = snapshotWins();
      recordTrueWin(runState.characterClass, runState.ascension);
      checkTrueWin(runState.characterClass, runState.ascension, runState);
      maybeRecordDaily(runState, 'true_won');
      maybeShowUnlockToast(prev);
      recordHistory(runState, 'true_won');
    } else if (s === 'lose') {
      if (runState.winRecorded) {
        // 챕터 3을 깨고 진엔딩에 도전하다 쓰러졌다. 이 런은 이미 승리로 셌으니 패배·데일리 덮어쓰기는 하지 않는다.
        recordHistory(runState, 'won');
      } else {
        const classesBefore = unlockedClasses();
        recordLoss(runState.characterClass);
        maybeShowClassToast(classesBefore);
        maybeRecordDaily(runState, 'lost');
        recordHistory(runState, 'lost');
      }
    }
  }
  // 시련의 탑: 마지막 층을 깨고 결과로 오면 그 단계를 깬 것으로 한 번만 센다
  const tw = runState?.endless?.tower;
  if (s === 'endless_result' && tw && !tw.cleared && (runState?.endless?.wave ?? 0) >= TOWER_FLOORS) {
    tw.cleared = true;
    // 이 덱으로 이 단계를 처음 깼으면 덱 성장 보상 (tower-growth.ts) — 기록보다 먼저 본다
    const savedDeck = loadSavedDecks().find((d) => d?.id === tw.deckId);
    if (savedDeck && !(savedDeck.grown ?? []).includes(tw.level)) tw.growth = true;
    const opened = recordTowerClear(tw.level, tw.deckId);
    if (opened) tw.unlocked = opened;
  }
  for (const q of updateFirstQuests(runState)) showQuestToast(q);
  funnelScreen(s);
  // Clear save on terminal screens.
  // 'title'은 넣지 않는다. 제목 → 도감·설정·통계 → "← 제목으로"가 모두 setScreen('title')이라
  // 진행 중인 런이 지워졌다. 런을 버리는 길(endRun, 데일리 포기)은 저마다 지운다.
  if (s === 'win' || s === 'true_win' || s === 'lose' || s === 'endless_result') clearSave();
  // BGM track based on screen
  updateBgmForScreen(s);
  rerender();
}

function snapshotWins(): { wins: number; trueWins: number } {
  const s = loadStats();
  return { wins: s.totalWins + s.totalTrueWins, trueWins: s.totalTrueWins };
}

/** 첫 모험 과제를 이뤘다 (first-quests.ts). 칭호·카드 프레임을 받는 순간이면 그것도 */
export function showQuestToast(q: NonNullable<ReturnType<typeof markQuest>>): void {
  const n = doneQuests().size;
  const gift = n === FIRST_QUESTS.length ? t('카드 프레임 "길잡이" 획득') : n === QUEST_TITLE_AT ? t('새 칭호 획득') : '';
  try {
    showAchievementToast({
      id: 'first_quest_toast', emoji: '🧭', title: `${t('첫 모험 과제')} ${n}/${FIRST_QUESTS.length}`,
      description: gift ? `${q.name} · ${gift}` : q.name, category: 'progression',
    }, true);
  } catch { /* ignore */ }
}

/** 이번 런으로 새로 열린 직업(class-unlocks.ts)을 알린다. 이름은 캐릭터 정의에서 읽는다. */
function maybeShowClassToast(before: CharacterClass[]): void {
  const news = unlockedClasses().filter((c) => !before.includes(c));
  if (!news.length) return;
  void import('./ui/character-select-ui').then(({ CHARACTERS }) => {
    try {
      showAchievementToast({
        id: 'class_unlock_toast', emoji: '🔓', title: t('새 직업 해금!'),
        description: news.map((c) => CHARACTERS.find((ch) => ch.id === c)?.name ?? c).join(' · '), category: 'progression',
      }, true);
    } catch { /* ignore */ }
  });
}

/** 이 직업으로 처음 깨서 두 번째 시작(content/alt-starts.ts)이 열렸다 */
function showAltStartToast(cls: CharacterClass): void {
  try {
    showAchievementToast({
      id: 'alt_start_toast', emoji: '🔓', title: t('두 번째 시작이 열렸습니다'),
      description: `${ALT_STARTS[cls].name} — ${ALT_STARTS[cls].desc}`, category: 'progression',
    }, true);
  } catch { /* ignore */ }
}

/** 이번 승리로 새로 열린 모드(mode-unlocks.ts)를 알린다 */
function maybeShowModeToast(before: GameMode[]): void {
  const news = unlockedModes().filter((m) => !before.includes(m));
  if (!news.length) return;
  void Promise.resolve().then(() => {
    try {
      showAchievementToast({
        id: 'mode_unlock_toast', emoji: '🔓', title: t('새 모드 해금!'),
        description: news.map(modeName).join(' · '), category: 'progression',
      }, true);
    } catch { /* ignore */ }
  });
}

function maybeShowUnlockToast(prev: { wins: number; trueWins: number }): void {
  // 화면 전환 렌더가 끝난 뒤에 토스트를 띄운다.
  void Promise.resolve().then(() => {
    try {
      const allCards = Object.values(CARD_DEFS).filter((c) => !isCurseLike(c.id));
      const news = newUnlocksAfterWin(prev, allCards, RELIC_LIST);
      if (news.cardCount === 0 && news.relicCount === 0) return;
      showAchievementToast({
        id: 'unlock_toast',
        emoji: '🔓',
        title: t('새로운 컨텐츠 해제!'),
        description: `${news.tierLabel ? news.tierLabel + ' — ' : ''}${t('카드')} ${news.cardCount}${t('장')} · ${t('유물')} ${news.relicCount}${t('개')}`,
        category: 'progression',
      }, true);
    } catch { /* ignore */ }
  });
}

function recordHistory(run: RunState, outcome: RunOutcome): void {
  let killerName: string | undefined;
  if (outcome === 'lost') {
    killerName = killerNames(run.combatEnemyDefIds ?? [], (id) => ENEMY_DEFS[id]?.name) || undefined;
  }
  recordRunHistory({
    timestamp: Date.now(),
    characterClass: run.characterClass,
    outcome,
    chapter: run.chapter,
    floor: run.floor,
    ascension: run.ascension,
    deckSize: run.player.deck.length,
    gold: run.player.gold,
    killerName,
    // 챌린지도 dailyConfig로 제약을 싣지만 날짜가 'challenge'다. 데일리로 표시하지 않는다.
    daily: !!run.dailyConfig && run.dailyConfig.date !== 'challenge',
    // "id", 강화면 "id+N", 인장이면 끝에 "@인장" (2026-12-23)
    deck: run.player.deck.map((c) => `${c.defId}${c.upgraded ? `+${c.upgraded}` : ''}${c.seal ? `@${c.seal}` : ''}`),
    relics: run.player.relics.slice(),
  });
  // 카드별 기록 (통계 화면 "자주 든 카드") — 런마다 한 번, 여기서만 부른다
  recordDeckResult(run.player.deck.map((c) => c.defId), outcome !== 'lost');
}

function maybeRecordDaily(run: RunState, outcome: DailyOutcome): void {
  if (!run.dailyConfig || run.dailyConfig.date === 'challenge') return;
  setDailyResult({
    date: run.dailyConfig.date,
    characterClass: run.characterClass,
    constraintId: run.dailyConfig.constraintId,
    outcome,
    chapter: run.chapter,
    floor: run.floor,
    hp: Math.max(0, run.player.hp),
    timestamp: Date.now(),
  });
}

function updateBgmForScreen(s: Screen): void {
  const track = bgmTrackForScreen(s);
  // 무한 던전·탑은 챕터가 3에 멈춰 있어도 챕터 곡을 쓰지 않는다 — 웨이브 화면은 그대로
  if (track) playBgm(track, runState && !runState.endless ? runState.chapter : undefined);
  else stopBgm();
}

function bgmTrackForScreen(s: Screen): BgmTrack | null {
  if (s === 'combat') {
    if (runState?.currentNodeId) {
      const n = runState.map.find((m) => m.id === runState!.currentNodeId);
      if (n?.kind === 'boss') return 'boss';
    }
    return 'combat';
  }
  if (s === 'shop') return 'shop';
  if (s === 'rest') return 'rest';
  if (s === 'event') return 'event';
  if (s === 'map' || s === 'reward' || s === 'chapter_clear') {
    return 'map';
  }
  if (s === 'endless_wave_clear') return 'map';
  if (s === 'endless_result' || s === 'leaderboard' || s === 'tower' || s === 'account') return 'title';
  if (s === 'title' || s === 'character_select' || s === 'help' || s === 'stats' || s === 'codex' || s === 'challenge') {
    return 'title';
  }
  if (s === 'true_ending_choice') return 'boss';
  if (s === 'win' || s === 'true_win') return 'title';
  // 'lose' — no BGM (silent)
  return null;
}

/** 직업별 기본 최대 HP. 화면도 이 표를 봐야 한다 — 따로 적어두면 어긋난다. */
// 2026-12-16 카드·보스 정리(약한 카드 상향, 숫자만 다른 카드에 직업 특색, 챕터 안 보스 편차 줄이기) 뒤에 다시 맞췄다.
//   검사 76→80, 도적 69→60, 정령술사 58→56, 갬블러 59→55, 혈술사 59→64, 방패기사 61→63 (+ 아래 ASC_HP_ADJ).
//   도적은 챕터 3 보스 가시가 줄어 A0가 +9.4%p 뛰었고(가시가 다단 공격을 90~100% 죽이던 보스 둘), 검사는 도살자가
//   세져서 떨어졌다. 맞춤 시드 11000000, 검증은 처음 보는 시드 12000000(직업당 2000판, 바꾸기 전과 나란히):
//     A0 평균 54.4 → 56.4 (편차 2.68 → 2.89) · A5 32.8 → 33.9 (2.25 → 2.20) · A10 10.0 → 9.3
//   그 뒤 A10만 마법사·도적을 한 번 더 맞췄다(시드 13000000: 마법사 9.3 → 9.8, 도적 10.4 → 10.7).
// 같은 날 두 번째 — 센 카드 너프(tools/power-sim.ts 머리 주석)로 그 카드에 기대던 직업이 떨어진 만큼 HP로 돌려줬다.
//   너프만 했을 때 A5(시드 15000000): 격투가 -5.0, 총잡이 -7.2(무기 보정까지 깎았을 때), 갬블러 -8.1, 혈술사 -6.7, 방패기사 -4.3, 검사 -3.7.
//   검사 80→85, 격투가 69→72(보정 [4,11]→[6,14]), 성직자 83→86, 총잡이 65→68, 도적 60→61, 갬블러 55→65, 혈술사 64→69,
//   방패기사 63→69(보정 [-2,-1]→[0,2]). 검증(처음 보는 시드 16000000, 2000판, 바꾸기 전과 나란히):
//     A0 평균 56.0 → 56.4 (편차 2.98 → 2.54) · A5 33.9 → 33.7 (1.92 → 2.14) · A10 9.7 → 9.5
//   격투가·방패기사 등반 보정은 그 뒤에 더한 것 — 시드 17000000 A5 34.4 → 36.1 / 29.0 → 30.2, A10 9.3 → 8.6 / 9.3 → 8.4.
// 같은 날 셋째 — 갬블러 주사위 고정을 "다음 턴 🎲 +N"으로, 프로스트 벳 빙결은 🎲 3 이상일 때만(tools/power-sim.ts 머리 주석).
//   직업이 A0 -7.7 · A5 -5.3%p 떨어졌다. HP 65·72·78을 재서(시드 26000000, 3000판) HP 1당 A0 +0.9 · A5 +0.7 · A10 +0.25.
//   갬블러 65→76, A10 보정 -1→+5. 처음 보는 시드 31000000, 3000판, 바꾸기 전과 나란히: A0 57.0 → 56.8 · A5 34.8 → 33.6 ·
//   A10 7.7 → 7.8. (73에서 커먼 넷을 올리기 전 시드 27000000: 56.4 → 56.2 · 31.9 → 31.1 · 7.2 → 6.8.)
// 2026-12-17 — 갬블러 센 카드 셋 중 둘(행운의 드로우·카드 카운팅)을 깎아(tools/power-sim.ts 머리 주석) 직업이 A0 −6.8 · A5 −6.8 ·
//   A10 −3.9%p. HP 76·82·86(시드 44000000, 3000판)에서 HP 1당 A0 +0.96 · A5 +0.59 · A10 +0.26. 갬블러 76→83, 보정 [1,5]→[6,14].
//   처음 보는 시드 45000000, 3000판, 바꾸기 전과 나란히: A0 56.5 → 55.3 · A5 33.6 → 35.2 · A10 8.2 → 9.3.
export const BASE_HP: Record<CharacterClass, number> = {
  swordmaster: 85, gunner: 68, fighter: 72, magician: 72, priest: 86,
  thief: 61, summoner: 56, engineer: 48, gambler: 83, blood_mage: 69,
  // 방패기사(2026-12-08): 견고(방어도 절반이 남음)로 버티는 직업이라 HP를 낮게 잡았다.
  //  - 70에서 시작 덱 그대로 A0 62.9% (sim:class 1000판, 다른 직업 평균 52.5%). 견고 비율별 A0: 0% 44.3, 30% 55.2,
  //    40% 58.5, 50% 62.9 — "턴이 넘어가도 절반이 남는다"는 알기 쉬운 정체성이라 50%는 두고 HP로 맞췄다.
  //  - HP 60: A0 52.7 / A5 34.2 / A10 10.1, 63: 55.9 / 37.2 / 11.3 (맞춤용 시드 1000, 1000판).
  //  - 검증(처음 보는 시드 7600000, 직업당 2000판, 열한 직업 나란히): A0 52.6%(평균 52.2, 범위 51.0~54.6),
  //    A5 30.4%(31.8, 29.8~33.6), A10 9.6%(9.4, 8.2~10.8). 무한 던전 300런 28.0웨이브(평균 26.5, 범위 25.2~28.0).
  knight: 69,
  // 음유시인(2026-12-10): 화음(도→미→솔)으로 싸우는 직업. 맞춤용 시드 1000, sim:class 1000판 A0:
  //  - 첫 설계(HP 68, 낡은 류트 = 화음마다 모든 적 4)는 8.6%. 전투 하나는 강한데(쉬운 전투 잃은 HP 14.9, 방패기사 18.7)
  //    런 내내 회복이 없었다 — 다른 직업 시작 유물 대부분이 "매 턴 HP 2 회복"이다. 그래서 류트에 화음마다 회복을 붙였다.
  //  - 화음 회복 2: 27.7 · 3: 34.5 · 4: 40.6 · 5(HP 68): 45.9 / 회복 3·HP 74: 41.9 · HP 80: 47.5
  //  - 류트 데미지를 올려도 비슷하다(회복 3·HP 74·데미지 7: 47.7, 회복 4·HP 72·데미지 6: 48.6) — 데미지는 4로 두었다
  //  - 회복 4: HP 74 49.3 · 76 51.4 · 78 52.0 → 76. 사인은 챕터 3 보스(공허의 심장)가 가장 많다.
  //  - 검증(처음 보는 시드 7700000, 직업당 2000판, 열두 직업 나란히): A0 51.6%(평균 53.9, 범위 51.3~55.8),
  //    A5 31.9%(33.2, 31.4~35.7), A10 10.7%(9.2, 7.3~10.7).
  bard: 65,
};

// 고단계 직업 보정 — A0은 0, A5와 A10에 직업별 값을 두고 그 사이를 직선으로 잇는다.
//
// A10 승률이 직업마다 5.7~17.6%로 3.1배 벌어진다 (2000판). 2026-11-11에 네
// 갈래를 재봤고 전부 안 통했다:
//  - 바닥 직업 파워 올리기(찌르기 2→1코스트, 가드 6→8): A10은 오르지만
//    A0이 1.7배 더 올라서, HP로 A0을 되돌리면 A10도 같이 내려온다.
//  - 시작 HP: A0 0.88%p/HP, A10 0.53%p/HP. 위와 교환비가 같다(0.6).
//  - 천장 깎기(피의 광기 턴당 1회 + HP 보정): 5000판에서 A10 -1.0, A0 -0.9.
//  - A10 제약 모양 바꾸기(적 힘을 HP로 환산, HP+55%/힘+0): 2000판에서
//    편차 13.8%p로 기준 13.1%p보다 나빴다. 600판에서 좋아 보였던 건 잡음.
// 손잡이마다 A10:A0이 0.6으로 똑같아서, 직업 파워로는 A10만 움직일 수 없다.
// 단계에 걸린 HP 보정은 A0을 전혀 건드리지 않는 유일한 손잡이다.
//
// 2026-11-19에 A0~A10 전부를 직업당 2000판씩 재서 기본 HP와 함께 다시 맞췄다.
//  - 보정이 A0→A10 직선이던 때는 중간 단계가 벌어져 있었다 (A5 5.6%p).
//    정령술사·혈술사는 A10에서 HP를 깎아야 하는데, 그 절반이 A5에도 걸려서
//    A1~A7 내내 2~3%p 처졌다. 그래서 A5 값을 따로 둔다.
//  - HP 1당 승률은 A0~A5에서 0.9%p, A8 0.7, A10 0.5%p (같은 시드로 두 HP
//    표를 비교해 잼).
//  - 보정을 맞춘 시드로 다시 재면 결과가 부풀려진다. 맞춘 시드에서는 A0 편차가
//    4.5 → 1.3%p였는데 처음 보는 시드에서는 6.1 → 4.3%p였다. 그래서 시드 세트
//    두 개, HP 표 두 개의 측정 네 번(직업·단계당 8000판)을 합쳐서 맞췄고,
//    세 번째 시드 세트로 검증했다.
//  - 결과 (세 번째 시드, 2000판): A0 7.3 → 4.4%p, A5 7.1 → 3.2%p, A10 3.5 →
//    2.2%p, 11단계 평균 6.5 → 4.2%p. 단계별 평균 승률과 기본 HP 합(702)은 그대로.
//    2000판의 잡음만으로도 열 직업이 3%p쯤 벌어지므로 이 근처가 바닥이다.
//
// 2026-12-01에 A10이 다시 벌어져 있었다(처음 보는 시드 세 벌에서 편차 5.4·5.0·4.5%p, 도적·마법사
// 6~8%, 갬블러·성직자 11~12%). 그 사이 규칙이 바뀌었다(dfd55a7: 챕터마다 다른 전투·보상, 스스로
// HP 0이면 바로 패배 등). A10 값만 다시 맞췄다 — A0·A5는 그대로.
//  - 시드 7000000·7100000 두 벌의 평균 편차를 HP 1당 0.5%p로 환산하고, 잡음에 끌려가지 않게 80%만
//    반영: 도적 +4, 마법사 +3, 공학자·총잡이 +1, 갬블러 -4, 검사·성직자 -2, 혈술사·정령술사 -1.
//  - 결과(직업당 2000판): 맞춘 두 벌 5.4 → 3.0, 5.0 → 2.0%p. 처음 보는 7200000에서 4.5 → 2.6%p,
//    평균 9.3 → 9.2%. 중간 단계 A8(7200000)도 4.6 → 4.1%p, 평균 19.0 → 19.2%.
//
// 2026-12-01 재측정에서 A5가 시드 두 벌(7300000·7400000) 모두 마법사 바닥(30.0·30.8%)·갬블러 꼭대기
// (37.6·35.4%)였다 (편차 7.6·4.6%p). A5 값만 다시 맞췄다 — A0·A10은 그대로(A1~A4, A6~A9는 직선이라 같이 움직인다).
//  - 두 벌 평균 편차를 HP 1당 0.9%p(A0~A5)로 환산해 80%만: 마법사·도적·공학자 +2, 격투가·총잡이 +1,
//    정령술사·검사·성직자·혈술사 -1, 갬블러 -3 (합 +1).
//  - 결과(직업당 2000판): 처음 보는 7500000에서 A5 5.0 → 2.2%p, A3 4.1 → 3.1%p, A8 2.4 → 2.9%p(잡음 폭),
//    평균 승률은 세 단계 다 그대로. 자세한 표는 tools/level-sim.ts 머리 주석.
//
// 2026-12-09 A10 재측정(11직업, 직업당 2000판, 시드 9200000·9300000·9500000·9900000·10100000, 10주차까지/13주차까지
// 아홉 번): 평균 9.2~10.1%, 편차 2.0~3.9%p(잡음 폭). 아홉 번 평균 편차가 가장 큰 직업도 방패기사 -0.9·공학자 +0.8%p
// (HP 1당 0.5%p로 ±1.5 HP, 80%면 ±1)라 고치지 않았다. 다음에 볼 때 방패기사(아홉 번 중 여덟 번 평균 아래)부터.
// 2026-12-11 희귀도 정리(유물 21개·카드 30여 장, content/patch-notes.ts) 뒤 다시 맞춤. 재생 0코 카드·빙결 커먼을 너프하자
// 그 카드에 기대던 검사·마법사·공학자가 A5 -4~-7%p, 보스 유물 손질로 정령술사·도적은 +3~+5%p 벌어졌다(평균 편차 1.5 → 4.3%p).
//  - 바꾸기 전 설정과 같은 시드 두 벌(7900000·8000000, 직업당 2000판)의 직업별 차이를 HP 1당 A0~A5 0.9·A10 0.5%p로
//    환산해 80%만: 기본 HP 검사·마법사 +5, 성직자·공학자 +3, 갬블러 +2, 방패기사·혈술사 +1, 격투가·음유시인 -1,
//    도적·총잡이 -2, 정령술사 -5. A5·A10 보정은 기본 HP로 남는 차이만.
//  - 전후 수치는 tools/level-sim.ts 머리 주석.
// 2026-12-11 오후: 아직 안 나온 일곱 직업의 숫자만 다른 카드 26장을 다른 효과로 바꾼 뒤 다시 맞춤. 음유시인·혈술사가
// +10%p 올랐는데, 바뀐 카드가 세서가 아니라 예전 카드가 시뮬 봇에게 함정이었기 때문이다(직업당 1500판 짝 비교, A5:
// 골수 추출 -12.5, 스타카토 -4.8, 종지 -4.0, 오스티나토 -3.1%p — 집으면 오히려 졌다). 같은 방법(80%)으로
// 기본 HP 음유시인 -10, 혈술사 -9, 도적 +2, 마법사·갬블러 +1, 정령술사 -1.
// 2026-12-11 저녁: 시뮬 봇이 HP를 잃는 카드를 HP와 상관없이 다 내고 보상에서도 늘 집던 것을 고치고(simulator.ts
// hpLossFloor, run-sim.ts chooseCard), 아직 안 나온 다섯 직업에서 다른 직업과 글자까지 같은 카드 72장을 직업 특색 효과로
// 바꾼 뒤 다시 맞춤. 같은 시드 두 벌(8300000·8400000)에서 봇만 바꾼 것과 카드까지 바꾼 것을 나눠 쟀다(A0/A5/A10, %p):
//   봇만: 혈술사 +9.8/+10.5/+5.3, 공학자 +9.2/+9.8/+7.0, 격투가 +8.1/+10.0/+5.2, 갬블러 +1.6/+1.5/+0.8,
//         정령술사 -5.0/-1.7/+0.5, 마법사 -4.3/-1.5/+0.2, 총잡이 -3.6/-1.4/-0.1 (나머지 ±2 안)
//   카드: 정령술사 +12.0/+9.4/+3.7, 갬블러 +7.1/+7.9/+3.9, 마법사 +2.3/+3.6/+1.6, 도적 +2.9/+4.2/+2.1, 공학자 +2.4/+3.1/+1.1
// 같은 방법(80%)으로 기본 HP 공학자 -10, 혈술사 -9, 갬블러 -8, 정령술사 -6, 도적 -3, 마법사 +2.
// 출시된 격투가(+8.1/+10.0/+5.2, 봇만 — HP를 잃는 카드가 많아 예전 봇이 스스로 깎아 먹던 직업)도 같은 방법으로
// 기본 HP 76→69, 보정 [7,14]→[4,11]. 플레이어가 하고 있는 직업이라 패치 노트(content/patch-notes.ts)로 알린다.
// 2026-12-15: 공학자 시작 덱 드론 둘 + 기본 HP 54→48. 같은 시드(9000000, 2000판) A0/A5/A10 승률 54.7/32.2/9.4,
//   1챕터 통과 79.5/61.7/25.7에서 — 드론 둘만: 61.8/41.0/— (1챕터 86.9/73.0), HP -5: 55.3/34.8/11.2 (82.5/67.4/32.4),
//   HP -8: 52.2/30.2/9.8 (80.0/63.6/29.7), 드론 대신 HP +6만: 61.4/40.3 (83.8/69.0). 사이값 -6으로.
// [A5에서의 보정, A10에서의 보정]
const ASC_HP_ADJ: Record<CharacterClass, [number, number]> = {
  // 마법사 A10 2→6에서 14로 (2026-12-15): A10이 열두 직업 중 가장 낮았다(7.5~7.8%, 평균 9.6). 맞춤용 시드 9800000, 2000판 A10:
  //   +6 6.5%, +12 8.9%, +16 10.4%, +20 12.4%. 아직 안 나온 직업이라 알리지 않는다.
  // 성직자 [-1,-10]→[-4,-15] (2026-12-28): 카드 숙련(content/mastery.ts)이 성직자만 많이 올렸다. 시드 86000000, 2000판,
  //   숙련 끔→켬 A0 +2.8 · A5 +3.1 · A10 +0.8 (열두 직업 평균 +1.1 · +1.5 · +0.4). 숙련 전부터 A5·A10 1위였다(A5 36.0 / 평균 32.5).
  //   A5 보정 -1·-4·-7·-10 → 39.1·36.4·34.4·32.3 (HP 1당 0.75), A10 -10·-14·-18 → 12.0·10.0·8.8.
  //   처음 보는 시드 88000000, 바꾸기 전과 나란히: A5 38.6 → 36.0 · A7 25.4 → 23.3 · A10 11.4 → 9.3. A0은 그대로(57.8, 평균 58.3).
  swordmaster: [6, 17], gunner: [3, 9], fighter: [6, 14], magician: [-2, 10], priest: [-4, -15],
  thief: [2, 3], summoner: [-8, -16], engineer: [1, 5], gambler: [6, 14], blood_mage: [-10, -15],
  knight: [0, 2],
  // 음유시인(HP 76): 보정 0이면 A5 29.2 / A10 4.5. [2,8] 30.5/6.9 · [3,12] 31.5/7.5 · [1,16] 29.5/8.6 · [3,18] —/9.1 · [3,20] —/10.1
  // 2026-12-17 A5~A10을 다 재 보니(tools/asc-sim.ts 머리 주석) A10에서 음유시인 12.3 · 혈술사 6.4(평균 8.8). 시드 56000000, 2000판:
  //   음유시인 HP 62·67·76(지금 65) → 10.7·13.4·18.9 (HP 1당 +0.6), 혈술사 69·75·79 → 6.7·10.5·14.3 (+0.76).
  //   음유시인 A10 보정 17 → 12, 혈술사 -18 → -15. 둘 다 아직 안 나온 직업이라 알리지 않는다.
  bard: [1, 12],
};

function ascHpAdj(characterClass: CharacterClass, l: number): number {
  const [mid, top] = ASC_HP_ADJ[characterClass];
  return Math.round(l <= 5 ? (mid * l) / 5 : mid + ((top - mid) * (l - 5)) / 5);
}

/** 이 직업이 이 등반 단계에서 들고 시작하는 최대 HP (데일리 제약은 별도). */
export function startingHp(characterClass: CharacterClass, ascension = 0, start?: StartId): number {
  const l = Math.max(0, Math.min(10, ascension));
  return Math.max(1, BASE_HP[characterClass] - getModifiers(l).startingHpPenalty + ascHpAdj(characterClass, l)
    + (start === 'alt' ? altHpDelta(characterClass, l) : 0));
}

export const STARTING_RELICS: Record<CharacterClass, string> = {
  swordmaster: 'burning_blood',
  gunner: 'bag_of_marbles',
  fighter: 'fighting_spirit',
  magician: 'mage_orb',
  priest: 'holy_chalice',
  thief: 'oddly_smooth_stone',
  summoner: 'soul_lantern',
  engineer: 'energy_battery',
  gambler: 'lucky_coin',
  blood_mage: 'blood_chalice',
  knight: 'knight_crest',
  bard: 'old_lute',
};

/** 시그니처 유물 — 캐릭터 정체성을 강화하는 두 번째 시작 유물. */
export const SIGNATURE_RELICS: Record<CharacterClass, string> = {
  swordmaster: 'gwihon_charm',
  gunner: 'gunner_magazine',
  fighter: 'one_mind_belt',
  magician: 'elemental_resonance',
  priest: 'holy_seal',
  thief: 'venom_fang',
  summoner: 'spirit_contract',
  engineer: 'drone_core',
  gambler: 'gamblers_instinct',
  blood_mage: 'hemomancy_core',
  knight: 'tower_shield',
  bard: 'tuning_fork',
};

/** 들고 시작하는 유물 둘 — 두 번째 시작이면 시그니처 자리가 바뀐다 */
export function startRelics(characterClass: CharacterClass, start?: StartId): [string, string] {
  return [STARTING_RELICS[characterClass], start === 'alt' ? ALT_STARTS[characterClass].relic : SIGNATURE_RELICS[characterClass]];
}

/** 이 직업의 시작 덱 10장. 화면의 미리보기도 이걸 봐야 한다. */
export function starterDeck(characterClass: CharacterClass, start?: StartId): CardInstance[] {
  if (start === 'alt') {
    return Object.entries(ALT_STARTS[characterClass].deck).flatMap(([id, n]) => Array.from({ length: n }, () => makeCard(id)));
  }
  switch (characterClass) {
    case 'gunner': return makeGunnerStarterDeck();
    case 'fighter': return makeFighterStarterDeck();
    case 'magician': return makeMagicianStarterDeck();
    case 'priest': return makePriestStarterDeck();
    case 'thief': return makeThiefStarterDeck();
    case 'summoner': return makeSummonerStarterDeck();
    case 'engineer': return makeEngineerStarterDeck();
    case 'gambler': return makeGamblerStarterDeck();
    case 'blood_mage': return makeBloodMageStarterDeck();
    case 'knight': return makeKnightStarterDeck();
    case 'bard': return makeBardStarterDeck();
    default: return makeStarterDeck();
  }
}

export function startNewRun(
  seed: number,
  ascension = 0,
  characterClass: CharacterClass = 'swordmaster',
  options: { goToScreen?: Screen; start?: StartId; daily?: { date: string; constraint: DailyConstraint } } = {},
): void {
  const mods = getModifiers(ascension);
  let baseHp = startingHp(characterClass, ascension, options.start);
  // 데일리 제약: HP 배율
  if (options.daily?.constraint.hpMult !== undefined) {
    baseHp = Math.max(1, Math.floor(baseHp * options.daily.constraint.hpMult));
  }
  const deck = starterDeck(characterClass, options.start);
  for (let i = 0; i < mods.cursesInDeck; i++) deck.push(makeCard('wound'));
  // 데일리 제약: 시작 저주
  if (options.daily?.constraint.startCurses) {
    for (let i = 0; i < options.daily.constraint.startCurses; i++) deck.push(makeCard('wound'));
  }
  const [startingRelic, signatureRelic] = startRelics(characterClass, options.start);

  // 데일리: 최대 에너지 조정
  const baseMaxEnergy = 3 + (options.daily?.constraint.bonusMaxEnergy ?? 0);

  const player: Player = {
    hp: baseHp,
    maxHp: baseHp,
    block: 0,
    energy: 0,
    maxEnergy: Math.max(1, baseMaxEnergy),
    gold: 0,
    statuses: {},
    deck,
    draw: [],
    hand: [],
    discard: [],
    exhaust: [],
    relics: [startingRelic, signatureRelic],
    potions: [],
    keys: [],
  };
  // 도감 달성 보상
  const codex = getCodexCounts();
  const discovered = codex.cards + codex.relics;
  if (discovered >= 31) player.gold += 30;
  if (discovered >= 62) { player.maxHp += 5; player.hp += 5; }
  if (discovered >= 93) player.maxEnergy += 1;

  // 업적 달성 보상
  const achCount = getUnlockedCount();
  if (achCount >= 3) player.gold += 20;
  if (achCount >= 8) { player.maxHp += 3; player.hp += 3; }
  if (achCount >= 15) player.gold += 30;
  if (achCount >= 20) { player.maxHp += 5; player.hp += 5; }
  if (achCount >= 25) player.gold += 50;

  // 12주차 제약: 시작 골드·유물·물약. 오늘의 도전은 모두에게 같아야 해서 유물 풀은 일정으로만 본다(다 열기 무시).
  const dc = options.daily?.constraint;
  const dailyRelics: string[] = [];
  if (dc?.startGold) player.gold += dc.startGold;
  if (dc?.startRelics || dc?.startPotions) {
    const rng = makeRng(seed * 97 + 13);
    const dayMs = options.daily!.date === 'challenge' ? Date.now() : Date.parse(`${options.daily!.date}T00:00:00Z`);
    for (let i = 0; i < (dc.startRelics ?? 0); i++) {
      const pool = PICKABLE_RELICS.filter((r) => isRelicScheduled(r.id, dayMs) && !player.relics.includes(r.id));
      if (pool.length === 0) break;
      const id = pool[Math.floor(rng() * pool.length)].id;
      player.relics.push(id);
      dailyRelics.push(id);
    }
    for (let i = 0; i < Math.min(3, dc.startPotions ?? 0); i++) {
      player.potions.push(POTION_LIST[Math.floor(rng() * POTION_LIST.length)].id);
    }
  }

  // 챌린지 링크는 런이 시작되면 역할이 끝난다 (main.ts가 리로드 대비로 남겨둔 값)
  try { sessionStorage.removeItem('dod_pending_challenge'); } catch { /* ignore */ }

  abandonSavedDaily();
  const map = generateMap(makeSeedRng(seed), 1);
  runState = {
    player,
    map,
    currentNodeId: startNode(map).id,
    floor: 0,
    seed,
    chapter: 1,
    ascension,
    characterClass,
    ...(options.start && { start: options.start }),
    ...(options.daily && {
      dailyConfig: {
        date: options.daily.date,
        constraintId: options.daily.constraint.id,
        bonusMaxEnergy: options.daily.constraint.bonusMaxEnergy,
        handDrawDelta: options.daily.constraint.handDrawDelta,
        disableUpgrade: options.daily.constraint.disableUpgrade,
        disableRemove: options.daily.constraint.disableRemove,
        enemyHpMult: options.daily.constraint.enemyHpMult,
        noShop: options.daily.constraint.noShop,
        costIncrease: options.daily.constraint.costIncrease,
        enemyStrBonus: options.daily.constraint.enemyStrBonus,
        // 광전사의 힘: 예전엔 여기서 player.statuses에 넣었는데 startCombat이 상태를 비워 한 번도 안 걸렸다(2026-12-09에 찾음)
        startStr: options.daily.constraint.startStr,
        enemyStartStatus: options.daily.constraint.enemyStartStatus,
        combatStartStatus: options.daily.constraint.combatStartStatus,
      },
    }),
  };
  rollCurrent(runState);
  combatState = null;
  ensureChronicle(runState);
  recordRunStart(characterClass);
  // Codex: starter deck + starting relics
  recordCards(deck.map((c) => c.defId));
  recordRelic(startingRelic);
  recordRelic(signatureRelic);
  for (const id of dailyRelics) recordRelic(id);
  setScreen(options.goToScreen ?? 'map');
}

/**
 * 새 런을 시작하면 저장돼 있던 런은 곧 덮어써진다. 그게 결과가 안 남은 오늘의 데일리였다면
 * 포기로 기록한다. 안 그러면 새 게임으로 덮어쓰고 데일리를 처음부터 다시 할 수 있었다.
 */
function abandonSavedDaily(): void {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const old = (JSON.parse(raw) as SaveData).runState;
    const cfg = old?.dailyConfig;
    if (!cfg || cfg.date === 'challenge' || getDailyResult(cfg.date)) return;
    setDailyResult({
      date: cfg.date,
      characterClass: old.characterClass,
      constraintId: cfg.constraintId,
      outcome: 'abandoned',
      chapter: old.chapter,
      floor: old.floor,
      timestamp: Date.now(),
    });
  } catch { /* ignore */ }
}

function makeStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('defend'));
  deck.push(makeCard('bash'));
  return deck;
}

function makeGunnerStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('g_rising_shot'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('g_reload'));
  deck.push(makeCard('g_headshot'));
  return deck;
}

function makeFighterStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('f_quick_kick'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('f_nen_guard'));
  deck.push(makeCard('f_upper_kick'));
  return deck;
}

function makeMagicianStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('m_magic_missile'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('m_aura_shield'));
  // 차원 전환(8뎀+취약2, 2코스트)은 검사의 찌르기와 글자까지 같았다. 같은 덱에
  // HP만 10 낮은 꼴이라 런 시뮬에서 유일하게 승률 0%였고, 죽는 자리도 보스가
  // 아니라 적이 둘인 잡몹이었다. 광역을 시작부터 줘서 직업 정체성과 맞춘다.
  deck.push(makeCard('m_petal'));
  return deck;
}

function makePriestStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('p_smash'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('p_holy_guard'));
  deck.push(makeCard('p_lucky_strike'));
  return deck;
}

function makeThiefStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('t_slicer'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('t_bone_shield'));
  deck.push(makeCard('t_dark_soul'));
  return deck;
}

function makeSummonerStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('s_spirit_bolt'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('s_ward'));
  deck.push(makeCard('s_summon_earth'));
  return deck;
}

function makeEngineerStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  // 소형 드론 둘 (2026-12-15, 전: 렌치 5·드론 1) — 드론이 쌓이기 전 1챕터 보스에서 많이 죽어서(A5 1000판 중 337판, 총잡이 121판)
  // 첫 턴부터 드론 직업으로 보이게. 승률이 같이 오르는 만큼 기본 HP를 54→48로 (BASE_HP 아래 주석).
  for (let i = 0; i < 4; i++) deck.push(makeCard('n_wrench'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('n_shield_gen'));
  deck.push(makeCard('n_micro_drone'));
  deck.push(makeCard('n_micro_drone'));
  return deck;
}

function makeGamblerStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('b_dice_throw'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('b_bluff'));
  deck.push(makeCard('b_gambit'));
  return deck;
}

function makeBloodMageStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('v_blood_strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('v_crimson_guard'));
  deck.push(makeCard('v_drain'));
  return deck;
}

/** 음유시인: 도(현 튕기기) 4 · 미(허밍) 4 · 솔(고음) 2 — 도→미→솔로 이으면 화음 */
function makeBardStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 4; i++) deck.push(makeCard('r_strum'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('r_hum'));
  for (let i = 0; i < 2; i++) deck.push(makeCard('r_high_note'));
  return deck;
}

function makeKnightStarterDeck(): CardInstance[] {
  const deck: CardInstance[] = [];
  for (let i = 0; i < 4; i++) deck.push(makeCard('k_strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('k_guard'));
  for (let i = 0; i < 2; i++) deck.push(makeCard('k_shield_bash'));
  return deck;
}

export function makeCard(defId: string): CardInstance {
  if (!CARD_DEFS[defId]) throw new Error(`unknown card def ${defId}`);
  return { uid: uid(), defId };
}

export const MAX_CARD_COPIES = 3;

export function countCardCopies(deck: CardInstance[], defId: string): number {
  return deck.filter((c) => c.defId === defId).length;
}

export function canAddCard(deck: CardInstance[], defId: string): boolean {
  return countCardCopies(deck, defId) < MAX_CARD_COPIES;
}

function makeSeedRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 다음 챕터 지도 — 시드로 정해져 있어서 갈림길 화면이 보스를 미리 볼 수 있다 */
export function nextChapterMap(run: RunState): RunState['map'] {
  const next = run.chapter + 1;
  return generateMap(makeSeedRng(run.seed + next * 9999), next);
}

export function startNextChapter(region?: RegionId): void {
  if (!runState) return;
  const next = runState.chapter + 1;
  const map = nextChapterMap(runState);
  runState.chapter = next;
  if (next === 2) runState.region = region; // 3챕터부터도 남긴다 — 어느 길로 깼는지 업적이 본다. 지금 있는 지역은 activeRegion()으로
  runState.map = map;
  runState.currentNodeId = startNode(map).id;
  runState.floor = 0;
  rollCurrent(runState);
  combatState = null;
  setScreen('map');
}

/**
 * 무한 던전에 들어갈 때 직업별로 더 얹는 최대 HP (2026-12-02). 본편(등반 승률)에는 안 걸린다.
 * 하위 직업은 일반·엘리트 웨이브에서 HP가 깎여 죽는 비중이 컸다(소모전). 휴식 회복이 최대 HP의 30%라
 * 입장 HP는 뒤 웨이브까지 값을 한다. +25에 1.8~3.9웨이브, 그 뒤로는 줄어든다.
 * 300런, 평균 웨이브 편차: 맞춘 시드 13 5.95 → 2.02, 9100000 → 2.17, 처음 보는 시드 7700000 6.65 → 2.80.
 * 자세한 표는 tools/endless-sim.ts 머리 주석 2026-12-02.
 */
// 공학자 10→15 (2026-12-15): 시작 덱을 드론 둘로 바꾸며 기본 HP를 54→48로 내려서 그만큼 돌려줬다. 공학자 300런, 시드 9600000:
//   바꾸기 전 28.9웨이브, 바꾼 뒤 +10 28.1, +16 29.0, +22 29.7.
// 2026-12-16 다시 (오늘 시작 HP·카드 너프 뒤, 뒤에 나온 방패기사·음유시인이 위쪽): 300런 두 시드 평균 웨이브 범위 4.5(정령술사·혈술사
//   ~26 · 음유시인 30.4). 아래를 올렸다 — 검사 10→25, 총잡이 30→40, 격투가 25→35, 도적 35→45, 혈술사 0→10, 정령술사 0→10,
//   공학자 15→10. 위(방패기사·음유시인·성직자 0)는 입장 화면에 "+N"으로 보이는 값이라 내리지 않는다. 숫자는 tools/endless-sim.ts 머리 주석.
// 2026-12-17: 웨이브 30에서 못 이기는 보스 셋을 웨이브 40으로 미루자(rules.ts ENDLESS_LATE_BOSSES) 긴 싸움에 강한 직업이 더 멀리 가서
//   다시 맞췄다 — 검사 25→35, 총잡이 40→60, 격투가 35→50, 마법사 30→35, 도적 45→55, 정령술사 10→5, 갬블러 0→15, 혈술사 10→15.
//   (정령술사는 10에서 31.2·0에서 28.8웨이브라 사이 5로 — 0은 재 봤고 5는 재지 않았다.)
export const ENDLESS_ENTRY_HP: Record<CharacterClass, number> = {
  swordmaster: 35, gunner: 60, fighter: 50, magician: 35, priest: 0,
  thief: 55, summoner: 5, engineer: 10, gambler: 15, blood_mage: 15, knight: 0, bard: 0,
};

/**
 * 시련의 탑에 들어갈 때 직업별로 얹는 최대 HP (2026-12-10). 무한 던전 표와 따로 둔다 — 탑은 덱이 거의 자라지 않고
 * 15층 끝에 보스가 있어서 같은 보정이 다르게 먹는다(무한 던전 값을 그대로 쓰니 마법사가 혼자 높고 도적·검사가 바닥이었다).
 * 입장 HP 0·+50으로 직업별 기울기를 재서 평균 9단계에 맞췄다. 사다리 직업별 평균 단계 편차 1.17 → 0.71
 * (처음 보는 시드 9900000~10300000, 직업당 덱 100개), 범위 6.7~10.7 → 7.8~10.4. 표는 tools/tower-sim.ts 머리 주석.
 */
// 공학자 10→15 (2026-12-15, 무한 던전 표와 같은 이유): 사다리 덱 40개, 시드 9600000 — 바꾸기 전 9.9단계, 바꾼 뒤 +10 9.3,
//   +16 11.0, +22 11.7 (덱 40개면 ±0.8쯤 흔들린다).
// 2026-12-16 챕터 3 보스 정리 뒤(탑은 보스 층이 있다): 성직자 5→20, 방패기사 5→20, 도적 50→40. 사다리 덱 40개, 바꾸기 전 → 뒤:
//   시드 9700000 성직자 10.0 → 6.5(보정 그대로), 방패기사 9.1 → 6.5, 도적 8.2 → 10.7. 맞춘 뒤 시드 9800000 / 9900000:
//   성직자 9.1 → 8.8 / 7.7 → 9.3, 방패기사 8.6 → 8.4 / 7.8 → 8.7, 도적 9.1 → 9.2(9800000).
// 2026-12-16 다시 (오늘 시작 HP·흡혈 카드 너프 뒤): 사다리 덱 20개 × 시드 다섯, 직업별 평균 단계 편차 1.50 — 검사 11.0(시작 HP
//   80→85)·도적·격투가 10 위, 혈술사 5.4·정령술사 6.3 아래. 검사 20→5, 도적 40→30, 격투가 25→15, 공학자 15→10, 혈술사 0→25,
//   정령술사 5→40(기울기가 가장 낮다: +15에 +0.8단계), 음유시인 0→5, 마법사 20→25. 숫자는 tools/tower-sim.ts 머리 주석.
// 2026-12-17 탑 갈림길(험한 길 = 엘리트·힘 +10·깨면 보상)을 넣자 직업 순서가 바뀌었다 — 시드 65000000~65200000(직업당 덱 60)
//   평균 9.8에서 격투가 7.8 · 도적 7.9 · 총잡이 8.2가 아래, 마법사·성직자 11.3이 위. 입장 HP 0과 +50으로 잰 기울기(단계/HP
//   0.08~0.17)로 평균에 맞췄다: 검사 5→15, 총잡이 20→40, 격투가 15→35, 마법사 25→5(→15), 성직자 20→5, 도적 30→50, 정령술사 40→35,
//   혈술사 25→20, 방패기사 20→10. 공학자·갬블러·음유시인은 그대로. 숫자는 tools/tower-sim.ts 머리 주석.
//   처음 보는 시드(66000000~66300000)에서 마법사가 9.5 → 8.1로 넘쳐 깎여 15로 반만 되돌렸다. 시드 67000000~67300000에서
//   다시 재니 15 → 9.3(전체 9.06)·25 → 10.2라 15로 둔다(직업 편차 0.60).
export const TOWER_ENTRY_HP: Record<CharacterClass, number> = {
  swordmaster: 15, gunner: 40, fighter: 35, magician: 15, priest: 5,
  thief: 50, summoner: 35, engineer: 10, gambler: 0, blood_mage: 20, knight: 10, bard: 5,
};

/** 무한 던전 시작: 직업별 최대 HP를 얹고 만피로 웨이브 0에 선다. 화면(state.startEndless)과 시뮬이 같이 쓴다. */
export function enterEndless(run: RunState, table: Record<CharacterClass, number> = ENDLESS_ENTRY_HP): void {
  const bonus = table[run.characterClass] ?? 0;
  run.player.maxHp += bonus;
  run.player.hp = run.player.maxHp;
  run.endless = { wave: 0, score: 0, ...(bonus ? { entryHp: bonus } : {}) };
}

/**
 * 시련의 탑 런을 시작한다 (src/tower.ts). 저장한 덱·유물·최대 HP·최대 에너지로 플레이어를 세우고
 * 무한 던전과 같은 웨이브 0에 선다. 런 시작 통계·도감에는 안 센다(새 런이 아니라 저장한 덱이다).
 * 등반 단계는 0 — 난이도는 탑 단계가 맡는다.
 */
export function startTowerRun(deck: SavedDeck, level: number, seed: number): void {
  abandonSavedDaily();
  const player: Player = {
    hp: deck.maxHp, maxHp: deck.maxHp, block: 0, energy: 0, maxEnergy: deck.maxEnergy, gold: 0, statuses: {},
    deck: deck.cards.map((c) => ({ ...makeCard(c.defId), ...(c.upgraded ? { upgraded: c.upgraded } : {}), ...(c.bonusDamage ? { bonusDamage: c.bonusDamage } : {}), ...(c.seal ? { seal: c.seal } : {}), ...(c.shiny ? { shiny: c.shiny } : {}) })),
    draw: [], hand: [], discard: [], exhaust: [], relics: deck.relics.slice(), potions: [], keys: [],
  };
  const map = generateMap(makeSeedRng(seed), 3);
  runState = { player, map, currentNodeId: startNode(map).id, floor: 0, seed, chapter: 3, ascension: 0, characterClass: deck.cls };
  enterEndless(runState, TOWER_ENTRY_HP);
  runState.endless!.tower = { level, deckId: deck.id };
  combatState = null;
  setScreen('endless_wave_clear');
}

export function startEndless(): void {
  if (!runState) return;
  // 3챕터 갈림길에서 바로 들어오면 승리 화면을 안 거치므로 기록(히스토리)을 여기서 남긴다
  if (currentScreen === 'true_ending_choice') recordHistory(runState, 'won');
  enterEndless(runState);
  combatState = null;
  setScreen('endless_wave_clear');
}

export function endRun(): void {
  runState = null;
  clearSave();
  combatState = null;
  setScreen('title');
}
