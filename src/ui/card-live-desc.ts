// 손패 카드 설명 속 피해·방어도 숫자를 지금 상태로 바꿔 그린다 (2026-12-21).
// 힘 +3이면 "6 데미지"가 "9 데미지"(초록), 약화면 빨강. 방어도는 민첩·쇠약.
// 예전엔 설명 아래 "↦ 9" 한 줄만 따로 떠서 설명 숫자와 달라 보였고, 방어도는 아무 표시가 없었다.
//
// 적 쪽(취약)은 넣지 않는다 — 어느 적을 칠지 모르는 숫자라서. 취약까지 친 합계는 아래 "↦"와 적 위 미리보기가 본다.
// 숫자를 고르는 법: 카드 효과에 실제로 있는 피해·방어도 값만 바꾼다. 설명에서 "N 데미지"·"방어도 +N" 모양의 숫자 중
// 그 값과 같은 것. 파워의 "~할 때마다 N 데미지"처럼 효과 값이 아닌 숫자, "+N 데미지"(보너스 — 힘이 두 번 붙는다)·
// 주사위(N × 🎲)는 건드리지 않는다.
import { kwDesc } from './keywords';
import { getLang } from '../i18n';
import { modifyAttackAmount } from '../combat/effects';
import { modifiedAttackDamage, modifiedBlockGain } from '../combat/statuses';
import type { CardDef, CombatState, Combatant } from '../types';

const UP = '\uE000';
const DOWN = '\uE001';
const SAME = '\uE002';
const END = '\uE003';

type Eff = CardDef['effects'][number];

function collect(effects: readonly Eff[], dmg: Set<number>, block: Set<number>): void {
  for (const e of effects) {
    if (e.kind === 'damage' || e.kind === 'damage_all' || e.kind === 'lifesteal' || e.kind === 'lifesteal_all') dmg.add(e.amount);
    else if (e.kind === 'block') block.add(e.amount);
    else if (e.kind === 'conditional') collect(e.then, dmg, block);
  }
}

const RE = {
  ko: {
    dmg: /(?<![+\d])(\d+)(?= (?:흡혈 )?데미지)/g,
    block: /(?<=방어도 \+)(\d+)/g,
  },
  en: {
    dmg: /(?<=\b[Dd]eal )(\d+)(?= damage)/g,
    block: /(?<=\b[Gg]ain )(\d+)(?= (?:more )?Block)/g,
  },
};

export interface LiveDesc {
  node: HTMLElement;
  /** 설명에 나온 피해 숫자(바꾼 뒤) — 한 번 치는 카드면 "↦"와 같은 값이라 그 줄을 숨길 때 쓴다 */
  dmg: number[];
}

export function liveDesc(def: CardDef, state: CombatState): LiveDesc {
  const dmgBase = new Set<number>();
  const blockBase = new Set<number>();
  collect(def.effects, dmgBase, blockBase);
  const player = state.player;
  // 카드를 내면 공격 수가 먼저 +1 된다 (combat-ui computeCardDamageVsEnemy와 같다)
  const ac = (state.flags.attackCount ?? 0) + (def.type === 'attack' ? 1 : 0);
  const noOne = { statuses: {} } as Combatant;
  const dmgOf = (n: number) => modifiedAttackDamage(modifyAttackAmount(state, n, ac), player, noOne);
  const blockOf = (n: number) => modifiedBlockGain(n, player);
  const shown: number[] = [];
  const mark = (base: number, now: number) => `${now > base ? UP : now < base ? DOWN : SAME}${now}${END}`;
  const re = RE[getLang() === 'en' ? 'en' : 'ko'];
  let text = def.description;
  if (dmgBase.size) {
    text = text.replace(re.dmg, (m) => {
      const n = Number(m);
      if (!dmgBase.has(n)) return m;
      const now = dmgOf(n);
      shown.push(now);
      return mark(n, now);
    });
  }
  if (blockBase.size) {
    text = text.replace(re.block, (m) => {
      const n = Number(m);
      return blockBase.has(n) ? mark(n, blockOf(n)) : m;
    });
  }
  const node = kwDesc(text);
  paintMarks(node);
  return { node, dmg: shown };
}

const MARK_RE = /([\uE000\uE001\uE002])(\d+)\uE003/g;

function paintMarks(root: HTMLElement): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const tn of nodes) {
    const s = tn.data;
    MARK_RE.lastIndex = 0;
    if (!MARK_RE.test(s)) continue;
    MARK_RE.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = MARK_RE.exec(s)) !== null) {
      if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
      const span = document.createElement('span');
      span.className = m[1] === UP ? 'live-num up' : m[1] === DOWN ? 'live-num down' : 'live-num';
      span.textContent = m[2];
      frag.appendChild(span);
      last = MARK_RE.lastIndex;
    }
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    tn.replaceWith(frag);
  }
}
