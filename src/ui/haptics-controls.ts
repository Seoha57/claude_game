// 진동 켜기·세기 줄 — 설정 화면과 전투 중 ⚙ 소리 창이 같이 쓴다.
// 전투 창에 진동이 빠져 있어 게임 중에는 진동을 못 바꿨다(2026-12-13 제보).
import { el } from './dom';
import { t } from '../i18n';
import { hapticsSupported, getHapticsOff, setHapticsOff, getHapticStrength, setHapticStrength, haptic } from '../haptics';

/** 진동 토글과(켜져 있으면) 세기 막대. 진동을 못 내는 기기면 빈 배열 */
export function hapticsControls(rebuild: () => void): HTMLElement[] {
  if (!hapticsSupported()) return [];
  const off = getHapticsOff();
  const out: HTMLElement[] = [el('button', {
    class: 'audio-toggle',
    onClick: () => { setHapticsOff(!getHapticsOff()); if (!getHapticsOff()) haptic('hit'); rebuild(); },
  }, off ? `📴 ${t('진동')} OFF` : `📳 ${t('진동')} ON`)];
  if (!off) {
    out.push(el('input', {
      type: 'range', min: '0', max: '100',
      value: String(Math.round(getHapticStrength() * 100)),
      class: 'volume-slider',
      'aria-label': t('진동 세기'),
      onInput: (e: Event) => setHapticStrength(parseInt((e.target as HTMLInputElement).value, 10) / 100),
      onChange: () => haptic('hit'),
    }));
  }
  return out;
}
