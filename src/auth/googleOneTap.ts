/**
 * Google Identity Services (Google One Tap) integration.
 * - Lazy-loads https://accounts.google.com/gsi/client on explicit user click or post-interaction HTTPS trigger
 *   so initial page load stays fast with zero third-party script overhead.
 * - Client-side JWT parsing validates claim structure, issuer (iss), audience (aud), expiration (exp),
 *   and safe HTTPS avatar URLs. Note: static GitHub Pages apps cannot verify RS256 cryptographic
 *   signatures without a backend, so decoded profiles are used strictly to key browser-local progress.
 */

export const GOOGLE_OAUTH_CLIENT_ID: string =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID) ||
  '628607829305-vaq4a7km6nbpht6jgoll3h6m8t5uhe21.apps.googleusercontent.com';

export interface GoogleUserProfile {
  sub: string;
  name: string;
  email: string;
  picture: string;
  exp: number;
}

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface PromptMomentNotification {
  isNotDisplayed?: () => boolean;
  getNotDisplayedReason?: () => string;
  isSkippedMoment?: () => boolean;
  getSkippedReason?: () => string;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (res: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (momentListener?: (notification: PromptMomentNotification) => void) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill';
      width?: number;
      locale?: string;
    }
  ) => void;
  disableAutoSelect: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const PROFILE_STORAGE_KEY = 'neon-ds-google-profile';
let gsiLoadPromise: Promise<boolean> | null = null;
let gsiInitialized = false;
let currentCallback: ((user: GoogleUserProfile) => void) | null = null;

function sanitizeHttpsPictureUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/** Decode a Base64URL string safely into UTF-8 text (preserves CJK / Vietnamese names). */
export function decodeBase64UrlUtf8(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Parse and validate a Google ID token JWT client-side (for local browser profile keying only).
 * Rejects malformed tokens, missing/invalid issuer, wrong audience, expired tokens, and non-HTTPS avatar URLs.
 */
export function parseGoogleIdToken(
  token: string,
  expectedClientId: string = GOOGLE_OAUTH_CLIENT_ID,
  nowSec: number = Math.floor(Date.now() / 1000)
): GoogleUserProfile | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;

  try {
    const payload = JSON.parse(decodeBase64UrlUtf8(parts[1])) as Record<string, unknown>;
    const aud = typeof payload.aud === 'string' ? payload.aud : '';
    const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    const exp = typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : 0;
    const iss = typeof payload.iss === 'string' ? payload.iss : '';

    if (!sub || aud !== expectedClientId) return null;
    if (exp <= nowSec) return null;
    if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') return null;

    const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'NEON DS';
    const email = typeof payload.email === 'string' ? payload.email.trim() : '';
    const picture = sanitizeHttpsPictureUrl(payload.picture);

    return { sub, name, email, picture, exp };
  } catch {
    return null;
  }
}

export function loadStoredUser(nowSec: number = Math.floor(Date.now() / 1000)): GoogleUserProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const sub = typeof parsed.sub === 'string' ? parsed.sub.trim() : '';
    const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
    const email = typeof parsed.email === 'string' ? parsed.email.trim() : '';
    const exp = typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) ? parsed.exp : 0;
    const picture = sanitizeHttpsPictureUrl(parsed.picture);

    if (!sub || !name || exp <= nowSec) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      return null;
    }

    return { sub, name, email, picture, exp };
  } catch {
    return null;
  }
}

export function saveStoredUser(user: GoogleUserProfile | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(user));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadGsiScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => {
      gsiLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export async function initializeGoogleOneTap(
  onSignIn: (user: GoogleUserProfile) => void
): Promise<boolean> {
  currentCallback = onSignIn;
  const loaded = await loadGsiScript();
  if (!loaded || !window.google?.accounts?.id) return false;

  if (!gsiInitialized) {
    window.google.accounts.id.initialize({
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      callback: (response: GoogleCredentialResponse) => {
        if (!response.credential) return;
        const profile = parseGoogleIdToken(response.credential, GOOGLE_OAUTH_CLIENT_ID);
        if (profile) {
          saveStoredUser(profile);
          currentCallback?.(profile);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: true
    });
    gsiInitialized = true;
  }

  return true;
}

export async function promptGoogleOneTap(
  onSignIn: (user: GoogleUserProfile) => void,
  onStatus?: (reason: string) => void
): Promise<boolean> {
  const ok = await initializeGoogleOneTap(onSignIn);
  if (!ok || !window.google?.accounts?.id) {
    onStatus?.('offline');
    return false;
  }

  try {
    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed?.()) {
        onStatus?.(notification.getNotDisplayedReason?.() || 'not_displayed');
      } else if (notification.isSkippedMoment?.()) {
        onStatus?.(notification.getSkippedReason?.() || 'skipped');
      }
    });
    return true;
  } catch {
    onStatus?.('error');
    return false;
  }
}

export async function renderGoogleSignInButton(
  container: HTMLElement,
  onSignIn: (user: GoogleUserProfile) => void,
  darkMode: boolean,
  locale: string
): Promise<boolean> {
  const ok = await initializeGoogleOneTap(onSignIn);
  if (!ok || !window.google?.accounts?.id) return false;
  container.replaceChildren();
  window.google.accounts.id.renderButton(container, {
    theme: darkMode ? 'filled_black' : 'outline',
    size: 'large',
    shape: 'pill',
    width: 260,
    locale
  });
  return true;
}

export function signOutGoogle(): void {
  saveStoredUser(null);
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    // ignore if GSI not yet loaded
  }
}
