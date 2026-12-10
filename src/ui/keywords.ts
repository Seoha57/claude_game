import type { StatusKey } from '../types';
import { ic } from './art';
import { t, getLang } from '../i18n';
import { STATUS_INFO, BULWARK_MAX } from '../combat/statuses';
import { isTouchOnly } from './dom';

interface KeywordDef {
  cls: string;
  color: string;
  /** 영어 설명에 나오는 이름. 카드·유물 설명 번역(i18n-desc.ts)과 같은 낱말이어야 색이 붙는다. */
  en: string;
}

const KEYWORD_DEFS: Record<string, KeywordDef> = {
  '취약': { cls: 'vulnerable', color: '#ff6b6b', en: 'Vulnerable' },
  '약화': { cls: 'weak', color: '#ffa502', en: 'Weak' },
  '중독': { cls: 'poison', color: '#2ed573', en: 'Poison' },
  '화상': { cls: 'burn', color: '#ff6348', en: 'Burn' },
  '빙결': { cls: 'freeze', color: '#70a1ff', en: 'Freeze' },
  '쇠약': { cls: 'frail', color: '#a29bfe', en: 'Frail' },
  '힘': { cls: 'strength', color: '#ff4757', en: 'Strength' },
  '민첩': { cls: 'dexterity', color: '#54a0ff', en: 'Dexterity' },
  '재생': { cls: 'regen', color: '#7bed9f', en: 'Regen' },
  '가시': { cls: 'thorns', color: '#ff9f43', en: 'Thorns' },
  '의식': { cls: 'ritual', color: '#feca57', en: 'Ritual' },
  '금속화': { cls: 'metallicize', color: '#c8d6e5', en: 'Plating' },
  '소멸': { cls: 'exhaust', color: '#a29bfe', en: 'Exhaust' },
  '선천': { cls: 'innate', color: '#ffeaa7', en: 'Innate' },
  '유지': { cls: 'retain', color: '#81ecec', en: 'Retain' },
  '영체': { cls: 'ethereal', color: '#dfe6e9', en: 'Ethereal' },
  '견고': { cls: 'bulwark', color: '#f5d76e', en: 'Bulwark' },
  '선율': { cls: 'melody', color: '#ffd27a', en: 'Melody' },
  '화음': { cls: 'chord', color: '#f8a5ff', en: 'Chord' },
};

// 색 낱말의 뜻 (2026-12-08). 색만 칠해 두고 뜻을 볼 곳이 없었다 — 웹은 낱말에 마우스를 올리면,
// 휴대폰·앱은 카드를 길게 누른 설명 창의 "용어" 칸에서 본다(touch-tooltip.ts).
// 취약·약화·쇠약의 %는 상태 정의(statuses.ts) 설명을 그대로 쓴다 — 따로 적으면 어긋난다.
const decays = () => t('턴마다 1씩 줄어든다.');
const KEYWORD_MEANING: Record<string, () => string> = {
  vulnerable: () => `${STATUS_INFO.vulnerable.description}. ${decays()}`,
  weak: () => `${STATUS_INFO.weak.description}. ${decays()}`,
  frail: () => `${STATUS_INFO.frail.description}. ${decays()}`,
  poison: () => t('턴이 시작될 때 수치만큼 데미지를 받는다(방어도 무시). 그 뒤 1씩 줄어든다.'),
  burn: () => t('턴이 끝날 때 수치만큼 데미지를 받는다(방어도 무시). 그 뒤 1씩 줄어든다.'),
  freeze: () => t('수치만큼의 턴 동안 행동하지 못한다. 보스는 한 턴만 얼고, 풀리면 두 턴 동안 얼지 않는다.'),
  strength: () => t('공격 데미지가 수치만큼 늘어난다. 전투가 끝날 때까지.'),
  dexterity: () => t('방어도를 얻을 때 수치만큼 더 얻는다. 전투가 끝날 때까지.'),
  regen: () => t('턴이 끝날 때 수치만큼 회복한다. 그 뒤 1씩 줄어든다.'),
  thorns: () => t('공격받을 때마다 공격한 쪽에 수치만큼 데미지를 돌려준다.'),
  ritual: () => t('턴이 끝날 때마다 힘을 수치만큼 얻는다.'),
  metallicize: () => t('턴이 끝날 때마다 방어도를 수치만큼 얻는다.'),
  exhaust: () => t('쓰고 나면 이번 전투에서 사라진다.'),
  innate: () => t('전투 첫 손패에 항상 들어온다.'),
  retain: () => t('턴을 끝내도 버려지지 않고 손패에 남는다.'),
  ethereal: () => t('턴이 끝날 때 손패에 있으면 소멸한다.'),
  bulwark: () => `${t('턴이 시작될 때 방어도가 0이 되지 않고 수치(%)만큼 남는다.')} (${t('최대')} ${BULWARK_MAX}%)`,
  melody: () => t('음표 카드를 도→미→솔 순서로 내면 선율이 한 음씩 이어진다. 순서가 아닌 음은 선율을 끊지 않고, 턴이 넘어가도 이어진다.'),
  chord: () => t('선율을 솔까지 이으면 화음이 완성되고, 선율은 다시 도부터 시작한다.'),
};

/** 전투에 붙는 상태 가운데 뜻을 적어 둔 것 — 도움말 목록·처음 본 상태 안내(status-intro.ts) 순서 */
export const STATUS_GLOSSARY: readonly StatusKey[] = [
  'vulnerable', 'weak', 'frail', 'poison', 'burn', 'freeze',
  'strength', 'dexterity', 'regen', 'thorns', 'metallicize', 'ritual', 'bulwark',
];

export function statusMeaning(key: string): string | undefined {
  return KEYWORD_MEANING[key]?.();
}

/** 이 설명에 나오는 색 낱말과 뜻 — 나온 순서대로, 한 번씩. 길게 누른 카드 설명 창의 "용어" 칸. */
export function keywordsIn(text: string): { name: string; cls: string; meaning: string }[] {
  const pattern = PATTERNS[getLang()];
  pattern.lastIndex = 0;
  const seen = new Set<string>();
  const out: { name: string; cls: string; meaning: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    const def = byName[m[1]];
    const meaning = KEYWORD_MEANING[def.cls]?.();
    if (!meaning || seen.has(def.cls)) continue;
    seen.add(def.cls);
    out.push({ name: getLang() === 'en' ? def.en : Object.keys(KEYWORD_DEFS).find((k) => KEYWORD_DEFS[k] === def)!, cls: def.cls, meaning });
  }
  return out;
}

// 2026-12-01: 한국어 낱말만 찾아서 영어 설명의 "Vulnerable", "Weak"에는 색이 하나도 안 붙었다.
// 언어마다 찾는 낱말이 달라서 언어별로 만든다. 영어는 낱말 경계(\b)로 찾는다 —
// "Burning"의 Burn, "Exhausted"의 Exhaust는 키워드가 아니다.
const byName: Record<string, KeywordDef> = {};
for (const [ko, def] of Object.entries(KEYWORD_DEFS)) { byName[ko] = def; byName[def.en] = def; }
const longestFirst = (a: string, b: string) => b.length - a.length;
const PATTERNS = {
  ko: new RegExp(`(${Object.keys(KEYWORD_DEFS).sort(longestFirst).join('|')})(\\s*[+\\-]\\d+)?`, 'g'),
  en: new RegExp(`\\b(${Object.values(KEYWORD_DEFS).map((d) => d.en).sort(longestFirst).join('|')})\\b(\\s*[+\\-]\\d+)?`, 'g'),
};

export function kwDesc(text: string): HTMLElement {
  const span = document.createElement('span');
  let lastIndex = 0;
  const pattern = PATTERNS[getLang()];
  pattern.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      span.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const keyword = match[1];
    const suffix = match[2] || '';
    const def = byName[keyword];
    const kwSpan = document.createElement('span');
    kwSpan.className = `kw kw-${def.cls}`;
    kwSpan.textContent = keyword + suffix;
    // 마우스가 있으면 낱말에 올렸을 때 뜻을 띄운다. 터치는 손패 탭(카드 고르기)과 겹쳐서 길게 누르기 창으로 본다.
    const meaning = KEYWORD_MEANING[def.cls]?.();
    if (meaning && !isTouchOnly()) kwSpan.setAttribute('data-tooltip', `${keyword}: ${meaning}`);
    span.appendChild(kwSpan);
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    span.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
  return span;
}

export const STATUS_ICON: Record<StatusKey, string> = {
  strength: ic('sword'),
  dexterity: ic('shield'),
  vulnerable: ic('heart_broken'),
  weak: '⬇',
  poison: ic('poison'),
  thorns: ic('star'),
  regen: ic('heart'),
  frail: ic('skull'),
  ritual: ic('fire'),
  metallicize: ic('shield'),
  burn: ic('fire'),
  freeze: ic('sparkle'),
  on_exhaust_str: ic('skull'),
  on_exhaust_draw: ic('card'),
  on_exhaust_block: ic('shield'),
  on_exhaust_energy: ic('lightning'),
  drone_basic: ic('gear'),
  drone_heavy: ic('gear'),
  drone_aoe: ic('gear'),
  drone_ice: ic('sparkle'),
  drone_burn: ic('fire'),
  drone_recon: ic('card'),
  drone_shield: ic('shield'),
  blood_armor: ic('shield'),
  blood_power: ic('sword'),
  bulwark: ic('mountain'),
  radiant_shield: ic('sparkle'),
  counter_stance: ic('sword'),
  clock_gears: ic('gear'),
  gears_jammed: ic('gear'),
  chord_damage: '♫',
  chord_block: ic('shield'),
  chord_draw: ic('card'),
  chord_strength: ic('sword'),
  rhythm: '♩',
  melody_strike: '♪',
  perfect_pitch: '𝄞',
};
