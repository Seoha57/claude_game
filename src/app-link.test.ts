import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseAppUrl, openInAppUrl } from './app-link';

describe('도전 링크를 앱으로', () => {
  it('우리 첫 화면의 도전 링크·계정 삭제만 알아듣는다', () => {
    expect(parseAppUrl('https://deck-of-dungeon.pages.dev/?seed=77&char=priest&asc=3')).toEqual({ challenge: { seed: 77, asc: 3 } });
    expect(parseAppUrl('https://deck-of-dungeon.pages.dev?seed=0')).toEqual({ challenge: { seed: 0, asc: 0 } });
    expect(parseAppUrl('https://deck-of-dungeon.pages.dev/?account=delete')).toEqual({ deleteAccount: true });
    for (const no of ['https://deck-of-dungeon.pages.dev/', 'https://evil.example/?seed=1', 'http://deck-of-dungeon.pages.dev/?seed=1', 'https://deck-of-dungeon.pages.dev/privacy?seed=1', 'com.deckofdungeon.game://x', '']) {
      expect(parseAppUrl(no), no).toBeNull();
    }
  });
  it('앱에서 열기 주소가 앱 등록(매니페스트)·패키지 이름과 맞는다', () => {
    const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    const pkg = JSON.parse(readFileSync('public/.well-known/assetlinks.json', 'utf8'))[0].target.package_name;
    const url = openInAppUrl({ seed: 5, asc: 2 }, 'https://play.google.com/store/apps/details?id=x');
    expect(url).toContain('intent://deck-of-dungeon.pages.dev/?seed=5&asc=2#Intent;');
    expect(url).toContain(`package=${pkg};`);
    expect(manifest).toContain('android:host="deck-of-dungeon.pages.dev"');
    expect(manifest).toContain('android:autoVerify="true"');
  });
  it('사이트가 인정하는 서명 지문이 android/README.md 표와 같다', () => {
    const table = readFileSync('android/README.md', 'utf8').match(/`((?:[0-9A-F]{2}:){31}[0-9A-F]{2})`/g)!.map((s) => s.slice(1, -1)).sort();
    const links = JSON.parse(readFileSync('public/.well-known/assetlinks.json', 'utf8'))[0].target.sha256_cert_fingerprints.sort();
    expect(links).toEqual(table);
  });
});
