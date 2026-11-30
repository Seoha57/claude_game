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
};

export const POTION_LIST = Object.values(POTION_DEFS);
