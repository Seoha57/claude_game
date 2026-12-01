// 카드 그림 — 카드 이름 아래 그림 칸(.card-art)에 들어간다. 100×50 가로 장면.
//
// 2026-12-01. 카드에는 비용·이름·설명·종류 글자만 있고 그림이 없었다. 화면에서 가장 많이 보는 게
// 카드라 그림 칸을 넣는다. 설명이 길면 그림 칸이 먼저 줄어들고(style.css) 글자는 잘리지 않는다 —
// 휴대폰 영어에서 설명 아래 여유가 가장 적은 카드는 15px, 하위 10%가 34px이었다.
// 그림이 없는 카드는 칸 없이 예전처럼 보인다. 한 화면에 같은 카드가 여러 장 붙으므로 id·defs는 쓰지 않는다.
import { p, ci, rc, el, st } from './art-shapes';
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


// 칸을 꽉 채우도록 가운데 기준으로 잘라 맞춘다(slice). 설명이 길어 칸이 낮아지면 위아래가 조금 잘린다.
const W = (parts: string[]) => `<svg viewBox="0 0 100 50" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;

/** 시안으로 먼저 그린 9장 — 나머지는 직업별 묶음(card-art/*.ts)에 있다 */
const SAMPLES: Record<string, string> = {
  // 검격 — 칸을 가로지르는 큰 베기 궤적과 칼날
  strike: W([
    p('M-4 50 Q40 -6 104 4 L104 14 Q44 6 6 54Z', '#ff804026'),
    p('M2 48 Q42 2 102 8 Q46 14 8 52Z', '#ffd0a066'),
    p('M8 46 Q44 8 100 10 Q48 16 12 49Z', '#ffffffcc'),
    p('M58 46 L92 2 L96 5 L63 49Z', '#c8d0dc'), p('M58 46 L92 2 L93.6 3 L60 47.4Z', '#ffffff'),
    p('M52 48 L62 40 L65 43 L55.6 51Z', '#d8b048'), rc(47, 46, 6, 8, '#4a2a14'),
    ci(30, 28, 2, '#ffe0b0'), ci(42, 18, 1.4, '#ffe0b0'), ci(20, 38, 1.2, '#ffe0b0'), ci(70, 12, 1.2, '#ffffff'),
  ]),

  // 가드 — 칸을 꽉 채우는 방패, 부딪혀 튕기는 불꽃
  defend: W([
    ci(50, 25, 30, '#5a90d022'),
    p('M50 1 L74 8 L74 26 Q74 42 50 50 Q26 42 26 26 L26 8Z', '#9ab8e0'),
    p('M50 4 L71 10.4 L71 26 Q71 39.6 50 46.8 Q29 39.6 29 26 L29 10.4Z', '#2a5a9a'),
    p('M50 4 L71 10.4 L71 26 Q71 39.6 50 46.8Z', '#1e4478'),
    p('M50 11 L61 15 L61 26 Q61 34 50 39 Q39 34 39 26 L39 15Z', '#d0e0f6'), p('M50 11 L61 15 L61 26 Q61 34 50 39Z', '#a8c4ea'),
    st('M12 12 L20 17 M6 26 L18 26 M12 40 L20 35 M88 12 L80 17 M94 26 L82 26 M88 40 L80 35', '#ffe080', 2),
    ci(16, 20, 1.4, '#fff4c0'), ci(84, 32, 1.4, '#fff4c0'),
  ]),

  // 찌르기 — 칸 끝까지 내지른 칼끝, 뒤로 흐르는 속도선
  bash: W([
    st('M2 12 L44 12 M0 22 L38 22 M0 30 L40 30 M4 40 L46 40', '#ffffff40', 2),
    ci(92, 25, 12, '#ffe0b026'),
    p('M26 21 L88 23.4 L100 25 L88 26.6 L26 29Z', '#c8d0dc'), p('M26 21 L88 23.4 L100 25 L26 25Z', '#ffffff'),
    rc(19, 15, 6, 20, '#d8b048'), rc(4, 21.6, 15, 6.8, '#4a2a14'), st('M7 22 L7 28 M11 22 L11 28 M15 22 L15 28', '#2a1608', 1),
    st('M94 15 L99 9 M95 35 L100 41', '#ffe0b0', 1.6),
  ]),

  // 검의 정수 (파워) — 불꽃 기운을 두르고 세워 든 검
  inflame: W([
    ci(50, 26, 30, '#ff603018'), ci(50, 26, 20, '#ff803030'),
    p('M50 0 Q38 12 44 24 Q34 18 34 32 Q40 46 50 51 Q60 46 66 32 Q66 18 56 24 Q62 12 50 0Z', '#ff6a20aa'),
    p('M50 8 Q44 16 47 26 Q42 24 42 32 Q46 42 50 45 Q54 42 58 32 Q58 24 53 26 Q56 16 50 8Z', '#ffb030cc'),
    p('M48 6 L52 6 L52.4 34 L47.6 34Z', '#ffffff'), p('M50 1 L52 6 L48 6Z', '#ffffff'),
    rc(41, 34, 18, 3, '#d8b048'), rc(48, 37, 4, 9, '#4a2a14'), ci(50, 47, 2.2, '#d8b048'),
    ci(30, 12, 1.4, '#ffd080'), ci(70, 10, 1.6, '#ffd080'), ci(24, 34, 1.2, '#ffd080'), ci(76, 36, 1.4, '#ffd080'),
  ]),

  // 속사 (총잡이) — 크게 그린 권총, 총구 불꽃, 연달아 나가는 총알
  g_rising_shot: W([
    p('M2 16 L44 16 L44 25 L26 25 L23 44 L11 44 L14 25 L2 25Z', '#3a3a44'), rc(2, 16, 42, 2.6, '#8a8a98'), rc(4, 25, 6, 6, '#6a4a2a'),
    ci(18, 28, 2.2, '#2a2a30'), rc(10, 18.6, 30, 1.4, '#5a5a66'),
    p('M44 8 L62 20.6 L44 33 L50 20.6Z', '#ff9020'), p('M44 13 L56 20.6 L44 28 L47 20.6Z', '#fff0a0'), ci(46, 20.6, 4, '#ffffff'),
    el(70, 20.6, 5, 2.2, '#e8c060'), el(84, 20.6, 5, 2.2, '#e8c060aa'), el(97, 20.6, 5, 2.2, '#e8c06066'),
    st('M62 20.6 L66 20.6 M76 20.6 L80 20.6 M90 20.6 L93 20.6', '#ffffff66', 1.4), ci(40, 8, 3, '#d8d8e044'), ci(36, 4, 2, '#d8d8e033'),
  ]),

  // 속공각 (격투가) — 칸을 가르는 발차기 궤적과 쭉 뻗은 다리
  f_quick_kick: W([
    p('M0 46 Q36 -4 100 12 L100 18 Q42 6 6 52Z', '#ffe0b030'),
    p('M14 52 L38 28 L45 34 L22 56Z', '#e8dcc0'), p('M14 52 L38 28 L40 30 L17 54Z', '#f8f0e0'),
    p('M38 26 L74 14 L77 22 L44 34Z', '#e0a878'), p('M38 26 L74 14 L75 16 L39 28Z', '#f0c090'),
    p('M72 11 L90 11 Q96 13 94 19 L76 22Z', '#e8dcc0'), rc(70, 10, 4, 13, '#e04030'),
    ci(92, 15, 8, '#ffe08033'), st('M84 3 L90 0 M96 6 L100 4 M98 24 L100 28', '#ffffffaa', 1.6),
  ]),

  // 마력 화살 (마법사) — 보랏빛 마력 화살과 길게 끄는 꼬리
  m_magic_missile: W([
    p('M0 34 Q36 12 80 22 Q36 30 0 42Z', '#a060f033'),
    p('M8 30 Q42 16 82 23 Q42 28 10 36Z', '#c080ff77'),
    p('M18 28 Q48 19 84 24 Q48 26 20 31Z', '#e0c0ffbb'),
    p('M74 12 L100 25 L74 38 L80 25Z', '#d0a0ff'), p('M78 17 L94 25 L78 33 L82 25Z', '#ffffff'),
    ci(82, 25, 10, '#c080ff33'),
    ci(30, 14, 1.6, '#e0c0ff'), ci(48, 36, 1.4, '#e0c0ff'), ci(62, 12, 1.8, '#ffffff'), ci(14, 24, 1.2, '#e0c0ff'), ci(40, 42, 1, '#ffffff'),
  ]),

  // 신성 방어 (성직자) — 후광 아래 빛나는 십자 방패, 사방으로 퍼지는 빛
  p_holy_guard: W([
    ci(50, 26, 30, '#ffe08022'),
    st('M50 0 L50 4 M18 6 L24 10 M82 6 L76 10 M4 26 L14 26 M96 26 L86 26 M16 44 L24 40 M84 44 L76 40', '#ffe080', 1.8),
    p('M50 3 L71 9 L71 26 Q71 41 50 49 Q29 41 29 26 L29 9Z', '#f2ece0'), p('M50 3 L71 9 L71 26 Q71 41 50 49Z', '#d6cdbc'),
    p('M50 3 L71 9 L71 11 L50 5 L29 11 L29 9Z', '#d8b048'),
    rc(47, 12, 6, 30, '#d8b048'), rc(38, 20, 24, 6, '#d8b048'), rc(48.4, 13, 2, 28, '#fff4c0'),
  ]),

  // 피의 일격 (혈술사) — 칸을 할퀴는 세 줄 핏자국과 튀는 피
  v_blood_strike: W([
    p('M2 46 Q40 18 92 0 L98 4 Q46 22 8 52Z', '#e0283c'), p('M2 46 Q40 18 92 0 L94 1.4 Q44 20 4 48Z', '#ff6070'),
    p('M14 52 Q50 26 100 10 L100 18 Q54 30 20 54Z', '#a01020'),
    p('M0 34 Q30 10 76 -2 L80 2 Q36 14 4 40Z', '#c01830'),
    ci(84, 26, 2.6, '#c01830'), ci(74, 34, 1.8, '#c01830'), ci(92, 34, 1.4, '#e0283c'), ci(64, 42, 1.4, '#a01020'),
    p('M58 40 Q59.4 46 61 40 Q59.6 36 58 40Z', '#c01830'), p('M88 40 Q89 44 90 40 Q89 37.4 88 40Z', '#e0283c'),
  ]),
};

export const CARD_ART: Record<string, string> = {
  ...CARD_ART_NEUTRAL, ...CARD_ART_GUNNER, ...CARD_ART_FIGHTER, ...CARD_ART_MAGICIAN, ...CARD_ART_PRIEST, ...CARD_ART_THIEF, ...CARD_ART_SUMMONER, ...CARD_ART_ENGINEER, ...CARD_ART_GAMBLER, ...CARD_ART_BLOOD_MAGE,
  ...SAMPLES,
};

/** 카드 그림 칸. 그림이 없는 카드는 아무것도 넣지 않는다(예전 모양 그대로). */
export function cardArt(id: string): Node {
  const svg = CARD_ART[id];
  if (!svg) return document.createDocumentFragment();
  const box = document.createElement('div');
  box.className = 'card-art';
  box.innerHTML = svg;
  return box;
}
