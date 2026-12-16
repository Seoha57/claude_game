// 밸런스 조정 알림 (2026-12-11) — 카드·유물 숫자를 바꾸면 말없이 바꾸지 않고, 다음에 제목 화면을 열 때
// "새 업데이트" 카드에 바뀌기 전 → 지금을 보여 준다. 지금 설명은 정의(cardDef·relicDef)에서 읽고,
// 바뀌기 전 설명만 여기 적는다(지나간 값이라 정의에 없다). 영어는 tDesc가 문장 조각 표로 옮긴다.
//
// 새 조정을 넣을 때: PATCH_NOTES 끝에 id(날짜)가 새로운 묶음을 더한다. 한 번 본 묶음은 다시 안 뜬다(dod_seen_patch).
import type { CharacterClass } from '../types';

export interface BalanceChange {
  /** class = 직업 시작 HP (id는 직업, beforeHp에 바뀌기 전 기본 최대 HP) */
  kind: 'card' | 'relic' | 'class';
  id: string;
  /** 카드면 그 직업 — 아직 안 나왔거나 이번에 처음 나온 직업의 카드는 알리지 않는다 */
  cls?: CharacterClass;
  /** 바뀌기 전 설명 (한국어 원문) */
  before: string;
  /** 카드 비용이 바뀌었으면 바뀌기 전 비용 (설명이 같아도 비용 차이가 보이게) */
  beforeCost?: number;
  /** 직업 시작 HP가 바뀌었으면 바뀌기 전 값 (등반 0 기준) */
  beforeHp?: number;
  /** up = 상향, down = 하향, change = 방식이 바뀜 */
  dir: 'up' | 'down' | 'change';
}

export interface PatchNote {
  id: string;
  balance: BalanceChange[];
}

export const PATCH_NOTES: PatchNote[] = [
  {
    // 희귀도 정리: 같은 희귀도끼리 격차, 아래 희귀도가 위보다 센 역전, 숫자만 다른 짝(A·A′)을 시뮬(A5, 12직업)로 재서 고쳤다.
    id: '2026-12-11',
    balance: [
      // 직업 시작 HP — 위 카드·유물 정리로 벌어진 직업 간 승률을 다시 맞췄다 (state.ts BASE_HP 주석)
      { kind: 'class', id: 'swordmaster', before: '', beforeHp: 71, dir: 'up' },
      { kind: 'class', id: 'fighter', before: '', beforeHp: 77, dir: 'down' },
      { kind: 'class', id: 'priest', before: '', beforeHp: 80, dir: 'up' },
      { kind: 'class', id: 'gunner', before: '', beforeHp: 67, dir: 'down' },
      { kind: 'class', id: 'magician', before: '', beforeHp: 64, dir: 'up' },
      { kind: 'class', id: 'engineer', before: '', beforeHp: 61, dir: 'up' },
      { kind: 'class', id: 'gambler', before: '', beforeHp: 64, dir: 'up' },
      { kind: 'class', id: 'thief', before: '', beforeHp: 72, dir: 'down' },
      { kind: 'class', id: 'summoner', before: '', beforeHp: 70, dir: 'down' },
      { kind: 'class', id: 'blood_mage', before: '', beforeHp: 76, dir: 'up' },
      { kind: 'class', id: 'knight', before: '', beforeHp: 60, dir: 'up' },
      { kind: 'class', id: 'bard', before: '', beforeHp: 76, dir: 'down' },
      // 보스 유물 — 같은 보스 유물끼리 가산 승률이 -0.4 ~ +22.7%p로 벌어져 있었다
      { kind: 'relic', id: 'iron_will', before: '전투 시작 시 힘 +4.', dir: 'change' },
      { kind: 'relic', id: 'titan_heart', before: '전투 시작 시 힘 +4. 최대 HP -15.', dir: 'change' },
      { kind: 'relic', id: 'void_crown', before: '매 턴 시작 시 카드 1장 추가로 드로우. 최대 HP -10.', dir: 'up' },
      { kind: 'relic', id: 'adrenaline_surge', before: '전투 시작 시 에너지 +1, 카드 1장 드로우.', dir: 'up' },
      { kind: 'relic', id: 'dragon_scale', before: '전투 시작 시 방어도 +20.', dir: 'up' },
      // 엘리트
      { kind: 'relic', id: 'incendiary_round', before: '전투 시작 시 모든 적에게 화상 +3.', dir: 'change' },
      { kind: 'relic', id: 'soul_crystal', before: '전투 시작 시 카드 1장 드로우, 방어도 +6.', dir: 'up' },
      { kind: 'relic', id: 'lethal_poison', before: '전투 시작 시 모든 적에게 중독 +5.', dir: 'up' },
      { kind: 'relic', id: 'blessed_water', before: '전투 시작 시 재생 +4, 금속화 +3.', dir: 'down' },
      // 레어
      { kind: 'relic', id: 'demon_seal', before: '매 턴 시작 시 힘 +1.', dir: 'down' },
      { kind: 'relic', id: 'eternal_hourglass', before: '매 턴 시작 시 카드 2장 추가로 드로우.', dir: 'change' },
      { kind: 'relic', id: 'thorn_mail', before: '전투 시작 시 가시 +4.', dir: 'change' },
      // 언커먼 — 격노의 깃발이 모든 보스 유물보다 셌다
      { kind: 'relic', id: 'fury_banner', before: '전투 시작 시 힘 +3.', dir: 'down' },
      { kind: 'relic', id: 'storm_banner', before: '매 턴 시작 시 방어도 +4.', dir: 'down' },
      { kind: 'relic', id: 'ember_stone', before: '전투 시작 시 모든 적에게 화상 +3.', dir: 'up' },
      { kind: 'relic', id: 'golden_chip', before: '전투 시작 시 방어도 +12.', dir: 'up' },
      { kind: 'relic', id: 'herb_pouch', before: '전투 종료 시 추가로 5 회복.', dir: 'change' },
      // 커먼
      { kind: 'relic', id: 'holy_charm', before: '전투 시작 시 카드 1장 추가로 드로우.', dir: 'up' },
      { kind: 'relic', id: 'kinetic_belt', before: '전투 시작 시 민첩 +2.', dir: 'change' },
      { kind: 'relic', id: 'sturdy_boots', before: '전투 시작 시 방어도 +8.', dir: 'change' },
      // 커먼 0코 "힘 +2"가 언커먼 1코 파워 "힘 +2"보다 좋았다
      { kind: 'card', cls: 'swordmaster', id: 'flex', before: '힘 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_booster', before: '힘 +2.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_ki_focus', before: '힘 +2.', dir: 'change' },
      { kind: 'card', cls: 'magician', id: 'm_disenchant', before: '힘 +2.', dir: 'down' },
      { kind: 'card', cls: 'engineer', id: 'n_overclock', before: '힘 +2.', dir: 'down' },
      { kind: 'card', cls: 'gambler', id: 'b_ante_up', before: '힘 +2.', dir: 'down' },
      // 0코스트 재생 +5(소멸 없음)가 직업 레어보다 셌다 (A5 +15~19%p)
      { kind: 'card', cls: 'swordmaster', id: 'rage', before: '재생 +5.', dir: 'down' },
      { kind: 'card', cls: 'fighter', id: 'f_mount', before: '재생 +5.', dir: 'down' },
      { kind: 'card', cls: 'engineer', id: 'n_auto_repair', before: '재생 +5.', dir: 'down' },
      { kind: 'card', cls: 'gambler', id: 'b_card_count', before: '2 × 🎲 재생.', dir: 'down' },
      // 1코스트에 빙결(적 행동 한 번 건너뛰기)을 거는 커먼 (+15~17%p)
      { kind: 'card', cls: 'gunner', id: 'g_armor', before: '5 데미지. 빙결 +1. 소멸.', beforeCost: 1, dir: 'down' },
      { kind: 'card', cls: 'magician', id: 'm_frost', before: '5 데미지. 빙결 +1. 소멸.', beforeCost: 1, dir: 'down' },
      { kind: 'card', cls: 'magician', id: 'm_frost_bolt', before: '6 데미지. 빙결 +1.', beforeCost: 1, dir: 'down' },
      // 같은 직업 안에서 숫자만 다르던 짝 — 위 희귀도 쪽을 다른 효과로
      { kind: 'card', cls: 'swordmaster', id: 'immolate', before: '모든 적에게 21 데미지.', dir: 'change' },
      { kind: 'card', cls: 'swordmaster', id: 'infinite_cut', before: '5 데미지 3회.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_g14', before: '8 데미지. 취약 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_airstrike', before: '모든 적에게 18 데미지.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_mech_drop', before: '26 데미지.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_golden_thunder', before: '32 데미지. 취약 +2.', beforeCost: 3, dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_flame_kick', before: '모든 적에게 21 데미지.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_smite', before: '7 데미지. 취약 +1.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_dragon_punch', before: '6 데미지 3회.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_punishment', before: '18 데미지. 약화 +2.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_doom_guardian', before: '방어도 +12. 가시 +3.', dir: 'change' },
    ],
  },
  {
    // 시뮬 봇이 HP를 잃는 카드를 HP가 바닥이어도 내던 것을 고치자, 그런 카드가 많은 격투가가 다른 직업보다
    // A0·A5 승률이 10%p쯤 높게 나왔다(예전엔 봇이 스스로 깎아 먹어 낮게 재졌다). state.ts ASC_HP_ADJ 위 주석.
    id: '2026-12-11-fighter',
    balance: [
      { kind: 'class', id: 'fighter', before: '', beforeHp: 76, dir: 'down' },
    ],
  },
  {
    // 다른 직업과 글자까지 같던 카드 정리 (2026-12-13) — 총잡이 쪽을 두고, 격투가는 연계(직전이 공격이면)·반격(가시)으로,
    // 성직자는 재생으로 바꿨다. 이름·비용·희귀도는 그대로. 시뮬 수치는 커밋 메시지.
    id: '2026-12-13-cards',
    balance: [
      { kind: 'card', cls: 'fighter', id: 'f_upper_kick', before: '8 데미지. 취약 +2.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_low_kick', before: '5 데미지를 두 번.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_aerial_stomp', before: '모든 적에게 8 데미지.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_dragon_kick', before: '모든 적에게 4 데미지. 취약 +1.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_nen_bullet', before: '4 데미지를 세 번.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_dodge', before: '방어도 +8. 1장 드로우.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_needle_throw', before: '5 데미지. 중독 +5.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_snap_shot', before: 'HP -3. 에너지 +2.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_hadouken', before: '힘 +2.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_double_open', before: '턴 종료 시 방어도 +3.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_my_rhythm', before: 'HP -5. 22 데미지.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_dragon_fury', before: '데미지 = 3 × 이번 전투 누적 공격 수.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_sky_fall', before: '턴 시작 시 힘 +2. 선천.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_holy_avalanche', before: '데미지 = 3 × 이번 전투 누적 공격 수.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_immortal', before: '턴 시작 시 힘 +2. 선천.', dir: 'change' },
    ],
  },
  {
    // 검사 카드와 글자까지 같던 총잡이 12장·격투가 5장 (12-13 정리 때 검사를 빼고 비교했다). 총잡이는 '이번 턴 N번째 카드면',
    // 격투가는 연계(직전이 공격이면)·가시로. 이름·비용·희귀도는 그대로.
    id: '2026-12-15-cards',
    balance: [
      { kind: 'card', cls: 'gunner', id: 'g_headshot', before: '8 데미지. 취약 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_western_fire', before: '모든 적에게 8 데미지.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_double_gunhawk', before: '5 데미지를 두 번.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_burst_fire', before: '9 데미지. 1장 드로우.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_cannonball', before: '14 데미지.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_reposit', before: '방어도 +8. 1장 드로우.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_ammo', before: '1장 드로우. 무작위 카드 1장 소멸.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_optical', before: 'HP -3. 에너지 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_reinforce', before: '힘 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_sparrow', before: '턴 종료 시 방어도 +3.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_weapon_calibration', before: '턴 시작 시 힘 +2. 선천.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_arms_dealer', before: 'HP -5. 22 데미지.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_focus', before: '방어도 +7. 무작위 카드 1장 소멸.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_lion_roar', before: '13 데미지. 취약 +1. 약화 +1.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_slide_grab', before: '방어도 +10.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_mount', before: '재생 +4. 소멸.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_steel_flesh', before: '금속화 +5. 선천.', dir: 'change' },
    ],
  },
  {
    // 같은 날 두 번째: 다른 직업 카드와 숫자만 다르던(같은 비용·같은 모양·숫자 차이 몇) 카드를 직업 특색으로.
    // 나온 직업은 아래 다섯, 안 나온 직업 열일곱 장은 알리지 않는다.
    id: '2026-12-15-cards-2',
    balance: [
      { kind: 'card', cls: 'fighter', id: 'f_combo_punch', before: '7 데미지. 직전이 공격이면 +6 데미지.', dir: 'change' },
      { kind: 'card', cls: 'fighter', id: 'f_saro_hwanyeol', before: '8 데미지. 사용할 때마다 영구 데미지 +2.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_blessed_blade', before: '8 데미지. 직전이 방어카드면 +6 데미지.', dir: 'change' },
      { kind: 'card', cls: 'priest', id: 'p_doom_guardian', before: '턴 종료 시 방어도 +3. 가시 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_overdrive', before: '데미지 = 3 × 이번 전투 누적 공격 수.', dir: 'change' },
    ],
  },
  {
    // 카드 한 장을 덱에 더 넣은 런과 안 넣은 런을 직업마다 1000판씩 짝지어 재서(A5), 넣으면 오히려 지는 카드는 올리고
    // 같은 희귀도보다 훨씬 센 카드(신성한 방패 +9.6%p)는 조건을 붙였다. 다른 직업 카드와 숫자만 다르던 카드는 직업 특색으로.
    // 낙뢰 강타는 "적 방어도를 무시한다... 정도의 강타"라는 농담 설명이 실제로 무시하는 줄 알게 해서 고쳤다.
    // 나온 직업(검사·성직자·총잡이)만 적는다. 시뮬 수치는 커밋 메시지.
    id: '2026-12-16-cards',
    balance: [
      // 챕터 1 보스 광폭한 도살자를 다른 보스만큼 세게 했더니 검사가 가장 크게 떨어졌다(A0 -3.0%p) — 시작 HP로 돌려줬다
      { kind: 'class', id: 'swordmaster', before: '', beforeHp: 76, dir: 'up' },
      { kind: 'card', cls: 'swordmaster', id: 'heavy_blade', before: '14 데미지.', dir: 'up' },
      { kind: 'card', cls: 'swordmaster', id: 'thousand_cuts', before: '데미지 = 2 × 이번 전투 누적 공격 수.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_falling_phoenix', before: '14 데미지.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_lucky_strike', before: '8 데미지. 카드 1장 드로우.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_gong_cham', before: '6 데미지 2회.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_grand_cross', before: '모든 적에게 11 데미지.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_holy_avalanche', before: '데미지 = 2 × 이번 전투 누적 공격 수. 재생 +3.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_wrath_of_god', before: '모든 적에게 24 데미지. 소멸.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_apocalypse', before: '32 데미지. 처치 시 영구 데미지 +4.', dir: 'up' },
      { kind: 'card', cls: 'priest', id: 'p_holy_shield', before: '방어도 +8. 가시 +2.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_kevlar', before: '방어도 +8. 가시 +3.', dir: 'change' },
      { kind: 'card', cls: 'gunner', id: 'g_satellite', before: '모든 적에게 18 데미지. 약화 +2.', dir: 'up' },
    ],
  },
  {
    // 같은 날 두 번째: 같은 희귀도 평균보다 7%p 넘게 센 카드를 깎았다(처음 보는 시드로 다시 재서 확인한 것만).
    // 이 카드들이 직업을 떠받치고 있어서(깎자 격투가 -5.0, 총잡이 -7.2%p) 줄어든 만큼 시작 HP로 돌려줬다 —
    // 한 장을 찾느냐 못 찾느냐로 런이 갈리지 않게. 나온 직업만 적는다. 시뮬 수치는 커밋 메시지.
    id: '2026-12-16-strong',
    balance: [
      { kind: 'class', id: 'swordmaster', before: '', beforeHp: 80, dir: 'up' },
      { kind: 'class', id: 'fighter', before: '', beforeHp: 69, dir: 'up' },
      { kind: 'class', id: 'priest', before: '', beforeHp: 83, dir: 'up' },
      { kind: 'class', id: 'gunner', before: '', beforeHp: 65, dir: 'up' },
      { kind: 'card', cls: 'swordmaster', id: 'rage', before: '재생 +4. 소멸.', dir: 'down' },
      { kind: 'card', cls: 'fighter', id: 'f_mount', before: '재생 +3. 직전이 공격이면 재생 +2. 소멸.', dir: 'down' },
      { kind: 'card', cls: 'priest', id: 'p_immortal', before: '턴 시작 시 힘 +1. 재생 +4. 선천.', dir: 'down' },
      { kind: 'card', cls: 'priest', id: 'p_punishment', before: '14 데미지. 약화 +2. 방어도 +6.', dir: 'down' },
      { kind: 'card', cls: 'priest', id: 'p_true_avenger', before: 'HP -8. 힘 +3. 민첩 +2.', dir: 'down' },
      { kind: 'card', cls: 'gunner', id: 'g_gods_hail', before: '6 데미지. 사용할 때마다 영구 데미지 +2.', dir: 'down' },
    ],
  },
  {
    // 같은 날 둘째 — 유물을 하나씩 재서(A5, 열두 직업 × 600판) 같은 등급보다 크게 센 것은 내리고 약한 것은 올렸다.
    // 공용 풀 평균은 그대로 두었다(유물 풀 평균이 곧 난이도). 아직 안 나온 6주차 유물·갬블러는 적지 않는다.
    id: '2026-12-16-relics',
    balance: [
      { kind: 'relic', id: 'frost_core', before: '매 턴 시작 시 무작위 적에게 약화 +1.', dir: 'down' },
      { kind: 'relic', id: 'iron_will', before: '전투 시작 시 힘 +1. 엘리트·보스 전투면 대신 힘 +4.', dir: 'down' },
      { kind: 'relic', id: 'herb_pouch', before: '전투 종료 시 추가로 3 회복, 최대 HP +1.', dir: 'down' },
      { kind: 'relic', id: 'metronome', before: '한 턴에 카드를 4장째 사용하면 에너지 +1.', dir: 'down' },
      { kind: 'relic', id: 'storm_banner', before: '매 턴 시작 시 방어도 +2.', dir: 'down' },
      { kind: 'relic', id: 'eternal_hourglass', before: '짝수 턴 시작 시 카드 2장 추가로 드로우, 에너지 +1.', dir: 'down' },
      { kind: 'relic', id: 'dragon_scale', before: '전투 시작 시 방어도 +20, 금속화 +2.', dir: 'up' },
      { kind: 'relic', id: 'adrenaline_surge', before: '전투 시작 시 에너지 +2, 카드 1장 드로우.', dir: 'up' },
      { kind: 'relic', id: 'holy_charm', before: '전투 시작 시 카드 2장 추가로 드로우.', dir: 'up' },
      { kind: 'relic', id: 'rich_seal', before: '전투 승리 시 골드 +8.', dir: 'up' },
      { kind: 'relic', id: 'meat_on_the_bone', before: '전투 종료 시 HP가 50% 이하면 12 회복.', dir: 'up' },
    ],
  },
];
