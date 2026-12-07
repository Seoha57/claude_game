import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut as fbSignOut,
  signInAnonymously,
  linkWithPopup,
  linkWithCredential,
  signInWithCredential,
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  deleteUser,
  type Auth,
  type User,
  type AuthCredential,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  type Firestore,
} from 'firebase/firestore';
import { report } from '../error-report';
import type { SyncSnapshot } from './sync';
import { isNativeApp } from '../native';

// ── Firebase 설정 ──────────────────────────────────────────────
// Firebase Console → 프로젝트 설정 → 내 앱 → 웹앱 설정값 입력
const firebaseConfig = {
  apiKey: 'AIzaSyDFt1VlcQDQtgcxDBw81x5CcNvqp77ZG0I',
  authDomain: 'deck-of-dungeon.firebaseapp.com',
  projectId: 'deck-of-dungeon',
  storageBucket: 'deck-of-dungeon.firebasestorage.app',
  messagingSenderId: '224075374203',
  appId: '1:224075374203:web:432633ea22281345ab0cde',
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let currentUser: User | null = null;
let authReadyResolve: (() => void) | null = null;
const authReady = new Promise<void>(r => { authReadyResolve = r; });

export function isFirebaseConfigured(): boolean {
  return firebaseConfig.apiKey !== '' && firebaseConfig.projectId !== '';
}

function ensureInit(): { auth: Auth; db: Firestore } {
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      if (authReadyResolve) { authReadyResolve(); authReadyResolve = null; }
      window.dispatchEvent(new CustomEvent('dod:auth-changed'));
    });
  }
  return { auth: auth!, db: db! };
}

export function getFirebaseUser(): User | null {
  return currentUser;
}

export function isFirebaseLinked(): boolean {
  return currentUser !== null;
}

export async function waitForAuth(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  ensureInit();
  await authReady;
}

export async function googleSignIn(): Promise<User> {
  const { auth } = ensureInit();
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

// ── 계정 (2026-12-02) — 게스트(익명)·구글·이메일, 게스트를 계정에 잇기 ──────────────
// 게스트를 구글·이메일에 이으면(link) uid가 그대로라 세이브(saves/{uid})·닉네임·리더보드 기록이 따라간다.

/** 지금 로그인한 계정의 방식: 'anonymous' | 'google.com' | 'password' */
export function accountProvider(user: User | null = currentUser): string | null {
  if (!user) return null;
  if (user.isAnonymous) return 'anonymous';
  return user.providerData[0]?.providerId ?? 'unknown';
}

export async function guestSignIn(): Promise<User> {
  const { auth } = ensureInit();
  return (await signInAnonymously(auth)).user;
}

/** 이 구글 계정이 이미 다른 계정에 쓰이고 있다 — credential로 그 계정에 들어갈 수 있다 */
export class AccountInUseError extends Error {
  constructor(public credential: AuthCredential | null) { super('auth/credential-already-in-use'); }
}

/**
 * 안드로이드 앱(웹뷰)에서는 구글 로그인 팝업이 막힌다 — 네이티브 구글 로그인으로 토큰만 받아 웹의 Firebase에 넘긴다.
 * (@capacitor-firebase/authentication, skipNativeAuth: capacitor.config.ts)
 */
export async function nativeGoogleCredential(): Promise<AuthCredential> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  let res;
  try {
    res = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
  } catch (e) {
    // 새 방식(Credential Manager)이 계정을 고른 뒤 "[16] Account reauth failed"로 실패하는 폰이 있었다
    // (2026-12-07, 개인 계정, 앱 서명 키 SHA-1·동의 화면은 정상). 사용자가 닫은 게 아니면 오류를 기록하고
    // 예전 구글 로그인 화면으로 한 번 더 해 본다. 웹 코드라 앱을 다시 올리지 않아도 바뀐다.
    const message = String((e as Error)?.message ?? e);
    if (/cancel/i.test(message)) throw Object.assign(new Error(message), { code: 'auth/popup-closed-by-user' });
    report(`native google sign-in (credential manager): ${message}`, '');
    try {
      res = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true, useCredentialManager: false });
    } catch (e2) {
      const m2 = String((e2 as Error)?.message ?? e2);
      // 예전 방식에서 사용자가 닫으면 12501
      if (/12501|cancel/i.test(m2)) throw Object.assign(new Error(m2), { code: 'auth/popup-closed-by-user' });
      report(`native google sign-in (legacy): ${m2}`, '');
      throw e2;
    }
  }
  const idToken = res.credential?.idToken;
  if (!idToken) throw Object.assign(new Error('no google token'), { code: 'auth/popup-closed-by-user' });
  return GoogleAuthProvider.credential(idToken);
}

/** 구글로 로그인. 게스트였으면 그 게스트를 구글에 잇는다. */
export async function googleSignInOrLink(): Promise<User> {
  const { auth } = ensureInit();
  if (isNativeApp()) {
    const cred = await nativeGoogleCredential();
    if (auth.currentUser?.isAnonymous) {
      try {
        return (await linkWithCredential(auth.currentUser, cred)).user;
      } catch (e) {
        if ((e as { code?: string }).code === 'auth/credential-already-in-use') throw new AccountInUseError(GoogleAuthProvider.credentialFromError(e as never) ?? cred);
        throw e;
      }
    }
    return (await signInWithCredential(auth, cred)).user;
  }
  const provider = new GoogleAuthProvider();
  if (auth.currentUser?.isAnonymous) {
    try {
      return (await linkWithPopup(auth.currentUser, provider)).user;
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'auth/credential-already-in-use') throw new AccountInUseError(GoogleAuthProvider.credentialFromError(e as never));
      throw e;
    }
  }
  return (await signInWithPopup(auth, provider)).user;
}

/** 이미 있는 계정으로 들어간다 (게스트를 잇지 못했을 때). 게스트의 이 기기 진행은 세이브 합치기로 따라간다. */
export async function signInWithExisting(credential: AuthCredential): Promise<User> {
  const { auth } = ensureInit();
  return (await signInWithCredential(auth, credential)).user;
}

/** 이메일로 가입. 게스트였으면 그 게스트를 이메일 계정으로 잇는다. */
export async function emailSignUp(email: string, password: string): Promise<User> {
  const { auth } = ensureInit();
  if (auth.currentUser?.isAnonymous) {
    return (await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password))).user;
  }
  return (await createUserWithEmailAndPassword(auth, email, password)).user;
}

export async function emailSignIn(email: string, password: string): Promise<User> {
  const { auth } = ensureInit();
  return (await signInWithEmailAndPassword(auth, email, password)).user;
}

export async function resetPassword(email: string): Promise<void> {
  const { auth } = ensureInit();
  await sendPasswordResetEmail(auth, email);
}

export async function idToken(): Promise<string | null> {
  return currentUser ? currentUser.getIdToken() : null;
}

// ── 계정 삭제 (2026-12-02, 플레이 정책) ─────────────────────────────
/** 지우기 전에 다시 로그인을 확인한다 — 구글은 팝업, 이메일은 비밀번호. 게스트는 확인할 길이 없어 건너뛴다. */
export async function reauthForDelete(password?: string): Promise<void> {
  const { auth } = ensureInit();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return;
  const provider = accountProvider(user);
  if (provider === 'google.com') {
    if (isNativeApp()) await reauthenticateWithCredential(user, await nativeGoogleCredential());
    else await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }
  else if (provider === 'password') await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', password ?? ''));
}

/** 클라우드 세이브(saves/{uid})를 지운다. 예전 규칙(삭제 불가)이면 빈 문서로 덮어쓴다. */
export async function deleteCloudSave(): Promise<void> {
  if (!currentUser) return;
  const { db } = ensureInit();
  const ref = doc(db, 'saves', currentUser.uid);
  try {
    await deleteDoc(ref);
  } catch (e) {
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
    await setDoc(ref, {});
  }
}

/** Firebase 로그인 계정을 지운다. 게스트가 오래돼 다시 로그인이 필요하면 지우지 못하고 로그아웃만 한다(남는 게 없다). */
export async function deleteFirebaseUser(): Promise<void> {
  const { auth } = ensureInit();
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteUser(user);
  } catch (e) {
    if (user.isAnonymous && (e as { code?: string }).code === 'auth/requires-recent-login') { await fbSignOut(auth); return; }
    throw e;
  }
}

export async function googleSignOut(): Promise<void> {
  const { auth } = ensureInit();
  // 앱: 네이티브 구글 로그인 상태도 지워 다음에 다른 구글 계정을 고를 수 있게
  if (isNativeApp()) { try { (await import('@capacitor-firebase/authentication')).FirebaseAuthentication.signOut(); } catch { /* ignore */ } }
  await fbSignOut(auth);
}

// ── Firestore 저장/불러오기 ────────────────────────────────────
export async function firebasePull(): Promise<SyncSnapshot | null> {
  if (!currentUser) return null;
  const { db } = ensureInit();
  const snap = await getDoc(doc(db, 'saves', currentUser.uid));
  if (!snap.exists()) return null;
  return snap.data() as SyncSnapshot;
}

export async function firebasePush(data: SyncSnapshot): Promise<void> {
  if (!currentUser) return;
  const { db } = ensureInit();
  await setDoc(doc(db, 'saves', currentUser.uid), data);
}
