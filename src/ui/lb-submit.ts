// 리더보드 등록 칸 — 무한 던전·시련의 탑 결과와 오늘의 도전이 같이 쓴다.
import { el } from './dom';
import { t } from '../i18n';
import { getScreen } from '../state';
import { isDevChannel } from '../release';
import { cachedAccount, submitLeaderboard } from '../account';
import { openAccount } from './account-ui';
import { playSfx } from '../audio';

let lastNickname = '';
/** 이번에 올린 닉네임 — 목록에서 내 줄을 짚는다 */
export const lastSubmitNickname = (): string => lastNickname;

/**
 * 닉네임은 계정에 고정된 것을 서버가 붙인다(2026-12-02 계정 리더보드). 로그인·닉네임이 없으면 계정 화면으로 보낸다(돌아오면 이 화면).
 */
export function leaderboardSubmit(body: () => Record<string, unknown>,
  opts: { revived?: boolean; label?: string; onDone?: () => void } = {}): HTMLElement {
  const box = el('div', { class: 'lb-submit' });
  // 광고로 한 번 더 버틴 판은 올리지 않는다 — 웹에는 광고가 없어 앱만 유리해진다 (2026-12-02)
  if (opts.revived) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('되살아난 판은 리더보드에 올라가지 않습니다.')));
    return box;
  }
  if (isDevChannel()) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('개발 서버에서는 리더보드에 올라가지 않습니다.')));
    return box;
  }
  const acc = cachedAccount();
  const statusEl = el('div', { style: { color: 'var(--muted)', fontSize: '13px', minHeight: '20px', textAlign: 'center' } });
  if (!acc?.nickname) {
    box.appendChild(el('div', { class: 'lb-submit-note' }, t('리더보드는 계정 닉네임으로 올라갑니다.')));
    box.appendChild(el('button', { class: 'lb-submit-btn', onClick: () => openAccount(getScreen()) },
      acc ? t('닉네임 정하고 등록') : t('로그인하고 등록')));
    return box;
  }
  let submitted = false;
  const row = el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center', marginBottom: '8px' } });
  row.appendChild(el('span', { class: 'lb-submit-nick' }, acc.nickname));
  const submitBtn = el('button', {
    class: 'lb-submit-btn',
    style: { fontSize: '14px' },
    onClick: async () => {
      if (submitted) return;
      submitted = true;
      statusEl.textContent = t('제출 중...');
      const res = await submitLeaderboard(body());
      if ('error' in res) {
        submitted = false;
        if (res.error === 'no_nickname' || res.error === 'unauthorized') { openAccount(getScreen()); return; }
        if (res.kept) { statusEl.textContent = t('지금은 올리지 못했습니다. 기록을 저장해 두었으니 리더보드를 열면 다시 올립니다.'); return; }
        statusEl.textContent = res.error === 'network' ? t('네트워크 오류') : t('등록 실패');
        return;
      }
      lastNickname = res.nickname ?? acc.nickname ?? '';
      statusEl.textContent = res.rank ? `${t('등록 완료!')} #${res.rank}` : t('등록 완료!');
      playSfx('upgrade');
      opts.onDone?.();
    },
  }, opts.label ?? t('점수 등록'));
  row.appendChild(submitBtn);
  box.appendChild(row);
  box.appendChild(statusEl);
  return box;
}
