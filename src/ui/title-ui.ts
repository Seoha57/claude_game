import { REGION_DEFS, REGION_IDS } from '../run/regions';
import { ALT_RELIC_CLASS } from '../content/alt-starts';
import { el } from './dom';
import type { CharacterClass } from '../types';
import { loadAppBuild, needsAppUpdate, dismissAppUpdate, openStore } from '../app-update';
import { shouldAskRating, markRatingAsked } from '../rate-app';
import { setScreen, hasSave, loadRun, getRunOrNull, startingHp } from '../state';
import { getUnlockedMax } from '../ascension';
import { releasedMaxAscension, ascensionReleaseLabel, isModeReleased, pendingUpdateNews, markUpdateSeen, type UpdateNews } from '../release';
import { isClassUnlocked, classLockText, STARTER_CLASSES } from '../class-unlocks';
import { CHARACTER_SVG, CHAR_NAMES } from './art';
import { ENEMY_SVG } from './art-enemies';
import { ENEMY_INDEX, SUMMONED_BY } from '../content/enemies';
import { isModeUnlocked, modeLockText, modeName } from '../mode-unlocks';
import { cachedAccount } from '../account';
import { openAccount } from './account-ui';
import type { GameMode } from '../mode-unlocks';
import { contentProgress, type ContentPart } from '../unlocks';
import { CARD_DEFS } from '../content/cards';
import { RELIC_LIST, releasedSynergies, relicDef } from '../content/relics';
import { cardDef } from '../content/cards';
import { rarityTag } from './rarity';
import { kwDesc } from './keywords';
import { tDesc } from '../i18n-desc';
import type { BalanceChange } from '../content/patch-notes';
import { RELIC_SVG } from './art-relics';
import { isCurseLike } from './deck-overlay';
import { FRAMES, getCardFrame } from '../card-frame';
import { openFramePicker } from './frame-picker';
import { ic } from './art';
import { cardBackUrl } from './art-cardback';
import { t, getLang } from '../i18n';
import { visibleTitles, getSelectedTitle, setSelectedTitle, getEarnedCount } from '../titles';
import { playSfx } from '../audio';
import { checkAttendance } from '../daily-attendance';
import { openFeedback } from './feedback';
import { seasonTitleBits } from './season-ui';
import { questPanel } from './goals-ui';
import { storeLink } from './store-link';

let pendingSeed = 0;
let pendingAscension = 0;

export function getPendingRunParams(): { seed: number; ascension: number } {
  return { seed: pendingSeed, ascension: pendingAscension };
}

export function setPendingRunParams(seed: number, ascension: number): void {
  pendingSeed = seed;
  pendingAscension = ascension;
}

/** 별점 부탁 (rate-app.ts) — 어느 쪽을 눌러도 다시 묻지 않는다 */
function rateCard(rebuild: () => void): HTMLElement {
  const card = el('div', { class: 'update-news app-update rate-app' });
  const head = el('div', { class: 'update-news-head' });
  head.innerHTML = `${ic('trophy')} ${t('첫 던전 클리어를 축하합니다!')}`;
  card.appendChild(head);
  card.appendChild(el('div', { class: 'app-update-desc' }, t('플레이 스토어에 별점과 한마디를 남겨 주시면 다음 업데이트를 만드는 데 큰 도움이 됩니다.')));
  card.appendChild(el('div', { class: 'app-update-actions' },
    el('button', { class: 'app-update-later', onClick: () => { playSfx('click'); markRatingAsked(); rebuild(); } }, t('괜찮아요')),
    el('button', { class: 'update-news-ok app-update-go', onClick: () => { playSfx('click'); markRatingAsked(); rebuild(); openStore(); } }, t('별점 남기기')),
  ));
  return card;
}

/** "새 업데이트" 카드 — 새 직업(그림·이름, 아직 잠겼으면 여는 조건), 새 모드, 새 등반 단계. 숫자·이름은 정의에서 읽는다. */
function appUpdateCard(rebuild: () => void): HTMLElement {
  const card = el('div', { class: 'update-news app-update' });
  const head = el('div', { class: 'update-news-head' });
  head.innerHTML = `${ic('sparkle')} ${t('앱 새 버전이 나왔습니다')}`;
  card.appendChild(head);
  card.appendChild(el('div', { class: 'app-update-desc' }, t('플레이 스토어에서 업데이트해 주세요. 새 기능과 고친 것들이 들어 있습니다.')));
  card.appendChild(el('div', { class: 'app-update-actions' },
    el('button', { class: 'app-update-later', onClick: () => { playSfx('click'); dismissAppUpdate(); rebuild(); } }, t('나중에')),
    el('button', { class: 'update-news-ok app-update-go', onClick: () => { playSfx('click'); openStore(); } }, t('업데이트')),
  ));
  return card;
}

function updateNewsCard(news: UpdateNews, onClose: () => void): HTMLElement {
  const card = el('div', { class: 'update-news' });
  const head = el('div', { class: 'update-news-head' });
  head.innerHTML = `${ic('sparkle')} ${t('새 업데이트')}`;
  card.appendChild(head);
  for (const cls of news.classes) {
    const art = el('span', { class: 'update-news-art' });
    art.innerHTML = CHARACTER_SVG[cls] ?? '';
    card.appendChild(el('div', { class: 'update-news-row' },
      art,
      el('span', { class: 'update-news-label' }, `${t('새 직업')} `, el('b', {}, CHAR_NAMES[cls] ?? cls)),
      el('span', { class: 'update-news-sub' }, isClassUnlocked(cls) ? '' : classLockText(cls))));
  }
  for (const mode of news.modes) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 모드')} `, el('b', {}, modeName(mode))),
      el('span', { class: 'update-news-sub' }, isModeUnlocked(mode) ? '' : modeLockText(mode))));
  }
  if (news.ascension) {
    const { from, to } = news.ascension;
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('등반 난이도')} `, el('b', {}, from === to ? `A${from}` : `A${from}~A${to}`))));
  }
  if (news.altStarts) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 시작')} `, el('b', {}, t('직업마다 두 번째 시작'))),
      el('span', { class: 'update-news-sub' }, t('그 직업으로 던전을 깨면 열림'))));
  }
  if (news.regions) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('2챕터 갈림길')} `, el('b', {}, REGION_IDS.map((r) => REGION_DEFS[r].name).join(' · ')))));
  }
  // 새 적은 조우 표에 나오는 것만 센다 (점액 새끼처럼 불려 나오는 것은 뺀다)
  const foes = news.enemies.filter((id) => !SUMMONED_BY[id]);
  if (foes.length) {
    const elites = foes.filter((id) => ENEMY_INDEX[id]?.kind === 'elite').length;
    const bosses = foes.filter((id) => ENEMY_INDEX[id]?.kind === 'boss').length;
    const art = el('span', { class: 'update-news-foes' });
    art.innerHTML = foes.map((id) => ENEMY_SVG[id] ?? '').join('');
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 적')} `, el('b', {}, String(foes.length))),
      el('span', { class: 'update-news-sub' }, [elites ? `${t('엘리트')} ${elites}` : '', bosses ? `${t('보스')} ${bosses}` : ''].filter(Boolean).join(' · '))));
    card.appendChild(art);
  }
  // 두 번째 시작의 유물은 "새 시작" 줄이 이미 말했다 — 다른 유물처럼 주울 수 없어서 새 유물로 세지 않는다
  const newRelics = news.relics.filter((r) => !ALT_RELIC_CLASS[r]);
  if (newRelics.length) {
    const syn = releasedSynergies().filter((x) => x.relics.some((r) => newRelics.includes(r))).length;
    const art = el('span', { class: 'update-news-foes' });
    art.innerHTML = newRelics.map((id) => RELIC_SVG[id] ?? '').join('');
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 유물')} `, el('b', {}, String(newRelics.length))),
      el('span', { class: 'update-news-sub' }, syn ? `${t('시너지')} ${syn}` : '')));
    card.appendChild(art);
  }
  if (news.cards.length) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 카드')} `, el('b', {}, String(news.cards.length))),
      el('span', { class: 'update-news-sub' }, t('직업마다'))));
  }
  if (news.dailyRules.length) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('오늘의 도전 새 규칙')} `, el('b', {}, String(news.dailyRules.length)))));
  }
  if (news.events.length) {
    card.appendChild(el('div', { class: 'update-news-row' },
      el('span', { class: 'update-news-label' }, `${t('새 이벤트')} `, el('b', {}, String(news.events.length))),
      el('span', { class: 'update-news-sub' }, t('지도의 ? 칸'))));
  }
  if (news.balance.length) card.appendChild(balanceNews(news.balance));
  card.appendChild(el('button', { class: 'update-news-ok', onClick: onClose }, t('확인')));
  return card;
}

/** 카드 비용이 바뀐 조정만 비용을 앞에 붙인다 */
function costChip(cost: number | undefined): HTMLElement[] {
  return cost === undefined ? [] : [el('span', { class: 'update-balance-cost' }, String(cost))];
}

/** 밸런스 조정 — 바뀌기 전(옛 설명) → 지금(정의에서 읽음). 길어서 접어 두고 상향·하향 수만 보인다. */
function balanceNews(changes: BalanceChange[]): HTMLElement {
  const ups = changes.filter((c) => c.dir === 'up').length;
  const downs = changes.filter((c) => c.dir === 'down').length;
  const others = changes.length - ups - downs;
  const box = el('details', { class: 'update-balance' });
  box.appendChild(el('summary', {},
    el('span', { class: 'update-news-label' }, `${t('밸런스 조정')} `, el('b', {}, String(changes.length))),
    el('span', { class: 'update-news-sub' }, [ups ? `▲ ${ups}` : '', downs ? `▼ ${downs}` : '', others ? `◆ ${others}` : ''].filter(Boolean).join(' · '))));
  for (const c of changes) {
    const mark = c.dir === 'up' ? '▲' : c.dir === 'down' ? '▼' : '◆';
    if (c.kind === 'class') {
      // 직업 시작 HP — 바뀌기 전 → 지금(state.ts에서 읽는다)
      box.appendChild(el('div', { class: `update-balance-row ${c.dir}` },
        el('div', { class: 'update-balance-name' }, el('span', { class: 'update-balance-dir' }, mark), el('b', {}, CHAR_NAMES[c.id] ?? c.id)),
        el('div', { class: 'update-balance-before' }, `${t('최대 HP')} ${c.beforeHp}`),
        el('div', { class: 'update-balance-after' }, `${t('최대 HP')} ${startingHp(c.id as CharacterClass, 0)}`)));
      continue;
    }
    const def = c.kind === 'card' ? cardDef(c.id) : relicDef(c.id);
    box.appendChild(el('div', { class: `update-balance-row ${c.dir}` },
      el('div', { class: 'update-balance-name' }, el('span', { class: 'update-balance-dir' }, mark), el('b', {}, def.name), rarityTag(def.rarity)),
      el('div', { class: 'update-balance-before' }, ...costChip(c.beforeCost), kwDesc(tDesc(c.before))),
      el('div', { class: 'update-balance-after' }, ...costChip(c.beforeCost === undefined ? undefined : (def as { cost: number }).cost), kwDesc(def.description))));
  }
  return box;
}

// 고른 등반 단계는 화면 밖에 둔다 (2026-12-07). 전에는 renderTitle 안의 변수라, 고른 뒤 제목이 다시 그려지면
// (무거운 그림 로딩·계정 상태 갱신 — main.ts) 말없이 "기본"으로 돌아가 A10을 고르고도 A0 런이 시작됐다.
// 테스터가 A10을 깨고 무한 던전 60웨이브를 갔는데 A0 점수(배율 없음)로 나온 일. 마지막 고른 단계는 다음에도 기억한다.
const LAST_ASC_KEY = 'dod_last_asc';
function readLastAscension(): number {
  try { const v = parseInt(localStorage.getItem(LAST_ASC_KEY) ?? '0', 10); return Number.isFinite(v) && v > 0 ? v : 0; } catch { return 0; }
}
function writeLastAscension(v: number): void {
  try { localStorage.setItem(LAST_ASC_KEY, String(v)); } catch { /* ignore */ }
}

export function renderTitle(): HTMLElement {
  const unlockedMax = getUnlockedMax();
  let selectedAscension = Math.min(readLastAscension(), unlockedMax);

  const wrapper = el('div', { class: 'title-screen' });

  const rebuild = () => {
    wrapper.innerHTML = '';
    append();
  };

  const append = () => {
    wrapper.appendChild(el('h1', {}, t('덱 오브 던전')));
    wrapper.appendChild(el('div', { class: 'subtitle' }, t('덱빌더 로그라이트')));
    // 기간 한정 계절 장식 (season.ts) — 눈과 배지
    for (const bit of seasonTitleBits()) wrapper.appendChild(bit);

    // 앱 새 버전 (app-update.ts) — 앱에서만, 설치된 versionCode가 낮을 때
    loadAppBuild(() => { if (wrapper.isConnected) rebuild(); });
    if (needsAppUpdate()) wrapper.appendChild(appUpdateCard(rebuild));

    // 주간 업데이트로 새로 열린 것 (release.ts) — 지난번에 본 뒤로 열린 걸 한 번 알린다
    const news = pendingUpdateNews();
    if (news) wrapper.appendChild(updateNewsCard(news, () => { playSfx('click'); markUpdateSeen(); rebuild(); }));
    else if (!needsAppUpdate() && shouldAskRating()) wrapper.appendChild(rateCard(rebuild));

    // Daily attendance
    const att = checkAttendance();
    const attEl = el('div', {
      class: `attendance-badge ${att.isNew ? 'new' : ''}`,
    });
    attEl.innerHTML = att.isNew
      ? `🔥 ${t('연속 출석')} ${att.streak}${t('일')} · ${t('총')} ${att.totalDays}${t('일')}`
      : `📅 ${t('연속 출석')} ${att.streak}${t('일')}`;
    wrapper.appendChild(attEl);

    // 언락 진행도 표시 (벌어서 여는 콘텐츠 X% — unlocks.ts contentProgress)
    const allCards = Object.values(CARD_DEFS).filter((c) => !isCurseLike(c.id));
    const prog = contentProgress(allCards, RELIC_LIST);
    if (prog.pct < 100) {
      // 카드·유물 단계는 퍼센트에만 넣는다 — "카드 2/11"로 적으면 카드가 270장인데 무슨 뜻인지 알 수 없었다
      const partLabel: Partial<Record<ContentPart, string>> = { classes: t('직업'), modes: t('모드'), ascension: t('등반') };
      const detail = (Object.keys(partLabel) as ContentPart[])
        .filter((k) => prog.parts[k].total > 0)
        .map((k) => {
          // 처음부터 열린 직업 셋은 퍼센트에는 안 들어가지만(unlocks.ts), 여기 적는 수에는 넣는다 —
          // 네 직업을 쓸 수 있는데 "직업 1/4"로 나왔다 (2026-12-29)
          const free = k === 'classes' ? STARTER_CLASSES.length : 0;
          return `${partLabel[k]!} ${prog.parts[k].unlocked + free}/${prog.parts[k].total + free}`;
        })
        .join(' · ');
      const box = el('div', {
        className: 'title-progress',
        style: {
          color: 'var(--muted)',
          fontSize: '11px',
          marginBottom: '8px',
          padding: '4px 10px',
          border: '1px solid var(--border)',
          borderRadius: '6px',
          background: 'rgba(0,0,0,0.2)',
          textAlign: 'center',
        },
      }, '');
      box.innerHTML = `${ic('unlock')} ${t('컨텐츠')} ${prog.pct}% ${t('해금됨')}<div style="opacity:.8">${detail}</div>`;
      wrapper.appendChild(box);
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
              writeLastAscension(lvl);
              rebuild();
            },
          },
          lvl === 0 ? t('기본') : `A${lvl}`,
        );
        btnRow.appendChild(btn);
      }
      // 열 수 있는 끝까지 왔는데 아직 안 나온 등반이 있으면 (release.ts) — 다음 단계가 언제 나오는지
      const relMax = releasedMaxAscension();
      if (unlockedMax >= relMax && relMax < 10) {
        const soon = el('button', { class: 'asc-soon', 'aria-disabled': 'true', style: { minWidth: '36px', padding: '4px 8px' } });
        soon.innerHTML = `${ic('question')} A${relMax + 1}~`;
        btnRow.appendChild(soon);
      }
      wrapper.appendChild(btnRow);
      if (unlockedMax >= relMax && relMax < 10) {
        wrapper.appendChild(el('div', { class: 'asc-soon-note' }, `A${relMax + 1}~A10 · ${ascensionReleaseLabel(relMax + 1)}`));
      }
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
            markUpdateSeen(); // 새 직업은 캐릭터 선택의 NEW로 이어서 보인다
            pendingSeed = Math.floor(Math.random() * 1e9);
            pendingAscension = selectedAscension;
            setScreen('character_select');
          },
        },
        selectedAscension > 0 ? `${t('새 게임 시작')} (A${selectedAscension})` : t('새 게임 시작'),
      ),
    );

    // 안드로이드 브라우저에서만. 모드 버튼 아래에 두면 영어 작은 폰에서 화면 밖이다
    const store = storeLink();
    if (store) wrapper.appendChild(store);

    // 던전을 처음 깰 때까지 (first-quests.ts)
    wrapper.append(...questPanel());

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
    hbPanel.appendChild(menuBtn(`${ic('box')} ${t('백업·동기화')}`, 'sync'));
    hbPanel.appendChild(menuBtn(`${ic('gear')} ${t('설정')}`, 'settings'));
    {
      const fb = el('button', { class: 'hb-item', onClick: () => { playSfx('click'); hbWrap.classList.remove('open'); openFeedback(); } });
      fb.innerHTML = `${ic('tip')} ${t('의견·버그 보내기')}`;
      hbPanel.appendChild(fb);
    }
    hbWrap.appendChild(hbPanel);
    wrapper.appendChild(hbWrap);

    // 계정 (2026-12-02) — 닉네임(없으면 "로그인"·"닉네임 정하기"). 누르면 계정 화면.
    const acc = cachedAccount();
    const accBtn = el('button', { class: 'title-account-btn', onClick: () => { playSfx('click'); openAccount('title'); } });
    // "게스트"는 닉네임 아래 줄에 — 한 줄에 붙이면 휴대폰에서 "Hero_1…"로 잘리고 게스트 표시가 사라졌다 (2026-12-10 휴대폰 점검)
    accBtn.innerHTML = `<span class="title-account-name">${ic('mask')} ${acc?.nickname ?? (acc ? t('닉네임 정하기') : t('로그인'))}</span>${acc?.kind === 'anonymous' ? `<span class="title-account-guest">${t('게스트')}</span>` : ''}`;
    wrapper.appendChild(accBtn);

    const row2 = el('div', { style: { display: 'flex', gap: '8px', marginTop: '6px', justifyContent: 'center', flexWrap: 'wrap' } });
    // 모드는 기본 던전을 깨야 열린다 (mode-unlocks.ts). 잠긴 버튼은 자물쇠로 보이고, 누르면 조건을 알린다.
    const lockNote = el('div', { class: 'mode-lock-note' });
    const modeBtn = (icon: string, mode: GameMode) => {
      if (isModeUnlocked(mode)) return accentBtn(`${ic(icon)} ${modeName(mode)}`, mode);
      const b = el('button', {
        class: 'mode-locked', 'aria-disabled': 'true',
        onClick: () => { lockNote.textContent = `${modeName(mode)} — ${modeLockText(mode)}`; },
      });
      // 아직 안 나온 모드는 자물쇠 대신 물음표 (release.ts)
      b.innerHTML = `${ic(isModeReleased(mode) ? 'lock' : 'question')} ${modeName(mode)}`;
      return b;
    };
    row2.appendChild(modeBtn('daily', 'daily'));
    row2.appendChild(modeBtn('sword', 'challenge'));
    row2.appendChild(modeBtn('crown', 'tower'));
    row2.appendChild(modeBtn('trophy', 'leaderboard'));
    wrapper.appendChild(row2);
    wrapper.appendChild(lockNote);

    // Card frame — 뒷면 미리보기와 이름을 보여 주는 버튼, 누르면 뒷면 격자에서 고른다 (frame-picker.ts)
    const currentFrame = FRAMES.find((f) => f.id === getCardFrame()) ?? FRAMES[0];
    const frameBox = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '8px' },
    });
    frameBox.appendChild(el('span', { style: { color: 'var(--muted)', fontSize: '12px' } }, t('카드 프레임')));
    const frameBtn = el('button', { class: 'frame-open-btn', onClick: () => openFramePicker(() => rebuild()) });
    frameBtn.appendChild(el('span', { class: 'frame-back-preview', style: { backgroundImage: cardBackUrl(currentFrame.id) } }));
    frameBtn.appendChild(el('span', {}, `${currentFrame.name} ▸`));
    frameBox.appendChild(frameBtn);
    wrapper.appendChild(frameBox);

    // Title (칭호) selector
    const selectedTitle = getSelectedTitle();
    const titleBox = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '6px' },
    });
    titleBox.appendChild(el('span', { style: { color: 'var(--muted)', fontSize: '12px' } },
      `${t('칭호')} ${getEarnedCount()}/${visibleTitles().length}`));
    const titleSelect = document.createElement('select');
    titleSelect.className = 'frame-select';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = t('칭호 없음');
    noneOpt.selected = selectedTitle === null;
    titleSelect.appendChild(noneOpt);
    for (const ti of visibleTitles()) {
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
