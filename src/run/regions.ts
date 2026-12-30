// 2챕터 갈림길 (2026-12-30) — 1챕터 보스를 잡고 나면 두 지역 중 하나를 고른다. 지역마다 적·엘리트·보스·이벤트·배경이 다르다.
// 예전에는 2챕터가 늘 같은 적 열둘·보스 다섯에서 뽑혔다. 어느 쪽 보스가 기다리는지 보고 덱에 맞는 길을 고르게 한다.
//
// 고른 지역은 RunState.region. 비어 있으면(출시 전·오늘의 도전·챌린지·예전 저장) 두 지역을 나누기 전 표(CH2_*)를 그대로 쓴다.
// 조우 표는 content/enemies.ts REGION_ENCOUNTERS, 지역 이벤트는 events.ts의 region 칸, 배경은 ui/art-backgrounds.ts.
// 시뮬 손잡이 REGION=off|foundry|archive (tools/level-sim.ts, 기본은 시드마다 번갈아).
import { t } from '../i18n';
import { isRegionReleased } from '../release';
import type { RunState } from '../types';

export type RegionId = 'foundry' | 'archive';
export const REGION_IDS: RegionId[] = ['foundry', 'archive'];

export interface RegionDef {
  id: RegionId;
  readonly name: string;
  /** 어떤 적이 나오나 한 줄 */
  readonly desc: string;
  /** 챕터 도입 문장 */
  readonly lore: string;
}

export const REGION_DEFS: Record<RegionId, RegionDef> = {
  foundry: {
    id: 'foundry',
    get name() { return t('녹슨 제련소'); },
    get desc() { return t('불과 쇠의 길. 화상을 입히고 방어도가 두꺼운 적이 많다.'); },
    get lore() { return t('꺼진 줄 알았던 용광로가 아직 숨을 쉰다. 쇳물 냄새 사이로 망치 소리가 다가온다.'); },
  },
  archive: {
    id: 'archive',
    get name() { return t('잠긴 기록고'); },
    get desc() { return t('먹물과 저주의 길. 약화와 상처로 손발을 묶는 적이 많다.'); },
    get lore() { return t('봉인이 풀린 서가 사이로 촛불이 하나씩 켜진다. 읽지 말았어야 할 책이 이쪽을 본다.'); },
  },
};

/** 다음 챕터로 갈 때 지역을 고르나 — 일반 런의 2챕터만 */
export function regionChoiceFor(run: RunState): boolean {
  return run.chapter === 1 && !run.dailyConfig && !run.endless && isRegionReleased();
}

/** 지금 있는 지역 (2챕터가 아니거나 안 골랐으면 null) */
export function activeRegion(run: Pick<RunState, 'chapter' | 'region'> | null | undefined): RegionId | null {
  return run?.chapter === 2 ? run.region ?? null : null;
}
