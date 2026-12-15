import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
] as const;

export interface GoogleUserSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

// Memory-only OAuth access token (never written to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let authInstance: Auth | null = null;

function ensureAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  if (authInstance) return authInstance;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(app);
  return authInstance;
}

function toSummary(user: User | null): GoogleUserSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || user.email || 'Google Account',
    email: user.email || '',
    photoURL: user.photoURL || '',
  };
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleAccessToken(): void {
  cachedAccessToken = null;
}

export function subscribeGoogleAuth(
  onChange: (user: GoogleUserSummary | null, accessToken: string | null) => void,
): () => void {
  const auth = ensureAuth();
  if (!auth) return () => {};
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      onChange(null, null);
    } else {
      onChange(toSummary(user), cachedAccessToken);
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: GoogleUserSummary;
  accessToken: string;
}> {
  const auth = ensureAuth();
  if (!auth) {
    throw new Error('Google sign-in is only available in the browser.');
  }

  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'consent' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || '';
  if (!accessToken) {
    throw new Error('Google OAuth access token was not returned. Please approve requested scopes.');
  }

  cachedAccessToken = accessToken;
  const user = toSummary(result.user);
  if (!user) {
    throw new Error('Google user profile missing after sign-in.');
  }
  return { user, accessToken };
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  const auth = ensureAuth();
  if (!auth) return;
  await signOut(auth);
}
