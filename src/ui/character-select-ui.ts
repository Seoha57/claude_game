import { el, actionBar } from './dom';
import { startNewRun, setScreen, startingHp, starterDeck, startRelics } from '../state';
import { ALT_STARTS, isAltStartUnlocked, type StartId } from '../content/alt-starts';
import { getEffectiveDef } from '../content/cards';
import type { CharacterClass } from '../types';
import { CHARACTER_SVG, CARD_TYPE_SVG, ic } from './art';
import { getSeenEpilogues } from '../codex';
import { epilogueText } from '../content/epilogues';
import type { EpilogueKind } from '../content/epilogues';
import { relicDef } from '../content/relics';
import { playSfx } from '../audio';
import { storeLink } from './store-link';
import { CHALLENGE_KEY, type ChallengeLink } from '../app-link';
import { t } from '../i18n';
import { getMastery, MASTERY_TIERS, loadStats, type Mastery } from '../stats';
import { isClassUnlocked, classLockText, CLASS_UNLOCK_RUNS, RECOMMENDED_CLASS, isBeginner } from '../class-unlocks';
import { isClassReleased, classReleaseLabel, RELEASES, isAllContent, classReleaseStage, isAltStartReleased } from '../release';

/** 숙련 점수를 어떻게 얻는지 — 테스터가 "레벨은 뭐람" 하고 물었다(2026-12-04). 점수 셈은 stats.ts getMastery와
 *  같고, 지금 이 직업의 내역(엔딩 몇 번, 최고 등반)을 옆에 붙인다. 숫자는 손으로 적지 않고 정의에서 읽는다. */
function masteryHow(m: Mastery): HTMLElement {
  const box = el('details', { class: 'cs-mastery-how' });
  box.appendChild(el('summary', {}, t('숙련 점수 얻는 법')));
  // 점수 조각("+(단계+1)점")과 칭호 하나하나는 줄 중간에서 끊기지 않게 — 영어가 길어 휴대폰에서 "+ / (Level+1)"로 갈렸다
  const nb = (txt: string) => el('span', { class: 'cs-nowrap' }, txt);
  const row = (label: string, pts: string, now: string) =>
    el('div', { class: 'cs-mastery-row' }, el('span', {}, `${label} `, nb(pts)), el('span', { class: 'cs-mastery-now' }, now));
  box.appendChild(row(t('3챕터 보스 처치'), `+1${t('점')}`, `${m.wins}${t('번')}`));
  box.appendChild(row(t('진엔딩까지 가면'), `+2${t('점')} ${t('더')}`, `${m.trueWins}${t('번')}`));
  box.appendChild(row(t('깬 가장 높은 등반'), `+(${t('단계')}+1)${t('점')}`,
    m.bestAscension < 0 ? t('없음') : `A${m.bestAscension} → ${m.bestAscension + 1}${t('점')}`));
  const tiers = el('div', { class: 'cs-mastery-tiers' });
  MASTERY_TIERS.forEach((tier, i) => {
    if (i > 0) tiers.appendChild(document.createTextNode(' · '));
    tiers.appendChild(nb(`Lv.${i + 1} ${tier.title} ${tier.at}`));
  });
  box.appendChild(tiers);
  return box;
}

interface CharacterInfo {
  id: CharacterClass;
  name: string;
  subname: string;
  description: string;
  emoji: string;
  difficulty: 1 | 2 | 3;
  diffLabel: string;
  color: string;
  /** 글자에 쓸 색. 없으면 color. 혈술사의 짙은 빨강(#8b0000)은 어두운 패널 위 글자로
   *  대비가 1.6:1이라 휴대폰에서 거의 안 읽혔다. 버튼·테두리 같은 바탕에는 color를 그대로 쓴다. */
  textColor?: string;
  playstyle: string;
}

/**
 * 시작 덱 미리보기 — 실제 덱을 세서 만든다.
 * 손으로 적어뒀을 때 네 직업이 틀려 있었다 (마법사는 바뀐 10번째 카드가
 * 그대로, 공학자·갬블러는 10번째 카드가 없고 방어 카드가 5장으로,
 * 혈술사는 4/1이 3/2로).
 */
function starterCardCounts(cls: CharacterClass, start?: StartId): { name: string; type: 'attack' | 'skill' | 'power'; count: number }[] {
  const out: { name: string; type: 'attack' | 'skill' | 'power'; count: number }[] = [];
  for (const card of starterDeck(cls, start)) {
    const def = getEffectiveDef(card);
    const hit = out.find((o) => o.name === def.name);
    if (hit) hit.count++;
    else out.push({ name: def.name, type: def.type as 'attack' | 'skill' | 'power', count: 1 });
  }
  return out;
}

export const CHARACTERS: CharacterInfo[] = [
  {
    id: 'swordmaster',
    get name() { return t('검사'); },
    get subname() { return t('검술사 계열'); },
    get description() { return t('강력한 근접 검술로 적을 압도한다.'); },
    emoji: '⚔️',
    difficulty: 1,
    get diffLabel() { return t('직관적인 공격 스타일, 막을 때를 놓치면 아프다'); },
    color: '#e85040',
    get playstyle() { return t('근접 공격형'); },
  },
  {
    id: 'gunner',
    get name() { return t('총잡이'); },
    get subname() { return t('저격·포격·기계·화약·돌격'); },
    get description() { return t('다양한 총기와 폭발물로 원거리를 지배한다.'); },
    emoji: '🔫',
    difficulty: 2,
    get diffLabel() { return t('디버프와 콤보 시너지 활용이 핵심'); },
    color: '#5090d0',
    get playstyle() { return t('디버프 콤보형'); },
  },
  {
    id: 'fighter',
    get name() { return t('격투가'); },
    get subname() { return t('타격·기공·유술·격투'); },
    get description() { return t('맨손과 기의 힘으로 적을 압도한다.'); },
    emoji: '🥊',
    difficulty: 1,
    get diffLabel() { return t('높은 체력과 힘 버프로 안정적인 플레이'); },
    color: '#e0a030',
    get playstyle() { return t('힘 스케일링형'); },
  },
  {
    id: 'magician',
    get name() { return t('마법사'); },
    get subname() { return t('원소·소환·전투마법·연금·부여'); },
    get description() { return t('다양한 원소 마법으로 광역 전투에 강하다.'); },
    emoji: '🔮',
    difficulty: 3,
    get diffLabel() { return t('카드 순서와 콤보 관리 필요'); }, // 2026-12-11: 시작 HP 70으로 중간이 되어 "낮은 체력"을 뺐다
    color: '#a060e0',
    get playstyle() { return t('광역 마법형'); },
  },
  {
    id: 'priest',
    get name() { return t('성직자'); },
    get subname() { return t('성기사·권성·퇴마·복수'); },
    get description() { return t('회복과 콤보 타격, HP를 대가로 한 강타까지 다재다능한 성직자.'); },
    emoji: '⛪',
    difficulty: 1,
    get diffLabel() { return t('회복이 풍부해 실수를 만회하기 쉬움'); },
    color: '#e0d060',
    get playstyle() { return t('회복 지속형'); },
  },
  {
    id: 'thief',
    get name() { return t('도적'); },
    get subname() { return t('암살·강령·인법·그림자'); },
    get description() { return t('중독과 다단히트, 그림자를 다루는 날렵한 암살자.'); },
    emoji: '🗡️',
    difficulty: 3,
    get diffLabel() { return t('중독·민첩 콤보를 굴려야 생존'); },
    color: '#60c080',
    get playstyle() { return t('중독 암살형'); },
  },
  {
    id: 'summoner',
    get name() { return t('정령술사'); },
    get subname() { return t('정령·영혼·소환·계약'); },
    get description() { return t('정령 소환과 영혼 마법으로 전투를 지배하는 정령술사. 파워 카드가 쌓일수록 강해진다.'); },
    emoji: '🪬',
    difficulty: 3,
    get diffLabel() { return t('초반이 약하고 파워 카드가 쌓여야 강해짐'); },
    color: '#60b0c0',
    get playstyle() { return t('소환 스케일형'); },
  },
  {
    id: 'engineer',
    get name() { return t('공학자'); },
    get subname() { return t('드론·기계·화력·자동화'); },
    get description() { return t('드론을 배치해 자동 화력을 구축하는 공학자. 드론 데미지는 힘에 비례해 후반 보스전에도 강력하다.'); },
    emoji: '🔧',
    difficulty: 2,
    get diffLabel() { return t('낮은 체력, 드론을 깔아 자동 화력으로 버틴다'); },
    color: '#c0a040',
    get playstyle() { return t('드론 자동화형'); },
  },
  {
    id: 'gambler',
    get name() { return t('갬블러'); },
    get subname() { return t('주사위·도박·행운·배팅'); },
    get description() { return t('운에 모든 것을 건다. 카드 효과가 날카롭지만 일정하지 않아 매 전투가 도박이다.'); },
    emoji: '🎲',
    difficulty: 3,
    get diffLabel() { return t('랜덤 기반 고위험/고보상, 운이 곧 전략'); },
    color: '#d0a060',
    get playstyle() { return t('랜덤 배팅형'); },
  },
  {
    id: 'blood_mage',
    get name() { return t('혈술사'); },
    get subname() { return t('사혈·흡혈·혈갑·출혈'); },
    get description() { return t('HP를 자원으로 소모하고, 흡혈로 되찾는다.'); },
    emoji: '🩸',
    difficulty: 3,
    get diffLabel() { return t('HP 관리가 핵심, 상급자 추천'); },
    color: '#8b0000',
    textColor: '#f06070',
    get playstyle() { return t('HP 소모/흡혈 순환형'); },
  },
  {
    id: 'knight',
    get name() { return t('방패기사'); },
    get subname() { return t('방벽·반격·돌진·서약'); },
    get description() { return t('방어도를 쌓아 두고, 그 방어도로 적을 짓누른다. 턴이 넘어가도 방어도 절반이 남는다.'); },
    emoji: '🛡️',
    difficulty: 2,
    get diffLabel() { return t('막을지 칠지 매 턴 고르는 재미, 버티는 힘이 좋다'); },
    color: '#5a7fa8',
    textColor: '#9cc4ec',
    get playstyle() { return t('방어 반격형'); },
  },
  {
    id: 'bard',
    get name() { return t('음유시인'); },
    get subname() { return t('선율·화음·합창·앙코르'); },
    get description() { return t('카드마다 음표(도·미·솔)가 붙어 있다. 도→미→솔 순서로 내면 선율이 이어지고, 솔까지 이으면 화음이 터진다.'); },
    emoji: '🎻',
    difficulty: 3,
    get diffLabel() { return t('손패의 순서를 짜는 퍼즐, 화음이 터지면 한 번에 몰아친다'); },
    color: '#b0619c',
    textColor: '#f0a8dc',
    get playstyle() { return t('순서 콤보형'); },
  },
];

const CARD_TYPE_ICON: Record<string, string> = { attack: ic('sword'), skill: ic('shield'), power: ic('star') };
const CARD_TYPE_COLOR: Record<string, string> = { attack: '#d05060', skill: '#5090d0', power: '#e0a030' };

// 마지막으로 시작한 직업 — 캐릭터 선택이 그 직업을 고른 채로 열린다 (2026-12-01 편의 패치).
const LAST_CLASS_KEY = 'dod_last_class';
function lastClass(): CharacterClass {
  try {
    const v = localStorage.getItem(LAST_CLASS_KEY) as CharacterClass | null;
    if (v && CHARACTERS.some((c) => c.id === v) && isClassUnlocked(v)) return v;
  } catch { /* ignore */ }
  return isBeginner() ? RECOMMENDED_CLASS : 'swordmaster';
}

// 직업마다 마지막으로 고른 시작 — 두 번째 시작(content/alt-starts.ts)을 골랐던 직업만 적는다
const LAST_START_KEY = 'dod_last_start';
function lastStarts(): Partial<Record<CharacterClass, StartId>> {
  try { return JSON.parse(localStorage.getItem(LAST_START_KEY) ?? '{}') ?? {}; } catch { return {}; }
}
function chosenStart(cls: CharacterClass): StartId | undefined {
  return isAltStartUnlocked(cls) && lastStarts()[cls] === 'alt' ? 'alt' : undefined;
}
function chooseStart(cls: CharacterClass, start: StartId | undefined): void {
  const all = lastStarts();
  if (start) all[cls] = start; else delete all[cls];
  try { localStorage.setItem(LAST_START_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}

/** 시작 고르기 — 기본과 두 번째 시작 두 칸. 아직 못 깬 직업은 여는 조건이 적힌 잠긴 칸 */
function startPicker(cls: CharacterClass, onPick: () => void): HTMLElement {
  const alt = ALT_STARTS[cls];
  const cur = chosenStart(cls);
  const open = isAltStartUnlocked(cls);
  const cell = (id: StartId | undefined, name: string, sub: string, locked = false) => {
    const b = el('button', {
      class: `cs-start-pick${cur === id && !locked ? ' on' : ''}${locked ? ' locked' : ''}`,
      onClick: () => { if (locked || cur === id) return; playSfx('click'); chooseStart(cls, id); onPick(); },
    }, el('b', {}, name), el('span', {}, sub));
    if (locked) { b.setAttribute('aria-disabled', 'true'); b.querySelector('b')!.innerHTML = `${ic('lock')} ${name}`; }
    b.setAttribute('data-start', id ?? 'base');
    return b;
  };
  return el('div', { class: 'cs-start-picks' },
    cell(undefined, t('기본 시작'), t('이 직업의 원래 덱과 유물')),
    open ? cell('alt', alt.name, alt.desc) : cell('alt', t('두 번째 시작'), t('이 직업으로 던전을 한 번 깨면 열립니다'), true));
}

/** 주간 업데이트로 나온 직업인데 아직 한 판도 안 해 봤으면 NEW (출시 때부터 있던 셋·잠긴 직업·전부 연 상태는 빼고) */
function isNewClass(cls: CharacterClass, locked: boolean): boolean {
  if (locked || isAllContent() || classReleaseStage(cls) === 0) return false;
  try { return (loadStats().perCharacter[cls]?.runs ?? 0) === 0; } catch { return false; }
}

/** 처음 온 사람에게만 붙는 "추천" (class-unlocks.ts RECOMMENDED_CLASS) */
function isRecommended(cls: CharacterClass): boolean { return cls === RECOMMENDED_CLASS && isBeginner(); }

/** 친구가 보낸 도전 링크로 들어왔는지 (main.ts가 적고, 런을 시작하면 state.ts가 지운다) — 제목 화면을 거치지 않으니 여기서 앱을 알린다 */
function fromChallengeLink(): ChallengeLink | null {
  try { return JSON.parse(sessionStorage.getItem(CHALLENGE_KEY) ?? 'null') as ChallengeLink | null; } catch { return null; }
}

export function renderCharacterSelect(seed: number, ascension: number): HTMLElement {
  let selected: CharacterClass = lastClass();

  const wrapper = el('div', { class: 'character-select-screen' });

  // 고를 때마다 통째로 다시 그린다. 휴대폰에서는 목록이 옆으로 넘기는 한 줄이라
  // 그냥 다시 그리면 맨 앞으로 튕겨서, 뒤쪽 캐릭터를 고르자마자 화면 밖으로 사라졌다.
  // 목록과 페이지의 스크롤 자리를 지켜 둔다.
  const rebuild = () => {
    const listLeft = wrapper.querySelector('.cs-list')?.scrollLeft ?? 0;
    const pageY = window.scrollY;
    wrapper.innerHTML = '';
    append();
    const list = wrapper.querySelector('.cs-list');
    if (list) list.scrollLeft = listLeft;
    if (window.scrollY !== pageY) window.scrollTo(0, pageY);
  };

  const append = () => {
    wrapper.appendChild(el('h2', { style: { color: 'var(--accent)', marginBottom: '4px' } }, t('캐릭터 선택')));
    wrapper.appendChild(el('div', { style: { color: 'var(--muted)', marginBottom: '20px', fontSize: '13px' } }, t('플레이할 직업을 선택하세요')));

    const challenge = fromChallengeLink();
    const store = challenge ? storeLink(challenge) : null;
    if (store) wrapper.appendChild(store);

    const layout = el('div', { class: 'cs-layout' });

    // ── Left: character list ──
    const list = el('div', { class: 'cs-list' });
    for (const ch of listOrder()) {
      const isSel = selected === ch.id;
      const locked = !isClassUnlocked(ch.id);
      // 아직 안 나온 직업 (release.ts) — 실루엣과 "?", 이름 대신 "???", 언제 나오는지
      if (!isClassReleased(ch.id)) {
        list.appendChild(unreleasedItem(ch.id, isSel, () => { playSfx('click'); selected = ch.id; rebuild(); }));
        continue;
      }
      const item = el(
        'div',
        {
          class: `cs-item${isSel ? ' cs-item--active' : ''}${locked ? ' cs-item--locked' : ''}`,
          style: {
            borderColor: isSel ? ch.color : '',
            background: isSel ? `${ch.color}15` : '',
            boxShadow: isSel ? `0 0 12px ${ch.color}40` : '',
          },
          onClick: () => { playSfx('click'); selected = ch.id; rebuild(); },
        },
        (() => { const s = el('span', { class: 'cs-item-emoji' }); s.innerHTML = CHARACTER_SVG[ch.id] ?? ch.emoji; return s; })(),
        el('div', { class: 'cs-item-info' },
          el('div', { class: 'cs-item-name' }, ch.name,
            ...(isNewClass(ch.id, locked) ? [el('span', { class: 'cs-new' }, 'NEW')] : []),
            ...(isRecommended(ch.id) ? [el('span', { class: 'cs-new cs-rec' }, t('추천'))] : [])),
          locked
            ? (() => { const d = el('div', { class: 'cs-item-sub cs-item-lock' }); d.innerHTML = `${ic('lock')} ${CLASS_UNLOCK_RUNS[ch.id]}${t('판')}`; return d; })()
            : el('div', { class: 'cs-item-sub' }, ch.playstyle),
        ),
        el('div', { class: 'cs-item-right' },
          locked
            ? (() => { const d = el('div', { class: 'cs-item-diff cs-item-lockmark' }); d.innerHTML = ic('lock'); return d; })()
            : el('div', {
              class: 'cs-item-diff',
              style: { color: ch.difficulty === 1 ? 'var(--good)' : ch.difficulty === 2 ? 'var(--accent)' : 'var(--bad)' },
            }, '★'.repeat(ch.difficulty) + '☆'.repeat(3 - ch.difficulty)),
          (() => {
            const m = getMastery(ch.id);
            return el('div', {
              class: m.level > 0 ? 'cs-item-mastery earned' : 'cs-item-mastery',
            }, m.level > 0 ? `Lv.${m.level}` : '—');
          })(),
        ),
      );
      item.setAttribute('data-class', ch.id);
      list.appendChild(item);
    }
    layout.appendChild(list);

    // ── Right: detail panel ──
    const ch = CHARACTERS.find(c => c.id === selected)!;
    if (!isClassReleased(ch.id)) {
      layout.appendChild(unreleasedDetail(ch.id));
      wrapper.appendChild(layout);
      const lock = el('div', { class: 'cs-start-btn cs-start-locked' });
      lock.innerHTML = `${ic('sparkle')} ${classReleaseLabel(ch.id)}`;
      wrapper.appendChild(actionBar(backButton(), lock));
      return;
    }
    const detail = el('div', { class: 'cs-detail' });

    // Header: big emoji + name
    const header = el('div', { class: 'cs-detail-header' });
    const bigEmoji = el('div', {
      class: 'cs-big-emoji',
      style: { background: `radial-gradient(circle, ${ch.color}30 0%, transparent 70%)` },
    });
    bigEmoji.innerHTML = CHARACTER_SVG[ch.id] ?? ch.emoji;
    header.appendChild(bigEmoji);
    const headerText = el('div', { class: 'cs-header-text' });
    headerText.appendChild(el('div', { class: 'cs-char-name' }, ch.name));
    headerText.appendChild(el('div', { class: 'cs-char-sub' }, ch.subname));
    const tags = el('div', { class: 'cs-tags' });
    if (isRecommended(ch.id)) tags.appendChild(el('span', { class: 'cs-tag cs-tag-rec' }, t('처음이라면 추천')));
    tags.appendChild(el('span', { class: 'cs-tag', style: { background: `${ch.color}25`, color: ch.textColor ?? ch.color, border: `1px solid ${ch.color}50` } }, ch.playstyle));
    tags.appendChild(el('span', {
      class: 'cs-tag',
      style: {
        background: ch.difficulty === 1 ? 'rgba(128,192,96,0.15)' : ch.difficulty === 2 ? 'rgba(212,160,91,0.15)' : 'rgba(208,80,96,0.15)',
        color: ch.difficulty === 1 ? 'var(--good)' : ch.difficulty === 2 ? 'var(--accent)' : 'var(--bad)',
        border: `1px solid ${ch.difficulty === 1 ? 'rgba(128,192,96,0.4)' : ch.difficulty === 2 ? 'rgba(212,160,91,0.4)' : 'rgba(208,80,96,0.4)'}`,
      },
    }, ch.difficulty === 1 ? t('쉬움') : ch.difficulty === 2 ? t('보통') : t('어려움')));
    const mastery = getMastery(ch.id);
    tags.appendChild(el('span', {
      class: 'cs-tag',
      style: {
        background: mastery.level > 0 ? 'rgba(212,160,91,0.15)' : 'rgba(255,255,255,0.05)',
        color: mastery.level > 0 ? 'var(--accent)' : 'var(--muted)',
        border: `1px solid ${mastery.level > 0 ? 'rgba(212,160,91,0.4)' : 'var(--border)'}`,
      },
    }, mastery.level > 0 ? `${t('숙련도')} Lv.${mastery.level} ${mastery.title}` : t('미숙련')));
    headerText.appendChild(tags);
    headerText.appendChild(el('div', { class: 'cs-mastery-progress' },
      mastery.nextAt === null
        ? `${t('숙련도')} ${t('최대')} · ${mastery.points}${t('점')}`
        : `${t('다음 레벨까지')} ${mastery.nextAt - mastery.points}${t('점')} (${mastery.points}/${mastery.nextAt})`));
    headerText.appendChild(masteryHow(mastery));
    header.appendChild(headerText);
    detail.appendChild(header);
    if (isAltStartReleased() && isClassUnlocked(ch.id)) detail.appendChild(startPicker(ch.id, rebuild));
    const start0 = chosenStart(ch.id);
    const [relic1, relic2] = startRelics(ch.id, start0);

    // Stats row
    const stats = el('div', { class: 'cs-stats' });
    // HP·유물 수치를 여기 따로 적어두면 어긋난다. 실제로 열 직업 전부 틀려
    // 있었고(검사 75 ↔ 72, 공학자 68 ↔ 61), 시그니처 설명 다섯 개도 옛 효과를
    // 그대로 보여주고 있었다. 전부 정의에서 읽는다.
    stats.appendChild(makeStatBox(ic('heart'), `${startingHp(ch.id, ascension, start0)}`, 'HP'));
    const startRelic = relicDef(relic1);
    const relicBox = makeStatBox(ic('gem'), startRelic.name, t('시작 유물 1'));
    relicBox.setAttribute('data-tooltip', `${startRelic.name}\n${startRelic.description}`);
    stats.appendChild(relicBox);
    stats.appendChild(makeStatBox(ic('lightning'), '3', t('에너지')));
    detail.appendChild(stats);

    // Description
    detail.appendChild(el('div', { class: 'cs-desc' }, ch.description));

    // Signature relic
    const sig = el('div', { class: 'cs-signature', style: { borderColor: `${ch.color}50`, background: `${ch.color}10` } });
    const sigTitle = el('div', { class: 'cs-sig-title', style: { color: ch.textColor ?? ch.color } });
    const sigRelic = relicDef(relic2);
    sigTitle.innerHTML = `${ic('star')} ${sigRelic.name}`;
    // 2026-12-11 "시작 화면에서는 유물 하나 있는 것처럼 보이는데 시작하면 두 개" — 이 칸이 유물이라는 말이 없었다.
    // 위 칸(시작 유물)과 이 칸, 둘 다 들고 시작한다고 적는다.
    sig.appendChild(el('div', { class: 'cs-sig-kind' }, t('두 번째 시작 유물')));
    sig.appendChild(sigTitle);
    sig.appendChild(el('div', { class: 'cs-sig-desc' }, sigRelic.description));
    detail.appendChild(sig);

    // Starter deck preview
    const deckSection = el('div', { class: 'cs-deck-section' });
    deckSection.appendChild(el('div', { class: 'cs-deck-title' }, t('시작 덱 (10장)')));
    const deckRow = el('div', { class: 'cs-deck-row' });
    for (const card of starterCardCounts(ch.id, start0)) {
      const typeColor = CARD_TYPE_COLOR[card.type];
      const cardIconEl = el('div', { class: 'cs-card-icon', style: { color: typeColor } });
      const csvg = CARD_TYPE_SVG[card.type];
      if (csvg) cardIconEl.innerHTML = csvg;
      else cardIconEl.innerHTML = CARD_TYPE_ICON[card.type];
      const cardEl = el('div', { class: `cs-card-preview ${card.type}` },
        cardIconEl,
        el('div', { class: 'cs-card-name' }, card.name),
        el('div', { class: 'cs-card-count', style: { background: `${typeColor}20`, color: typeColor } }, `×${card.count}`),
      );
      deckRow.appendChild(cardEl);
    }
    deckSection.appendChild(deckRow);
    detail.appendChild(deckSection);

    // Difficulty note
    const diffNote = el('div', { class: 'cs-diff-note' });
    diffNote.innerHTML = `${ic('tip')} ${ch.diffLabel}`;
    detail.appendChild(diffNote);

    // 엔딩 이야기 (2026-12-21) — 이 직업으로 본 에필로그. 하나라도 봤을 때만 (content/epilogues.ts)
    const seenEp = getSeenEpilogues();
    const kinds: EpilogueKind[] = ['normal', 'true'];
    const seenKinds = kinds.filter((k) => seenEp.has(`${ch.id}:${k}`));
    if (seenKinds.length) {
      const list = el('div', { class: 'cs-epilogue-list' });
      const arrow = el('span', {}, '▶');
      const head = el('div', {
        class: 'cs-epilogue-head',
        onClick: () => { const open = list.classList.toggle('open'); arrow.textContent = open ? '▼' : '▶'; },
      }, arrow, ` 📜 ${t('엔딩 이야기')} ${seenKinds.length}/${kinds.length}`);
      for (const k of kinds) {
        const label = k === 'true' ? t('진엔딩') : t('일반 엔딩');
        list.appendChild(seenEp.has(`${ch.id}:${k}`)
          ? el('div', { class: `cs-epilogue ${k}` }, el('b', {}, label), el('p', {}, epilogueText(ch.id, k)))
          : el('div', { class: 'cs-epilogue locked' }, el('b', {}, label), el('p', {}, k === 'true' ? t('진엔딩을 보면 열립니다') : t('일반 엔딩을 보면 열립니다'))));
      }
      detail.appendChild(el('div', { class: 'cs-epilogue-section' }, head, list));
    }

    layout.appendChild(detail);
    wrapper.appendChild(layout);

    // Start button — 잠긴 직업이면 대신 여는 조건 (class-unlocks.ts).
    // 화면 아래에 붙어 있다: 설명 끝에 두면 작은 폰(375×667)에서 805px 자리라 내려야 보였다 (2026-12-29)
    let start: HTMLElement;
    if (!isClassUnlocked(ch.id)) {
      start = el('div', { class: 'cs-start-btn cs-start-locked' });
      start.innerHTML = `${ic('lock')} ${classLockText(ch.id)}`;
    } else {
      start = el('button', {
        class: 'cs-start-btn',
        style: { background: ch.color, borderColor: ch.color },
        onClick: () => {
          playSfx('click');
          try { localStorage.setItem(LAST_CLASS_KEY, selected); } catch { /* ignore */ }
          startNewRun(seed, ascension, selected, { goToScreen: 'neow_blessing', start: chosenStart(selected) });
        },
      }, `${ch.name} ${t('시작')}`);
    }
    wrapper.appendChild(actionBar(backButton(), start));
  };

  append();
  // 지난번 직업이 가로 목록 뒤쪽(혈술사 등)이면 휴대폰에서 화면 밖이라 고른 게 안 보인다 — 처음 한 번 가운데로.
  requestAnimationFrame(() => {
    const list = wrapper.querySelector<HTMLElement>('.cs-list');
    const active = wrapper.querySelector<HTMLElement>('.cs-item--active');
    if (list && active && list.scrollWidth > list.clientWidth) {
      list.scrollLeft = active.offsetLeft - list.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
    }
  });
  return wrapper;
}

function backButton(): HTMLElement {
  return el('button', {
    class: 'action-secondary',
    onClick: () => setScreen('title'),
  }, t('← 뒤로'));
}

/** 나온 직업 먼저(원래 순서), 안 나온 직업은 나오는 순서대로 뒤에.
 *  처음 온 사람에게는 추천 직업 → 열린 직업 → 잠긴 직업. 휴대폰 목록은 한 번에 둘 반만 보여서, 원래 순서로는
 *  성직자가 다섯 번째라 추천 표시가 화면 밖에 있었다 (2026-12-29) */
function listOrder(): typeof CHARACTERS {
  const released = CHARACTERS.filter((c) => isClassReleased(c.id));
  const order = RELEASES.flatMap((r) => r.classes ?? []);
  const rest = CHARACTERS.filter((c) => !isClassReleased(c.id))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  if (isBeginner()) {
    const rank = (c: CharacterInfo) => (c.id === RECOMMENDED_CLASS ? 0 : isClassUnlocked(c.id) ? 1 : 2);
    released.sort((a, b) => rank(a) - rank(b));
  }
  return [...released, ...rest];
}

/** 실루엣 그림 + 물음표 — 직업 그림을 검게 칠해 모양만 남긴다 */
function silhouette(cls: CharacterClass, cls2: string): HTMLElement {
  const box = el('span', { class: `cs-silhouette ${cls2}` });
  box.innerHTML = `<span class="cs-sil-art">${CHARACTER_SVG[cls] ?? ''}</span><span class="cs-sil-q">?</span>`;
  return box;
}

function unreleasedItem(cls: CharacterClass, isSel: boolean, onClick: () => void): HTMLElement {
  const item = el('div', { class: `cs-item cs-item--unreleased${isSel ? ' cs-item--active' : ''}`, onClick },
    silhouette(cls, 'cs-item-emoji'),
    el('div', { class: 'cs-item-info' },
      el('div', { class: 'cs-item-name' }, '???'),
      el('div', { class: 'cs-item-sub cs-item-soon' }, classReleaseLabel(cls)),
    ),
    el('div', { class: 'cs-item-right' }, el('div', { class: 'cs-item-diff cs-item-lockmark' }, '?')),
  );
  item.setAttribute('data-class', cls);
  return item;
}

function unreleasedDetail(cls: CharacterClass): HTMLElement {
  const d = el('div', { class: 'cs-detail cs-detail--unreleased' });
  d.appendChild(silhouette(cls, 'cs-big-emoji'));
  d.appendChild(el('div', { class: 'cs-char-name' }, '???'));
  d.appendChild(el('div', { class: 'cs-soon-title' }, t('새 직업')));
  d.appendChild(el('div', { class: 'cs-soon-when' }, classReleaseLabel(cls)));
  d.appendChild(el('div', { class: 'cs-soon-desc' }, t('업데이트마다 새 직업이 하나씩 열립니다. 전용 카드와 유물, 다른 플레이 방식을 기대해 주세요.')));
  return d;
}

function makeStatBox(icon: string, value: string, label: string): HTMLElement {
  const iconEl = el('span', { class: 'cs-stat-icon' });
  iconEl.innerHTML = icon;
  return el('div', { class: 'cs-stat-box' },
    iconEl,
    el('div', {},
      el('div', { class: 'cs-stat-value' }, value),
      el('div', { class: 'cs-stat-label' }, label),
    ),
  );
}
