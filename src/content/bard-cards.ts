import type { CardDef, CardInstance, Note } from '../types';
import { applyPlusPlus } from './plusplus';

// 음유시인 (2026-12-10, 14주차 업데이트) — 카드 내는 순서로 싸운다.
// 카드마다 음표(도·미·솔, 자유=아무 자리)가 붙어 있고 도→미→솔 순서로 내면 선율이 한 음씩 나아간다.
// 솔까지 이으면 화음 — 시작 유물 낡은 류트가 모든 적을 치고, 화음 파워(울림·화음 방벽·교향곡·앙코르)가 터진다.
// 순서가 아닌 음·음표 없는 카드는 선율을 끊지 않고, 선율은 턴이 넘어가도 이어진다(combat/effects.ts melodyOutcome).
// 카드 설명의 "선율:"은 이 카드가 선율을 이었을 때, "화음:"은 이 카드로 화음을 완성했을 때만 붙는다.
// 수치는 tools/level-sim.ts로 맞춘다.
const D = (amount: number) => ({ kind: 'damage' as const, amount });
const B = (amount: number) => ({ kind: 'block' as const, amount });
const melody = (...then: CardDef['effects']) => ({ kind: 'conditional' as const, condition: { kind: 'in_melody' as const }, then });
const chord = (...then: CardDef['effects']) => ({ kind: 'conditional' as const, condition: { kind: 'chord' as const }, then });

export const BARD_CARD_DEFS: Record<string, CardDef> = {
  // ── Starter ──
  r_strum: {
    id: 'r_strum', name: '현 튕기기', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', note: 'do',
    description: '6 데미지.',
    effects: [D(6)],
  },
  r_hum: {
    id: 'r_hum', name: '허밍', type: 'skill', rarity: 'starter', cost: 1, target: 'self', note: 'mi',
    description: '방어도 +5.',
    effects: [B(5)],
  },
  r_high_note: {
    id: 'r_high_note', name: '고음', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', note: 'sol',
    description: '6 데미지. 화음이면 한 번 더.',
    effects: [D(6), chord(D(6))],
  },

  // ── Common ──
  r_quick_riff: {
    id: 'r_quick_riff', name: '빠른 리프', type: 'attack', rarity: 'common', cost: 0, target: 'enemy', note: 'do',
    description: '3 데미지. 선율: 1장 드로우.',
    effects: [D(3), melody({ kind: 'draw', amount: 1 })],
  },
  r_ballad: {
    id: 'r_ballad', name: '발라드', type: 'skill', rarity: 'common', cost: 1, target: 'self', note: 'mi',
    description: '방어도 +7. 선율: 방어도 +3.',
    effects: [B(7), melody(B(3))],
  },
  r_lullaby: {
    id: 'r_lullaby', name: '자장가', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', note: 'mi',
    description: '약화 +2. 선율: 방어도 +5.',
    effects: [{ kind: 'apply_enemy', status: 'weak', amount: 2 }, melody(B(5))],
  },
  r_drumbeat: {
    id: 'r_drumbeat', name: '북소리', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', note: 'do',
    description: '4 데미지 2회. 선율: 방어도 +3.',
    effects: [{ kind: 'damage', amount: 4, times: 2 }, melody({ kind: 'block', amount: 3 })],
  },
  r_improv: {
    id: 'r_improv', name: '즉흥 연주', type: 'skill', rarity: 'common', cost: 1, target: 'self', note: 'any',
    description: '방어도 +6. 화음: 에너지 +1.',
    effects: [{ kind: 'block', amount: 6 }, chord({ kind: 'energy', amount: 1 })],
  },
  r_sharp_note: {
    id: 'r_sharp_note', name: '날카로운 음', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', note: 'mi',
    description: '7 데미지. 선율: 취약 +2.',
    effects: [D(7), melody({ kind: 'apply_enemy', status: 'vulnerable', amount: 2 })],
  },
  r_chorus: {
    id: 'r_chorus', name: '합창', type: 'attack', rarity: 'common', cost: 1, target: 'all_enemies', note: 'sol',
    description: '모든 적에게 6 데미지. 화음이면 한 번 더.',
    effects: [{ kind: 'damage_all', amount: 6 }, chord({ kind: 'damage_all', amount: 6 })],
  },
  r_tune_up: {
    id: 'r_tune_up', name: '조율', type: 'skill', rarity: 'common', cost: 1, target: 'self', note: 'any',
    description: '2장 드로우.',
    effects: [{ kind: 'draw', amount: 2 }],
  },
  r_verse: {
    id: 'r_verse', name: '1절', type: 'skill', rarity: 'common', cost: 1, target: 'self', note: 'do',
    description: '방어도 +6. 선율: 에너지 +1.',
    effects: [B(6), melody({ kind: 'energy', amount: 1 })],
  },
  r_staccato: {
    id: 'r_staccato', name: '스타카토', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', note: 'sol',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 3 데미지 3회.)
    description: '3 데미지 3회. 선율: 1장 드로우.',
    effects: [{ kind: 'damage', amount: 3, times: 3 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'draw', amount: 1 }] }],
  },
  r_rest_note: {
    id: 'r_rest_note', name: '쉼표', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +5. 선율을 한 음 잇는다.',
    effects: [B(5), { kind: 'melody_advance', amount: 1 }],
  },
  r_jig: {
    id: 'r_jig', name: '지그', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', note: 'do',
    description: '7 데미지. 선율: 방어도 +3.',
    effects: [D(7), melody(B(3))],
  },

  // ── Uncommon ──
  r_resonance: {
    id: 'r_resonance', name: '울림', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '화음을 완성할 때마다 모든 적에게 5 데미지.',
    effects: [{ kind: 'apply_self', status: 'chord_damage', amount: 5 }],
  },
  r_harmony_wall: {
    id: 'r_harmony_wall', name: '화음 방벽', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '화음을 완성할 때마다 방어도 +7.',
    effects: [{ kind: 'apply_self', status: 'chord_block', amount: 7 }],
  },
  r_rhythm: {
    id: 'r_rhythm', name: '박자 타기', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '선율을 이을 때마다 방어도 +2.',
    effects: [{ kind: 'apply_self', status: 'rhythm', amount: 2 }],
  },
  r_encore: {
    id: 'r_encore', name: '앙코르', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '화음을 완성할 때마다 1장 드로우.',
    effects: [{ kind: 'apply_self', status: 'chord_draw', amount: 1 }],
  },
  r_power_chord: {
    id: 'r_power_chord', name: '파워 코드', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', note: 'sol',
    description: '13 데미지. 화음: 에너지 +1.',
    effects: [D(13), chord({ kind: 'energy', amount: 1 })],
  },
  r_duet: {
    id: 'r_duet', name: '이중창', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self', note: 'any',
    description: '방어도 +5. 선율을 한 음 더 잇는다.',
    effects: [B(5), { kind: 'melody_advance', amount: 1 }],
  },
  r_dissonance: {
    id: 'r_dissonance', name: '불협화음', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', note: 'mi',
    description: '7 데미지. 취약 +2. 화음: 약화 +2.',
    effects: [{ kind: 'damage', amount: 7 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, chord({ kind: 'apply_enemy', status: 'weak', amount: 2 })],
  },
  r_ostinato: {
    id: 'r_ostinato', name: '오스티나토', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', note: 'do',
    // 처음엔 6 데미지였는데 직업 안 짝 비교에서 +7.5%p로 튀어 4로 (2026-12-11)
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 5 데미지. 이번 전투에 완성한 화음마다 +3.)
    // 총잡이 강철의 비(6 데미지. 사용할 때마다 영구 데미지 +2.)와 숫자만 달라서 드로우를 붙였다 (2026-12-15)
    description: '3 데미지. 1장 드로우. 사용할 때마다 영구 데미지 +1.',
    effects: [{ kind: 'damage', amount: 3 }, { kind: 'draw', amount: 1 }],
    scaling: { kind: 'on_play', amount: 1 },
  },
  r_serenade: {
    id: 'r_serenade', name: '세레나데', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self', note: 'mi',
    description: '방어도 +6. 선율: 1장 드로우.',
    effects: [B(6), melody({ kind: 'draw', amount: 1 })],
  },
  r_battle_hymn: {
    id: 'r_battle_hymn', name: '전투 찬가', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self', note: 'sol',
    description: '방어도 +5. 화음: 힘 +1.',
    effects: [B(5), chord({ kind: 'apply_self', status: 'strength', amount: 1 })],
  },
  r_cadence: {
    id: 'r_cadence', name: '종지', type: 'attack', rarity: 'uncommon', cost: 2, target: 'all_enemies', note: 'sol', exhaust: true,
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 모든 적에게 8 데미지. 화음이면 한 번 더.)
    description: '모든 적에게 8 데미지. 선율을 솔까지 이어 화음을 완성한다. 소멸.',
    effects: [{ kind: 'damage_all', amount: 8 }, { kind: 'complete_chord' }],
  },
  r_arpeggio: {
    id: 'r_arpeggio', name: '아르페지오', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy', note: 'any',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 4 데미지 2회.)
    description: '4 데미지 2회. 선율을 한 음 더 잇는다.',
    effects: [{ kind: 'damage', amount: 4, times: 2 }, { kind: 'melody_advance', amount: 1 }],
  },
  r_tempo_up: {
    id: 'r_tempo_up', name: '템포 업', type: 'skill', rarity: 'uncommon', cost: 0, target: 'self', note: 'do', exhaust: true,
    description: '에너지 +1. 소멸.',
    effects: [{ kind: 'energy', amount: 1 }],
  },
  r_echo: {
    id: 'r_echo', name: '메아리', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self', note: 'mi',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 2장 드로우.)
    description: '1장 드로우. 선율: 에너지 +1.',
    effects: [{ kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'energy', amount: 1 }] }],
  },

  // ── Rare ──
  r_symphony: {
    id: 'r_symphony', name: '교향곡', type: 'power', rarity: 'rare', cost: 2, target: 'self',
    description: '화음을 완성할 때마다 힘 +1.',
    effects: [{ kind: 'apply_self', status: 'chord_strength', amount: 1 }],
  },
  r_perfect_pitch: {
    id: 'r_perfect_pitch', name: '절대 음감', type: 'power', rarity: 'rare', cost: 3, target: 'self',
    description: '음표 카드는 어떤 음이든 선율을 잇는다.',
    effects: [{ kind: 'apply_self', status: 'perfect_pitch', amount: 1 }],
  },
  r_finale: {
    id: 'r_finale', name: '피날레', type: 'attack', rarity: 'rare', cost: 3, target: 'enemy', note: 'sol',
    description: '24 데미지. 이번 전투에 완성한 화음마다 +5.',
    effects: [{ kind: 'damage_per_chord', base: 24, per: 5 }],
  },
  r_grand_chorus: {
    id: 'r_grand_chorus', name: '대합창', type: 'attack', rarity: 'rare', cost: 2, target: 'all_enemies', note: 'any',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 모든 적에게 9 데미지. 화음이면 한 번 더.)
    description: '모든 적에게 10 데미지. 화음: 모든 적에게 취약 +2.',
    effects: [{ kind: 'damage_all', amount: 10 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'apply_all', status: 'vulnerable', amount: 2 }] }],
  },
  r_muse: {
    id: 'r_muse', name: '뮤즈의 입맞춤', type: 'skill', rarity: 'rare', cost: 0, target: 'self', note: 'any', exhaust: true,
    // 처음엔 0코 에너지 +1·화음이면 +2였는데 +9.7%p로 튀어 화음일 때만 에너지로 (2026-12-11)
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 에너지 +2. 소멸.)
    description: '1장 드로우. 화음: 에너지 +2. 소멸.',
    effects: [{ kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'energy', amount: 2 }] }],
  },
  r_ovation: {
    id: 'r_ovation', name: '기립 박수', type: 'skill', rarity: 'rare', cost: 1, target: 'self', exhaust: true,
    description: '선율을 솔까지 이어 화음을 완성한다. 소멸.',
    effects: [{ kind: 'complete_chord' }],
  },
  r_maestro: {
    id: 'r_maestro', name: '마에스트로', type: 'power', rarity: 'rare', cost: 2, target: 'self',
    description: '선율을 이을 때마다 무작위 적에게 4 데미지.',
    effects: [{ kind: 'apply_self', status: 'melody_strike', amount: 4 }],
  },
};

// + 강화
const BARD_UPGRADE_MAP: Record<string, Partial<CardDef>> = {
  r_strum:         { name: '현 튕기기+', description: '9 데미지.', effects: [D(9)] },
  r_hum:           { name: '허밍+', description: '방어도 +8.', effects: [B(8)] },
  r_high_note:     { name: '고음+', description: '8 데미지. 화음이면 한 번 더.', effects: [D(8), chord(D(8))] },
  r_quick_riff:    { name: '빠른 리프+', description: '5 데미지. 선율: 1장 드로우.', effects: [D(5), melody({ kind: 'draw', amount: 1 })] },
  r_ballad:        { name: '발라드+', description: '방어도 +9. 선율: 방어도 +4.', effects: [B(9), melody(B(4))] },
  r_lullaby:       { name: '자장가+', description: '약화 +3. 선율: 방어도 +6.', effects: [{ kind: 'apply_enemy', status: 'weak', amount: 3 }, melody(B(6))] },
  r_drumbeat:      { name: '북소리+', description: '5 데미지 2회. 선율: 방어도 +4.', effects: [{ kind: 'damage', amount: 5, times: 2 }, melody({ kind: 'block', amount: 4 })] },
  r_improv:        { name: '즉흥 연주+', description: '방어도 +9. 화음: 에너지 +1.', effects: [{ kind: 'block', amount: 9 }, chord({ kind: 'energy', amount: 1 })] },
  r_sharp_note:    { name: '날카로운 음+', description: '9 데미지. 선율: 취약 +2.', effects: [D(9), melody({ kind: 'apply_enemy', status: 'vulnerable', amount: 2 })] },
  r_chorus:        { name: '합창+', description: '모든 적에게 8 데미지. 화음이면 한 번 더.', effects: [{ kind: 'damage_all', amount: 8 }, chord({ kind: 'damage_all', amount: 8 })] },
  r_tune_up:       { name: '조율+', cost: 0 },
  r_verse:         { name: '1절+', description: '방어도 +9. 선율: 에너지 +1.', effects: [B(9), melody({ kind: 'energy', amount: 1 })] },
  r_staccato: { name: '스타카토+', description: '4 데미지 3회. 선율: 1장 드로우.', effects: [{ kind: 'damage', amount: 4, times: 3 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'draw', amount: 1 }] }] },
  r_rest_note:     { name: '쉼표+', description: '방어도 +8. 선율을 한 음 잇는다.', effects: [B(8), { kind: 'melody_advance', amount: 1 }] },
  r_jig:           { name: '지그+', description: '9 데미지. 선율: 방어도 +4.', effects: [D(9), melody(B(4))] },
  r_resonance:     { name: '울림+', description: '화음을 완성할 때마다 모든 적에게 7 데미지.', effects: [{ kind: 'apply_self', status: 'chord_damage', amount: 7 }] },
  r_harmony_wall:  { name: '화음 방벽+', description: '화음을 완성할 때마다 방어도 +10.', effects: [{ kind: 'apply_self', status: 'chord_block', amount: 10 }] },
  r_rhythm:        { name: '박자 타기+', description: '선율을 이을 때마다 방어도 +3.', effects: [{ kind: 'apply_self', status: 'rhythm', amount: 3 }] },
  r_encore:        { name: '앙코르+', cost: 0 },
  r_power_chord:   { name: '파워 코드+', description: '17 데미지. 화음: 에너지 +1.', effects: [D(17), chord({ kind: 'energy', amount: 1 })] },
  r_duet:          { name: '이중창+', description: '방어도 +8. 선율을 한 음 더 잇는다.', effects: [B(8), { kind: 'melody_advance', amount: 1 }] },
  r_dissonance:    { name: '불협화음+', description: '10 데미지. 취약 +2. 화음: 약화 +2.', effects: [{ kind: 'damage', amount: 10 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, chord({ kind: 'apply_enemy', status: 'weak', amount: 2 })] },
  r_ostinato: { name: '오스티나토+', description: '5 데미지. 1장 드로우. 사용할 때마다 영구 데미지 +1.', effects: [{ kind: 'damage', amount: 5 }, { kind: 'draw', amount: 1 }], scaling: { kind: 'on_play', amount: 1 } },
  r_serenade:      { name: '세레나데+', description: '방어도 +9. 선율: 1장 드로우.', effects: [B(9), melody({ kind: 'draw', amount: 1 })] },
  r_battle_hymn:   { name: '전투 찬가+', description: '방어도 +8. 화음: 힘 +1.', effects: [B(8), chord({ kind: 'apply_self', status: 'strength', amount: 1 })] },
  r_cadence: { name: '종지+', description: '모든 적에게 11 데미지. 선율을 솔까지 이어 화음을 완성한다. 소멸.', effects: [{ kind: 'damage_all', amount: 11 }, { kind: 'complete_chord' }] },
  r_arpeggio: { name: '아르페지오+', description: '6 데미지 2회. 선율을 한 음 더 잇는다.', effects: [{ kind: 'damage', amount: 6, times: 2 }, { kind: 'melody_advance', amount: 1 }] },
  r_tempo_up:      { name: '템포 업+', description: '에너지 +1. 1장 드로우. 소멸.', effects: [{ kind: 'energy', amount: 1 }, { kind: 'draw', amount: 1 }] },
  r_echo: { name: '메아리+', description: '2장 드로우. 선율: 에너지 +1.', effects: [{ kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'energy', amount: 1 }] }] },
  r_symphony:      { name: '교향곡+', cost: 1 },
  r_perfect_pitch: { name: '절대 음감+', cost: 2 },
  r_finale:        { name: '피날레+', description: '30 데미지. 이번 전투에 완성한 화음마다 +6.', effects: [{ kind: 'damage_per_chord', base: 30, per: 6 }] },
  r_grand_chorus: { name: '대합창+', description: '모든 적에게 13 데미지. 화음: 모든 적에게 취약 +2.', effects: [{ kind: 'damage_all', amount: 13 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'apply_all', status: 'vulnerable', amount: 2 }] }] },
  r_muse: { name: '뮤즈의 입맞춤+', description: '2장 드로우. 화음: 에너지 +2. 소멸.', effects: [{ kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'energy', amount: 2 }] }] },
  r_ovation:       { name: '기립 박수+', cost: 0 },
  r_maestro:       { name: '마에스트로+', description: '선율을 이을 때마다 무작위 적에게 6 데미지.', effects: [{ kind: 'apply_self', status: 'melody_strike', amount: 6 }] },
};

// ++ 강화 — 음유시인 카드는 전부 손으로 적는다(조건부·상태 숫자를 일괄로 올리면 설명과 어긋난다)
const BARD_PLUSPLUS_MAP: Record<string, Partial<CardDef>> = {
  r_strum:         { description: '12 데미지.', effects: [D(12)] },
  r_hum:           { description: '방어도 +11.', effects: [B(11)] },
  r_high_note:     { description: '11 데미지. 화음이면 한 번 더.', effects: [D(11), chord(D(11))] },
  r_quick_riff:    { description: '8 데미지. 선율: 1장 드로우.', effects: [D(8), melody({ kind: 'draw', amount: 1 })] },
  r_ballad:        { description: '방어도 +12. 선율: 방어도 +5.', effects: [B(12), melody(B(5))] },
  r_lullaby:       { description: '약화 +3. 선율: 방어도 +9.', effects: [{ kind: 'apply_enemy', status: 'weak', amount: 3 }, melody(B(9))] },
  r_drumbeat:      { description: '7 데미지 2회. 선율: 방어도 +6.', effects: [{ kind: 'damage', amount: 7, times: 2 }, melody({ kind: 'block', amount: 6 })] },
  r_improv:        { description: '방어도 +12. 화음: 에너지 +1.', effects: [{ kind: 'block', amount: 12 }, chord({ kind: 'energy', amount: 1 })] },
  r_sharp_note:    { description: '12 데미지. 선율: 취약 +3.', effects: [D(12), melody({ kind: 'apply_enemy', status: 'vulnerable', amount: 3 })] },
  r_chorus:        { description: '모든 적에게 10 데미지. 화음이면 한 번 더.', effects: [{ kind: 'damage_all', amount: 10 }, chord({ kind: 'damage_all', amount: 10 })] },
  r_tune_up:       { cost: 0, description: '3장 드로우.', effects: [{ kind: 'draw', amount: 3 }] },
  r_verse:         { description: '방어도 +12. 선율: 에너지 +1.', effects: [B(12), melody({ kind: 'energy', amount: 1 })] },
  r_staccato: { description: '5 데미지 3회. 선율: 1장 드로우.', effects: [{ kind: 'damage', amount: 5, times: 3 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'draw', amount: 1 }] }] },
  r_rest_note:     { description: '방어도 +11. 선율을 한 음 잇는다.', effects: [B(11), { kind: 'melody_advance', amount: 1 }] },
  r_jig:           { description: '12 데미지. 선율: 방어도 +5.', effects: [D(12), melody(B(5))] },
  r_resonance:     { description: '화음을 완성할 때마다 모든 적에게 10 데미지.', effects: [{ kind: 'apply_self', status: 'chord_damage', amount: 10 }] },
  r_harmony_wall:  { description: '화음을 완성할 때마다 방어도 +13.', effects: [{ kind: 'apply_self', status: 'chord_block', amount: 13 }] },
  r_rhythm:        { description: '선율을 이을 때마다 방어도 +4.', effects: [{ kind: 'apply_self', status: 'rhythm', amount: 4 }] },
  r_encore:        { cost: 0, description: '방어도 +5. 화음을 완성할 때마다 1장 드로우.', effects: [B(5), { kind: 'apply_self', status: 'chord_draw', amount: 1 }] },
  r_power_chord:   { description: '21 데미지. 화음: 에너지 +1.', effects: [D(21), chord({ kind: 'energy', amount: 1 })] },
  r_duet:          { description: '방어도 +11. 선율을 한 음 더 잇는다.', effects: [B(11), { kind: 'melody_advance', amount: 1 }] },
  r_dissonance:    { description: '13 데미지. 취약 +3. 화음: 약화 +3.', effects: [{ kind: 'damage', amount: 13 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }, chord({ kind: 'apply_enemy', status: 'weak', amount: 3 })] },
  r_ostinato: { description: '8 데미지. 1장 드로우. 사용할 때마다 영구 데미지 +1.', effects: [{ kind: 'damage', amount: 8 }, { kind: 'draw', amount: 1 }], scaling: { kind: 'on_play', amount: 1 } },
  r_serenade:      { description: '방어도 +12. 선율: 1장 드로우.', effects: [B(12), melody({ kind: 'draw', amount: 1 })] },
  r_battle_hymn:   { description: '방어도 +11. 화음: 힘 +2.', effects: [B(11), chord({ kind: 'apply_self', status: 'strength', amount: 2 })] },
  r_cadence: { description: '모든 적에게 14 데미지. 선율을 솔까지 이어 화음을 완성한다. 소멸.', effects: [{ kind: 'damage_all', amount: 14 }, { kind: 'complete_chord' }] },
  r_arpeggio: { description: '8 데미지 2회. 선율을 한 음 더 잇는다.', effects: [{ kind: 'damage', amount: 8, times: 2 }, { kind: 'melody_advance', amount: 1 }] },
  r_tempo_up:      { description: '에너지 +2. 소멸.', effects: [{ kind: 'energy', amount: 2 }] },
  r_echo: { cost: 0, description: '2장 드로우. 선율: 에너지 +1.', effects: [{ kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'in_melody' }, then: [{ kind: 'energy', amount: 1 }] }] },
  r_symphony:      { cost: 1, description: '힘 +1. 화음을 완성할 때마다 힘 +1.', effects: [{ kind: 'apply_self', status: 'strength', amount: 1 }, { kind: 'apply_self', status: 'chord_strength', amount: 1 }] },
  r_perfect_pitch: { cost: 1 },
  r_finale:        { description: '36 데미지. 이번 전투에 완성한 화음마다 +7.', effects: [{ kind: 'damage_per_chord', base: 36, per: 7 }] },
  r_grand_chorus: { description: '모든 적에게 16 데미지. 화음: 모든 적에게 취약 +3.', effects: [{ kind: 'damage_all', amount: 16 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'apply_all', status: 'vulnerable', amount: 3 }] }] },
  r_muse: { description: '2장 드로우. 화음: 에너지 +3. 소멸.', effects: [{ kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'chord' }, then: [{ kind: 'energy', amount: 3 }] }] },
  r_ovation:       { cost: 0, description: '선율을 솔까지 이어 화음을 완성한다. 1장 드로우. 소멸.', effects: [{ kind: 'complete_chord' }, { kind: 'draw', amount: 1 }] },
  r_maestro:       { description: '선율을 이을 때마다 무작위 적에게 8 데미지.', effects: [{ kind: 'apply_self', status: 'melody_strike', amount: 8 }] },
};

/** 카드 id → 음표. 카드 그림(ui/art-cards.ts)이 음표 표시를 붙일 때 본다 — 카드 정의 전체를 불러오지 않으려고 따로 둔다. */
export const BARD_NOTES: Record<string, Note> = Object.fromEntries(
  Object.values(BARD_CARD_DEFS).filter((c) => c.note).map((c) => [c.id, c.note!]),
);

export function bardGetEffectiveDef(card: CardInstance): CardDef {
  const base = BARD_CARD_DEFS[card.defId];
  if (!base) return { id: card.defId, name: '???', type: 'skill', rarity: 'common', cost: 0, target: 'none', description: '삭제된 카드', effects: [] };
  if (!card.upgraded) return base;
  const up = BARD_UPGRADE_MAP[card.defId];
  const plusDef = up ? { ...base, ...up } : base;
  if ((card.upgraded ?? 0) >= 2) return applyPlusPlus(plusDef, BARD_PLUSPLUS_MAP[card.defId]);
  return plusDef;
}

export function canUpgradeBard(card: CardInstance): boolean {
  return (card.upgraded ?? 0) < 2 && card.defId in BARD_UPGRADE_MAP;
}

const BARD_CARD_LIST = Object.values(BARD_CARD_DEFS);
export const BARD_COMMON_CARDS   = BARD_CARD_LIST.filter((c) => c.rarity === 'common');
export const BARD_UNCOMMON_CARDS = BARD_CARD_LIST.filter((c) => c.rarity === 'uncommon');
export const BARD_RARE_CARDS     = BARD_CARD_LIST.filter((c) => c.rarity === 'rare');
