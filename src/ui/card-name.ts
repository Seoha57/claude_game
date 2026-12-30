// 카드 이름 칸 (2026-12-31). 폭 380px 이하 폰의 카드는 92px이라 이름 칸이 47px뿐이고, 영어의 긴 한 단어
// (Flamethrower·Contemplation 등 스물몇 개)가 카드 테두리를 넘어갔다. 도감은 글자를 줄여 맞추지만(codex-ui.ts fitCardNames)
// 보상·상점·손패는 그대로였다. 긴 낱말에 끊어도 되는 자리(<wbr>)를 넣어, 자리가 모자랄 때만 "Flame-/thrower"로 줄을 바꾼다.
// 하이픈은 줄이 바뀌는 화면 폭에서만 CSS가 붙인다(style.css .name-cut) — 글자(textContent)는 원래 이름 그대로다.
// 부드러운 하이픈(U+00AD)은 쓰지 않는다: 글꼴에 따라 그 글자까지 그려져 "Retri- -"로 보였다.
import { el } from './dom';

/** 영어 낱말이 끊기는 자리. 여기 없는 낱말은 92px 카드에도 들어간다(476장을 재서 정함) */
export const BREAKS = [
  'Momen|tum', 'Indom|itable', 'Auto|cannon', 'Retri|bution', 'Flame|thrower', 'Suppres|sing', 'Bullet|proof',
  'Thun|derbolt', 'Punish|ment', 'Contem|plation', 'Martyr|dom', 'Commu|nion', 'Assas|sinate', 'Conver|sion',
  'Dimen|sional', 'Count|down', 'Synchro|nized', 'Hemor|rhage', 'Trans|fusion', 'Exsan|guinate', 'Hemo|philia',
  'Hemo|mancer', 'Immov|able', 'Impreg|nable', 'Judge|ment', 'Gate|breaker', 'Disso|nance',
];
const MAP = new Map(BREAKS.map((b) => [b.replace('|', ''), b.split('|') as [string, string]]));
/** 118px 카드(폭 381~600px)에서도 넘치는 낱말 */
const LONGEST = new Set(['Flamethrower', 'Contemplation']);

export function nameParts(name: string): (Node | string)[] {
  return name.split(/([A-Za-z]+|오버드라이브)/).filter(Boolean).flatMap((w): (Node | string)[] => {
    if (w === '오버드라이브') return ['오버', el('wbr'), '드라이브'];
    const cut = MAP.get(w);
    return cut ? [el('span', { class: LONGEST.has(w) ? 'name-cut longest' : 'name-cut' }, cut[0]), el('wbr'), cut[1]] : [w];
  });
}

export function cardName(name: string): HTMLElement {
  return el('div', { class: 'card-name' }, ...nameParts(name));
}
