import { CH4_BOSS_ENCOUNTERS, enemyName } from '../content/enemies';
import { el, isTouchOnly } from './dom';
import { setScreen, getRunOrNull, getCombatOrNull } from '../state';
import { ic } from './art';
import { t } from '../i18n';
import { ALL_MODES, MODE_UNLOCK_ASC, modeName } from '../mode-unlocks';
import { TOWER_SLOTS, TOWER_FLOORS, TOWER_LEVELS } from '../tower';
import { GROWTH_MAXHP, GROWTH_RELIC_EVERY } from '../tower-growth';
import { STATUS_GLOSSARY, statusMeaning, STATUS_ICON } from './keywords';
import { STATUS_INFO } from '../combat/statuses';

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
}

type HelpLine = string | { text: string; highlight?: boolean };

export function renderHelp(): HTMLElement {
  const wrapper = el('div', { class: 'help-screen' });

  const helpTitle = el('h1', { style: { color: 'var(--accent)', margin: '0' } });
  helpTitle.innerHTML = `${ic('question')} ${t('도움말')}`;
  wrapper.appendChild(helpTitle);
  wrapper.appendChild(
    el('div', { style: { color: 'var(--muted)', fontSize: '13px', marginBottom: '8px' } },
      t('한 번 훑어보면 게임 진행이 훨씬 쉬워집니다.')),
  );

  wrapper.appendChild(section(`${ic('card')} ${t('카드 사용법')}`, [
    t('카드는 화면 아래쪽 "핸드"에 보입니다. 좌상단의 노란 숫자가 비용(에너지).'),
    `${t('카드 종류는 3가지:')} ${ic('sword')} ${t('공격')} / ${ic('shield')} ${t('방어')} / ${ic('sparkle')} ${t('효과')}.`,
    `${ic('poison')} ${t('저주 카드: 이벤트에서 획득. 사용 불가, 덱만 차지. (부식: HP-2, 의심: 약화+1, 기생충: 소멸 불가)')}`,
    `${ic('sparkle')} ${t('축복 카드: 이벤트 보상. 0코스트 강력 효과, 소멸.')}`,
    `${t('빨간 자물쇠(')}${ic('lock')}${t(')가 뜨면 에너지 부족 — 못 씀.')}`,
    t('카드에 적힌 키워드:'),
    t('  • 소멸: 사용 후 영구 제거 (보라 디졸브)'),
    t('  • 선천: 항상 첫 핸드에 들어옴'),
    t('  • 유지: 턴 종료해도 핸드에 남음'),
    t('  • 영구 +N: 사용/처치 시마다 데미지가 영구히 증가 (런 끝까지 누적)'),
    t('  • 이번 턴 N번째 이후 / 직전이 OO면: 콤보 조건 — 순서 맞춰 내면 추가 효과'),
    t('  • 데미지 = N × …: 누적 공격 수나 이번 턴 카드 수에 비례'),
  ]));

  wrapper.appendChild(section(`${ic('star')} ${t('카드 강화 (모닥불 대장간)')}`, [
    t('모닥불에서 카드를 강화하면 더 강해집니다.'),
    t('  • ★ 강화 (+): 효과/수치 상승'),
    t('  • ★★ 이중 강화 (++): 한 번 더 강화 (금색). 데미지/방어/회복 추가 +,'),
    t('    상태이상·드로우·에너지도 추가 상승.'),
    t('모바일에선 대장간에서 카드를 한 번 탭하면 미리보기, 다시 탭하면 확정.'),
  ]));

  wrapper.appendChild(section(`${ic('star')} ${t('카드 타게팅 — 중요!')}`, [
    t('적을 직접 지정하는 카드(예: 검격, 산탄)는:'),
    { text: t('  ① 카드를 한 번 탭/클릭 → 카드가 위로 떠오름 (선택됨)'), highlight: true },
    { text: t('  ② 그 다음 공격할 적을 탭/클릭 → 발동'), highlight: true },
    t('적 1마리만 남아있으면 ②번 자동으로 처리됨.'),
    t('전체 공격(회전 참격) / 자기 강화(가드, 검의 정수) 같은 건 한 번 탭으로 즉시 발동.'),
  ]));

  wrapper.appendChild(section(`${ic('lightning')} ${t('에너지')} &amp; ${t('턴')}`, [
    t('매 턴 시작 시 에너지 3 충전 (좌측 노란 구슬).'),
    t('카드 비용만큼 에너지 소모. 모자라면 못 씀.'),
    isTouchOnly() ? t('턴 종료(우측 버튼 또는 왼쪽으로 밀기) → 적이 행동 → 다음 턴.') : t('턴 종료(우측 버튼 또는 E키) → 적이 행동 → 다음 턴.'),
    t('남은 에너지는 이월 안 됨.'),
  ]));

  wrapper.appendChild(section(`${ic('shield')} ${t('방어도 & 적 의도')}`, [
    t('적 머리 위 표시가 "다음 턴 행동 예고":'),
    `  ${ic('sword')} ${t('숫자 = 공격 (수치는 취약/약화/힘 적용된 실제 데미지)')}`,
    `  ${ic('shield')} ${t('= 방어 / ↑ = 자기 강화 / ↓ = 디버프')}`,
    `${t('내 방어도(')}${ic('shield')}${t(')로 다 막히면 적 의도가 푸르게 표시됨 (안전!).')}`,
    t('방어도는 다음 턴 시작 시 사라짐 — 매 턴 새로 쌓아야 함.'),
  ]));

  // 뜻은 카드 설명 창·처음 본 상태 안내와 같은 정의(keywords.ts)에서 읽는다 — 여기 따로 적으면 어긋난다
  wrapper.appendChild(section(`${ic('sparkle')} ${t('상태이상')}`, [
    isTouchOnly() ? t('전투에서 상태 아이콘을 누르면 남은 턴·누적 총량까지 뜹니다.') : t('전투에서 상태 아이콘에 마우스를 올리면 남은 턴·누적 총량까지 뜹니다.'),
    ...STATUS_GLOSSARY.map((key) => `  ${STATUS_ICON[key] ?? '•'} <b class="kw kw-${key}">${escapeHtml(STATUS_INFO[key].name)}</b>: ${escapeHtml(statusMeaning(key) ?? STATUS_INFO[key].description)}`),
  ]));

  wrapper.appendChild(section(`${ic('star')} ${t('맵 노드')}`, [
    `${ic('sword')} ${t('전투 — 일반 몬스터, 골드+카드 보상')}`,
    `${ic('skull')} ${t('엘리트 — 강한 적, 희귀 유물 보상.')} ${t('챕터당 첫 엘리트에서')} ${ic('key')} ${t('키 드롭')}`,
    `${ic('fire')} ${t('모닥불 — 휴식(HP)/대장간(강화)/정화(제거)/복제 중 1택')}`,
    `${ic('gold')} ${t('보물 — 무료 골드+카드 선택')}`,
    `${ic('cart')} ${t('상점 — 카드·유물 구매, 카드 제거')}`,
    `${ic('question')} ${t('이벤트 — 선택지에 따라 다른 결과')}`,
    `${ic('crown')} ${t('보스 — 챕터 보스. 처치 시 보스 유물 1개 선택')}`,
    `📌 ${t('핀 — 바로 갈 수 없는 먼 칸을 누르면 핀이 꽂히고, 지금 칸에서 그 칸까지 갈 수 있는 길이 빛납니다. 그 길 아래쪽 칸을 하나 더 누르면 그 칸을 거치는 길로 좁혀지고, 꽂힌 칸을 다시 누르면 빠집니다. 바로 갈 수 있는 칸은 길게 눌러 꽂습니다.')}`,
  ]));

  wrapper.appendChild(section(`${ic('key')} ${t('진엔딩 (키 시스템)')}`, [
    t('각 챕터 첫 엘리트에서 키 1개 획득:'),
    t('  • 챕터 1 → 의지의 열쇠'),
    t('  • 챕터 2 → 감정의 열쇠'),
    t('  • 챕터 3 → 육체의 열쇠'),
    t('키 3개 모두 모은 채로 챕터 3 보스 클리어 → 진엔딩 도전 가능.'),
    t('진엔딩(챕터 4)은 짧지만 강력한 보스({bosses} 중 하나)가 기다림. 빌드 잘 짜고 가기.').replace('{bosses}', CH4_BOSS_ENCOUNTERS.map((e) => enemyName(e[0])).join(' / ')),
  ]));

  // 모드와 해금 (2026-12-02) — 숫자는 정의(mode-unlocks.ts, tower.ts, tower-growth.ts)에서 읽는다
  wrapper.appendChild(section(`${ic('lock')} ${t('모드 해금')}`, [
    t('처음에는 본편만 열려 있고, 등반을 깨면 모드가 열립니다:'),
    ...ALL_MODES.map((m) => `  • ${modeName(m)} — ${t('등반 A{n} 클리어').replace('{n}', String(MODE_UNLOCK_ASC[m]))}`),
  ]));

  wrapper.appendChild(section(`${ic('crown')} ${t('무한 던전')}`, [
    t('3챕터를 깬 직후(갈림길·엔딩 화면)에 그 덱 그대로 들어갑니다. 끝이 없고, 웨이브마다 적이 강해집니다.'),
    t('웨이브 보상으로 힘·민첩·단련·독술·판금 등을 쌓아 성장합니다. 기록은 리더보드에 등록.'),
  ]));

  wrapper.appendChild(section(`${ic('crown')} ${t('시련의 탑')}`, [
    t('3챕터를 깬 런의 결과 화면에서 "덱 저장" — 모두 합쳐 {n}칸, 덱·유물·최대 HP·에너지를 남깁니다.').replace('{n}', String(TOWER_SLOTS)),
    t('제목 화면 → 시련의 탑 → 덱과 단계를 골라 {w}층. 캐릭터 선택은 없습니다.').replace('{w}', String(TOWER_FLOORS)),
    t('N단계를 깨면 다음 단계가 열립니다 (최대 {n}단계).').replace('{n}', String(TOWER_LEVELS)),
    { text: t('어떤 단계를 그 덱으로 처음 깨면 덱이 자랍니다: 카드 추가·강화·제거·최대 HP +{hp}, {r}의 배수 단계는 유물.')
      .replace('{hp}', String(GROWTH_MAXHP)).replace('{r}', String(GROWTH_RELIC_EVERY)), highlight: true },
    t('리더보드는 무한 던전과 따로입니다 (단계 → 층 순).'),
  ]));

  // 단축키는 키보드가 있는 PC에서만 보인다 (앱·폰에는 필요 없다)
  if (!isTouchOnly()) wrapper.appendChild(section(`${ic('lightning')} ${t('핫키 (PC)')}`, [
    t('1~9 — 핸드 N번째 카드 선택/사용'),
    t('E 또는 Space — 턴 종료 (카드 선택 중이면 타겟 확정)'),
    t('Tab — 적 타겟 순환 (적 여러 마리일 때)'),
    t('Esc — 선택 해제'),
  ]));

  wrapper.appendChild(section(`${ic('potion_small')} ${t('포션')}`, [
    t('전투 승리 시 30~50% 확률로 드롭 (최대 3개 보유).'),
    t('포션을 누르면 설명 창이 뜨고, 마시기로 사용 (취소 가능).'),
    t('적에게 쓰는 포션(독/화염 등)은 빨갛게 깜빡이는 적을 눌러 사용.'),
  ]));

  wrapper.appendChild(section(`${ic('gem')} ${t('유물')}`, [
    t('영구 효과를 주는 아이템. 한 번 얻으면 런 끝까지 발동.'),
    t('엘리트/상점/이벤트/보상에서 획득.'),
    t('엘리트 유물: 엘리트 전투에서만 드롭. 클래스 전용 유물 포함.'),
    `${ic('lightning')} ${t('시너지: 특정 유물 2개를 함께 보유하면 추가 효과 발동! (금색 테두리)')}`,
    t('보스 유물(노란색)은 챕터 클리어 시 3개 중 1개 선택 — 매우 강력.'),
  ]));

  wrapper.appendChild(section(`${ic('card')} ${t('도감 보상')}`, [
    t('카드와 유물을 발견할수록 시작 보너스가 해금됩니다.'),
    t('25% (31개) — 시작 골드 +30'),
    t('50% (62개) — 시작 최대HP +5'),
    t('75% (93개) — 시작 에너지 +1'),
  ]));

  wrapper.appendChild(section(`${ic('medal')} ${t('도전과제 보상')}`, [
    t('도전과제를 달성할수록 칭호와 시작 보너스를 얻습니다.'),
    `${t('3개 —')} ${ic('star')} ${t('이제 좀 알겠어 (시작 골드 +20)')}`,
    `${t('8개 —')} ${ic('sword')} ${t('몇 번 죽어봤지 (시작 최대HP +3)')}`,
    `${t('15개 —')} ${ic('fire')} ${t('여긴 내 앞마당이야 (시작 골드 +30)')}`,
    `${t('22개 —')} ${ic('crown')} ${t('이름은 남는다')}`,
    t('칭호는 적 도감·숙련도·등반 등으로도 얻습니다. 제목 화면에서 장착할 수 있고, 리더보드에 표시됩니다.'),
  ]));

  const backScreen = getCombatOrNull() ? 'combat' as const : getRunOrNull() ? 'map' as const : 'title' as const;
  const backLabel = backScreen === 'combat' ? t('← 전투로') : backScreen === 'map' ? t('← 맵으로') : t('← 제목으로');
  wrapper.appendChild(
    el('button', { style: { marginTop: '20px' }, onClick: () => setScreen(backScreen) }, backLabel),
  );

  return wrapper;
}

function section(title: string, lines: HelpLine[]): HTMLElement {
  const box = el('div', { class: 'help-section' });
  const titleEl = el('div', { class: 'help-section-title' });
  titleEl.innerHTML = title;
  box.appendChild(titleEl);
  const body = el('div', { class: 'help-section-body' });
  for (const item of lines) {
    if (typeof item === 'string') {
      const line = el('div', { class: 'help-line' });
      line.innerHTML = item;
      body.appendChild(line);
    } else {
      const cls = 'help-line' + (item.highlight ? ' highlight' : '');
      const line = el('div', { class: cls });
      line.innerHTML = item.text;
      body.appendChild(line);
    }
  }
  box.appendChild(body);
  return box;
}
