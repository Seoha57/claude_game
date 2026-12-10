import { el } from './dom';
import { setScreen } from '../state';
import { releasedAchievements, ALL_CLASSES, getUnlockedSet, resetAchievements, reconcileAchievements, getCharClearStatus, getAchievementTitle, ACHIEVEMENT_TITLES } from '../achievements';
import { isClassReleased } from '../release';
import { visibleTitles, getSelectedTitle, getEarnedCount } from '../titles';
import type { AchievementDef } from '../achievements';
import type { CharacterClass } from '../types';
import { CHARACTER_SVG, ACHIEVEMENT_SVG, TITLE_SVG, artEl, ic } from './art';
import { t } from '../i18n';

const CHAR_LABEL: Record<CharacterClass, string> = {
  get swordmaster() { return t('검사'); },
  get gunner() { return t('총잡이'); },
  get fighter() { return t('격투가'); },
  get magician() { return t('마법사'); },
  get priest() { return t('성직자'); },
  get thief() { return t('도적'); },
  get summoner() { return t('정령술사'); },
  get engineer() { return t('공학자'); },
  get gambler() { return t('갬블러'); },
  get blood_mage() { return t('혈술사'); },
  get knight() { return t('방패기사'); },
  get bard() { return t('음유시인'); },
};

const CATEGORY_ICON: Record<AchievementDef['category'], string> = {
  progression: 'progress', character: 'mask', difficulty: 'mountain', combat: 'sword', collection: 'box',
};
const CATEGORY_TEXT: Record<AchievementDef['category'], string> = {
  get progression() { return t('진행'); }, get character() { return t('캐릭터'); }, get difficulty() { return t('등반'); }, get combat() { return t('전투'); }, get collection() { return t('수집'); },
};

export function renderAchievements(): HTMLElement {
  // 화면 진입 시 기록 기반으로 도전과제 소급 보정 (누락분 자동 채움)
  reconcileAchievements();

  const wrapper = el('div', { class: 'achievements-screen' });

  const rebuild = () => {
    reconcileAchievements();
    wrapper.innerHTML = '';
    appendContent();
  };

  const appendContent = () => {
    const unlocked = getUnlockedSet();
    // 출시 주차 전의 업적은 숨긴다(10주차 적·6주차 유물에 걸린 것) — 할 수 없는 것을 세면 다 못 채운다.
    const shown = releasedAchievements();
    const total = shown.length;
    const done = shown.filter((a) => unlocked.has(a.id)).length;

    const h1 = el('h1', { style: { color: 'var(--accent)', margin: '0' } });
    h1.innerHTML = `${ic('medal')} ${t('도전과제')}`;
    wrapper.appendChild(h1);
    wrapper.appendChild(
      el('div', { class: 'achievements-progress' }, `${done} / ${total} ${t('달성')}`),
    );

    // Progress bar
    const bar = el('div', { class: 'ach-progress-bar' });
    bar.appendChild(el('div', { class: 'ach-progress-fill', style: { width: `${(done / total) * 100}%` } }));
    wrapper.appendChild(bar);

    // 칭호 표시 — 장착한 칭호가 있으면 그것을, 없으면 업적 수로 얻은 칭호를 보여준다
    const equipped = getSelectedTitle();
    const title = getAchievementTitle();
    const TITLE_KEYS = ['beginner', 'veteran', 'conqueror', 'legend'];
    const nextTitle = ACHIEVEMENT_TITLES.find((x) => x.threshold > done);
    const titleIdx = equipped
      ? TITLE_KEYS.indexOf(equipped.id)
      : (title ? ACHIEVEMENT_TITLES.findIndex((x) => x.name === title.name) : -1);
    const titleRow = el('div', {
      style: { color: 'var(--accent)', fontSize: '14px', margin: '8px 0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' },
    });
    const shownName = equipped ? equipped.name : title?.name;
    if (shownName) {
      if (titleIdx >= 0) titleRow.appendChild(artEl(TITLE_SVG[TITLE_KEYS[titleIdx]], 20));
      else if (equipped) titleRow.appendChild(document.createTextNode(equipped.emoji));
      titleRow.appendChild(document.createTextNode(`${t('칭호')}: ${t(shownName)}`));
    } else {
      titleRow.textContent = t('칭호 없음');
    }
    wrapper.appendChild(titleRow);
    wrapper.appendChild(el('div', { style: { color: 'var(--muted)', fontSize: '12px', textAlign: 'center' } },
      `${t('칭호 수집')} ${getEarnedCount()} / ${visibleTitles().length} · ${t('제목 화면에서 변경')}`));
    if (nextTitle) {
      const nextIdx = ACHIEVEMENT_TITLES.indexOf(nextTitle);
      const nextRow = el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' } });
      nextRow.appendChild(document.createTextNode(`${t('다음 칭호')}: `));
      if (nextIdx >= 0) nextRow.appendChild(artEl(TITLE_SVG[TITLE_KEYS[nextIdx]], 14));
      nextRow.appendChild(document.createTextNode(`${t(nextTitle.name)} (${nextTitle.threshold - done}${t('개 더 달성')})`));
      wrapper.appendChild(nextRow);
    }

    // Group by category
    const categories: AchievementDef['category'][] = ['progression', 'character', 'difficulty', 'combat', 'collection'];
    for (const cat of categories) {
      const items = shown.filter((a) => a.category === cat);
      if (items.length === 0) continue;
      const catH3 = el('h3', { class: 'ach-category' });
      catH3.innerHTML = `${ic(CATEGORY_ICON[cat])} ${t(CATEGORY_TEXT[cat])}`;
      wrapper.appendChild(catH3);
      // 캐릭터 카테고리 위에 캐릭별 클리어/진엔딩 현황 칩
      if (cat === 'character') {
        const status = getCharClearStatus();
        // 안 나온 직업은 칩도 숫자도 빼다 (2026-12-11)
        const shown = ALL_CLASSES.filter((c) => isClassReleased(c));
        const clearCount = shown.filter((c) => status.clear[c]).length;
        const trueCount = shown.filter((c) => status.trueClear[c]).length;
        wrapper.appendChild(
          el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '6px' } },
            `${t('클리어')} ${clearCount}/${shown.length} · ${t('진엔딩')} ${trueCount}/${shown.length}`),
        );
        const chips = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' } });
        for (const c of shown) {
          const cleared = status.clear[c];
          const trueCleared = status.trueClear[c];
          const chip = el('div', {
            style: {
              padding: '3px 8px', borderRadius: '6px', fontSize: '12px',
              display: 'inline-flex', alignItems: 'center', gap: '3px',
              border: `1px solid ${cleared ? 'var(--good)' : 'var(--border)'}`,
              background: cleared ? 'rgba(80,180,80,0.12)' : 'transparent',
              color: cleared ? 'var(--fg)' : 'var(--muted)',
              opacity: cleared ? '1' : '0.55',
            },
            title: trueCleared ? t('진엔딩 클리어') : cleared ? t('일반 클리어') : t('미클리어'),
          });
          chip.appendChild(artEl(CHARACTER_SVG[c], 14));
          const chipLabel = el('span', {});
          chipLabel.innerHTML = `${t(CHAR_LABEL[c])} ${trueCleared ? ic('trophy') : cleared ? '✓' : '—'}`;
          chip.appendChild(chipLabel);
          chips.appendChild(chip);
        }
        wrapper.appendChild(chips);
      }
      const grid = el('div', { class: 'ach-grid' });
      for (const a of items) {
        grid.appendChild(renderAchievementCard(a, unlocked.has(a.id)));
      }
      wrapper.appendChild(grid);
    }

    // Footer
    const footer = el('div', { style: { display: 'flex', gap: '10px', marginTop: '20px' } });
    footer.appendChild(el('button', { onClick: () => setScreen('title') }, t('← 제목으로')));
    footer.appendChild(el('button', {
      style: { background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' },
      onClick: () => {
        if (confirm(t('도전과제 기록을 모두 초기화합니다. 계속할까요?'))) {
          resetAchievements();
          rebuild();
        }
      },
    }, t('도전과제 초기화')));
    wrapper.appendChild(footer);
  };

  appendContent();
  return wrapper;
}

function renderAchievementCard(a: AchievementDef, unlocked: boolean): HTMLElement {
  const iconEl = el('div', { class: 'ach-emoji' });
  if (unlocked) {
    const svg = ACHIEVEMENT_SVG[a.id];
    if (svg) iconEl.innerHTML = svg;
    else iconEl.textContent = a.emoji;
  } else {
    iconEl.innerHTML = ic('lock');
  }
  return el(
    'div',
    { class: `ach-card ${unlocked ? 'unlocked' : 'locked'}` },
    iconEl,
    el(
      'div',
      { class: 'ach-text' },
      el('div', { class: 'ach-title' }, unlocked ? a.title : '???'),
      el('div', { class: 'ach-desc' }, a.description),
    ),
  );
}
