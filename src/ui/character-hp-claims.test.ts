// 캐릭터 선택 화면의 직업 설명은 손으로 쓴 글이라 시작 HP를 바꿔도 따라오지 않는다.
// 2026-12-03까지 정령술사(70, 열 직업 중 다섯째)가 "최저 체력", 도적(72)이 "낮은 체력"이라고 적혀 있었다.
// 설명에 체력 이야기를 쓰면 실제 A0 시작 HP 순위와 맞는지 여기서 본다.
import { describe, it, expect } from 'vitest';
import { CHARACTERS } from './character-select-ui';
import { startingHp } from '../state';

describe('직업 설명의 체력 표현이 실제 시작 HP와 맞는다', () => {
  const hps = CHARACTERS.map((c) => startingHp(c.id, 0)).sort((a, b) => a - b);
  const low = hps[Math.floor(hps.length / 2) - 1]; // 아래 절반의 가장 높은 값
  const high = hps[Math.ceil(hps.length / 2)]; // 위 절반의 가장 낮은 값

  for (const c of CHARACTERS) {
    it(c.id, () => {
      const text = `${c.description} / ${c.diffLabel}`;
      const hp = startingHp(c.id, 0);
      if (/최저 체력/.test(text)) expect(hp, text).toBe(hps[0]);
      if (/최고 체력/.test(text)) expect(hp, text).toBe(hps[hps.length - 1]);
      if (/낮은 체력|HP가 낮|체력이 낮/.test(text)) expect(hp, text).toBeLessThanOrEqual(low);
      if (/높은 체력|HP가 높|체력이 높/.test(text)) expect(hp, text).toBeGreaterThanOrEqual(high);
    });
  }
});
