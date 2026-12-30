// 첫 화면에 필요 없는 무거운 그림을 한 묶음으로 — art-loader.ts가 동적 import로 따로 받는다.
// 2026-12-01: 그림을 다시 그리면서 앱 코드가 압축 약 270 → 378KB로 늘었고, 느린 4G 휴대폰에서
// 제목 화면이 뜨기까지 4초가 걸렸다. 그중 약 230KB가 제목 화면에 안 쓰는 그림이었다.
import { CARD_ART_NEUTRAL } from './card-art/neutral';
import { CARD_ART_GUNNER } from './card-art/gunner';
import { CARD_ART_FIGHTER } from './card-art/fighter';
import { CARD_ART_MAGICIAN } from './card-art/magician';
import { CARD_ART_PRIEST } from './card-art/priest';
import { CARD_ART_THIEF } from './card-art/thief';
import { CARD_ART_SUMMONER } from './card-art/summoner';
import { CARD_ART_ENGINEER } from './card-art/engineer';
import { CARD_ART_GAMBLER } from './card-art/gambler';
import { CARD_ART_BLOOD_MAGE } from './card-art/blood_mage';
import { CARD_ART_KNIGHT } from './card-art/knight';
import { CARD_ART_BARD } from './card-art/bard';
import { CARD_ART_SAMPLES } from './card-art/samples';
import { EVENT_ART_0 } from './event-art/part-0';
import { EVENT_ART_1 } from './event-art/part-1';
import { EVENT_ART_2 } from './event-art/part-2';
import { EVENT_ART_3 } from './event-art/part-3';
import { EVENT_ART_4 } from './event-art/part-4';
import { EVENT_ART_5 } from './event-art/part-5';
import { EVENT_ART_6 } from './event-art/part-6';
import { RELICS_A_ART } from './misc-art/relics-a';
import { RELICS_B_ART } from './misc-art/relics-b';
import { RELICS_C_ART } from './misc-art/relics-c';
import { ACHIEVEMENTS_ART } from './misc-art/achievements';
import { ENEMY_ART_DATA } from './enemy-art/data';
import { ENEMY_ART_DEEP } from './enemy-art/deep';

export const cards: Record<string, string> = { ...CARD_ART_NEUTRAL, ...CARD_ART_GUNNER, ...CARD_ART_FIGHTER, ...CARD_ART_MAGICIAN, ...CARD_ART_PRIEST, ...CARD_ART_THIEF, ...CARD_ART_SUMMONER, ...CARD_ART_ENGINEER, ...CARD_ART_GAMBLER, ...CARD_ART_BLOOD_MAGE, ...CARD_ART_KNIGHT, ...CARD_ART_BARD, ...CARD_ART_SAMPLES };
export const events: Record<string, string> = { ...EVENT_ART_0, ...EVENT_ART_1, ...EVENT_ART_2, ...EVENT_ART_3, ...EVENT_ART_4, ...EVENT_ART_5, ...EVENT_ART_6 };
export const relics: Record<string, string> = { ...RELICS_A_ART, ...RELICS_B_ART, ...RELICS_C_ART };
export const achievements: Record<string, string> = ACHIEVEMENTS_ART;
export const enemies: Record<string, string> = { ...ENEMY_ART_DATA, ...ENEMY_ART_DEEP };
