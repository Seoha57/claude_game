// 전투 로그 한 줄을 한국어·영어로 같이 만들어 둔다.
//
// 2026-12-01: 로그는 찍는 순간의 언어로 글자가 굳어서, 전투 중 설정에서 언어를 바꾸면 이미
// 찍힌 줄은 예전 언어로 남았다. 줄을 만드는 함수를 받아 그 자리에서 두 언어로 한 번씩 불러 둔다.
// 나중에 다시 부르지 않는 건, 줄 안의 숫자(HP, 주사위 등)가 그 뒤에 바뀌기 때문이다.
// 줄을 만드는 함수는 t()·enemyName() 같은 읽기만 해야 한다(두 번 불린다).
import { withLang, getLang } from '../i18n';

export interface LogLine { ko: string; en: string }

/** 로그를 받는 쪽. 줄을 만드는 함수를 넘긴다 — 시뮬처럼 로그를 버리면 아예 안 만든다. */
export type Log = (make: () => string) => void;

export function logLine(make: () => string): LogLine {
  return { ko: withLang('ko', make), en: withLang('en', make) };
}

/** 화면 언어로 된 글. */
export function logText(line: LogLine): string {
  return line[getLang()];
}
