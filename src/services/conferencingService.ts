import {
  auth,
  getWorkspaceAccessToken,
  requestWorkspaceAuthorization,
} from '../firebase';

export interface ServerWebexHostInfo {
  hostId: string;
  accountLabel: string;
  email: string;
  mode: 'oauth' | 'token';
  connected: boolean;
}

export interface WebexServerStatusResponse {
  oauthConfigured: boolean;
  callbackUrl: string;
  hosts: ServerWebexHostInfo[];
}

async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function fetchWebexServerStatus(): Promise<WebexServerStatusResponse> {
  try {
    const res = await fetch('/api/webex/status');
    if (!res.ok) {
      return { oauthConfigured: false, callbackUrl: '', hosts: [] };
    }
    const data = (await res.json()) as Partial<WebexServerStatusResponse>;
    return {
      oauthConfigured: Boolean(data.oauthConfigured),
      callbackUrl: data.callbackUrl || '',
      hosts: Array.isArray(data.hosts) ? data.hosts : [],
    };
  } catch {
    return { oauthConfigured: false, callbackUrl: '', hosts: [] };
  }
}

export async function connectWebexHostToken(
  hostId: string,
  rawToken: string
): Promise<
  | { ok: true; email: string; displayName: string; accountLabel: string }
  | { ok: false; error: string }
> {
  const token = rawToken.trim();
  if (!token) {
    return { ok: false, error: 'Please paste your Webex Personal Access Token.' };
  }

  // Design preview mode (unauthenticated)
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return {
      ok: true,
      email: 'director@spmniwas.in',
      displayName: 'SPM NIWAS Webex Host (Preview)',
      accountLabel: 'SPM NIWAS Webex Host (director@spmniwas.in)',
    };
  }

  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    return { ok: false, error: 'Super Admin sign-in required.' };
  }

  try {
    const res = await fetch('/api/webex/connect-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ hostId, token }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      email?: string;
      displayName?: string;
      accountLabel?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `Webex connection failed (HTTP ${res.status}).` };
    }
    return {
      ok: true,
      email: data.email || '',
      displayName: data.displayName || 'Webex Host',
      accountLabel: data.accountLabel || data.displayName || 'Webex Host',
    };
  } catch {
    return { ok: false, error: 'Network error while connecting Webex token.' };
  }
}

export async function startWebexOAuthPopup(
  hostId: string
): Promise<
  | { ok: true; email: string; displayName: string }
  | { ok: false; error: string }
> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    return { ok: false, error: 'Super Admin Google sign-in required.' };
  }

  try {
    const res = await fetch(`/api/webex/auth-url?hostId=${encodeURIComponent(hostId)}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      return { ok: false, error: data.error || 'Could not initialize Webex OAuth.' };
    }

    const popup = window.open(data.url, 'webex_oauth_popup', 'width=600,height=720');
    if (!popup) {
      return { ok: false, error: 'Popup was blocked. Please allow popups for Webex sign-in.' };
    }

    return await new Promise((resolve) => {
      let settled = false;
      const timer = window.setInterval(() => {
        if (popup.closed && !settled) {
          settled = true;
          window.clearInterval(timer);
          window.removeEventListener('message', onMsg);
          resolve({ ok: false, error: 'Webex OAuth window was closed before completing sign-in.' });
        }
      }, 500);

      const onMsg = (event: MessageEvent) => {
        const origin = event.origin || '';
        if (!origin.endsWith('.run.app') && !origin.includes('localhost') && !origin.includes('0.0.0.0')) {
          return;
        }
        if (event.data?.type === 'WEBEX_OAUTH_SUCCESS' && !settled) {
          settled = true;
          window.clearInterval(timer);
          window.removeEventListener('message', onMsg);
          resolve({
            ok: true,
            email: event.data.email || '',
            displayName: event.data.displayName || 'Webex Host',
          });
        } else if (event.data?.type === 'WEBEX_OAUTH_ERROR' && !settled) {
          settled = true;
          window.clearInterval(timer);
          window.removeEventListener('message', onMsg);
          resolve({ ok: false, error: event.data.error || 'Webex OAuth failed.' });
        }
      };

      window.addEventListener('message', onMsg);
    });
  } catch {
    return { ok: false, error: 'Network error starting Webex OAuth.' };
  }
}

export async function disconnectWebexHost(hostId: string): Promise<void> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) return;
  try {
    await fetch('/api/webex/disconnect', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ hostId }),
    });
  } catch {
    // Ignore disconnect network errors
  }
}

export async function createWebexLiveMeeting(input: {
  hostId?: string;
  title: string;
  startIso?: string;
  durationMinutes?: number;
}): Promise<
  | { ok: true; webLink: string; meetingNumber?: string; simulated?: boolean }
  | { ok: false; error: string }
> {
  // Design preview mode (unauthenticated preview)
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    const slug = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 7) || 'session1';
    return {
      ok: true,
      webLink: `https://spmniwas.webex.com/meet/live-${slug}`,
      simulated: true,
    };
  }

  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    return { ok: false, error: 'Authenticated staff login required to create Webex meetings.' };
  }

  try {
    const res = await fetch('/api/webex/meetings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      webLink?: string;
      meetingNumber?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.webLink) {
      return {
        ok: false,
        error:
          data.error ||
          'No Webex host connected. Ask Super Admin to connect Webex under Super Admin → Live Accounts.',
      };
    }
    return { ok: true, webLink: data.webLink, meetingNumber: data.meetingNumber };
  } catch {
    return { ok: false, error: 'Network error while creating Webex meeting.' };
  }
}

export async function createGoogleMeetLiveSpace(): Promise<
  | { ok: true; meetingUri: string; meetingCode: string; simulated?: boolean }
  | { ok: false; error: string }
> {
  // Design preview mode (unauthenticated preview)
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    const seg = () => Math.random().toString(36).replace(/[^a-z]/g, 'x').slice(0, 3).padEnd(3, 'm');
    const code = `${seg()}-${seg()}a-${seg()}`;
    return {
      ok: true,
      meetingUri: `https://meet.google.com/${code}`,
      meetingCode: code,
      simulated: true,
    };
  }

  let accessToken = getWorkspaceAccessToken();
  if (!accessToken) {
    try {
      accessToken = await requestWorkspaceAuthorization();
    } catch {
      return {
        ok: false,
        error: 'Google Meet permission is required to generate a live meeting room.',
      };
    }
  }

  if (!accessToken) {
    return {
      ok: false,
      error: 'Please sign in with Google to authorize creating Google Meet spaces.',
    };
  }

  try {
    const res = await fetch('https://meet.googleapis.com/v2/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        try {
          const fresh = await requestWorkspaceAuthorization();
          if (fresh) {
            const retryRes = await fetch('https://meet.googleapis.com/v2/spaces', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${fresh}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({}),
            });
            if (retryRes.ok) {
              const retryData = (await retryRes.json()) as {
                meetingUri?: string;
                meetingCode?: string;
              };
              if (retryData.meetingUri) {
                return {
                  ok: true,
                  meetingUri: retryData.meetingUri,
                  meetingCode: retryData.meetingCode || '',
                };
              }
            }
          }
        } catch {
          // Fall through to error message
        }
      }
      return { ok: false, error: `Could not create Google Meet space (HTTP ${res.status}).` };
    }

    const data = (await res.json()) as { meetingUri?: string; meetingCode?: string };
    if (!data.meetingUri) {
      return { ok: false, error: 'Google Meet did not return a meeting URL.' };
    }
    return { ok: true, meetingUri: data.meetingUri, meetingCode: data.meetingCode || '' };
  } catch {
    return { ok: false, error: 'Network error while creating Google Meet space.' };
  }
}

export function buildSignedInGoogleMeetUrl(rawUrl: string, userEmail?: string | null): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean.startsWith('http') ? clean : `https://${clean}`);
    if (userEmail && parsed.hostname.includes('meet.google.com') && !parsed.searchParams.has('authuser')) {
      parsed.searchParams.set('authuser', userEmail.trim().toLowerCase());
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}

export function buildSignedInWebexUrl(
  rawUrl: string,
  userEmail?: string | null,
  displayName?: string | null
): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean.startsWith('http') ? clean : `https://${clean}`);
    if (parsed.hostname.includes('webex.com')) {
      if (userEmail && !parsed.searchParams.has('email')) {
        parsed.searchParams.set('email', userEmail.trim().toLowerCase());
      }
      if (displayName && !parsed.searchParams.has('uname')) {
        parsed.searchParams.set('uname', displayName.trim());
      }
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}

export function formatScheduleLabel(rawSchedule?: string): string {
  if (!rawSchedule) return '';
  const dt = new Date(rawSchedule);
  if (Number.isNaN(dt.getTime())) return rawSchedule;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  const hrs = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hrs >= 12 ? 'PM' : 'AM';
  const hr12 = hrs % 12 === 0 ? 12 : hrs % 12;
  return `${dd}-${mm}-${yyyy} · ${hr12}:${mins} ${ampm}`;
}
