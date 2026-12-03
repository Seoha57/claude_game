// 안내서(public/guide*.html)와 사이트 설명(index.html)은 손으로 쓴 정적 페이지라 게임이 바뀌어도 따라오지 않는다.
// 2026-12-03까지 "9개 직업 · 200장 카드"에 직업 이름도 옛 이름(Swordsman·Cleric·Rogue) 그대로였다.
// 직업을 추가하거나 이름을 바꾸면 여기서 걸린다 — 안내서의 직업 표, 숫자, index.html FAQ를 같이 고친다.
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHARACTERS } from './ui/character-select-ui';
import { setLang } from './i18n';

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

  it('index.html: 직업 수와 FAQ의 직업 이름', () => {
    const html = read('index.html');
    expect(html).toContain(`${CHARACTERS.length}개 직업`);
    expect(html).toContain(`${CHARACTERS.length} classes`);
    for (const n of names('ko')) expect(html, n).toContain(n);
    for (const n of names('en')) expect(html, n).toContain(n);
  });
});
