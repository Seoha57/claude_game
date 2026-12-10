import type { Combatant, StatusKey, Statuses } from '../types';
import { t, getLang } from '../i18n';

export interface StatusInfo {
  key: StatusKey;
  name: string;
  description: string;
  // true = positive buff (UI hint)
  buff: boolean;
}

export const STATUS_INFO: Record<StatusKey, StatusInfo> = {
  strength: { key: 'strength', get name() { return t('힘'); }, get description() { return t('공격 데미지 +N'); }, buff: true },
  dexterity: {
    key: 'dexterity',
    get name() { return t('민첩'); },
    get description() { return t('획득 방어도 +N'); },
    buff: true,
  },
  vulnerable: {
    key: 'vulnerable',
    get name() { return t('취약'); },
    get description() { return t('받는 공격 데미지 50% 증가'); },
    buff: false,
  },
  weak: {
    key: 'weak',
    get name() { return t('약화'); },
    get description() { return t('주는 공격 데미지 25% 감소'); },
    buff: false,
  },
  poison: {
    key: 'poison',
    get name() { return t('중독'); },
    get description() { return t('턴 시작마다 N 데미지, 이후 1 감소'); },
    buff: false,
  },
  thorns: {
    key: 'thorns',
    get name() { return t('가시'); },
    get description() { return t('공격받으면 N 반사'); },
    buff: true,
  },
  regen: {
    key: 'regen',
    get name() { return t('재생'); },
    get description() { return t('턴 종료 시 N 회복, 이후 1 감소'); },
    buff: true,
  },
  frail: {
    key: 'frail',
    get name() { return t('쇠약'); },
    get description() { return t('획득 방어도 25% 감소'); },
    buff: false,
  },
  ritual: {
    key: 'ritual',
    get name() { return t('의식'); },
    get description() { return t('턴 종료 시 힘 +N'); },
    buff: true,
  },
  metallicize: {
    key: 'metallicize',
    get name() { return t('금속화'); },
    get description() { return t('턴 종료 시 방어도 +N'); },
    buff: true,
  },
  burn: {
    key: 'burn',
    get name() { return t('화상'); },
    get description() { return t('턴 종료 시 N 데미지. 이후 1 감소'); },
    buff: false,
  },
  freeze: {
    key: 'freeze',
    get name() { return t('빙결'); },
    get description() { return t('다음 N턴 행동 불가'); },
    buff: false,
  },
  on_exhaust_str: {
    key: 'on_exhaust_str',
    get name() { return t('소멸의 힘'); },
    get description() { return t('카드 소멸 시 힘 +N'); },
    buff: true,
  },
  on_exhaust_draw: {
    key: 'on_exhaust_draw',
    get name() { return t('소멸 드로우'); },
    get description() { return t('카드 소멸 시 N장 드로우'); },
    buff: true,
  },
  on_exhaust_block: {
    key: 'on_exhaust_block',
    get name() { return t('소멸 방어'); },
    get description() { return t('카드 소멸 시 방어도 +N'); },
    buff: true,
  },
  on_exhaust_energy: {
    key: 'on_exhaust_energy',
    get name() { return t('소멸 에너지'); },
    get description() { return t('카드 소멸 시 에너지 +N'); },
    buff: true,
  },
  drone_basic: {
    key: 'drone_basic',
    get name() { return t('경량 드론'); },
    get description() { return t('매턴 랜덤 적에게 N 데미지 (힘 적용)'); },
    buff: true,
  },
  drone_heavy: {
    key: 'drone_heavy',
    get name() { return t('중형 드론'); },
    get description() { return t('2턴마다 랜덤 적에게 N 데미지 (힘 적용)'); },
    buff: true,
  },
  drone_aoe: {
    key: 'drone_aoe',
    get name() { return t('공성 드론'); },
    get description() { return t('3턴마다 모든 적에게 N 데미지 (힘 적용)'); },
    buff: true,
  },
  drone_ice: {
    key: 'drone_ice',
    get name() { return t('냉각 드론'); },
    get description() { return t('2턴마다 랜덤 적에게 빙결 +N'); },
    buff: true,
  },
  drone_burn: {
    key: 'drone_burn',
    get name() { return t('화염 드론'); },
    get description() { return t('매턴 랜덤 적에게 화상 +N'); },
    buff: true,
  },
  drone_recon: {
    key: 'drone_recon',
    get name() { return t('정찰 드론'); },
    get description() { return t('매턴 N장 드로우'); },
    buff: true,
  },
  drone_shield: {
    key: 'drone_shield',
    get name() { return t('보호 드론'); },
    get description() { return t('2턴마다 방어도 +N'); },
    buff: true,
  },
  blood_armor: {
    key: 'blood_armor',
    get name() { return t('피의 방벽'); },
    get description() { return t('HP를 잃는 카드 사용 시 잃은 HP × N 방어도'); },
    buff: true,
  },
  blood_power: {
    key: 'blood_power',
    get name() { return t('피의 광기'); },
    get description() { return t('HP를 잃는 카드 사용 시 힘 +N'); },
    buff: true,
  },
  bulwark: {
    key: 'bulwark',
    get name() { return t('견고'); },
    get description() { return t('턴 시작 시 방어도의 N%가 남는다'); },
    buff: true,
  },
  radiant_shield: {
    key: 'radiant_shield',
    get name() { return t('방패 광휘'); },
    get description() { return t('턴 종료 시 방어도의 N%만큼 모든 적에게 데미지'); },
    buff: true,
  },
  counter_stance: {
    key: 'counter_stance',
    get name() { return t('반격 태세'); },
    get description() { return t('방어도를 얻는 카드를 낼 때마다 무작위 적에게 N 데미지'); },
    buff: true,
  },
  clock_gears: {
    key: 'clock_gears',
    get name() { return t('톱니바퀴'); },
    get description() { return t('이번 턴 카드를 N장 더 내면 톱니가 걸려 종소리가 약해진다'); },
    buff: true,
  },
  gears_jammed: {
    key: 'gears_jammed',
    get name() { return t('톱니 걸림'); },
    get description() { return t('이번 턴 종소리 데미지 절반, 힘을 얻지 못한다'); },
    buff: false,
  },
  // 음유시인 (2026-12-10)
  chord_damage: {
    key: 'chord_damage',
    get name() { return t('울림'); },
    get description() { return t('화음을 완성할 때마다 모든 적에게 N 데미지'); },
    buff: true,
  },
  chord_block: {
    key: 'chord_block',
    get name() { return t('화음 방벽'); },
    get description() { return t('화음을 완성할 때마다 방어도 +N'); },
    buff: true,
  },
  chord_draw: {
    key: 'chord_draw',
    get name() { return t('앙코르'); },
    get description() { return t('화음을 완성할 때마다 N장 드로우'); },
    buff: true,
  },
  chord_strength: {
    key: 'chord_strength',
    get name() { return t('교향곡'); },
    get description() { return t('화음을 완성할 때마다 힘 +N'); },
    buff: true,
  },
  rhythm: {
    key: 'rhythm',
    get name() { return t('박자 타기'); },
    get description() { return t('선율을 이을 때마다 방어도 +N'); },
    buff: true,
  },
  melody_strike: {
    key: 'melody_strike',
    get name() { return t('마에스트로'); },
    get description() { return t('선율을 이을 때마다 무작위 적에게 N 데미지'); },
    buff: true,
  },
  perfect_pitch: {
    key: 'perfect_pitch',
    get name() { return t('절대 음감'); },
    get description() { return t('음표 카드는 어떤 음이든 선율을 잇는다'); },
    buff: true,
  },
};

/** 견고는 아무리 쌓아도 이만큼만 남긴다. 100%면 방어도가 끝없이 쌓여 버티기만 하는 덱이 된다. */
export const BULWARK_MAX = 75;

export function applyStatus(c: Combatant, key: StatusKey, amount: number): void {
  const cur = c.statuses[key] ?? 0;
  const next = cur + amount;
  if (next <= 0) {
    delete c.statuses[key];
  } else {
    c.statuses[key] = next;
  }
}

export function getStatus(s: Statuses, key: StatusKey): number {
  return s[key] ?? 0;
}

// Damage modification by statuses on attacker/defender
export function modifiedAttackDamage(
  base: number,
  attacker: Combatant,
  defender: Combatant,
): number {
  let dmg = base + getStatus(attacker.statuses, 'strength');
  if (getStatus(attacker.statuses, 'weak') > 0) dmg = Math.floor(dmg * 0.75);
  if (getStatus(defender.statuses, 'vulnerable') > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function modifiedBlockGain(base: number, c: Combatant): number {
  let b = base + getStatus(c.statuses, 'dexterity');
  if (getStatus(c.statuses, 'frail') > 0) b = Math.floor(b * 0.75);
  return Math.max(0, b);
}

// Triangular sum: N + (N-1) + ... + 1 = N(N+1)/2
function triangularSum(n: number): number {
  return Math.floor((n * (n + 1)) / 2);
}

// 칩에 표시될 짧은 라벨 — 모바일에서도 한눈에 의미 파악 가능
// (이름은 호출쪽에서 붙임. 여기서는 값 + 부가정보만)
export function getStatusValueLabel(key: StatusKey, value: number): string {
  switch (key) {
    case 'regen':
      return `${value} (${t('총')} ${triangularSum(value)}HP)`;
    case 'poison':
    case 'burn':
      return `${value} (${t('총')} ${triangularSum(value)})`;
    case 'freeze':
    case 'vulnerable':
    case 'weak':
    case 'frail':
      // 영어는 "3Turn"으로 붙어 나왔다
      return getLang() === 'en' ? `${value} ${value === 1 ? 'turn' : 'turns'}` : `${value}턴`;
    case 'drone_basic':
    case 'drone_heavy':
    case 'drone_aoe':
    case 'drone_ice':
    case 'drone_burn':
    case 'drone_recon':
    case 'drone_shield':
      return String(value);
    case 'bulwark':
      return `${Math.min(value, BULWARK_MAX)}%`;
    case 'radiant_shield':
      return `${value}%`;
    default:
      // strength / dexterity / thorns / metallicize / ritual / on_exhaust_* 등
      return String(value);
  }
}

// 호버 시 표시되는 자세한 툴팁 — 값에 따라 동작 명확히 안내
export function getStatusTooltip(key: StatusKey, value: number): string {
  const info = STATUS_INFO[key];
  const name = info.name;
  switch (key) {
    case 'strength':
      return `${name}: ${t('공격 카드 데미지')} +${value} (${t('영구')})`;
    case 'dexterity':
      return `${name}: ${t('방어도 카드에')} +${value} (${t('영구')})`;
    case 'thorns':
      return `${name}: ${t('공격받을 때마다')} ${value} ${t('데미지 반사')} (${t('영구')})`;
    case 'metallicize':
      return `${name}: ${t('매 턴 종료 시 방어도')} +${value} (${t('영구')})`;
    case 'ritual':
      return `${name}: ${t('매 턴 종료 시 힘')} +${value} (${t('영구')})`;
    case 'regen':
      return `${name}: ${t('턴 종료 시')} ${value} ${t('HP 회복. 이후 1씩 감소.')}\n${t('총 회복 예상:')} ${triangularSum(value)} HP`;
    case 'poison':
      return `${name}: ${t('턴 시작 시')} ${value} ${t('데미지. 이후 1씩 감소.')}\n${t('총 데미지 예상:')} ${triangularSum(value)}`;
    case 'burn':
      return `${name}: ${t('턴 종료 시')} ${value} ${t('데미지 (방어도 무시). 이후 1씩 감소.')}\n${t('총 데미지 예상:')} ${triangularSum(value)}`;
    case 'vulnerable':
      return `${name}: ${t('받는 공격')} +50%. ${value}${t('턴 동안.')}`;
    case 'weak':
      return `${name}: ${t('주는 공격')} -25%. ${value}${t('턴 동안.')}`;
    case 'frail':
      return `${name}: ${t('획득 방어도')} -25%. ${value}${t('턴 동안.')}`;
    case 'freeze':
      return `${name}: ${t('다음')} ${value}${t('턴 동안 행동 불가.')}`;
    case 'on_exhaust_str':
      return `${name}: ${t('카드 소멸 시 힘')} +${value} (${t('영구')})`;
    case 'on_exhaust_draw':
      return `${name}: ${t('카드 소멸 시')} ${value}${t('장 드로우')}`;
    case 'on_exhaust_block':
      return `${name}: ${t('카드 소멸 시 방어도')} +${value}`;
    case 'on_exhaust_energy':
      return `${name}: ${t('카드 소멸 시 에너지')} +${value}`;
    case 'drone_basic':
      return `${name}: ${t('매턴 랜덤 적에게')} ${value}+${t('힘')} ${t('데미지')}`;
    case 'drone_heavy':
      return `${name}: ${t('2턴마다 랜덤 적에게')} ${value}+${t('힘')} ${t('데미지')}`;
    case 'drone_aoe':
      return `${name}: ${t('3턴마다 모든 적에게')} ${value}+${t('힘')} ${t('데미지')}`;
    case 'drone_ice':
      return `${name}: ${t('2턴마다 랜덤 적에게 빙결')} +${value}`;
    case 'drone_burn':
      return `${name}: ${t('매턴 랜덤 적에게 화상')} +${value}`;
    case 'drone_recon':
      return `${name}: ${t('매턴')} ${value}${t('장 드로우')}`;
    case 'drone_shield':
      return `${name}: ${t('2턴마다 방어도')} +${value}`;
    case 'blood_armor':
      return `${name}: ${t('HP를 잃는 카드 사용 시 잃은 HP')} ×${value} ${t('방어도')} (${t('영구')})`;
    case 'blood_power':
      return `${name}: ${t('HP를 잃는 카드 사용 시 힘')} +${value} (${t('영구')})`;
    case 'bulwark':
      return `${name}: ${info.description.replace('N', String(Math.min(value, BULWARK_MAX)))} (${t('최대')} ${BULWARK_MAX}%)`;
    case 'radiant_shield':
    case 'counter_stance':
    case 'chord_damage':
    case 'chord_block':
    case 'chord_draw':
    case 'chord_strength':
    case 'rhythm':
    case 'melody_strike':
      return `${name}: ${info.description.replace('N', String(value))} (${t('영구')})`;
    case 'perfect_pitch':
      return `${name}: ${info.description} (${t('영구')})`;
    default:
      return `${name}: ${info.description}`;
  }
}
