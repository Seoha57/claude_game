// 안내서(public/guide*.html)와 사이트 설명(index.html)은 손으로 쓴 정적 페이지라 게임이 바뀌어도 따라오지 않는다.
// 2026-12-03까지 "9개 직업 · 200장 카드"에 직업 이름도 옛 이름(Swordsman·Cleric·Rogue) 그대로였다.
// 직업을 추가하거나 이름을 바꾸면 여기서 걸린다 — 안내서의 직업 표, 숫자, index.html FAQ를 같이 고친다.
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHARACTERS } from './ui/character-select-ui';
import { setLang } from './i18n';
import { RELEASES } from './release';

const read = (f: string) => readFileSync(resolve(__dirname, '..', f), 'utf8');
const names = (lang: 'ko' | 'en') => { setLang(lang); return CHARACTERS.map((c) => c.name); };

describe('안내서·사이트 설명이 게임과 맞는다', () => {
  afterAll(() => setLang('ko'));

  it('한국어 안내서: 직업 수와 모든 직업 이름', () => {
    const html = read('public/guide.html');
    expect(html).toContain(`${CHARACTERS.length}개 직업`);
    for (const n of names('ko')) expect(html, n).toContain(`<strong>${n}</strong>`);
  });

  it('영어 안내서: 직업 수와 모든 직업 이름', () => {
    const html = read('public/guide-en.html');
    expect(html).toContain(`${CHARACTERS.length} classes`);
    for (const n of names('en')) expect(html, n).toContain(`<strong>${n}</strong>`);
  });

  // 사이트 설명(링크 미리보기)은 출시 때 열린 직업만 말한다 — 안 나온 직업 수를 적으면 미리보기 그림과 어긋난다 (2026-12-07).
  // 주차가 지나 직업이 열리면 index.html 숫자를 고치고 여기서 읽는 단계(SITE_STAGE)도 그 주차까지 넓힌다.
  // 2026-12-31 정식 출시(5주차)에 맞춰 0~4단계(직업 일곱)로 넓혔다.
  const SITE_STAGE = 4;
  it('index.html: 사이트 설명에 적은 단계까지 열린 직업 수와 이름', () => {
    const html = read('index.html');
    const launch = RELEASES.slice(0, SITE_STAGE + 1).flatMap((r) => r.classes ?? []);
    expect(html).toContain(`${launch.length}개 직업`);
    expect(html).toContain(`${launch.length} classes`);
    const open = CHARACTERS.filter((c) => launch.includes(c.id));
    expect(open.length).toBe(launch.length);
    setLang('ko'); for (const c of open) expect(html, c.name).toContain(c.name);
    setLang('en'); for (const c of open) expect(html, c.name).toContain(c.name);
  });
});
