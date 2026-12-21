// 게임 코드가 브라우저 전역을 직접 만지므로, node에서 돌리려면 최소한의 대역이 필요하다.
// (전부 try/catch로 감싸여 있긴 하지만, 없으면 매 호출이 예외로 빠져 느려진다)
function memStore() {
  const mem = new Map<string, string>();
  return {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, String(v)); },
    removeItem: (k: string) => { mem.delete(k); },
    clear: () => mem.clear(),
  };
}

(globalThis as any).localStorage ??= memStore();
(globalThis as any).sessionStorage ??= memStore();
(globalThis as any).window ??= { addEventListener() {}, dispatchEvent() { return true; } };

// 시뮬은 다 열린 게임을 잰다(출시 일정으로 잠긴 10주차 적까지). SIM_STAGE=N(0부터)을 주면 그 단계까지만 연다 —
// 출시 전 단계의 조우 표가 예전과 같은지, 한 주차 콘텐츠만 뺀 전후를 볼 때 쓴다. (localStorage 깃발이라 release.ts를 여기서 부르지 않아도 된다)
if (process.env.SIM_STAGE === undefined) localStorage.setItem('dod_all_content', '1');
else {
  // 몸통이 전역을 만든 뒤라 여기서는 불러도 된다 (맨 위 import는 끌어올려져 전역보다 먼저 돈다)
  const { setReleaseOverride } = await import('../src/release');
  setReleaseOverride(Number(process.env.SIM_STAGE));
}

// 계절 이벤트(season.ts)는 날짜로 켜진다 — 시뮬이 돌리는 날에 따라 숫자가 바뀌지 않게 기본은 끈다. SEASON=winter로 켠다.
{
  const { setSeasonOverride } = await import('../src/season');
  setSeasonOverride((process.env.SEASON as 'winter' | undefined) ?? 'off');
}

/** 한글은 터미널에서 두 칸을 먹는다. */
export function pad(s: string, n: number): string {
  const width = [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x1100 ? 2 : 1), 0);
  return s + ' '.repeat(Math.max(0, n - width));
}

export const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export const CLASS_NAME: Record<string, string> = {
  swordmaster: '검사', gunner: '총잡이', fighter: '격투가', magician: '마법사', priest: '성직자',
  thief: '도적', summoner: '정령술사', engineer: '공학자', gambler: '갬블러', blood_mage: '혈술사', knight: '방패기사', bard: '음유시인',
};
