// 테스트는 그림 목록이 채워진 상태로 돈다 — 실제 앱은 첫 화면 뒤에 따로 받는다(src/ui/art-loader.ts).
import { loadHeavyArt } from './ui/art-loader';
await loadHeavyArt();
