// 백업·동기화 화면.
// 2026-12-03 정리: 로그인은 계정 화면(account-ui.ts)으로 모았다. 이 화면에 따로 있던 구글 로그인·로그아웃은
// 게스트·이메일 계정도 "Google 로그인"으로 보였고, 로그아웃은 게스트 경고 없이 나가며 제목 화면 계정 표시를
// 남겼고, 로그인은 게스트를 계정에 잇는 흐름을 건너뛰었다. 이제 여기는
//   로그인함 → 계정으로 자동 동기화 중(지금 받기·올리기, 계정 화면으로)
//   로그인 안 함 → 계정 화면으로 / 예전 코드 동기화(이미 쓰던 사람: 코드 입력·복구 키) / 로컬 백업
// 코드 동기화를 켜 둔 기기는 예전처럼 그 화면이 나온다. 새 코드 동기화는 만들지 않는다 — 게스트 계정이 대신한다.
import { isDevChannel } from '../release';
import { el } from './dom';
import { setScreen } from '../state';
import { ic } from './art';
import { t } from '../i18n';
import {
  isLinked,
  getCredentials,
  clearCredentials,
  getLastSyncAt,
  pairSync,
  pullSync,
  pushSync,
  pullFirebase,
  pushFirebase,
  getRecoveryKey,
  restoreWithKey,
  exportBackup,
  importBackup,
  issuePairingCode,
  normalizePairingCode,
  PAIRING_CODE_RE,
} from '../sync/sync';
import { isFirebaseLinked } from '../sync/firebase';
import { cachedAccount } from '../account';
import { openAccount } from './account-ui';

type Mode = 'idle' | 'busy' | 'showcode' | 'enter' | 'linked' | 'firebase';

// 백업 가져오기는 'dod:sync-applied'로 화면 전체를 다시 그리게 만든다.
// 그때 지역 상태가 날아가므로 메시지만 모듈 스코프에 잠시 남긴다.
let pendingOk: string | null = null;
/** 로그인 안 한 화면에서 "예전 코드 동기화"를 펼쳤나 */
let legacyOpen = false;

export function renderSync(): HTMLElement {
  const wrapper = el('div', { class: 'rest-screen' });
  // 계정 표시(cachedAccount)도 본다 — 앱을 켠 직후엔 Firebase가 아직 로그인 상태를 못 읽었을 수 있다
  let mode: Mode = isFirebaseLinked() || cachedAccount() ? 'firebase' : isLinked() ? 'linked' : 'idle';
  let activeCode: string | null = null;
  let busyText = '';
  let errorText: string | null = null;
  let okText: string | null = pendingOk;
  pendingOk = null;
  let showRecoveryKey = false;

  const rebuild = () => {
    wrapper.innerHTML = '';
    append();
  };

  // 서버와 무관한 로컬 백업 — 동기화를 안 쓰거나 서버가 죽어도 쓸 수 있다.
  const backupRow = (): HTMLElement => {
    const box = el('div', { style: { display: 'flex', gap: '8px', marginTop: '14px', justifyContent: 'center', flexWrap: 'wrap' } });
    box.appendChild(el('button', {
      style: { fontSize: '12px', padding: '8px 16px' },
      onClick: () => {
        const blob = new Blob([exportBackup()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `dod-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        okText = t('백업 파일을 저장했습니다');
        rebuild();
      },
    }, `💾 ${t('백업 내보내기')}`));
    const fileInput = el('input', { type: 'file', accept: 'application/json,.json', style: { display: 'none' } }) as HTMLInputElement;
    fileInput.onchange = async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      const r = importBackup(await f.text());
      if (r.ok) { pendingOk = t('백업을 현재 기록과 합쳤습니다'); okText = pendingOk; }
      else errorText = r.error;
      rebuild();
    };
    box.appendChild(fileInput);
    box.appendChild(el('button', {
      style: { fontSize: '12px', padding: '8px 16px' },
      onClick: () => fileInput.click(),
    }, `📂 ${t('백업 가져오기')}`));
    return box;
  };

  const append = () => {
    wrapper.appendChild(el('h2', { style: { color: 'var(--accent)' } }, `☁️ ${t('백업·동기화')}`));
    if (isDevChannel()) {
      wrapper.appendChild(el('div', { class: 'dev-sync-note' }, t('개발 서버에서는 클라우드에 저장하지 않습니다. 여기서 한 기록은 이 브라우저에만 남고 계정에 섞이지 않습니다.')));
    }
    wrapper.appendChild(
      el(
        'div',
        { style: { color: 'var(--muted)', maxWidth: '480px', textAlign: 'center', lineHeight: '1.5', marginBottom: '16px' } },
        mode === 'firebase' || mode === 'linked' ? t('여러 기기에서 같은 진행도를 공유합니다.')
          : t('로그인하면(게스트도 됩니다) 기기 사이에 진행이 자동으로 동기화됩니다.'),
      ),
    );

    if (errorText) {
      wrapper.appendChild(
        (() => { const d = el('div', { style: { color: 'var(--bad)', marginBottom: '8px' } }); d.innerHTML = `${ic('warning')} ${errorText}`; return d; })(),
      );
    }
    if (okText) {
      wrapper.appendChild(
        el('div', { style: { color: 'var(--good)', marginBottom: '8px' } }, `✓ ${okText}`),
      );
    }

    if (mode === 'busy') {
      wrapper.appendChild(
        el('div', { style: { color: 'var(--muted)', marginTop: '24px' } }, busyText || t('동기화 중...')),
      );
      wrapper.appendChild(backButton());
      return;
    }

    // ── Firebase 로그인 상태 ──────────────────────────────────────
    if (mode === 'firebase') {
      const acc = cachedAccount();
      const kind = acc?.kind === 'anonymous' ? t('게스트') : acc?.kind === 'google.com' ? 'Google' : acc?.kind === 'password' ? t('이메일') : '';
      wrapper.appendChild(
        el(
          'div',
          {
            style: {
              padding: '16px',
              background: 'rgba(80,180,80,0.10)',
              border: '1px solid rgba(80,180,80,0.4)',
              borderRadius: '8px',
              marginBottom: '16px',
              maxWidth: '420px',
              width: '100%',
              textAlign: 'center',
            },
          },
          el('div', { style: { color: 'var(--good)', fontWeight: 'bold', marginBottom: '6px' } }, `✓ ${t('계정으로 자동 동기화 중')}`),
          el(
            'div',
            { class: 'sync-account-line', style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '6px' } },
            [acc?.nickname, kind].filter(Boolean).join(' · '),
          ),
        ),
      );

      const row = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } });
      row.appendChild(
        el('button', {
          onClick: async () => {
            errorText = null; okText = null;
            busyText = t('클라우드에서 받아오는 중...');
            mode = 'busy'; rebuild();
            const r = await pullFirebase();
            mode = 'firebase';
            if ('error' in r) errorText = r.error;
            else okText = t('동기화 완료');
            rebuild();
          },
        }, `⬇ ${t('지금 받기')}`),
      );
      row.appendChild(
        el('button', {
          onClick: async () => {
            errorText = null; okText = null;
            busyText = t('클라우드에 올리는 중...');
            mode = 'busy'; rebuild();
            const r = await pushFirebase();
            mode = 'firebase';
            if (r.error) errorText = r.error;
            else okText = t('업로드 완료');
            rebuild();
          },
        }, `⬆ ${t('지금 올리기')}`),
      );
      wrapper.appendChild(row);

      // 로그아웃·계정 잇기·삭제는 계정 화면에서 (게스트 경고와 제목 화면 계정 표시를 거기서 맞춘다)
      wrapper.appendChild(el('button', {
        style: { marginTop: '18px' },
        onClick: () => openAccount('sync'),
      }, t('계정 관리')));
      wrapper.appendChild(backupRow());
      wrapper.appendChild(backButton());
      return;
    }

    // ── 코드 기반 동기화 연결됨 ──────────────────────────────────
    if (mode === 'linked') {
      const creds = getCredentials();
      const lastAt = getLastSyncAt();
      wrapper.appendChild(
        el(
          'div',
          {
            style: {
              padding: '16px',
              background: 'rgba(80,180,80,0.10)',
              border: '1px solid rgba(80,180,80,0.4)',
              borderRadius: '8px',
              marginBottom: '16px',
              maxWidth: '420px',
              width: '100%',
              textAlign: 'center',
            },
          },
          el('div', { style: { color: 'var(--good)', fontWeight: 'bold', marginBottom: '6px' } }, `✓ ${t('코드 동기화 켜짐')}`),
          el(
            'div',
            { style: { color: 'var(--muted)', fontSize: '12px', wordBreak: 'break-all', marginBottom: '6px' } },
            `ID: ${creds?.userId.slice(0, 8)}...`,
          ),
          el(
            'div',
            { style: { color: 'var(--muted)', fontSize: '12px' } },
            lastAt ? `${t('마지막 동기화')}: ${formatAgo(Date.now() - lastAt)} ${t('전')}` : t('아직 동기화한 적 없음'),
          ),
        ),
      );

      const row = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } });
      row.appendChild(
        el('button', {
          onClick: async () => {
            errorText = null; okText = null;
            busyText = t('클라우드에서 받아오는 중...');
            mode = 'busy'; rebuild();
            const r = await pullSync();
            mode = 'linked';
            if ('error' in r) errorText = r.error;
            else okText = t('동기화 완료');
            rebuild();
          },
        }, `⬇ ${t('지금 받기')}`),
      );
      row.appendChild(
        el('button', {
          onClick: async () => {
            errorText = null; okText = null;
            busyText = t('클라우드에 올리는 중...');
            mode = 'busy'; rebuild();
            const r = await pushSync();
            mode = 'linked';
            if (r.error) errorText = r.error;
            else okText = t('업로드 완료');
            rebuild();
          },
        }, `⬆ ${t('지금 올리기')}`),
      );
      row.appendChild(
        el('button', {
          onClick: async () => {
            busyText = t('새 코드 생성 중...');
            mode = 'busy'; rebuild();
            try {
              // 같은 계정의 새 코드. createSync를 부르면 계정이 새로 생겨 기존 기기와 갈라진다.
              const r = await issuePairingCode();
              activeCode = r.code;
              mode = 'showcode';
              okText = t('코드 생성 완료');
            } catch (e) { errorText = String(e); mode = 'linked'; }
            rebuild();
          },
        }, `🔗 ${t('다른 기기 추가')}`),
      );
      wrapper.appendChild(row);

      // ── 복구 키 ──
      const keyBox = el('div', { style: { marginTop: '20px', maxWidth: '420px', width: '100%', textAlign: 'center' } });
      if (showRecoveryKey) {
        const key = getRecoveryKey() ?? '';
        keyBox.appendChild(el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '6px' } },
          t('이 키를 메모해 두세요. 캐시를 지워도 이것만 있으면 복구됩니다. 남에게 보여주지 마세요.')));
        const keyField = el('input', {
          type: 'text',
          value: key,
          readOnly: true,
          style: { width: '100%', fontSize: '12px', padding: '8px', textAlign: 'center' },
          onClick: (e: MouseEvent) => (e.currentTarget as HTMLInputElement).select(),
        }) as HTMLInputElement;
        keyBox.appendChild(keyField);
        keyBox.appendChild(el('button', {
          style: { fontSize: '12px', padding: '6px 14px', marginTop: '8px' },
          onClick: async () => {
            try { await navigator.clipboard.writeText(key); okText = t('복구 키를 복사했습니다'); }
            catch { keyField.select(); errorText = t('복사에 실패했습니다. 직접 선택해 복사하세요'); }
            rebuild();
          },
        }, t('복사')));
      } else {
        keyBox.appendChild(el('button', {
          style: { fontSize: '13px', padding: '10px 20px' },
          onClick: () => { showRecoveryKey = true; rebuild(); },
        }, `🔐 ${t('복구 키 보기')}`));
      }
      wrapper.appendChild(keyBox);
      wrapper.appendChild(backupRow());

      const dangerRow = el('div', { style: { display: 'flex', gap: '8px', marginTop: '24px', justifyContent: 'center' } });
      dangerRow.appendChild(
        el('button', {
          style: { background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' },
          onClick: () => {
            const ok = confirm(t('이 기기에서 동기화를 끕니다. 데이터는 그대로 남아 있습니다.'));
            if (!ok) return;
            clearCredentials();
            mode = 'idle'; okText = t('동기화가 꺼졌습니다');
            rebuild();
          },
        }, t('동기화 끄기')),
      );
      wrapper.appendChild(dangerRow);
      wrapper.appendChild(backButton());
      return;
    }

    // ── 코드 보여주기 ─────────────────────────────────────────────
    if (mode === 'showcode' && activeCode) {
      wrapper.appendChild(
        el(
          'div',
          {
            style: {
              padding: '20px 24px',
              background: 'rgba(212,160,91,0.10)',
              border: '2px solid var(--accent)',
              borderRadius: '12px',
              marginBottom: '12px',
              textAlign: 'center',
            },
          },
          el('div', { style: { color: 'var(--muted)', fontSize: '13px', marginBottom: '6px' } }, t('다른 기기에서 아래 코드를 입력하세요')),
          el(
            'div',
            {
              style: {
                fontSize: '36px', fontWeight: 'bold', color: 'var(--accent)',
                letterSpacing: '4px', fontFamily: 'monospace', margin: '8px 0',
              },
            },
            activeCode,
          ),
          el('div', { style: { color: 'var(--muted)', fontSize: '11px' } }, t('15분 동안 유효 · 기기 하나에 한 번만 쓸 수 있음')),
        ),
      );
      const row = el('div', { style: { display: 'flex', gap: '8px' } });
      row.appendChild(
        el('button', {
          onClick: async () => {
            try { await navigator.clipboard.writeText(activeCode!); okText = t('코드 복사됨'); }
            catch { errorText = t('클립보드 복사 실패'); }
            rebuild();
          },
        }, `📋 ${t('코드 복사')}`),
      );
      row.appendChild(
        el('button', {
          style: { background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
          onClick: () => { mode = isLinked() ? 'linked' : 'idle'; activeCode = null; rebuild(); },
        }, t('닫기')),
      );
      wrapper.appendChild(row);
      wrapper.appendChild(backButton());
      return;
    }

    // ── 코드 입력 ─────────────────────────────────────────────────
    if (mode === 'enter') {
      const codeInput = el('input', {
        type: 'text',
        placeholder: 'DNC-XXXXXX',
        style: {
          fontSize: '20px', padding: '12px 16px', textAlign: 'center',
          letterSpacing: '3px', fontFamily: 'monospace', textTransform: 'uppercase',
          width: '240px', background: 'var(--card-bg, #1a1416)',
          color: 'var(--text)', border: '2px solid var(--border)', borderRadius: '8px',
        },
      }) as HTMLInputElement;
      wrapper.appendChild(
        el('div', { style: { color: 'var(--muted)', marginBottom: '12px', fontSize: '13px' } }, t('다른 기기에 뜬 코드 입력')),
      );
      wrapper.appendChild(codeInput);
      const row = el('div', { style: { display: 'flex', gap: '8px', marginTop: '12px' } });
      row.appendChild(
        el('button', {
          onClick: async () => {
            const code = normalizePairingCode(codeInput.value);
            if (!PAIRING_CODE_RE.test(code)) {
              errorText = t('형식이 맞지 않습니다. 예: DNC-4F2X9K');
              rebuild(); return;
            }
            errorText = null; okText = null;
            busyText = t('연결 중...');
            mode = 'busy'; rebuild();
            try {
              const r = await pairSync(code);
              mode = 'linked';
              okText = r.merged ? t('연결 및 데이터 합치기 완료') : t('연결 완료');
            } catch (e) { errorText = `${t('연결 실패')}: ${e}`; mode = 'enter'; }
            rebuild();
          },
        }, t('연결')),
      );
      row.appendChild(
        el('button', {
          style: { background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
          onClick: () => { mode = 'idle'; rebuild(); },
        }, t('취소')),
      );
      wrapper.appendChild(row);
      wrapper.appendChild(backButton());
      return;
    }

    // ── 로그인 안 함 ───────────────────────────────────────────────
    wrapper.appendChild(el('button', {
      style: { fontSize: '16px', padding: '14px 28px', marginBottom: '8px', background: 'var(--accent-2)', color: '#fff' },
      onClick: () => openAccount('sync'),
    }, t('로그인 / 가입')));

    // 예전 코드 동기화를 쓰던 사람만 — 다른 기기에 뜬 코드 입력, 복구 키
    wrapper.appendChild(el('button', {
      class: 'sync-legacy-toggle',
      style: { background: 'transparent', border: 'none', color: 'var(--muted)', fontSize: '12px', textDecoration: 'underline', marginTop: '10px' },
      onClick: () => { legacyOpen = !legacyOpen; rebuild(); },
    }, legacyOpen ? t('예전 코드 동기화 닫기') : t('예전 코드 동기화를 쓰고 있었나요?')));
    if (legacyOpen) {
      const legacy = el('div', { class: 'sync-legacy', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '420px', width: '100%', marginTop: '8px' } });
      legacy.appendChild(
        el('button', {
          style: { fontSize: '14px', padding: '12px 24px', marginBottom: '8px' },
          onClick: () => { mode = 'enter'; rebuild(); },
        }, `🔑 ${t('코드 입력해서 연결')}`),
      );

      // ── 복구 키로 복원 ──
      const restoreBox = el('div', { style: { marginTop: '18px', maxWidth: '420px', width: '100%', textAlign: 'center' } });
      restoreBox.appendChild(el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '6px' } },
        t('예전 기기에서 저장해 둔 복구 키가 있다면 여기에 붙여넣으세요.')));
      const restoreInput = el('input', {
        type: 'text',
        placeholder: 'userId:secret',
        style: { width: '100%', fontSize: '12px', padding: '8px', textAlign: 'center' },
      }) as HTMLInputElement;
      restoreBox.appendChild(restoreInput);
      restoreBox.appendChild(el('button', {
        style: { fontSize: '13px', padding: '8px 18px', marginTop: '8px' },
        onClick: async () => {
          const key = restoreInput.value.trim();
          if (!key) return;
          errorText = null; okText = null;
          busyText = t('복구하는 중...');
          mode = 'busy'; rebuild();
          const r = await restoreWithKey(key);
          if (r.ok) { mode = 'linked'; okText = t('복구 완료'); }
          else { mode = 'idle'; errorText = r.error; }
          rebuild();
        },
      }, `♻️ ${t('복구 키로 복원')}`));
      legacy.appendChild(restoreBox);
      wrapper.appendChild(legacy);
    }
    wrapper.appendChild(backupRow());
    wrapper.appendChild(backButton());
  };

  append();
  return wrapper;
}

function backButton(): HTMLElement {
  return el(
    'button',
    {
      style: { marginTop: '24px', background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
      onClick: () => setScreen('title'),
    },
    `← ${t('제목 화면으로')}`,
  );
}

function formatAgo(ms: number): string {
  if (ms < 60_000) return t('방금');
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min}${t('분')}`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}${t('시간')}`;
  const day = Math.floor(hr / 24);
  return `${day}${t('일')}`;
}
