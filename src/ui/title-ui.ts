import { el } from './dom';
import { setScreen, hasSave, loadRun, getRunOrNull } from '../state';
import { getUnlockedMax } from '../ascension';
import { unlockProgress } from '../unlocks';
import { CARD_DEFS } from '../content/cards';
import { RELIC_LIST } from '../content/relics';
import { isCurseLike } from './deck-overlay';
import { FRAMES, getCardFrame, setCardFrame } from '../card-frame';
import type { CardFrame } from '../card-frame';
import { ic } from './art';
import { cardBackUrl } from './art-cardback';
import { t, getLang } from '../i18n';
import { TITLES, getSelectedTitle, setSelectedTitle, getEarnedCount } from '../titles';
import { playSfx } from '../audio';
import { checkAttendance } from '../daily-attendance';

let pendingSeed = 0;
let pendingAscension = 0;

export function getPendingRunParams(): { seed: number; ascension: number } {
  return { seed: pendingSeed, ascension: pendingAscension };
}

export function setPendingRunParams(seed: number, ascension: number): void {
  pendingSeed = seed;
  pendingAscension = ascension;
}

export function renderTitle(): HTMLElement {
  const unlockedMax = getUnlockedMax();
  let selectedAscension = 0;

  const wrapper = el('div', { class: 'title-screen' });

  const rebuild = () => {
    wrapper.innerHTML = '';
    append();
  };

  const append = () => {
    wrapper.appendChild(el('h1', {}, t('덱 오브 던전')));
    wrapper.appendChild(el('div', { class: 'subtitle' }, t('덱빌더 로그라이트')));

    // Daily attendance
    const att = checkAttendance();
    const attEl = el('div', {
      class: `attendance-badge ${att.isNew ? 'new' : ''}`,
    });
    attEl.innerHTML = att.isNew
      ? `🔥 ${t('연속 출석')} ${att.streak}${t('일')} · ${t('총')} ${att.totalDays}${t('일')}`
      : `📅 ${t('연속 출석')} ${att.streak}${t('일')}`;
    wrapper.appendChild(attEl);

    // 언락 진행도 표시 (전체 컨텐츠 X% 해제)
    const allCards = Object.values(CARD_DEFS).filter((c) => !isCurseLike(c.id));
    const prog = unlockProgress(allCards, RELIC_LIST);
    const totalUnlocked = prog.cards.unlocked + prog.relics.unlocked;
    const totalAll = prog.cards.total + prog.relics.total;
    const pct = totalAll > 0 ? Math.floor((totalUnlocked / totalAll) * 100) : 100;
    if (pct < 100) {
      wrapper.appendChild(
        el(
          'div',
          {
            style: {
              color: 'var(--muted)',
              fontSize: '11px',
              marginBottom: '8px',
              padding: '4px 10px',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              background: 'rgba(0,0,0,0.2)',
            },
          },
          '',
        ),
      );
      wrapper.lastElementChild!.innerHTML = `${ic('unlock')} ${t('컨텐츠')} ${pct}% ${t('해금됨')} · ${t('카드')} ${prog.cards.unlocked}/${prog.cards.total} · ${t('유물')} ${prog.relics.unlocked}/${prog.relics.total}`;
    }

    if (unlockedMax > 0) {
      const ascLabel = el(
        'div',
        { style: { color: 'var(--muted)', marginBottom: '8px', fontSize: '14px' } },
        `${t('등반 난이도')}: A${selectedAscension}`,
      );
      wrapper.appendChild(ascLabel);

      const btnRow = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '8px', maxWidth: '360px' } });
      for (let i = 0; i <= unlockedMax; i++) {
        const lvl = i;
        const btn = el(
          'button',
          {
            class: selectedAscension === lvl ? 'selected' : '',
            style: {
              minWidth: '36px',
              padding: '4px 8px',
              background: selectedAscension === lvl ? 'var(--accent)' : '',
              color: selectedAscension === lvl ? '#1a1416' : '',
            },
            onClick: () => {
              selectedAscension = lvl;
              rebuild();
            },
          },
          lvl === 0 ? t('기본') : `A${lvl}`,
        );
        btnRow.appendChild(btn);
      }
      wrapper.appendChild(btnRow);
      wrapper.appendChild(renderModifierHints(selectedAscension));
    }

    const saveExists = hasSave();

    if (saveExists) {
      wrapper.appendChild(
        el(
          'button',
          {
            style: { marginTop: '16px', background: 'var(--good)', color: '#1a1416', fontWeight: 'bold' },
            onClick: () => {
              playSfx('click');
              if (loadRun()) {
                const r = getRunOrNull();
                setScreen(r?.endless ? 'endless_wave_clear' : 'map');
              }
            },
          },
          t('이어하기'),
        ),
      );
    }

    wrapper.appendChild(
      el(
        'button',
        {
          style: { marginTop: saveExists ? '8px' : '16px' },
          onClick: () => {
            playSfx('click');
            if (saveExists) {
              const ok = confirm(t('진행 중인 런이 있습니다. 새 게임을 시작하면 기존 진행 상황이 삭제됩니다. 계속할까요?'));
              if (!ok) return;
              // 저장은 여기서 지우지 않는다. 캐릭터 선택에서 뒤로 오거나 네오에서 앱을 닫으면 런을 잃었다.
              // 새 런이 지도에 들어가 저장될 때 덮어써진다.
            }
            pendingSeed = Math.floor(Math.random() * 1e9);
            pendingAscension = selectedAscension;
            setScreen('character_select');
          },
        },
        selectedAscension > 0 ? `${t('새 게임 시작')} (A${selectedAscension})` : t('새 게임 시작'),
      ),
    );

    const menuBtn = (label: string, screen: string) => {
      const b = el('button', {
        class: 'hb-item',
        onClick: () => { playSfx('click'); setScreen(screen as any); },
      });
      b.innerHTML = label;
      return b;
    };

    const accentBtn = (label: string, screen: string) => {
      const b = el('button', {
        style: {
          background: 'transparent',
          color: 'var(--accent)',
          border: '1px solid var(--accent)',
          fontSize: '13px', padding: '8px 14px',
        },
        onClick: () => setScreen(screen as any),
      });
      b.innerHTML = label;
      return b;
    };

    // Hamburger menu
    const hbWrap = el('div', { class: 'hb-wrap' });
    const hbBtn = el('button', {
      class: 'hb-toggle',
      onClick: (e: Event) => { e.stopPropagation(); hbWrap.classList.toggle('open'); },
    }, '☰');
    wrapper.addEventListener('click', () => hbWrap.classList.remove('open'));
    hbWrap.appendChild(hbBtn);
    const hbPanel = el('div', { class: 'hb-panel' });
    hbPanel.appendChild(menuBtn(`${ic('question')} ${t('도움말')}`, 'help'));
    hbPanel.appendChild(menuBtn(`${ic('card')} ${t('도감')}`, 'codex'));
    hbPanel.appendChild(menuBtn(`${ic('medal')} ${t('도전과제')}`, 'achievements'));
    hbPanel.appendChild(menuBtn(`${ic('progress')} ${t('통계')}`, 'stats'));
    hbPanel.appendChild(menuBtn(`${ic('card')} ${t('기록')}`, 'history'));
    hbPanel.appendChild(menuBtn(`${ic('box')} ${t('동기화')}`, 'sync'));
    hbPanel.appendChild(menuBtn(`${ic('gear')} ${t('설정')}`, 'settings'));
    hbWrap.appendChild(hbPanel);
    wrapper.appendChild(hbWrap);

    const row2 = el('div', { style: { display: 'flex', gap: '8px', marginTop: '6px', justifyContent: 'center', flexWrap: 'wrap' } });
    row2.appendChild(accentBtn(`${ic('daily')} ${t('오늘의 도전')}`, 'daily'));
    row2.appendChild(accentBtn(`${ic('sword')} ${t('챌린지 모드')}`, 'challenge'));
    row2.appendChild(accentBtn(`${ic('trophy')} ${t('리더보드')}`, 'leaderboard'));
    wrapper.appendChild(row2);

    // Card frame selector
    const currentFrame = getCardFrame();
    const frameBox = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '8px' },
    });
    frameBox.appendChild(el('span', { style: { color: 'var(--muted)', fontSize: '12px' } }, t('카드 프레임')));
    const frameSelect = document.createElement('select');
    frameSelect.className = 'frame-select';
    for (const f of FRAMES) {
      const unlocked = f.check();
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = unlocked ? `${f.emoji} ${f.name}` : `🔒 ${f.name} — ${f.unlockLabel}`;
      opt.disabled = !unlocked;
      opt.selected = f.id === currentFrame;
      frameSelect.appendChild(opt);
    }
    frameSelect.onchange = () => { setCardFrame(frameSelect.value as CardFrame); rebuild(); };
    frameBox.appendChild(frameSelect);
    // 고른 프레임의 카드 뒷면 미리보기 — 어렵게 얻는 프레임은 그림이 다 다르다
    frameBox.appendChild(el('div', { class: 'frame-back-preview', style: { backgroundImage: cardBackUrl(currentFrame) } }));
    wrapper.appendChild(frameBox);

    // Title (칭호) selector
    const selectedTitle = getSelectedTitle();
    const titleBox = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '6px' },
    });
    titleBox.appendChild(el('span', { style: { color: 'var(--muted)', fontSize: '12px' } },
      `${t('칭호')} ${getEarnedCount()}/${TITLES.length}`));
    const titleSelect = document.createElement('select');
    titleSelect.className = 'frame-select';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = t('칭호 없음');
    noneOpt.selected = selectedTitle === null;
    titleSelect.appendChild(noneOpt);
    for (const ti of TITLES) {
      const earned = ti.check();
      const opt = document.createElement('option');
      opt.value = ti.id;
      opt.textContent = earned ? `${ti.emoji} ${ti.name}` : `🔒 ${ti.name} — ${ti.condition}`;
      opt.disabled = !earned;
      opt.selected = selectedTitle?.id === ti.id;
      titleSelect.appendChild(opt);
    }
    titleSelect.onchange = () => { setSelectedTitle(titleSelect.value || null); rebuild(); };
    titleBox.appendChild(titleSelect);
    wrapper.appendChild(titleBox);

    const footerLinks = el('div', {
      style: { marginTop: '16px', fontSize: '11px', color: 'var(--muted)', textAlign: 'center' },
    });
    const guideHref = getLang() === 'en' ? '/guide-en' : '/guide';
    footerLinks.innerHTML = `<a href="${guideHref}" style="color:var(--muted)">${t('가이드')}</a> · <a href="/privacy" style="color:var(--muted)">${t('개인정보처리방침')}</a> · <a href="/terms" style="color:var(--muted)">${t('이용약관')}</a>`;
    wrapper.appendChild(footerLinks);
  };

  append();
  return wrapper;
}

function renderModifierHints(level: number): HTMLElement {
  if (level === 0) return el('div', {});
  const hints: string[] = [];
  if (level >= 1) hints.push(t('적 HP +5%'));
  if (level >= 2) hints.push(t('시작 덱에 상처 +1'));
  if (level >= 3) hints.push(t('적 HP +5% 추가'));
  if (level >= 4) hints.push(t('상점 가격 +10%'));
  if (level >= 5) hints.push(t('시작 HP -4'));
  if (level >= 6) hints.push(t('적 힘 +1'));
  if (level >= 7) hints.push(t('휴식 회복량 30%→20%'));
  if (level >= 8) hints.push(t('시작 덱에 상처 +1 추가'));
  if (level >= 9) hints.push(t('적 힘 +1 추가'));
  if (level >= 10) hints.push(t('적 HP +20% 추가'));

  const mult = `${t('무한 던전 점수')} ×${(1 + level * 0.1).toFixed(1)}`;
  return el(
    'div',
    { style: { fontSize: '12px', maxWidth: '320px', textAlign: 'center', marginBottom: '4px' } },
    el('span', { style: { color: 'var(--bad)' } }, hints.join(' · ')),
    el('span', { style: { color: 'var(--good)', marginLeft: '8px' } }, mult),
  );
}
