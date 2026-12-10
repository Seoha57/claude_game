// 카드 프레임 고르기 — 제목 화면 "카드 프레임" 버튼에서 연다.
//
// 2026-12-01: 프레임이 17개로 늘어 드롭다운으로는 고르기 힘들고, 어렵게 얻는 프레임은 뒷면 그림이
// 다 다른데 글자로만 보였다. 뒷면을 격자로 보여 주고, 잠긴 프레임은 조건과 진행도(12/15)를 단다.
import { el, isTouchOnly } from './dom';
import { visibleFrames, getCardFrame, setCardFrame, type CardFrame } from '../card-frame';
import { cardBackUrl } from './art-cardback';
import { t } from '../i18n';

export function openFramePicker(onPick: (f: CardFrame) => void): void {
  const current = getCardFrame();
  const frames = visibleFrames();
  const unlockedCount = frames.filter((f) => f.check()).length;
  const close = () => { overlay.remove(); window.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };

  const overlay = el('div', {
    class: 'frame-picker-overlay',
    onClick: (e: MouseEvent) => { if (e.target === overlay) close(); },
  });
  const panel = el('div', { class: 'frame-picker' });
  const header = el('div', { class: 'frame-picker-header' });
  header.appendChild(el('h2', {}, `${t('카드 프레임')} ${unlockedCount}/${frames.length}`));
  header.appendChild(el('button', { class: 'frame-picker-close', onClick: close }, isTouchOnly() ? t('닫기') : `${t('닫기')} (Esc)`));
  panel.appendChild(header);
  panel.appendChild(el('div', { class: 'frame-picker-hint' },
    t('카드 프레임을 고르세요. 어렵게 얻는 프레임은 뒷면 그림, 카드 무늬, 드로우 효과가 다릅니다.')));

  const grid = el('div', { class: 'frame-picker-grid' });
  for (const f of frames) {
    const unlocked = f.check();
    const tile = el('button', {
      class: `frame-tile${unlocked ? '' : ' locked'}${f.id === current ? ' current' : ''}`,
      'data-frame': f.id,
      onClick: () => {
        if (!unlocked) return;
        setCardFrame(f.id);
        close();
        onPick(f.id);
      },
    });
    if (!unlocked) tile.setAttribute('aria-disabled', 'true');
    tile.appendChild(el('div', { class: 'frame-tile-back', style: { backgroundImage: cardBackUrl(f.id) } }));
    tile.appendChild(el('div', { class: 'frame-tile-name' }, unlocked ? f.name : `🔒 ${f.name}`));
    if (f.id === current) tile.appendChild(el('div', { class: 'frame-tile-badge' }, t('사용 중')));
    if (!unlocked) {
      tile.appendChild(el('div', { class: 'frame-tile-cond' }, f.unlockLabel));
      const p = f.progress?.();
      if (p) {
        const [cur, goal] = p;
        const bar = el('div', { class: 'frame-tile-bar' });
        bar.appendChild(el('div', { style: { width: `${Math.min(100, Math.round((cur / goal) * 100))}%` } }));
        tile.appendChild(bar);
        tile.appendChild(el('div', { class: 'frame-tile-prog' }, `${Math.min(cur, goal)}/${goal}`));
      }
    }
    grid.appendChild(tile);
  }
  panel.appendChild(grid);
  overlay.appendChild(panel);
  window.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
}
