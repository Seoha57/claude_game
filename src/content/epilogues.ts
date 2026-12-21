// 직업별 엔딩 에필로그 (2026-12-21) — 일반 엔딩(3챕터 보스) · 진엔딩(차원의 지배자).
// 본 것은 codex.ts recordEpilogue로 남겨 캐릭터 선택 화면에서 다시 읽는다.
import { getLang } from '../i18n';
import type { CharacterClass } from '../types';

export type EpilogueKind = 'normal' | 'true';

const KO: Record<CharacterClass, Record<EpilogueKind, string>> = {
  swordmaster: {
    normal: '심연의 주인이 쓰러지자 검사는 칼날의 이를 세었다. 아직 열쇠 구멍처럼 벌어진 균열이 남아 있었지만, 오늘은 칼을 칼집에 넣기로 했다. 다음에 뽑을 때는 끝까지 베리라.',
    true: '차원의 끝을 가른 일격은 소리도 없었다. 균열이 닫히는 빛 속에서 검사는 처음으로 칼을 내려놓았다. 사람들은 그 검을 사원 입구에 꽂아 두었고, 지금도 누구도 뽑지 못한다.',
  },
  gunner: {
    normal: '마지막 탄피가 바닥을 굴렀다. 총잡이는 남은 화약을 세고 쓴웃음을 지었다. 이 정도면 돌아갈 길은 충분하다 — 더 깊은 곳은, 탄창을 다시 채운 뒤에.',
    true: '차원의 끝에서 울린 총성이 모든 균열을 꿰뚫었다. 총잡이는 식은 총신을 어깨에 걸고 폐허의 도시로 돌아갔다. 그 뒤로 그 도시에는 추적자의 붉은 눈이 다시 뜨지 않았다.',
  },
  fighter: {
    normal: '주먹의 피를 닦으며 격투가는 숨을 골랐다. 기는 아직 다 차오르지 않았다. 더 단련해야 한다 — 균열 너머의 것과 맞서려면.',
    true: '맨손으로 차원을 꿰뚫은 자. 격투가는 돌아와 산속 도장 문을 다시 열었고, 제자들에게 단 하나만 가르쳤다. "주먹보다 먼저 마음이 닿아야 한다."',
  },
  magician: {
    normal: '불꽃과 서리와 번개가 잦아들자 마법사는 마력의 바닥을 느꼈다. 균열의 문양은 아직 다 읽지 못했다. 탑으로 돌아가 책을 더 펼쳐야 한다.',
    true: '마법사는 균열을 닫는 주문을 마지막 한 줄까지 외웠다. 그 주문은 이제 탑의 가장 높은 서가에 꽂혀 있다. 표지에는 "다시 쓸 일이 없기를"이라고만 적혀 있다.',
  },
  priest: {
    normal: '성직자는 쓰러진 적 앞에서 짧게 기도했다. 적을 위한 것인지 자신을 위한 것인지는 묻지 않았다. 빛은 아직 균열 끝까지 닿지 않았다.',
    true: '마지막 빛이 차원의 끝을 덮었다. 성직자는 무너진 사원의 종을 다시 매달았고, 그 종은 지금도 해가 질 때마다 울린다. 돌아오지 못한 이들의 이름을 하나씩 부르며.',
  },
  thief: {
    normal: '그림자 속에서 도적은 전리품을 셈했다. 심연의 주인이 남긴 조각 하나면 평생 놀고먹을 값이다 — 하지만 균열 너머엔 더 큰 것이 있다는 소문이 귀에서 떠나지 않았다.',
    true: '차원의 끝에서 도적은 아무것도 훔치지 않고 떠났다. 다만 그날 이후 도시의 부잣집 금고마다 쪽지가 한 장씩 남았다. "세상 값은 이미 치렀다."',
  },
  summoner: {
    normal: '정령들이 하나둘 빛으로 흩어지자 정령술사는 계약서를 다시 접었다. 아직 이름을 부르지 못한 정령이 균열 너머에서 기다린다. 다음엔 그들과 함께 오리라.',
    true: '정령술사가 계약을 모두 풀어 주자 정령들은 돌아가지 않았다. 그들은 닫힌 균열 자리에 숲을 키웠고, 그 숲에서는 지금도 밤마다 작은 불빛이 춤춘다.',
  },
  engineer: {
    normal: '드론 셋 중 하나가 연기를 뿜었다. 공학자는 부품을 주워 담으며 중얼거렸다. "설계 결함. 다음 버전에서 고친다." 균열 너머를 잴 측정기도 함께.',
    true: '공학자는 차원의 끝에서 건져 온 부품으로 균열 감시탑을 세웠다. 탑은 지금도 돌아가고, 고장 나면 드론이 스스로 고친다. 공학자는 마침내 쉬는 법을 배웠다.',
  },
  gambler: {
    normal: '주사위가 굴러 멈췄다. 6. 갬블러는 웃으며 판돈을 챙겼다. 균열 너머의 판은 판돈이 더 크다던데 — 운이 다하기 전에 한 판 더?',
    true: '차원의 끝에서 벌인 마지막 판, 갬블러는 모든 것을 걸었고 이겼다. 그 주사위는 이제 술집 벽에 걸려 있다. 아무도 그게 사실 모든 면이 6이라는 걸 모른다.',
  },
  blood_mage: {
    normal: '혈술사는 마지막 피 한 방울로 상처를 봉했다. 몸은 비었지만 감각은 날카로웠다. 균열 너머의 것을 마시려면, 먼저 더 많이 흘려야 한다.',
    true: '차원의 끝에서 쓰러진 것의 피는 차가웠다. 혈술사는 그것을 마시지 않고 땅에 쏟았고, 그 자리에서 붉은 꽃이 피었다. 혈술사는 그 꽃 곁에 머물며 다시는 남의 피를 탐하지 않았다.',
  },
  knight: {
    normal: '방패에 금이 갔지만 무너지지는 않았다. 방패기사는 서약을 다시 외웠다. 아직 지킬 것이 남아 있다 — 균열 너머로부터.',
    true: '방패기사는 닫힌 균열 앞에 방패를 세워 두었다. "누군가 다시 열려 하면, 이것이 먼저 막으리라." 그 방패 앞을 지키는 기사는 해마다 바뀌지만, 서약은 그대로다.',
  },
  bard: {
    normal: '마지막 화음이 사원에 메아리쳤다. 음유시인은 류트 줄을 하나 갈며 노래의 끝을 미뤄 두었다. 진짜 마지막 소절은 균열 너머에서 써야 하니까.',
    true: '음유시인은 차원의 끝에서 돌아와 노래를 하나 지었다. 도, 미, 솔. 지금은 아이들도 따라 부르는 그 노래가 어떤 싸움에서 나왔는지 아는 사람은 이제 거의 없다.',
  },
};

const EN: Record<CharacterClass, Record<EpilogueKind, string>> = {
  swordmaster: {
    normal: 'When the master of the abyss fell, the Swordmaster counted the nicks in the blade. Rifts still gaped like keyholes, but today the sword went back in its sheath. Next time it is drawn, it cuts to the end.',
    true: 'The stroke that split the edge of the dimensions made no sound. In the light of the closing rifts, the Swordmaster set the blade down for the first time. It stands at the temple gate now, and no one has pulled it free.',
  },
  gunner: {
    normal: 'The last casing rolled across the floor. The Gunner counted the powder left and smiled thinly. Enough to get home. Deeper than this can wait for a full magazine.',
    true: 'A shot rang out at the edge of the dimensions and pierced every rift. The Gunner slung the cooling barrel and walked back to the ruined city. The red eyes of the trackers never opened there again.',
  },
  fighter: {
    normal: 'Wiping blood from their fists, the Fighter caught their breath. The ki had not fully risen. More training, then, before facing what lies past the rift.',
    true: 'The one who broke through a dimension bare-handed. The Fighter reopened the mountain dojo and taught their students one thing: "Your heart must land before your fist does."',
  },
  magician: {
    normal: 'As fire, frost and lightning died down, the Mage felt the bottom of their mana. The rift\'s glyphs were still half unread. Back to the tower, and more books.',
    true: 'The Mage spoke the rift-closing spell to its final line. It sits on the highest shelf of the tower now. On its cover, only: "May no one need this again."',
  },
  priest: {
    normal: 'The Priest said a short prayer over the fallen foe, and did not ask whether it was for the enemy or for themself. The light had not yet reached the end of the rift.',
    true: 'The last light covered the edge of the dimensions. The Priest rehung the bell of the ruined temple, and it still rings at every sunset, calling the names of those who did not return.',
  },
  thief: {
    normal: 'In the shadows the Thief tallied the loot. A shard of the abyss master is worth a lifetime of idleness. But the rumor of something bigger past the rift would not leave their ear.',
    true: 'The Thief left the edge of the dimensions with nothing stolen. Since that day, every rich vault in the city holds a single note: "The world\'s price is already paid."',
  },
  summoner: {
    normal: 'As the spirits scattered into light, the Summoner folded the contract again. Spirits not yet named wait beyond the rift. Next time, they come too.',
    true: 'The Summoner released every contract, and the spirits did not leave. They grew a forest where the rift had closed, and small lights still dance there every night.',
  },
  engineer: {
    normal: 'One of three drones was smoking. The Engineer gathered the parts and muttered, "Design flaw. Fix in the next version." Along with a gauge to measure past the rift.',
    true: 'From parts salvaged at the edge of the dimensions, the Engineer built a rift watchtower. It still runs, and when it breaks the drones fix it themselves. The Engineer finally learned how to rest.',
  },
  gambler: {
    normal: 'The die rolled and stopped. Six. The Gambler grinned and pocketed the pot. They say the table past the rift plays for higher stakes. One more round before the luck runs out?',
    true: 'In the final game at the edge of the dimensions, the Gambler bet everything and won. That die hangs on a tavern wall now. No one knows every face of it is a six.',
  },
  blood_mage: {
    normal: 'The Blood Mage sealed the wound with a last drop. The body was empty, the senses razor sharp. To drink what lies past the rift, more must be spilled first.',
    true: 'The blood of what fell at the edge of the dimensions was cold. The Blood Mage did not drink it, but poured it on the ground, and a red flower bloomed there. They stayed beside it and never hungered for another\'s blood again.',
  },
  knight: {
    normal: 'The shield cracked but did not fall. The Shield Knight recited the oath again. There is still something to guard, from beyond the rift.',
    true: 'The Shield Knight set their shield before the closed rift. "If anyone tries to open it again, this stops them first." The knight who guards it changes every year. The oath does not.',
  },
  bard: {
    normal: 'The last chord echoed through the temple. The Bard restrung the lute and left the song unfinished. The true final bar has to be written beyond the rift.',
    true: 'The Bard came back from the edge of the dimensions and wrote a song. Do, mi, sol. Children sing it now, and almost no one remembers which battle it came from.',
  },
};

export function epilogueText(cls: CharacterClass, kind: EpilogueKind): string {
  return (getLang() === 'en' ? EN : KO)[cls]?.[kind] ?? '';
}

export const EPILOGUE_CLASSES = Object.keys(KO) as CharacterClass[];
