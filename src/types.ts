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
  | 'gears_jammed';   // 시계탑 파수꾼: 톱니가 걸렸다 — 이번 턴 종소리 데미지 절반, 힘 없음

export type EffectCondition =
  | { kind: 'nth_or_more'; n: number }           // 이번 턴 N번째 이상의 카드일 때 (cardsPlayedThisTurn >= n)
  | { kind: 'first_this_turn' }                  // 이번 턴 첫 카드 (cardsPlayedThisTurn === 1)
  | { kind: 'after_type'; type: CardType }       // 직전 카드 타입이 일치 (lastPlayedType === type, this card 제외)
  | { kind: 'block_at_least'; n: number };       // 지금 방어도가 N 이상 (방패기사)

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
  | { kind: 'fix_dice'; value: number }                     // 다음 턴 주사위 고정
  | { kind: 'set_dice_reroll' }                              // 주사위 1이면 리롤 (영구)
  | { kind: 'set_dice_minimum'; value: number }             // 주사위 최솟값 설정 (영구)
  | { kind: 'lifesteal'; amount: number; times?: number }   // 데미지 + 실제 HP 피해만큼 회복
  | { kind: 'lifesteal_all'; amount: number }                // 전체 적 흡혈
  // ── 방패기사: 지금 방어도를 데미지로 ──
  | { kind: 'damage_from_block'; percent: number; consume?: boolean } // 방어도의 N%만큼 공격. consume이면 방어도를 모두 잃는다
  | { kind: 'damage_all_from_block'; percent: number }                // 방어도의 N%만큼 모든 적 공격
  | { kind: 'block_multiply'; factor: number };                       // 방어도 × factor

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
}

export interface Enemy extends Combatant {
  uid: string;
  defId: string;
  intent: Intent;
  turn: number;
  phaseTriggered?: boolean;
  freezeImmuneTurns?: number;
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
    diceRoll?: number;                // 갬블러: 이번 턴 주사위 결과 (자연 1~3, 고정 시 5~6)
    fixedDice?: number;               // 갬블러: 다음 턴 고정 주사위 값
    diceReroll?: boolean;             // 갬블러: 주사위 1이면 리롤
    diceMinimum?: number;             // 갬블러: 주사위 최솟값
    hemocoreUsedThisTurn?: boolean;   // 혈술의 핵: 턴당 1회 방어도+드로우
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
}

export type Screen = 'title' | 'character_select' | 'map' | 'combat' | 'reward' | 'rest' | 'shop' | 'chapter_clear' | 'win' | 'lose' | 'event' | 'true_ending_choice' | 'true_win' | 'stats' | 'help' | 'codex' | 'achievements' | 'neow_blessing' | 'sync' | 'daily' | 'history' | 'endless_wave_clear' | 'endless_result' | 'leaderboard' | 'settings' | 'challenge' | 'tower' | 'account';

export type CharacterClass = 'swordmaster' | 'gunner' | 'fighter' | 'magician' | 'priest' | 'thief' | 'summoner' | 'engineer' | 'gambler' | 'blood_mage' | 'knight';

export interface RewardChoice {
  cards: string[]; // card def ids
  gold: number;
  relicId?: string;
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
  combatEnemyDefIds?: string[];
  reward?: RewardChoice;
  pendingNextScreen?: Screen;
  /** 이 런의 승리(챕터 3 보스 격파)를 통계에 이미 셌는가. 진엔딩 도전 중 다시 세지 않게. */
  winRecorded?: boolean;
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
    tower?: { level: number; deckId: string; cleared?: boolean; unlocked?: number; growth?: boolean };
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
