import {
  auth,
  getWorkspaceAccessToken,
  requestWorkspaceAuthorization,
} from '../firebase';

// In-memory Webex API access token (never stored in localStorage or Firestore)
let cachedWebexAccessToken: string | null = null;
let cachedWebexUserDisplay: string | null = null;

export function setWebexConnection(token: string | null, accountLabel?: string | null): void {
  cachedWebexAccessToken = token ? token.trim() : null;
  cachedWebexUserDisplay = accountLabel ? accountLabel.trim() : null;
}

export function getWebexConnection(): { connected: boolean; accountLabel: string | null } {
  return {
    connected: Boolean(cachedWebexAccessToken),
    accountLabel: cachedWebexUserDisplay,
  };
}

export async function verifyAndConnectWebexToken(
  rawToken: string
): Promise<{ ok: true; displayName: string; email: string } | { ok: false; error: string }> {
  const token = rawToken.trim();
  if (!token) {
    return { ok: false, error: 'Please paste your Webex Personal Access Token.' };
  }
  try {
    const res = await fetch('https://webexapis.com/v1/people/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 401
            ? 'Invalid or expired Webex token. Generate a fresh token from developer.webex.com.'
            : `Webex verification failed (HTTP ${res.status}).`,
      };
    }
    const data = (await res.json()) as {
      displayName?: string;
      emails?: string[];
    };
    const email = data.emails?.[0] || '';
    const displayName = data.displayName || email || 'Webex Host';
    setWebexConnection(token, email ? `${displayName} (${email})` : displayName);
    return { ok: true, displayName, email };
  } catch {
    return { ok: false, error: 'Network error while connecting to Webex.' };
  }
}

export async function createWebexLiveMeeting(input: {
  title: string;
  startIso?: string;
  durationMinutes?: number;
}): Promise<
  | { ok: true; webLink: string; meetingNumber?: string }
  | { ok: false; needsToken?: boolean; error: string }
> {
  if (!cachedWebexAccessToken) {
    return {
      ok: false,
      needsToken: true,
      error: 'Connect your Webex token first or paste your Webex meeting URL directly.',
    };
  }

  const startDate = input.startIso ? new Date(input.startIso) : new Date(Date.now() + 10 * 60 * 1000);
  const safeStart = Number.isNaN(startDate.getTime())
    ? new Date(Date.now() + 10 * 60 * 1000)
    : startDate;
  const durationMins = Math.max(15, Math.min(240, input.durationMinutes || 60));
  const endDate = new Date(safeStart.getTime() + durationMins * 60 * 1000);

  try {
    const res = await fetch('https://webexapis.com/v1/meetings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cachedWebexAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: (input.title || 'SPM NIWAS Live Training Session').slice(0, 128),
        start: safeStart.toISOString(),
        end: endDate.toISOString(),
        enabledAutoRecordMeeting: false,
        allowAnyUserToBeCoHost: false,
      }),
    });

    if (!res.ok) {
      if (res.status === 401) {
        setWebexConnection(null, null);
        return {
          ok: false,
          needsToken: true,
          error: 'Webex token expired. Please reconnect your Webex token.',
        };
      }
      return { ok: false, error: `Webex meeting creation failed (HTTP ${res.status}).` };
    }

    const data = (await res.json()) as { webLink?: string; meetingNumber?: string };
    if (!data.webLink) {
      return { ok: false, error: 'Webex did not return a meeting link.' };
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
