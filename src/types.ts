import type { LogLine } from './combat/log';
export type CardType = 'attack' | 'skill' | 'power';
export type CardRarity = 'starter' | 'common' | 'uncommon' | 'rare';
export type CardTarget = 'enemy' | 'self' | 'all_enemies' | 'random_enemy' | 'none';

export type StatusKey =
  | 'strength'
  | 'dexterity'
  | 'vulnerable'
  | 'weak'
  | 'poison'
  | 'thorns'
  | 'regen'
  | 'frail'
  | 'ritual'
  | 'metallicize'
  | 'burn'
  | 'freeze'
  | 'on_exhaust_str'
  | 'on_exhaust_draw'
  | 'on_exhaust_block'
  | 'on_exhaust_energy'
  | 'drone_basic'
  | 'drone_heavy'
  | 'drone_aoe'
  | 'drone_ice'
  | 'drone_burn'
  | 'drone_recon'
  | 'drone_shield'
  | 'blood_armor'
  | 'blood_power'
  // 방패기사 (2026-12-08)
  | 'bulwark'          // 견고: 턴 시작 시 방어도의 N%가 남는다 (최대 BULWARK_MAX)
  | 'radiant_shield'   // 방패 광휘: 턴 종료 시 방어도의 N%만큼 모든 적에게 데미지
  | 'counter_stance'  // 반격 태세: 방어도를 얻는 카드를 낼 때마다 무작위 적에게 N 데미지
  | 'clock_gears'     // 시계탑 파수꾼: 이번 턴 카드를 N장 더 내면 톱니가 걸린다
  | 'gears_jammed'    // 시계탑 파수꾼: 톱니가 걸렸다 — 이번 턴 종소리 데미지 절반, 힘 없음
  // 음유시인 (2026-12-10) — 선율(도→미→솔)을 이을 때·화음을 완성할 때 터지는 파워
  | 'chord_damage'    // 울림: 화음을 완성할 때마다 모든 적에게 N 데미지
  | 'chord_block'     // 화음 방벽: 화음을 완성할 때마다 방어도 N
  | 'chord_draw'      // 앙코르: 화음을 완성할 때마다 카드 N장
  | 'chord_strength'  // 교향곡: 화음을 완성할 때마다 힘 N
  | 'rhythm'          // 박자 타기: 선율을 이을 때마다 방어도 N
  | 'melody_strike'   // 마에스트로: 선율을 이을 때마다 무작위 적에게 N 데미지
  | 'perfect_pitch';  // 절대 음감: 음이 틀려도 선율이 이어진다

/** 음유시인 카드의 음표. 도→미→솔 순서로 내면 선율이 이어지고 솔에서 화음이 된다. any는 어느 자리든 잇는다. */
export type Note = 'do' | 'mi' | 'sol' | 'any';

export type EffectCondition =
  | { kind: 'nth_or_more'; n: number }           // 이번 턴 N번째 이상의 카드일 때 (cardsPlayedThisTurn >= n)
  | { kind: 'first_this_turn' }                  // 이번 턴 첫 카드 (cardsPlayedThisTurn === 1)
  | { kind: 'after_type'; type: CardType }       // 직전 카드 타입이 일치 (lastPlayedType === type, this card 제외)
  | { kind: 'block_at_least'; n: number }        // 지금 방어도가 N 이상 (방패기사)
  | { kind: 'in_melody' }                         // 이 카드가 선율을 이었다 (음유시인)
  | { kind: 'chord' }                             // 이 카드가 화음을 완성했다 (음유시인)
  | { kind: 'dice_at_least'; n: number };         // 이번 턴 주사위가 N 이상 (갬블러)

export type Effect =
  | { kind: 'damage'; amount: number; times?: number }
  | { kind: 'damage_all'; amount: number }
  | { kind: 'block'; amount: number }
  | { kind: 'block_all_enemies_attack_lose' } // unused placeholder
  | { kind: 'draw'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'apply_self'; status: StatusKey; amount: number }
  | { kind: 'apply_enemy'; status: StatusKey; amount: number }
  | { kind: 'apply_all'; status: StatusKey; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'lose_hp'; amount: number }
  | { kind: 'exhaust_random_hand' }
  | { kind: 'discard_random'; amount: number }
  // ── 콤보 시너지 ───────────────────────────────────────────────
  | { kind: 'conditional'; condition: EffectCondition; then: Effect[] }
  // 누적형 데미지: amount × 카운터
  | { kind: 'damage_per_attack'; amount: number }          // 이번 전투 누적 공격 수
  | { kind: 'damage_per_card_this_turn'; amount: number }  // 이번 턴 사용 카드 수
  | { kind: 'fire_all_drones'; times?: number }            // 배치된 드론 즉시 발사
  // ── 갬블러 주사위 ─────────────────────────────────────────────
  | { kind: 'damage_dice'; base: number; times?: number }   // 데미지 = base × 주사위
  | { kind: 'damage_all_dice'; base: number }               // 전체 데미지 = base × 주사위
  | { kind: 'block_dice'; base: number }                    // 방어도 = base × 주사위
  | { kind: 'apply_enemy_dice'; status: StatusKey; base: number } // 상태이상 = base × 주사위
  | { kind: 'apply_self_dice'; status: StatusKey; base: number }  // 자기 버프 = base × 주사위
  | { kind: 'heal_dice'; base: number }                      // 회복 = base × 주사위
  | { kind: 'fix_dice'; value: number }                     // 다음 턴 주사위 고정 (지금은 1·2 같은 손해 쪽만)
  | { kind: 'add_dice'; amount: number }                    // 다음 턴 주사위 +N — 굴린 뒤(최솟값·리롤 뒤)에 더한다
  | { kind: 'set_dice_reroll' }                              // 주사위 1이면 리롤 (영구)
  | { kind: 'set_dice_minimum'; value: number }             // 주사위 최솟값 설정 (영구)
  | { kind: 'lifesteal'; amount: number; times?: number }   // 데미지 + 실제 HP 피해만큼 회복
  | { kind: 'lifesteal_all'; amount: number }                // 전체 적 흡혈
  // ── 방패기사: 지금 방어도를 데미지로 ──
  | { kind: 'damage_from_block'; percent: number; consume?: boolean } // 방어도의 N%만큼 공격. consume이면 방어도를 모두 잃는다
  | { kind: 'damage_all_from_block'; percent: number }                // 방어도의 N%만큼 모든 적 공격
  | { kind: 'apply_self_from_block'; status: StatusKey; percent: number } // 방어도의 N%만큼 상태 (방패기사 요새화)
  | { kind: 'block_multiply'; factor: number }                        // 방어도 × factor
  // ── 음유시인 ──
  | { kind: 'melody_advance'; amount: number }                        // 선율을 N음 진행 (솔을 넘으면 화음)
  | { kind: 'complete_chord' }                                        // 선율을 솔까지 이어 화음을 완성
  | { kind: 'damage_per_chord'; base: number; per: number };          // base + 이번 전투 화음 수 × per 데미지

export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  rarity: CardRarity;
  cost: number;
  target: CardTarget;
  description: string;
  effects: Effect[];
  exhaust?: boolean;
  ethereal?: boolean; // exhausts at end of turn if not played
  innate?: boolean;   // always in opening hand
  retain?: boolean;   // stays in hand at end of turn (not discarded)
  note?: Note;        // 음유시인: 도·미·솔·자유 (content/bard-cards.ts)
  // Permanent damage scaling — applied to the same CardInstance across combats
  scaling?: {
    kind: 'on_play' | 'on_kill';
    amount: number; // bonus damage added per trigger
  };
}

export interface CardInstance {
  uid: string;
  defId: string;
  upgraded?: number; // 0/undefined = base, 1 = +, 2 = ++ (이중 강화)
  bonusDamage?: number; // accumulated permanent scaling damage
  /** 반짝이 카드 — 성능은 같고 금박 테두리만 (2026-12-21, src/shiny.ts) */
  shiny?: boolean;
  /** 카드 인장 (2026-12-23, src/content/seals.ts) — 영구 효과 하나 */
  seal?: import('./content/seals').SealId;
  /** 이 런에서 낸 횟수 — 카드 숙련 (2026-12-24, src/content/mastery.ts) */
  plays?: number;
}

export type Statuses = Partial<Record<StatusKey, number>>;

export interface Combatant {
  hp: number;
  maxHp: number;
  block: number;
  statuses: Statuses;
}

export interface Player extends Combatant {
  energy: number;
  maxEnergy: number;
  gold: number;
  deck: CardInstance[];
  draw: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  exhaust: CardInstance[];
  relics: string[];
  potions: string[];
  keys: string[]; // 'will' | 'emotion' | 'body'
}

export type IntentKind =
  | 'attack'
  | 'attack_block'
  | 'attack_buff'
  | 'block'
  | 'buff'
  | 'debuff'
  | 'flee'
  | 'unknown';

export interface Intent {
  kind: IntentKind;
  damage?: number;
  hits?: number;
  block?: number;
  label?: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  hpRange: [number, number];
  isBoss?: boolean;
  decideIntent: (state: CombatState, self: Enemy, turn: number) => Intent;
  act: (state: CombatState, self: Enemy) => void;
  // Phase change triggered once when HP drops to ≤ 50%
  onHalfHp?: (state: CombatState, self: Enemy) => string; // returns short flavor text
  /** 쓰러질 때 한 번 (effects.ts maybeTriggerPhase) — 전장 물체의 폭발·샘 */
  onDeath?: (state: CombatState, self: Enemy) => void;
  /** 전장 물체 (content/field-objects.ts) — 적이 아니라 전장에 놓인 것. 남아 있어도 전투는 이긴다 */
  object?: boolean;
}

export interface Enemy extends Combatant {
  uid: string;
  defId: string;
  intent: Intent;
  turn: number;
  phaseTriggered?: boolean;
  /** 페이즈가 바뀔 때 한 말(onHalfHp가 돌려준 한국어) — 화면 말풍선이 쓴다 */
  phaseLine?: string;
  freezeImmuneTurns?: number;
  /** 죽지 않고 달아났다 (보물 고블린) — hp는 0이지만 처치가 아니다 */
  fled?: boolean;
  /** 엘리트 변종 접두어 — 전투 화면이 이름 위에 꼬리표로 붙인다 */
  affix?: import('./content/elite-affixes').EliteAffix;
  /** onDeath를 이미 불렀다 */
  deathFired?: boolean;
}

export interface CombatState {
  player: Player;
  enemies: Enemy[];
  turn: number;
  phase: 'start' | 'player' | 'enemy_telegraph' | 'enemy_act' | 'won' | 'lost';
  log: LogLine[];
  rng: () => number;
  flags: {
    firstAttackThisTurn?: boolean;
    /** 무한 던전 전투: 흡혈 회복에 상한이 붙는다 (rules.ts applyEndlessScaling) */
    endlessLifestealCap?: number;
    /** 무한 던전 독술 보상: 플레이어 카드가 거는 중독·화상에 더한다 */
    endlessDotBonus?: number;
    /** 거울 파편: 이번 전투에 이미 막았는지 */
    mirrorShardUsed?: boolean;
    /** 런 기록(run-chronicle.ts): 이번 전투에 낸 카드(defId별 횟수)·적별로 내 HP를 깎은 양 */
    plays?: Record<string, number>;
    hurtBy?: Record<string, number>;
    /** 지금 내는 카드 (effects.ts playCard) — 한방 기록에 카드 이름을 붙인다 */
    playingCard?: string;
    /** 이 전투에서 가장 큰 한 대 (내 공격, 방어도에 막히기 전) — run-chronicle.ts가 런·통계 기록으로 옮긴다 */
    bestHit?: { n: number; card?: string };
    /** 적을 쓰러뜨리고 남은 데미지 (적 uid → 양) — 화면이 "오버킬"로 띄우고 비운다 (ui/combat-fx.ts) */
    overkill?: Record<string, number>;
    /** 6주차 유물: 사슬 고리(이번 턴 공격 수)·불사조의 재(이번 전투에 썼나) */
    attacksThisTurn?: number;
    phoenixUsed?: boolean;
    /** 턴 중에 뽑은 카드는 손패 맨 왼쪽에 (beginPlayerTurn이 턴 시작 드로우 뒤에 켠다) */
    drawToFront?: boolean;
    /** 화약 고블린이 이번 전투에 터진 횟수 — 업적 '불발'이 본다 */
    goblinBlasts?: number;
    // Signature relic counters (per combat unless noted)
    attackCount?: number;             // 공격 카드 사용 수 (per-card: pen_nib, 검혼, 탄창)
    cardsPlayedThisTurn?: number;     // resets each turn (일심)
    lastPlayedType?: CardType;        // persists in combat
    resonanceUsedThisTurn?: boolean;  // 원소 공명 턴당 1회
    fighterProcThisTurn?: boolean;    // 일심 procced once this turn
    diceRoll?: number;                // 갬블러: 이번 턴 주사위 결과 (자연 1~3, 더하기 카드로 그 위)
    fixedDice?: number;               // 갬블러: 다음 턴 고정 주사위 값
    diceBonus?: number;               // 갬블러: 다음 턴 주사위에 더할 값 (여러 장이면 쌓인다)
    diceReroll?: boolean;             // 갬블러: 주사위 1이면 리롤
    diceMinimum?: number;             // 갬블러: 주사위 최솟값
    hemocoreUsedThisTurn?: boolean;   // 혈술의 핵: 턴당 1회 방어도+드로우
    /** 음유시인: 선율이 몇 음까지 왔나 (0=다음 도, 1=미, 2=솔). 턴이 넘어가도 이어진다 */
    melody?: number;
    /** 음유시인: 이번 전투에 완성한 화음 수 */
    chords?: number;
    /** 음유시인: 지금 내는 카드가 선율을 이었나·화음을 완성했나 (조건부 효과가 본다) */
    inMelody?: boolean;
    chordNow?: boolean;
    /** 조율 소리굽쇠: 이번 턴에 화음 에너지를 받았나 */
    tuningForkUsedThisTurn?: boolean;
    /** 화면 연출용: 이번 전투에 플레이어 방어도가 막아 낸 피해 누계 (ui/combat-fx.ts가 앞뒤 차이로 읽는다) */
    playerBlockAbsorbed?: number;
  };
}

export type NodeKind = 'combat' | 'elite' | 'rest' | 'reward' | 'shop' | 'boss' | 'start' | 'event';

export interface MapNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  next: string[];
  visited: boolean;
  /** 특수 칸 (2026-12-18): 강한 엘리트(더 세고 유물 하나 더) · 잠긴 상자(보물 칸, HP를 내고 열면 유물) */
  mod?: 'strong' | 'vault';
  /** 엘리트 변종 (2026-12-18, src/content/elite-affixes.ts) — 보통 엘리트에 붙는 접두어 */
  affix?: import('./content/elite-affixes').EliteAffix;
  /** onDeath를 이미 불렀다 */
  deathFired?: boolean;
}

export type Screen = 'title' | 'character_select' | 'map' | 'combat' | 'reward' | 'rest' | 'shop' | 'chapter_clear' | 'win' | 'lose' | 'event' | 'true_ending_choice' | 'true_win' | 'stats' | 'help' | 'codex' | 'achievements' | 'neow_blessing' | 'sync' | 'daily' | 'history' | 'endless_wave_clear' | 'endless_result' | 'leaderboard' | 'settings' | 'challenge' | 'tower' | 'account';

export type CharacterClass = 'swordmaster' | 'gunner' | 'fighter' | 'magician' | 'priest' | 'thief' | 'summoner' | 'engineer' | 'gambler' | 'blood_mage' | 'knight' | 'bard';

export interface RewardChoice {
  cards: string[]; // card def ids
  gold: number;
  relicId?: string;
}

export interface RunChronicle {
  /** 덱이 바뀐 층 — 얻은 카드·없앤 카드·강화한 카드(defId) */
  log: { ch: number; fl: number; add?: string[]; remove?: string[]; up?: string[] }[];
  /** 지난번에 본 덱 (uid → "defId:강화") — 다음에 비교한다 */
  snap: Record<string, string>;
  /** 런 전체에서 카드별로 낸 횟수 (defId) */
  plays: Record<string, number>;
  /** 런 전체에서 적별로 내 HP를 깎은 양 (적 defId) */
  hurt: Record<string, number>;
  /** 런에서 가장 큰 한 대 (2026-12-21) */
  best?: { n: number; card?: string };
}

export interface RunState {
  player: Player;
  map: MapNode[];
  currentNodeId: string | null;
  floor: number;
  seed: number;
  chapter: number;
  ascension: number;
  characterClass: CharacterClass;
  /** 두 번째 시작으로 떠난 런 (content/alt-starts.ts). 없으면 기본 시작 */
  start?: import('./content/alt-starts').StartId;
  combatEnemyDefIds?: string[];
  /** 런 기록 — 층마다 덱이 어떻게 바뀌었나, 가장 많이 낸 카드, 가장 아팠던 적 (src/run-chronicle.ts, 2026-12-18) */
  chronicle?: RunChronicle;
  /** 이어지는 이야기 (2026-12-18) — 이벤트에서 건 이야기와 건 자리. firedAt은 뒷이벤트가 나온 칸("챕터_노드")이라 그 칸을 다시 그려도 같은 이벤트다 */
  threads?: { id: string; ch: number; floor: number; firedAt?: string }[];
  /** 계절 이벤트가 나온 칸 "챕터:칸 id" (season.ts) — 런마다 한 번 */
  seasonGift?: { at: string; event: string };
  /** 챕터 기류 (run/currents.ts) — 이 챕터에 걸린 조건. ch가 지금 챕터와 같을 때만 건다 */
  current?: { ch: number; id: import('./run/currents').CurrentId };
  /** 동행 용병 (content/companions.ts) — left는 남은 전투 수 */
  companion?: { id: import('./content/companions').CompanionId; left: number };
  /** 2챕터 갈림길에서 고른 지역 (run/regions.ts) — 끝까지 남는다. 지금 지역인지는 activeRegion()으로 본다 */
  region?: import('./run/regions').RegionId;
  /** 챕터 도전 과제 (run/chapter-goals.ts) */
  goal?: import('./run/chapter-goals').ChapterGoal;
  /** 이 런에서 이룬 챕터 과제 수 — 결과 화면 */
  goalsDone?: number;
  reward?: RewardChoice;
  pendingNextScreen?: Screen;
  /** 이 런의 승리(챕터 3 보스 격파)를 통계에 이미 셌는가. 진엔딩 도전 중 다시 세지 않게. */
  winRecorded?: boolean;
  /** 일반 런에서 리워드 광고로 한 번 다시 일어섰다 (런당 한 번, combat-ui.ts). 무한·탑은 endless.revived가 따로 센다 */
  revived?: boolean;
  /** 이 런의 승리로 새로 연 등반 단계 (승리·진엔딩·진엔딩 도전 패배 화면에 보인다) */
  unlockedAscension?: number;
  // 데일리 챌린지 진행 중일 때 부여 (제약 ID + 날짜 + 적용된 modifier)
  endless?: {
    wave: number;
    score: number;
    lastHeal?: number;
    bonusStr?: number;
    bonusDex?: number;
    /** 독술: 카드로 거는 중독·화상 +N (2026-12-01) */
    bonusDot?: number;
    /** 판금: 전투 시작 시 금속화 +N (2026-12-01) */
    bonusPlating?: number;
    /** 들어올 때 직업별로 얹은 최대 HP (state.ts ENDLESS_ENTRY_HP, 탑은 TOWER_ENTRY_HP) */
    entryHp?: number;
    /** 시련의 탑 런이면 (src/tower.ts) — 단계와 덱. 마지막 층(15)을 깨면 끝난다. wave가 곧 층이다. */
    tower?: { level: number; deckId: string; cleared?: boolean; unlocked?: number; growth?: boolean; /** 갈림길에서 험한 길을 고른 층 (rules.ts chooseTowerPath) */ risky?: number[] };
    /** 리워드 광고로 한 번 더 버텼다 (런당 한 번, 리더보드 등록 안 됨) */
    revived?: boolean;
  };
  /** 이 런의 덱을 시련의 탑 칸에 저장했다 (같은 런을 두 번 저장하지 않게) */
  deckSavedId?: string;
  dailyConfig?: {
    date: string;
    constraintId: string;
    bonusMaxEnergy?: number;
    handDrawDelta?: number;
    disableUpgrade?: boolean;
    disableRemove?: boolean;
    enemyHpMult?: number;
    noShop?: boolean;
    costIncrease?: number;
    enemyStrBonus?: number;
    /** 12주차 제약: 모든 적이 이 상태로 / 매 전투 플레이어가 이 상태로 시작 */
    /** 시작 힘. 전투마다 상태가 비워져서(startCombat) 전투 시작 때 건다 */
    startStr?: number;
    enemyStartStatus?: { status: StatusKey; amount: number };
    combatStartStatus?: { status: StatusKey; amount: number };
  };
}

export interface RelicDef {
  id: string;
  name: string;
  description: string;
  rarity: 'starter' | 'common' | 'uncommon' | 'rare' | 'elite' | 'boss';
  forClass?: CharacterClass;
}
