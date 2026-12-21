// 계절 장식 화면 쪽 (season.ts) — 제목 화면 눈·배지, 보물 고블린 산타 모자.
import { el } from './dom';
import { t } from '../i18n';
import { ENEMY_SVG } from './art-enemies';
import { activeSeason, seasonUntilText } from '../season';
import { p, ci } from './art-shapes';

// 산타 모자 — 고블린 머리(가운데 19,26) 위에 얹는다. 44px에서도 빨간 고깔·흰 방울로 보이게 크게.
const SANTA_HAT = [
  p('M11.4 20.6 Q12 13 8.6 8.4 Q16.6 8.6 21.6 12.8 Q25 16 26.6 19.2Z', '#d02c2c'),
  p('M8.6 8.4 Q16.6 8.6 21.6 12.8 Q16 10.8 11.6 11.4Z', '#f04848'),
  p('M10.4 21.4 Q18.6 17 27.6 18.8 L28 21.4 Q19 19.6 11 23.6Z', '#f4f4f4'),
  ci(8.2, 8, 2.4, '#ffffff'), ci(7.6, 7.4, 0.9, '#e8eef8'),
].join('');

/** 적 그림 — 기간이면 계절 장식을 얹는다. 전투·도감은 ENEMY_SVG 대신 이걸 쓴다 */
export function enemySvg(id: string): string {
  const svg = ENEMY_SVG[id] ?? '';
  if (!svg || id !== 'treasure_goblin' || activeSeason()?.id !== 'winter') return svg;
  const i = svg.lastIndexOf('</svg>');
  return i < 0 ? svg : svg.slice(0, i) + SANTA_HAT + svg.slice(i);
}

/** 제목 화면 — 내리는 눈(화면 전체, 누르기를 막지 않는다)과 기간 배지 */
export function seasonTitleBits(): HTMLElement[] {
  const s = activeSeason();
  if (!s) return [];
  const snow = el('div', { class: 'season-snow', 'aria-hidden': 'true' });
  // 자리·속도는 고정된 의사 난수 — 다시 그릴 때마다 눈이 튀지 않게
  for (let i = 0; i < 28; i++) {
    const r = (k: number) => ((i * 9301 + k * 49297) % 233280) / 233280;
    const flake = el('span', { class: 'season-flake' });
    flake.style.left = `${(r(1) * 100).toFixed(1)}%`;
    flake.style.animationDuration = `${(7 + r(2) * 8).toFixed(1)}s`;
    flake.style.animationDelay = `-${(r(3) * 15).toFixed(1)}s`;
    flake.style.setProperty('--sz', `${(2 + r(4) * 4).toFixed(1)}px`);
    flake.style.setProperty('--drift', `${Math.round((r(5) - 0.5) * 60)}px`);
    snow.appendChild(flake);
  }
  const badge = el('div', { class: 'season-badge' },
    `❄ ${s.name} · ${seasonUntilText(s)}`,
    el('span', { class: 'season-badge-sub' }, t('런마다 선물 상자 하나')),
  );
  return [snow, badge];
}
