// 졌을 때 한 줄 조언 (2026-12-29) — 아직 던전을 한 번도 못 깬 사람(isBeginner)에게만, 이번 판에 맞는 것 하나.
// 서툰 봇(tools/novice-sim.ts)은 대개 1챕터 보스에서 지는데, 패배 화면에는 다음에 뭘 해 볼지가 없었다.
// 잘못 짚은 말보다 이번 판에서 실제로 있었던 일(남은 물약, 덱 장수, 진 곳)을 먼저 본다.
// 숫자를 바꾸지 않는다. 오늘의 도전·챌린지·무한 던전은 규칙이 달라 뺀다.
import type { RunState } from './types';
import { isBeginner } from './class-unlocks';
import { t } from './i18n';

/** 시작 덱은 10장, 1챕터를 고르게 돌면 16장쯤이다. 이보다 많으면 거의 다 집은 덱 */
export const BIG_DECK = 22;

export function loseTip(run: RunState): string | null {
  if (!isBeginner() || run.dailyConfig || run.endless) return null;
  const kind = run.map.find((n) => n.id === run.currentNodeId)?.kind;
  if (kind !== 'combat' && kind !== 'elite' && kind !== 'boss') return null;
  const potions = run.player.potions.filter(Boolean).length;
  if (potions > 0) return t('물약이 {n}개 남아 있었습니다. 위험할 때 아끼지 말고 쓰세요. 물약은 에너지가 들지 않습니다.').replace('{n}', String(potions));
  if (kind === 'elite') return t('엘리트는 유물을 주는 대신 훨씬 강합니다. HP가 적으면 지도에서 다른 길로 돌아가세요.');
  if (kind === 'boss') return t('보스 바로 앞은 대개 모닥불입니다. HP가 적으면 쉬고, 넉넉하면 카드를 강화하세요.');
  if (run.player.deck.length >= BIG_DECK) return t('덱이 {n}장이었습니다. 안 어울리는 카드는 건너뛰어야 좋은 카드가 자주 나옵니다.').replace('{n}', String(run.player.deck.length));
  return t('적 위의 숫자가 이번 턴에 받을 공격입니다. 크게 때리는 턴에는 방어 카드부터 내 보세요.');
}
