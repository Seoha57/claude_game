// 적 아이콘(64×64 SVG). 그림 데이터는 enemy-art/data.ts에 있고, 무거워서(압축 약 64KB) 첫 화면이 뜬 뒤
// art-loader.ts가 따로 받아 이 목록을 채운다. 채워지기 전에 그리는 화면은 대신할 글자를 쓰고,
// 다 받으면 화면을 다시 그린다.
export const ENEMY_SVG: Record<string, string> = {};
