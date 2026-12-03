// 닉네임에 못 쓰는 낱말 (2026-12-03). 리더보드에 누구나 보는 이름이라 운영자 사칭과 욕설을 막는다.
//
// 맞춰 보기 전에 정규화한다: NFC·소문자로 바꾸고 밑줄(_)·숫자를 뺀다("운영_자", "admin01"도 걸리게).
// 욕설은 숫자를 글자로 읽은 모양("sh1t", "f4ck")으로도 한 번 더 본다.
// 오탐을 줄이려고 흔한 낱말에 들어가는 조각("시바"=개, "새끼"=동물 새끼, "sex"=essex, "cock"=peacock, "rape"=grape)은 넣지 않았다.
// 그래도 걸리는 이름이 있으면(예: badminton의 admin) 운영자 사칭을 막는 쪽을 택한 것이다.

/** 정확히 이 이름이면 못 쓴다 — 짧아서 "포함"으로 보면 오탐이 많은 것들 */
export const RESERVED_EXACT = ['system', 'guest', 'anonymous', 'gm', 'dev', 'root', 'null', 'undefined',
  '시스템', '게스트', '익명', '익명모험가'];

/** 이름 어디에든 들어 있으면 못 쓴다 — 운영자·공식 사칭 */
export const RESERVED_CONTAINS = ['admin', 'administrator', 'operator', 'moderator', 'official', 'developer',
  'gamemaster', 'staff', 'deckofdungeon',
  '운영자', '운영진', '운영팀', '관리자', '개발자', '개발팀', '공식', '스태프', '덱오브던전', '고객센터'];

/** 이름 어디에든 들어 있으면 못 쓴다 — 욕설·비하·성적인 말 */
export const BANNED_CONTAINS = [
  // 한국어
  '씨발', '시발', '씨팔', '시팔', '씨빨', '씨바', '쓰발', '썅', '병신', '븅신', '빙신', '좆', '존나', '개새', '개색',
  '개세끼', '지랄', '염병', '미친놈', '미친년', '미친새', '엠창', '느금', '니애미', '니애비', '니미럴', '애미뒤',
  '창녀', '걸레년', '보지', '자지', '섹스', '강간', '닥쳐', '꺼져', '한남충', '김치녀', '틀딱', '장애새',
  // 영어
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'nigger', 'nigga', 'faggot', 'retard',
  'whore', 'slut', 'porn', 'penis', 'vagina', 'hitler', 'nazi',
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g' };

/** 맞춰 볼 모양들: [밑줄·숫자를 뺀 것, 숫자를 글자로 읽고 밑줄을 뺀 것] */
export function matchForms(nickname: string): [string, string] {
  const base = nickname.normalize('NFC').toLowerCase();
  return [base.replace(/[_0-9]/g, ''), base.replace(/[0-9]/g, (d) => LEET[d] ?? '').replace(/_/g, '')];
}

export function nicknameWordError(nickname: string): 'reserved' | 'banned' | null {
  const exact = nickname.normalize('NFC').toLowerCase();
  const [plain, leet] = matchForms(nickname);
  if (BANNED_CONTAINS.some((w) => plain.includes(w) || leet.includes(w))) return 'banned';
  if (RESERVED_EXACT.includes(exact) || RESERVED_EXACT.includes(plain)) return 'reserved';
  if (RESERVED_CONTAINS.some((w) => plain.includes(w))) return 'reserved';
  return null;
}
