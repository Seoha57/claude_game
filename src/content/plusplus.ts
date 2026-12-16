import type { CardDef, Effect } from '../types';

const PLUSPLUS_DAMAGE_BONUS = 3;
const PLUSPLUS_BLOCK_BONUS = 3;
const PLUSPLUS_HEAL_BONUS = 3;
const PLUSPLUS_STATUS_BONUS = 1;
const PLUSPLUS_DRAW_BONUS = 1;
const PLUSPLUS_ENERGY_BONUS = 1;
// 금속화는 설명이 "금속화 +N"(+1)인 카드와 "턴 종료 시 방어도 +N"인 카드가 섞여 있어 효과는 +1로 두고 설명 쪽을 +1로 맞춘다.
const BLOCK_LIKE_STATUSES = new Set<string>(['on_exhaust_block', 'drone_shield']);
const DAMAGE_LIKE_STATUSES = new Set<string>(['drone_basic', 'drone_heavy', 'drone_aoe']);

/**
 * ++ 강화. 숫자를 일괄로 올리고, 올릴 숫자가 없는 카드(비율·배수·비용만 있는 카드)는
 * 직업 파일의 ++ 표(override)로 정한다 — 안 그러면 ++가 +와 똑같다 (plusplus.test.ts가 본다).
 */
export function applyPlusPlus(def: CardDef, override?: Partial<CardDef>): CardDef {
  // 저주(사용 불가, cost -1)는 효과가 없어(턴 끝 약화 등은 저주 처리 쪽) 설명 숫자만 올라가 있었다
  if (def.cost < 0) return def;
  const name = def.name.endsWith('++') ? def.name : def.name.endsWith('+') ? def.name + '+' : def.name + '++';
  if (override) return { ...def, ...override, name };
  const effects = def.effects.map(bumpEffect);
  return { ...def, effects, name, description: bumpNumbersForPlusPlus(def.description) };
}

function bumpEffect(e: Effect): Effect {
    if (e.kind === 'damage' || e.kind === 'damage_all') {
      return { ...e, amount: e.amount + PLUSPLUS_DAMAGE_BONUS };
    }
    // 흡혈 데미지는 예전엔 안 올라 흡혈귀 5장이 ++에서 그대로였다 (2026-12-09)
    if (e.kind === 'lifesteal' || e.kind === 'lifesteal_all') {
      return { ...e, amount: e.amount + PLUSPLUS_DAMAGE_BONUS };
    }
    if (e.kind === 'damage_dice' || e.kind === 'damage_all_dice') {
      return { ...e, base: e.base + PLUSPLUS_DAMAGE_BONUS };
    }
    if (e.kind === 'block') {
      return { ...e, amount: e.amount + PLUSPLUS_BLOCK_BONUS };
    }
    if (e.kind === 'block_dice') {
      return { ...e, base: e.base + PLUSPLUS_BLOCK_BONUS };
    }
    if (e.kind === 'heal') {
      return { ...e, amount: e.amount + PLUSPLUS_HEAL_BONUS };
    }
    if (e.kind === 'heal_dice') {
      return { ...e, base: e.base + PLUSPLUS_HEAL_BONUS };
    }
    // 방패기사: 견고·방패 광휘는 %라 1을 더하면 설명(견고 +25)과 어긋난다. 반격 태세는 설명이 "N 데미지"라 데미지만큼.
    if (e.kind === 'apply_self' && (e.status === 'bulwark' || e.status === 'radiant_shield')) return e;
    if (e.kind === 'apply_self' && e.status === 'counter_stance') return { ...e, amount: e.amount + PLUSPLUS_DAMAGE_BONUS };
    // 설명이 "턴 종료 시 방어도 +N"·"드론 배치: … N 데미지"인 상태는 방어도·데미지만큼 올린다.
    // 예전엔 상태라서 +1만 올라 설명(+3)과 어긋났다 (2026-12-09). 금속화("턴 종료 시 방어도 +N")는 설명을 +1로 고쳤다.
    if (e.kind === 'apply_self' && BLOCK_LIKE_STATUSES.has(e.status)) return { ...e, amount: e.amount + PLUSPLUS_BLOCK_BONUS };
    if (e.kind === 'apply_self' && DAMAGE_LIKE_STATUSES.has(e.status)) return { ...e, amount: e.amount + PLUSPLUS_DAMAGE_BONUS };
    // 혈액 갑옷은 "잃은 HP의 N배"라 1만 올려도 배율이 50% 뛴다 — 설명도 안 올라가서 그대로 둔다.
    if (e.kind === 'apply_self' && e.status === 'blood_armor') return e;
    // 조건부 효과도 올린다. 설명은 "이번 턴 첫 카드면 +8 데미지"의 8까지 올려 적는데 효과는 그대로였다.
    if (e.kind === 'conditional') return { ...e, then: e.then.map(bumpEffect) };
    if (e.kind === 'apply_self' || e.kind === 'apply_enemy' || e.kind === 'apply_all') {
      if (e.amount <= 0) return e;
      return { ...e, amount: e.amount + PLUSPLUS_STATUS_BONUS };
    }
    if (e.kind === 'apply_enemy_dice' || e.kind === 'apply_self_dice') {
      return { ...e, base: e.base + PLUSPLUS_STATUS_BONUS };
    }
    if (e.kind === 'damage_per_card_this_turn' || e.kind === 'damage_per_attack') {
      return { ...e, amount: e.amount + PLUSPLUS_DAMAGE_BONUS };
    }
    if (e.kind === 'fire_all_drones') {
      return { ...e, times: (e.times ?? 1) + 1 };
    }
    // 갬블러 "다음 턴 🎲 +N" — 고정(→N)이던 때는 ++가 아무것도 못 올려 +와 같아지곤 했다.
    if (e.kind === 'add_dice') return { ...e, amount: e.amount + 1 };
    if (e.kind === 'draw') return { ...e, amount: e.amount + PLUSPLUS_DRAW_BONUS };
    if (e.kind === 'energy') return { ...e, amount: e.amount + PLUSPLUS_ENERGY_BONUS };
    return e;
}

function bumpNumbersForPlusPlus(desc: string): string {
  const damageRe = /(\d+)( (?:흡혈 )?데미지)/g;
  const healRe = /(\d+)( 회복)/g;
  const blockRe = /(?<!턴 종료 시 )(방어도 \+)(\d+)(?!N)/g; // "방어도 +2N"(혈술의 핵)은 배율이라 빼고
  const metallicizeRe = /(턴 종료 시 방어도 \+)(\d+)/g; // 금속화 — 상태라 +1
  const drawRe = /(\d+)(장 드로우)/g;
  const energyRe = /(에너지 \+)(\d+)/g;
  const diceDamageRe = /(\d+)( × 🎲 데미지)/g;
  const diceBlockRe = /(\d+)( × 🎲 방어도)/g;
  const diceHealRe = /(\d+)( × 🎲 회복)/g;
  const perCardRe = /(데미지 = )(\d+)( × 이번 턴)/g;
  const perAttackRe = /(데미지 = )(\d+)( × 이번 전투)/g;
  const firesRe = /(\d+)(회 발사)/g;
  const statusLabels = ['힘', '민첩', '취약', '약화', '재생', '중독', '화상', '빙결', '의식', '가시', '금속화', '연약'];
  // "이번 턴 첫 공격이면 +15." · "직전이 공격이면 +4 × 🎲." — 조건부 추가 데미지. 효과는 올라가는데 설명만 그대로였다.
  const condBonusRe = /(면 \+)(\d+)(?=\.| × 🎲)/g;
  let out = desc
    .replace(condBonusRe, (_m, p, n) => `${p}${parseInt(n, 10) + PLUSPLUS_DAMAGE_BONUS}`)
    .replace(perCardRe, (_m, p, n, t) => `${p}${parseInt(n, 10) + PLUSPLUS_DAMAGE_BONUS}${t}`)
    .replace(perAttackRe, (_m, p, n, t) => `${p}${parseInt(n, 10) + PLUSPLUS_DAMAGE_BONUS}${t}`)
    .replace(firesRe, (_m, n, t) => `${parseInt(n, 10) + 1}${t}`)
    .replace(diceDamageRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_DAMAGE_BONUS}${t}`)
    .replace(diceBlockRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_BLOCK_BONUS}${t}`)
    .replace(diceHealRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_HEAL_BONUS}${t}`)
    .replace(damageRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_DAMAGE_BONUS}${t}`)
    .replace(healRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_HEAL_BONUS}${t}`)
    .replace(blockRe, (_m, p, n) => `${p}${parseInt(n, 10) + PLUSPLUS_BLOCK_BONUS}`)
    .replace(metallicizeRe, (_m, p, n) => `${p}${parseInt(n, 10) + PLUSPLUS_STATUS_BONUS}`)
    .replace(drawRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_DRAW_BONUS}${t}`)
    .replace(energyRe, (_m, p, n) => `${p}${parseInt(n, 10) + PLUSPLUS_ENERGY_BONUS}`)
    .replace(/(다음 턴 🎲 \+)(\d+)/g, (_m, p, n) => `${p}${parseInt(n, 10) + 1}`);
  for (const label of statusLabels) {
    const diceRe = new RegExp(`(\\d+)( × 🎲 ${label})`, 'g');
    out = out.replace(diceRe, (_m, n, t) => `${parseInt(n, 10) + PLUSPLUS_STATUS_BONUS}${t}`);
    const implicitDiceRe = new RegExp(`(${label} \\+)(🎲)`, 'g');
    out = out.replace(implicitDiceRe, (_m, _p, _d) => `${1 + PLUSPLUS_STATUS_BONUS} × 🎲 ${label}`);
    const re = new RegExp(`(${label} \\+)(\\d+)`, 'g');
    out = out.replace(re, (_m, p, n) => `${p}${parseInt(n, 10) + PLUSPLUS_STATUS_BONUS}`);
  }
  return out;
}
