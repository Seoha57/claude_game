// 엘리트 변종 (2026-12-18) — 챕터 1~3의 보통 엘리트(강한 엘리트 말고)마다 접두어 하나가 붙는다.
// 같은 엘리트도 런마다 다른 싸움이 되게. 적을 새로 그리지 않고 상태(재생·금속화·의식·힘)와 HP로 만든다.
// 숫자는 tools/level-sim.ts 머리 주석 "엘리트 변종"에 잰 값이 있다.
import { t } from '../i18n';
import type { Enemy, StatusKey } from '../types';

export type EliteAffix = 'regen' | 'armored' | 'zealous' | 'giant' | 'savage';

export const ELITE_AFFIX_IDS: EliteAffix[] = ['regen', 'armored', 'zealous', 'giant', 'savage'];

/** 손잡이 — 챕터(1~3)별 값. 이긴 보상은 골드를 더 준다. */
export const ELITE_AFFIX_TUNING = {
  /** 가시(2·3·4)로 시작했다가 뺐다 — 여러 번 치는 직업이 크게 졌다(A5 33.9 → 21.6, 총잡이 12.8). 재생으로 바꿨다. */
  regen: [6, 8, 10],
  armored: [3, 5, 7],
  zealous: [1, 1, 2],
  giantHpMult: 1.25,
  savage: [1, 2, 3],
  gold: 30,
};

interface AffixDef {
  readonly name: string;
  /** 지도 설명·전투 꼬리표 설명 — 챕터 값을 넣어서 */
  desc(ch: number): string;
  status?: StatusKey;
}

const v = (arr: number[], ch: number) => arr[Math.max(0, Math.min(arr.length - 1, ch - 1))];

export const ELITE_AFFIXES: Record<EliteAffix, AffixDef> = {
  regen: {
    get name() { return t('되살아나는'); },
    desc: (ch) => t('재생 {n} — 턴마다 HP를 회복한다 (1씩 줄어든다)').split('{n}').join(String(v(ELITE_AFFIX_TUNING.regen, ch))),
    status: 'regen',
  },
  armored: {
    get name() { return t('철갑 두른'); },
    desc: (ch) => t('금속화 {n} — 턴마다 방어도 {n}').split('{n}').join(String(v(ELITE_AFFIX_TUNING.armored, ch))),
    status: 'metallicize',
  },
  zealous: {
    get name() { return t('광신하는'); },
    desc: (ch) => t('의식 {n} — 턴마다 힘 +{n}').split('{n}').join(String(v(ELITE_AFFIX_TUNING.zealous, ch))),
    status: 'ritual',
  },
  giant: {
    get name() { return t('거대한'); },
    desc: () => t('HP ×{n}').replace('{n}', String(ELITE_AFFIX_TUNING.giantHpMult)),
  },
  savage: {
    get name() { return t('흉포한'); },
    desc: (ch) => t('힘 +{n}').replace('{n}', String(v(ELITE_AFFIX_TUNING.savage, ch))),
    status: 'strength',
  },
};

/** 변종을 적 하나에 건다 — 전투를 시작한 직후 (rules.ts applyNodeMods) */
export function applyEliteAffix(e: Enemy, affix: EliteAffix, ch: number, applyStatus: (e: Enemy, s: StatusKey, n: number) => void): void {
  e.affix = affix;
  switch (affix) {
    case 'giant':
      e.maxHp = Math.round(e.maxHp * ELITE_AFFIX_TUNING.giantHpMult);
      e.hp = e.maxHp;
      break;
    case 'regen': applyStatus(e, 'regen', v(ELITE_AFFIX_TUNING.regen, ch)); break;
    case 'armored': applyStatus(e, 'metallicize', v(ELITE_AFFIX_TUNING.armored, ch)); break;
    case 'zealous': applyStatus(e, 'ritual', v(ELITE_AFFIX_TUNING.zealous, ch)); break;
    case 'savage': applyStatus(e, 'strength', v(ELITE_AFFIX_TUNING.savage, ch)); break;
  }
}
