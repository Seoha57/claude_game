// 유물 아이콘 — 전투 유물 줄에서 20px, 상점 32px로 아주 작게 쓰인다.
// 2026-12-01에 78개 모두 다시 그렸다. 예전엔 68개만 있어서 최근 추가한 유물 10개는 전투 칩에 이름 글자만 나왔다.
// 20px에서 구별되게 장면이 아니라 굵은 물건 하나로, 실루엣과 주된 색을 서로 다르게 그렸다.
import { RELICS_A_ART } from './misc-art/relics-a';
import { RELICS_B_ART } from './misc-art/relics-b';

export const RELIC_SVG: Record<string, string> = { ...RELICS_A_ART, ...RELICS_B_ART };
