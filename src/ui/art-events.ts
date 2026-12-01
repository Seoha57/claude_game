// 이벤트 그림 — 이벤트 화면 위쪽에 72px로 크게 나온다.
//
// 2026-12-01에 다시 그렸다. 예전엔 52개 중 36개만 그림이 있고 나머지 16개는 이모지(🔫 🥊 📚 …)가
// 나와서 기종마다 모양이 다르고 게임 그림체와 안 맞았다. 그림이 있던 것도 두루마리·금화처럼
// 단순했다. 52종 모두 캐릭터·지도와 같은 그림체로, 장면 하나가 한눈에 읽히게 다시 그렸다.
// 양이 많아 네 묶음(event-art/part-0~3)으로 나눠 그렸고 묶음마다 자기 보조 함수를 쓴다.
// 움직이는 작은 부분은 F()로 — 이벤트 화면(.event-emoji)에서 style.css가 넘긴다.
import { EVENT_ART_0 } from './event-art/part-0';
import { EVENT_ART_1 } from './event-art/part-1';
import { EVENT_ART_2 } from './event-art/part-2';
import { EVENT_ART_3 } from './event-art/part-3';

export const EVENT_SVG: Record<string, string> = { ...EVENT_ART_0, ...EVENT_ART_1, ...EVENT_ART_2, ...EVENT_ART_3 };
