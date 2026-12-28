import { describe, it, expect } from 'vitest';
import { sanitizeFeedback, recordFeedback, readFeedback, MAX_FEEDBACK_PER_DAY, MAX_MESSAGE, FEEDBACK_TTL_SECONDS } from './feedback';

const NOW = Date.UTC(2027, 0, 10, 12);

function fakeKv() {
  const m = new Map<string, string>();
  const ttl = new Map<string, number | undefined>();
  return {
    m, ttl,
    async get(k: string) { return m.get(k) ?? null; },
    async put(k: string, v: string, o?: { expirationTtl?: number }) { m.set(k, v); ttl.set(k, o?.expirationTtl); },
    async list({ prefix }: { prefix: string }) {
      return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    },
  };
}

describe('의견함', () => {
  it('빈 글은 버리고, 계정 같은 다른 칸은 남기지 않고, 길이를 자른다', () => {
    expect(sanitizeFeedback(null, NOW, false)).toBeNull();
    expect(sanitizeFeedback({ message: '   ' }, NOW, false)).toBeNull();
    const f = sanitizeFeedback({ message: 'x'.repeat(5000), info: '버전: abc', uid: 'should-not-be-kept', email: 'nope@example.com' }, NOW, true)!;
    expect(f.message.length).toBe(MAX_MESSAGE);
    expect(f.dev).toBe(true);
    expect(JSON.stringify(f)).not.toMatch(/should-not-be-kept|nope@example/);
  });

  it('같은 날 여러 글이 서로 덮어쓰지 않고, 새것부터 읽힌다', async () => {
    const kv = fakeKv();
    let r = 0;
    for (let i = 0; i < 3; i++) {
      await recordFeedback(kv, sanitizeFeedback({ message: `글 ${i}` }, NOW + i * 1000, false, () => (r += 0.1))!);
    }
    await recordFeedback(kv, sanitizeFeedback({ message: '어제 글' }, NOW - 86_400_000, false)!);
    const items = await readFeedback(kv, 7, NOW + 5000);
    expect(items.map((x) => x.message)).toEqual(['글 2', '글 1', '글 0', '어제 글']);
    expect([...kv.ttl.entries()].find(([k]) => k.startsWith('feedback:'))?.[1]).toBe(FEEDBACK_TTL_SECONDS);
    expect(await readFeedback(kv, 1, NOW + 5000)).toHaveLength(3);
  });

  it('하루 한도를 넘으면 더 적지 않는다', async () => {
    const kv = fakeKv();
    for (let i = 0; i < MAX_FEEDBACK_PER_DAY; i++) kv.m.set(`feedback:2027-01-10:${i}`, '{}');
    expect(await recordFeedback(kv, sanitizeFeedback({ message: 'hi' }, NOW, false)!)).toBe(false);
    expect(kv.m.size).toBe(MAX_FEEDBACK_PER_DAY);
    expect(await recordFeedback(kv, sanitizeFeedback({ message: '다음 날' }, NOW + 86_400_000, false)!)).toBe(true);
    expect(kv.m.size).toBe(MAX_FEEDBACK_PER_DAY + 1); // 글 하나에 쓰기 하나
  });
});
