import { isNativeApp } from '../native';
import { el } from './dom';
import { t } from '../i18n';
import { getScreen } from '../state';

// 설치 안내는 제목 화면에서만 띄운다. 화면 아래쪽에 고정돼 있어서 전투로 넘어가면
// 손패를 덮었다 (닫기 전까지 남아 있었다). 다른 화면으로 가면 router가
// hideInstallBanners()로 걷는다 — 닫은 게 아니라서 다음에 제목 화면에서 다시 뜬다.
const BANNER_CLASS = 'pwa-install-banner';

export function hideInstallBanners(): void {
  document.querySelectorAll(`.${BANNER_CLASS}`).forEach((b) => b.remove());
}

const onTitle = (): boolean => {
  try { return getScreen() === 'title'; } catch { return false; }
};

const DISMISS_KEY = 'dod_pwa_dismiss';
const DISMISS_DAYS = 7;

let deferredPrompt: any = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  showInstallBanner();
});

function isStandalone(): boolean {
  // 안드로이드 앱(Capacitor)에서는 설치 안내가 필요 없다 (2026-12-02)
  return isNativeApp()
    || window.matchMedia('(display-mode: standalone)').matches
    || (navigator as any).standalone === true
    || document.referrer.startsWith('android-app://');
}

function isDismissed(): boolean {
  try {
    const ts = localStorage.getItem(DISMISS_KEY);
    if (!ts) return false;
    return Date.now() - Number(ts) < DISMISS_DAYS * 86400_000;
  } catch { return false; }
}

function showInstallBanner(): void {
  if (isStandalone() || isDismissed() || !deferredPrompt || !onTitle()) return;
  hideInstallBanners();

  const banner = el('div', {
    class: BANNER_CLASS,
    style: {
      position: 'fixed',
      bottom: '16px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '1500',
      background: 'linear-gradient(135deg, #2a1f0e, #1a1010)',
      border: '1px solid var(--accent)',
      borderRadius: '12px',
      padding: '12px 16px',
      maxWidth: '360px',
      width: 'calc(100vw - 32px)',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      boxShadow: '0 4px 24px rgba(0,0,0,0.6)',
      animation: 'pwa-slide-up 0.3s ease',
    },
  });

  const text = el('div', { style: { flex: '1', minWidth: '0' } },
    el('div', { style: { fontSize: '13px', fontWeight: 'bold', color: 'var(--accent)' } }, t('홈 화면에 추가')),
    el('div', { style: { fontSize: '11px', color: 'var(--muted)', marginTop: '2px' } }, t('앱처럼 바로 실행할 수 있어요')),
  );

  const installBtn = el('button', {
    style: {
      padding: '6px 14px',
      fontSize: '12px',
      fontWeight: 'bold',
      background: 'var(--accent)',
      color: '#1a1416',
      border: 'none',
      borderRadius: '6px',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
    },
    onClick: async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (outcome === 'accepted') {
        banner.remove();
      }
    },
  }, t('설치'));

  const closeBtn = el('button', {
    style: {
      padding: '4px',
      fontSize: '16px',
      background: 'none',
      border: 'none',
      color: 'var(--muted)',
      cursor: 'pointer',
      lineHeight: '1',
    },
    onClick: () => {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
      banner.style.animation = 'pwa-slide-down 0.25s ease forwards';
      setTimeout(() => banner.remove(), 260);
    },
  }, '✕');

  banner.appendChild(text);
  banner.appendChild(installBtn);
  banner.appendChild(closeBtn);
  document.body.appendChild(banner);
}

export function initPwaInstall(): void {
  // iOS Safari doesn't fire beforeinstallprompt, show manual instructions
  if (isStandalone() || isDismissed()) return;
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  if (isIos && !isStandalone()) {
    setTimeout(() => showIosBanner(), 3000);
  }
}

function showIosBanner(): void {
  if (isDismissed() || isStandalone() || !onTitle()) return;
  hideInstallBanners();

  const banner = el('div', {
    class: BANNER_CLASS,
    style: {
      position: 'fixed',
      bottom: '16px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '1500',
      background: 'linear-gradient(135deg, #2a1f0e, #1a1010)',
      border: '1px solid var(--accent)',
      borderRadius: '12px',
      padding: '12px 16px',
      maxWidth: '360px',
      width: 'calc(100vw - 32px)',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      boxShadow: '0 4px 24px rgba(0,0,0,0.6)',
      animation: 'pwa-slide-up 0.3s ease',
    },
  });

  const text = el('div', { style: { flex: '1', minWidth: '0' } },
    el('div', { style: { fontSize: '13px', fontWeight: 'bold', color: 'var(--accent)' } }, t('홈 화면에 추가')),
    el('div', { style: { fontSize: '11px', color: 'var(--muted)', marginTop: '2px', lineHeight: '1.4' } }, t('공유 ↑ → "홈 화면에 추가"를 눌러주세요')),
  );

  const closeBtn = el('button', {
    style: {
      padding: '4px',
      fontSize: '16px',
      background: 'none',
      border: 'none',
      color: 'var(--muted)',
      cursor: 'pointer',
      lineHeight: '1',
    },
    onClick: () => {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
      banner.style.animation = 'pwa-slide-down 0.25s ease forwards';
      setTimeout(() => banner.remove(), 260);
    },
  }, '✕');

  banner.appendChild(text);
  banner.appendChild(closeBtn);
  document.body.appendChild(banner);
}
