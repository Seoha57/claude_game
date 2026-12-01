import type { StatusKey } from '../types';
import { ic } from './art';
import { getLang } from '../i18n';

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
  '금속화': { cls: 'metallicize', color: '#c8d6e5', en: 'Metallicize' },
  '소멸': { cls: 'exhaust', color: '#a29bfe', en: 'Exhaust' },
  '선천': { cls: 'innate', color: '#ffeaa7', en: 'Innate' },
  '유지': { cls: 'retain', color: '#81ecec', en: 'Retain' },
  '영체': { cls: 'ethereal', color: '#dfe6e9', en: 'Ethereal' },
};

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
};
