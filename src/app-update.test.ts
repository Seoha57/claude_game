import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { needsAppUpdate, _setAppBuildForTest, LATEST_APP_BUILD } from './app-update';
import { renderTitle } from './ui/title-ui';
import { setLang } from './i18n';

beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; });
afterEach(() => _setAppBuildForTest(null));

describe('앱 새 버전 안내', () => {
  it('설치된 versionCode가 최신보다 낮을 때만', () => {
    expect(needsAppUpdate(1, 2)).toBe(true);
    expect(needsAppUpdate(2, 2)).toBe(false);
    expect(needsAppUpdate(3, 2)).toBe(false);
    expect(needsAppUpdate(null, 2)).toBe(false); // 브라우저
  });

  it('브라우저(버전 모름)에서는 제목에 안 뜬다', () => {
    expect(renderTitle().querySelector('.app-update')).toBeNull();
  });

  it('옛 앱이면 제목에 뜨고, "나중에"를 누르면 이번 실행 동안 안 뜬다', () => {
    _setAppBuildForTest(LATEST_APP_BUILD - 1);
    const root = renderTitle();
    document.getElementById('app')!.appendChild(root);
    const card = root.querySelector('.app-update')!;
    expect(card).toBeTruthy();
    expect(card.querySelector('.app-update-go')).toBeTruthy();
    (card.querySelector('.app-update-later') as HTMLElement).click();
    expect(root.querySelector('.app-update')).toBeNull();
    expect(renderTitle().querySelector('.app-update')).toBeNull();
  });

  it('영어 화면에 한글이 남지 않는다', () => {
    _setAppBuildForTest(LATEST_APP_BUILD - 1);
    setLang('en');
    try {
      const card = renderTitle().querySelector('.app-update')!;
      expect(card.textContent).not.toMatch(/[가-힣]/);
    } finally { setLang('ko'); }
  });
});
