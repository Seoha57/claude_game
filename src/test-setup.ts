// 테스트는 그림 목록이 채워진 상태로 돈다 — 실제 앱은 첫 화면 뒤에 따로 받는다(src/ui/art-loader.ts).
import { loadHeavyArt } from './ui/art-loader';
await loadHeavyArt();
// 주간 업데이트 일정(release.ts)과 상관없이 전부 연 채로 테스트한다. 일정 자체는 release.test.ts가 본다.
import { setReleaseOverride } from './release';
setReleaseOverride('all');
// 계절 장식(season.ts)은 날짜로 켜진다 — 테스트가 도는 날에 따라 이벤트 뽑기가 바뀌지 않게 끈다. 계절 테스트가 직접 켠다.
import { setSeasonOverride } from './season';
setSeasonOverride('off');
// 챕터 기류(run/currents.ts)와 상점 변종(rules.ts shopVariant)은 런마다 숫자를 바꾼다 — 예전 테스트의 숫자가 흔들리지 않게 끄고,
// src/variety.test.ts가 직접 켜서 본다. 시뮬(tools/)은 켠 채로 잰다.
import { CURRENT_TUNING } from './run/currents';
import { SHOP_TUNING } from './run/rules';
CURRENT_TUNING.on = false;
SHOP_TUNING.variantChance = 0;
// 전장 물체·동행 용병·카드 숙련 (2026-12-24)도 런·전투 숫자를 바꾸므로 끈다 — src/variety.test.ts가 켜서 본다
import { FIELD_TUNING } from './content/field-objects';
import { COMPANION_TUNING } from './content/companions';
import { MASTERY_TUNING } from './content/mastery';
FIELD_TUNING.on = false;
COMPANION_TUNING.on = false;
MASTERY_TUNING.on = false;
