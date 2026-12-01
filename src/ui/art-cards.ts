// 카드 그림 — 카드 이름 아래 그림 칸(.card-art)에 들어간다. 100×50 가로 장면.
//
// 2026-12-01. 카드에는 비용·이름·설명·종류 글자만 있고 그림이 없었다. 화면에서 가장 많이 보는 게
// 카드라 그림 칸을 넣는다. 설명이 길면 그림 칸이 먼저 줄어들고(style.css) 글자는 잘리지 않는다 —
// 휴대폰 영어에서 설명 아래 여유가 가장 적은 카드는 15px, 하위 10%가 34px이었다.
// 그림이 없는 카드는 칸 없이 예전처럼 보인다. 한 화면에 같은 카드가 여러 장 붙으므로 id·defs는 쓰지 않는다.

// 그림 데이터(압축 약 100KB)는 card-art/*.ts에 있고, 첫 화면이 뜬 뒤 art-loader.ts가 따로 받아
// 이 목록을 채운다. 그 전에 그린 카드는 그림 칸 없이 예전 모양으로 보이고, 다 받으면 다시 그린다.
export const CARD_ART: Record<string, string> = {};

/** 카드 그림 칸. 그림이 없는 카드는 아무것도 넣지 않는다(예전 모양 그대로). */
export function cardArt(id: string): Node {
  const svg = CARD_ART[id];
  if (!svg) return document.createDocumentFragment();
  const box = document.createElement('div');
  box.className = 'card-art';
  box.innerHTML = svg;
  return box;
}
