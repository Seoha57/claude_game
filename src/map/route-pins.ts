// 지도 핀 (2026-12-03, 실시간 피드백으로 다시 만듦).
//
// 예전 핀은 칸마다 따로 켜고 끄는 표시라 지금 칸·지나온 칸에도 꽂혔고, 같은 층에 여러 개가 꽂혔고,
// 꽂은 칸끼리 잇는 점선만 그려 "어디로 가야 거기 닿는지"는 안 보였다.
//
// 이제 핀은 가고 싶은 목표다:
//   - 지금 칸에서 갈 수 있는 위쪽 칸에만 꽂힌다(지금 칸·지나온 칸·못 가는 칸은 안 된다).
//   - 꽂으면 지금 칸 → 핀까지 갈 수 있는 모든 길이 형광으로 빛난다.
//   - 층마다 하나. 가장 위 핀보다 아래층에서 그 핀으로 갈 수 있는 칸을 꽂으면 그 칸을 거치는 길로
//     좁혀진다(경유지). 같은 층 핀은 바뀌고, 새 경유지와 이어지지 않는 핀은 빠진다.
//   - 가장 위 핀과 같거나 높은 층, 또는 그 핀으로 못 가는 칸을 꽂으면 새 목표 — 예전 핀은 다 빠진다.
//   - 꽂힌 칸을 다시 누르면 뺀다.
//   - 앞으로 가면 지나온 층의 핀과 더는 갈 수 없는 핀은 빠진다.
import type { MapNode } from '../types';

function byId(map: MapNode[]): Map<string, MapNode> {
  return new Map(map.map((n) => [n.id, n]));
}

/** from에서 앞으로 갈 수 있는 칸 (from 포함) */
export function reachableFrom(map: MapNode[], from: string): Set<string> {
  const ids = byId(map);
  const seen = new Set<string>([from]);
  const stack = [from];
  while (stack.length) {
    for (const nx of ids.get(stack.pop()!)?.next ?? []) if (!seen.has(nx)) { seen.add(nx); stack.push(nx); }
  }
  return seen;
}

/** to에 닿을 수 있는 칸 (to 포함) */
export function canReach(map: MapNode[], to: string): Set<string> {
  const prev = new Map<string, string[]>();
  for (const n of map) for (const nx of n.next) prev.set(nx, [...(prev.get(nx) ?? []), n.id]);
  const seen = new Set<string>([to]);
  const stack = [to];
  while (stack.length) {
    for (const p of prev.get(stack.pop()!) ?? []) if (!seen.has(p)) { seen.add(p); stack.push(p); }
  }
  return seen;
}

export interface Route {
  /** 빛나는 칸 (지금 칸 포함) */
  nodes: Set<string>;
  /** 빛나는 길 'a|b' */
  edges: Set<string>;
  /** 정리된 핀 — 지나온 층·못 가는 핀을 뺀 것, 아래층부터 */
  pins: string[];
}

/** 지금 칸에서 핀들을 차례로 거쳐 가는 모든 길 */
export function routeFor(map: MapNode[], origin: string, pins: readonly string[]): Route {
  const ids = byId(map);
  const originY = ids.get(origin)?.y ?? -1;
  const sorted = [...new Set(pins)]
    .filter((p) => ids.has(p) && ids.get(p)!.y > originY)
    .sort((a, b) => ids.get(a)!.y - ids.get(b)!.y);
  const nodes = new Set<string>();
  const edges = new Set<string>();
  const kept: string[] = [];
  let from = origin;
  for (const p of sorted) {
    if (kept.length && ids.get(kept[kept.length - 1])!.y === ids.get(p)!.y) continue; // 층마다 하나
    const fwd = reachableFrom(map, from);
    if (!fwd.has(p)) continue; // 이 핀은 더는 못 간다
    const back = canReach(map, p);
    for (const id of fwd) {
      if (!back.has(id)) continue;
      nodes.add(id);
      for (const nx of ids.get(id)!.next) if (fwd.has(nx) && back.has(nx)) edges.add(`${id}|${nx}`);
    }
    kept.push(p);
    from = p;
  }
  return { nodes, edges, pins: kept };
}

/** 핀을 꽂거나 뺀다. 꽂을 수 없는 칸이면 그대로 돌려준다. */
export function togglePin(map: MapNode[], origin: string, pins: readonly string[], id: string): string[] {
  const ids = byId(map);
  const node = ids.get(id);
  const cur = routeFor(map, origin, pins).pins;
  if (!node) return cur;
  if (cur.includes(id)) return routeFor(map, origin, cur.filter((p) => p !== id)).pins;
  if (node.y <= (ids.get(origin)?.y ?? -1) || !reachableFrom(map, origin).has(id)) return cur;
  const top = cur.length ? ids.get(cur[cur.length - 1])! : null;
  if (top && node.y < top.y && canReach(map, top.id).has(id)) {
    // 경유지: 같은 층 핀을 바꾸고, 이 칸과 이어지지 않는 핀은 뺀다
    const back = canReach(map, id);
    const fwd = reachableFrom(map, id);
    const keep = cur.filter((p) => {
      const py = ids.get(p)!.y;
      return py < node.y ? back.has(p) : py > node.y ? fwd.has(p) : false;
    });
    return routeFor(map, origin, [...keep, id]).pins;
  }
  return [id]; // 새 목표
}
