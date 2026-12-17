import { t } from '../i18n';

export interface PotionDef {
  id: string;
  name: string;
  description: string;
  target: 'self' | 'enemy';
}

export const POTION_DEFS: Record<string, PotionDef> = {
  health_potion:   { id: 'health_potion',   get name() { return t('체력 물약'); },  get description() { return t('HP +20 회복'); },           target: 'self' },
  strength_potion: { id: 'strength_potion', get name() { return t('힘의 물약'); },  get description() { return t('이번 전투 힘 +5'); },        target: 'self' },
  block_potion:    { id: 'block_potion',    get name() { return t('방어 물약'); },  get description() { return t('방어도 +15'); },             target: 'self' },
  energy_potion:   { id: 'energy_potion',   get name() { return t('에너지 물약'); },get description() { return t('에너지 +2'); },              target: 'self' },
  poison_potion:   { id: 'poison_potion',   get name() { return t('독 물약'); },    get description() { return t('적에게 중독 +8'); },         target: 'enemy' },
  fire_potion:     { id: 'fire_potion',     get name() { return t('화염 물약'); },  get description() { return t('적에게 20 데미지'); },        target: 'enemy' },
  weak_potion:     { id: 'weak_potion',     get name() { return t('약화 물약'); },  get description() { return t('모든 적에게 약화 +3'); },     target: 'self' },
  vulnerable_potion:{id: 'vulnerable_potion',get name() { return t('취약 물약'); },  get description() { return t('모든 적에게 취약 +3'); },     target: 'self' },
  burn_potion:     { id: 'burn_potion',     get name() { return t('화상 물약'); },  get description() { return t('적에게 화상 +5'); },         target: 'enemy' },
  freeze_potion:   { id: 'freeze_potion',   get name() { return t('빙결 물약'); },  get description() { return t('적에게 빙결 +1, 약화 +2'); }, target: 'enemy' },
  // 2026-11-30 추가. 물약도 유물처럼 고르게 뽑혀서, 약한 물약은 강한 물약(빙결·힘)을
  // 덜 나오게 한다 — 처음 넣었을 때 물약만으로 A0 53.2 → 50.5%.
  // 물약 값 = 그 물약만 나오게 했을 때의 A0 승률 (600판×10직업, 시드 9000000).
  // 기존 10종 평균 52.1 (중앙 49.4; 빙결 68.2, 힘 60.6, 체력 54.6이 끌어올린다).
  //   지혜 43.5 → 48.1 (에너지 +1 추가)   민첩 46.9 → 49.1 (+3 → +5)
  //   가시 46.4 → 52.0 (+5 → 가시 6·방어도 8)   정화 45.0 → 50.2 (HP 10 회복 추가)
  //   폭발 44.9 → 47.2 (12 → 18)   재생 53.0 (그대로)
  // 시뮬 봇은 정화를 디버프가 있을 때만 마신다 (simulator.ts).
  draw_potion:     { id: 'draw_potion',     get name() { return t('지혜의 물약'); }, get description() { return t('에너지 +1, 카드 3장 드로우'); }, target: 'self' },
  dex_potion:      { id: 'dex_potion',      get name() { return t('민첩의 물약'); }, get description() { return t('이번 전투 민첩 +5'); },      target: 'self' },
  regen_potion:    { id: 'regen_potion',    get name() { return t('재생 물약'); },  get description() { return t('재생 +6'); },                target: 'self' },
  thorns_potion:   { id: 'thorns_potion',   get name() { return t('가시 물약'); },  get description() { return t('가시 +6, 방어도 +8'); },     target: 'self' },
  cleanse_potion:  { id: 'cleanse_potion',  get name() { return t('정화 물약'); },  get description() { return t('약화·취약·쇠약·중독·화상 제거, HP 10 회복'); }, target: 'self' },
  explosive_potion:{ id: 'explosive_potion',get name() { return t('폭발 물약'); },  get description() { return t('모든 적에게 18 데미지'); },   target: 'self' },
  // 2026-12-18 추가 열 종 — 카드 476·유물 90에 비해 물약만 16종이라 런마다 같은 물약을 봤다. 기존 물약과 겹치지 않는
  // 효과로(금속화·흡혈·최대 HP·손패 다루기·적 방어도 깨기·전체 중독/화상). 숫자는 tools/level-sim.ts 머리 주석 "물약 26종".
  iron_potion:     { id: 'iron_potion',     get name() { return t('철갑 물약'); },  get description() { return t('금속화 +5'); },              target: 'self' },
  vampire_potion:  { id: 'vampire_potion',  get name() { return t('흡혈 물약'); },  get description() { return t('적에게 16 데미지, 준 피해만큼 회복'); }, target: 'enemy' },
  fury_potion:     { id: 'fury_potion',     get name() { return t('광폭 물약'); },  get description() { return t('HP 6 잃고 이번 전투 힘 +3, 에너지 +1'); }, target: 'self' },
  giant_potion:    { id: 'giant_potion',    get name() { return t('거인의 물약'); }, get description() { return t('최대 HP +3 (영구), HP 3 회복'); }, target: 'self' },
  toxic_mist:      { id: 'toxic_mist',      get name() { return t('맹독 안개'); },  get description() { return t('모든 적에게 중독 +8'); },     target: 'self' },
  ember_mist:      { id: 'ember_mist',      get name() { return t('불씨 안개'); },  get description() { return t('모든 적에게 화상 +6'); },     target: 'self' },
  stoneskin_potion:{ id: 'stoneskin_potion',get name() { return t('돌가죽 물약'); }, get description() { return t('방어도 +8, 이번 전투 민첩 +2'); }, target: 'self' },
  shatter_potion:  { id: 'shatter_potion',  get name() { return t('파쇄 물약'); },  get description() { return t('적의 방어도를 모두 없애고 취약 +3, 약화 +1'); }, target: 'enemy' },
  clarity_potion:  { id: 'clarity_potion',  get name() { return t('집중 물약'); },  get description() { return t('손패를 모두 버리고 그 수 +1장 드로우, 에너지 +1'); }, target: 'self' },
  echo_potion:     { id: 'echo_potion',     get name() { return t('메아리 물약'); }, get description() { return t('손패에서 비용이 가장 높은 카드 1장을 복사해 손패에 (이번 전투만), 에너지 +1'); }, target: 'self' },
};

export const POTION_LIST = Object.values(POTION_DEFS);
