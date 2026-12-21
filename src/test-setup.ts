// 테스트는 그림 목록이 채워진 상태로 돈다 — 실제 앱은 첫 화면 뒤에 따로 받는다(src/ui/art-loader.ts).
import { loadHeavyArt } from './ui/art-loader';
await loadHeavyArt();
// 주간 업데이트 일정(release.ts)과 상관없이 전부 연 채로 테스트한다. 일정 자체는 release.test.ts가 본다.
import { setReleaseOverride } from './release';
setReleaseOverride('all');
// 계절 장식(season.ts)은 날짜로 켜진다 — 테스트가 도는 날에 따라 이벤트 뽑기가 바뀌지 않게 끈다. 계절 테스트가 직접 켠다.
import { setSeasonOverride } from './season';
setSeasonOverride('off');
