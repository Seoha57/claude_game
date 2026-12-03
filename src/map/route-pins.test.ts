// 지도 핀 (2026-12-03 피드백): 목표 칸까지 갈 수 있는 길을 빛낸다. 층마다 하나, 지금·지나온 칸은 안 된다.
import { describe, it, expect } from 'vitest';
import type { MapNode } from '../types';
import { routeFor, togglePin } from './route-pins';

// 작은 지도:      y3:  B
//                y2:  C1   C2   C3
//                y1:  M1   M2
//                y0:  S
//  S→M1,M2  M1→C1,C2  M2→C2,C3  C1,C2,C3→B
const N = (id: string, y: number, next: string[]): MapNode => ({ id, kind: 'combat', x: 0, y, next, visited: false });
const MAP: MapNode[] = [
  N('S', 0, ['M1', 'M2']), N('M1', 1, ['C1', 'C2']), N('M2', 1, ['C2', 'C3']),
  N('C1', 2, ['B']), N('C2', 2, ['B']), N('C3', 2, ['B']), N('B', 3, []),
];

describe('지도 핀', () => {
  it('핀까지 갈 수 있는 모든 길이 빛난다', () => {
    const r = routeFor(MAP, 'S', ['C1']);
    expect([...r.nodes].sort()).toEqual(['C1', 'M1', 'S']);
    expect([...r.edges].sort()).toEqual(['M1|C1', 'S|M1']);
    const r2 = routeFor(MAP, 'S', ['C2']);
    expect([...r2.nodes].sort()).toEqual(['C2', 'M1', 'M2', 'S']);
  });

  it('지금 칸·지나온 칸·못 가는 칸에는 안 꽂힌다', () => {
    expect(togglePin(MAP, 'M1', [], 'M1')).toEqual([]);
    expect(togglePin(MAP, 'M1', [], 'S')).toEqual([]);
    expect(togglePin(MAP, 'M1', [], 'M2')).toEqual([]); // 같은 층
    expect(togglePin(MAP, 'M1', [], 'C3')).toEqual([]); // M1에서는 못 간다
  });

  it('같은 층은 하나 — 다른 칸을 꽂으면 바뀐다', () => {
    let p = togglePin(MAP, 'S', [], 'C1');
    p = togglePin(MAP, 'S', p, 'C3');
    expect(p).toEqual(['C3']);
  });

  it('길 위 아래층 칸은 경유지로 좁히고, 더 위 칸을 꽂으면 새 목표라 아래 핀이 빠진다', () => {
    let p = togglePin(MAP, 'S', [], 'B');
    expect(routeFor(MAP, 'S', p).nodes.size).toBe(7);
    p = togglePin(MAP, 'S', p, 'M2'); // 경유지
    expect(p).toEqual(['M2', 'B']);
    expect([...routeFor(MAP, 'S', p).nodes].sort()).toEqual(['B', 'C2', 'C3', 'M2', 'S']);
    p = togglePin(MAP, 'S', p, 'C3'); // 경유지 하나 더
    expect(p).toEqual(['M2', 'C3', 'B']);
    p = togglePin(MAP, 'S', p, 'M1'); // 같은 층 경유지 교체 — M1에서 못 가는 C3은 빠진다
    expect(p).toEqual(['M1', 'B']);
    // 가장 위 핀보다 높지 않아도 길 밖이면 새 목표
    p = togglePin(MAP, 'S', ['M1', 'C1'], 'C3');
    expect(p).toEqual(['C3']);
  });

  it('꽂힌 칸을 다시 누르면 빠진다', () => {
    expect(togglePin(MAP, 'S', ['M2', 'B'], 'M2')).toEqual(['B']);
  });

  it('앞으로 가면 지나온 층의 핀과 더는 못 가는 핀이 빠진다', () => {
    expect(routeFor(MAP, 'M1', ['M1', 'C3', 'B']).pins).toEqual(['B']);
    expect(routeFor(MAP, 'M2', ['C1']).pins).toEqual([]);
  });
});
