// 오늘의 순위 (2026-12-31, 서버 functions/_lib/daily-board.ts) — 오늘의 도전 화면·끝난 판의 결과 화면·리더보드 탭에 나온다.
import { el } from './dom';
import { ic } from './art';
import { t } from '../i18n';
import { getDailyResult, todayDateString, type DailyResult } from '../daily';
import { cachedAccount, submitLeaderboard } from '../account';
import { missingMine, pendingSubmissions } from '../lb-mine';
import { getAchievementTitle } from '../achievements';
import { getSelectedTitle } from '../titles';
import { leaderboardSubmit } from './lb-submit';
import type { RunState } from '../types';

interface Entry { nickname: string; title?: string; score: number; outcome: string; chapter: number; floor: number; hp: number }
/** 처음 보여 줄 줄 수. 나머지는 "모두 보기" */
const FIRST_ROWS = 10;

export const yesterdayDateString = (today = todayDateString()): string =>
  new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);

/** 순위에 올릴 수 있는 결과 — 끝난 판이고 오늘·어제 것 */
export function rankable(r: DailyResult | null): r is DailyResult {
  return !!r && (r.outcome === 'won' || r.outcome === 'true_won' || r.outcome === 'lost')
    && (r.date === todayDateString() || r.date === yesterdayDateString());
}

export function dailySubmitBody(r: DailyResult): Record<string, unknown> {
  return {
    board: 'daily', date: r.date, outcome: r.outcome, chapter: r.chapter, floor: r.floor, hp: r.hp ?? 0,
    title: getSelectedTitle()?.name ?? getAchievementTitle()?.name ?? '',
  };
}

/** 끝난 판의 결과 화면에 붙는 칸. 오늘의 도전이 아니면 아무것도 없다 */
export function dailyRankSubmit(run: RunState | null, onDone?: () => void): HTMLElement[] {
  const cfg = run?.dailyConfig;
  if (!cfg || cfg.date === 'challenge' || run.endless) return [];
  const r = getDailyResult(cfg.date);
  return rankable(r) ? [el('div', { class: 'daily-rank-submit' }, el('div', { class: 'daily-rank-title' }, t('오늘의 순위')), dailySubmitButton(r, onDone))] : [];
}

export function dailySubmitButton(r: DailyResult, onDone?: () => void): HTMLElement {
  return leaderboardSubmit(() => dailySubmitBody(getDailyResult(r.date) ?? r), { label: t('순위에 올리기'), onDone });
}

function reachText(e: Entry): string {
  if (e.outcome === 'lost') return `${t('챕터')} ${e.chapter} · ${e.floor}${t('층')}`;
  return `${e.outcome === 'true_won' ? t('진엔딩') : t('클리어')} · HP ${e.hp}`;
}

/** 올리는 중인 날 — 탭을 빨리 바꿔도 같은 기록을 겹쳐 올리지 않는다 */
const resending = new Set<string>();

/** 순위 목록. 오늘·어제를 바꿔 본다. submit이면 아직 안 올린 내 결과의 등록 버튼도 */
export function dailyRankPanel(opts: { submit?: boolean } = {}): HTMLElement {
  const box = el('div', { class: 'daily-rank' });
  let date = todayDateString();
  let all = false;

  const draw = () => {
    const today = todayDateString();
    const shown = date;
    box.textContent = '';
    const title = el('div', { class: 'daily-rank-title' });
    title.innerHTML = `${ic('trophy')} `;
    title.appendChild(document.createTextNode(t('오늘의 순위')));
    const tabs = el('div', { class: 'lb-tabs' });
    for (const [d, label] of [[today, t('오늘')], [yesterdayDateString(today), t('어제')]] as const) {
      tabs.appendChild(el('button', { class: `lb-tab${d === date ? ' active' : ''}`, onClick: () => { if (d !== date) { date = d; all = false; draw(); } } }, label));
    }
    const listEl = el('div', { class: 'daily-rank-list' }, t('로딩 중...'));
    const note = el('div', { class: 'lb-restored' });
    note.hidden = true;
    box.append(title, tabs, note, listEl);
    const resend = (body: Record<string, unknown>, text: string) => {
      if (resending.has(shown)) return;
      resending.add(shown);
      void submitLeaderboard(body).then((res) => {
        if ('error' in res) return;
        note.textContent = `${text}${res.rank ? ` · #${res.rank}` : ''}`;
        note.hidden = false;
      }).finally(() => resending.delete(shown));
    };
    // 그때 올리지 못한 기록이 있으면 다시 (lb-mine.ts)
    const pending = pendingSubmissions(cachedAccount()).find((p) => p.board === 'daily' && p.body.date === shown);
    if (pending) resend(pending.body, t('저장해 둔 기록을 올렸습니다'));

    fetch(`/api/leaderboard/top?board=daily&date=${shown}`)
      .then((r) => r.json())
      .then((data: { entries?: Entry[] }) => {
        if (shown !== date) return; // 그사이 다른 날을 눌렀다
        listEl.textContent = '';
        const entries = data.entries ?? [];
        const acc = cachedAccount();
        const lost = pending ? null : missingMine('daily', entries, acc, Date.now(), shown);
        if (lost) resend(lost, t('빠져 있던 내 기록을 다시 올렸습니다'));
        const me = entries.findIndex((e) => !!acc?.nickname && e.nickname === acc.nickname);
        const mine = getDailyResult(shown);
        if (opts.submit && rankable(mine) && !lost && !pending && (me < 0 || (entries[me].outcome === 'won' && mine.outcome === 'true_won'))) {
          box.insertBefore(dailySubmitButton(mine, () => setTimeout(draw, 1500)), listEl);
        }
        if (!entries.length) {
          listEl.appendChild(el('div', { class: 'daily-rank-empty' }, shown === today ? t('아직 아무도 없습니다. 첫 기록을 남겨 보세요.') : t('아직 기록이 없습니다.')));
          return;
        }
        const row = (e: Entry, i: number) => el('div', { class: `daily-rank-row${i === me ? ' lb-me' : ''}` },
          el('span', { class: 'lb-rank' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)),
          el('span', { class: 'daily-rank-name' }, el('b', {}, e.nickname), ...(e.title ? [el('span', {}, e.title)] : [])),
          el('span', { class: `daily-rank-reach ${e.outcome}` }, reachText(e)));
        const rows = () => {
          listEl.textContent = '';
          entries.forEach((e, i) => { if (all || i < FIRST_ROWS || i === me) listEl.appendChild(row(e, i)); });
          if (!all && entries.length > FIRST_ROWS) {
            listEl.appendChild(el('button', { class: 'lb-tab', onClick: () => { all = true; rows(); } }, t('모두 보기 ({n}명)').replace('{n}', String(entries.length))));
          }
        };
        rows();
      })
      .catch(() => { if (shown === date) listEl.textContent = t('불러오지 못했습니다. 연결을 확인해 주세요.'); });
  };
  draw();
  return box;
}
