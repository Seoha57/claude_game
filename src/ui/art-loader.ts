// 무거운 그림(카드·적·이벤트·유물·업적)을 첫 화면 뒤에 따로 받아 각 목록을 채운다.
//
// 2026-12-01: 그림을 앱 코드에 같이 묶었더니 느린 4G 휴대폰에서 제목 화면이 4초 걸렸다. 제목 화면엔
// 이 그림이 하나도 필요 없어서 떼어 냈다. 목록(CARD_ART 등)은 처음엔 비어 있고, 쓰는 쪽은 그림이 없으면
// 대신할 글자·이모지를 쓴다. 다 받으면 onLoaded로 화면을 다시 그린다.
import { CARD_ART } from './art-cards';
import { EVENT_SVG } from './art-events';
import { RELIC_SVG } from './art-relics';
import { ACHIEVEMENT_SVG } from './art-achievements';
import { ENEMY_SVG } from './art-enemies';

let loading: Promise<void> | null = null;

/** 한 번만 받는다. 테스트는 이걸 기다린 뒤 그림을 본다(src/test-setup.ts). */
export function loadHeavyArt(): Promise<void> {
  return (loading ??= import('./art-heavy').then((m) => {
    Object.assign(CARD_ART, m.cards);
    Object.assign(EVENT_SVG, m.events);
    Object.assign(RELIC_SVG, m.relics);
    Object.assign(ACHIEVEMENT_SVG, m.achievements);
    Object.assign(ENEMY_SVG, m.enemies);
  }).catch((e) => {
    // 못 받았으면 다음에 다시 받을 수 있게 비운다. 실패한 약속을 붙들고 있으면 그 세션 내내 그림이 없다.
    loading = null;
    throw e;
  }));
}
