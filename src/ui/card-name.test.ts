import { describe, it, expect, afterEach } from 'vitest';
import { BREAKS, cardName } from './card-name';
import { CARD_DEFS, cardDef } from '../content/cards';
import { setLang } from '../i18n';

describe('카드 이름 끊을 자리', () => {
  afterEach(() => setLang('ko'));
  it('긴 영어 낱말에만 넣는다', () => {
    expect(cardName('Thunderbolt Smash').innerHTML).toBe('<span class="name-cut">Thun</span><wbr>derbolt Smash');
    expect(cardName('Oath of Retribution').innerHTML).toBe('Oath of <span class="name-cut">Retri</span><wbr>bution');
    expect(cardName('Heavy Strike').innerHTML).toBe('Heavy Strike');
  });
  it('글자는 원래 이름 그대로이고, 표에 없는 카드의 낱말이 남아 있지 않다', () => {
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      for (const id of Object.keys(CARD_DEFS)) expect(cardName(cardDef(id).name).textContent).toBe(cardDef(id).name);
    }
    const words = new Set(Object.keys(CARD_DEFS).flatMap((id) => cardDef(id).name.split(/[^A-Za-z]+/)));
    expect(BREAKS.map((b) => b.replace('|', '')).filter((w) => !words.has(w))).toEqual([]);
  });
});
