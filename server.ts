import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

interface WebexStoredCredential {
  hostId: string;
  accountLabel: string;
  email: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  mode: 'oauth' | 'token';
}

interface PendingOAuthState {
  hostId: string;
  createdAt: number;
}

const PORT = 3000;
const SUPER_ADMIN_EMAIL = 'director@spmniwas.in';

function loadFirebaseApiKey(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return parsed.apiKey || '';
  } catch {
    return '';
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

// Server-side Webex credentials store (never exposed to clients or written to Firestore)
const webexAccountsById = new Map<string, WebexStoredCredential>();
const pendingOAuthStates = new Map<string, PendingOAuthState>();

function getWebexCallbackUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return `${envUrl}/auth/webex/callback`;
  }
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol || 'http';
  const hostHeader = (req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || `localhost:${PORT}`;
  const proto = protoHeader.split(',')[0].trim();
  const host = hostHeader.split(',')[0].trim();
  return `${proto}://${host}/auth/webex/callback`;
}

async function verifyFirebaseCaller(
  req: Request
): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !FIREBASE_API_KEY) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.email || u.emailVerified !== true) return null;
    return {
      uid: u.localId || '',
      email: u.email.trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}

async function refreshWebexCredentialIfNeeded(
  cred: WebexStoredCredential
): Promise<WebexStoredCredential | null> {
  if (!cred.refreshToken) return cred;
  if (cred.expiresAt && Date.now() < cred.expiresAt - 60_000) return cred;

  const clientId = (process.env.WEBEX_CLIENT_ID || '').trim();
  const clientSecret = (process.env.WEBEX_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return cred;

  try {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: cred.refreshToken,
    });
    const res = await fetch('https://webexapis.com/v1/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;
    const updated: WebexStoredCredential = {
      ...cred,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || cred.refreshToken,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };
    webexAccountsById.set(cred.hostId, updated);
    return updated;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // -------------------------------------------------------------------------
  // Webex Server-Side Status & OAuth Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/webex/status', (req: Request, res: Response) => {
    const clientId = (process.env.WEBEX_CLIENT_ID || '').trim();
    const clientSecret = (process.env.WEBEX_CLIENT_SECRET || '').trim();
    const hosts = Array.from(webexAccountsById.values()).map((h) => ({
      hostId: h.hostId,
      accountLabel: h.accountLabel,
      email: h.email,
      mode: h.mode,
      connected: true,
    }));
    res.json({
      oauthConfigured: Boolean(clientId && clientSecret),
      callbackUrl: getWebexCallbackUrl(req),
      hosts,
    });
  });

  app.get('/api/webex/auth-url', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller || caller.email !== SUPER_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only Super Admin can authorize Webex host accounts.' });
      return;
    }

    const clientId = (process.env.WEBEX_CLIENT_ID || '').trim();
    const clientSecret = (process.env.WEBEX_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'WEBEX_CLIENT_ID and WEBEX_CLIENT_SECRET are not configured on the server yet.',
      });
      return;
    }

    const hostId = String(req.query.hostId || 'webex_primary').trim() || 'webex_primary';
    const state = crypto.randomBytes(20).toString('hex');
    pendingOAuthStates.set(state, { hostId, createdAt: Date.now() });

    // Clean stale states > 15 mins
    for (const [k, v] of pendingOAuthStates.entries()) {
      if (Date.now() - v.createdAt > 15 * 60_000) {
        pendingOAuthStates.delete(k);
      }
    }

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: getWebexCallbackUrl(req),
      scope: 'meeting:schedules_write meeting:schedules_read spark:people_read',
      state,
    });

    res.json({
      url: `https://webexapis.com/v1/authorize?${params.toString()}`,
    });
  });

  app.get(['/auth/webex/callback', '/auth/webex/callback/'], async (req: Request, res: Response) => {
    const code = String(req.query.code || '').trim();
    const state = String(req.query.state || '').trim();
    const oauthErr = String(req.query.error_description || req.query.error || '').trim();

    if (oauthErr || !code || !state) {
      res.status(400).send(`
        <html><body style="font-family:sans-serif;padding:24px;">
          <h3>Webex Connection Failed</h3>
          <p>${oauthErr || 'Missing authorization code or state.'}</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'WEBEX_OAUTH_ERROR', error: ${JSON.stringify(oauthErr || 'Webex OAuth cancelled')} }, '*');
              setTimeout(() => window.close(), 1200);
            }
          </script>
        </body></html>
      `);
      return;
    }

    const stateEntry = pendingOAuthStates.get(state);
    pendingOAuthStates.delete(state);
    if (!stateEntry) {
      res.status(400).send('Invalid or expired OAuth state.');
      return;
    }

    const clientId = (process.env.WEBEX_CLIENT_ID || '').trim();
    const clientSecret = (process.env.WEBEX_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      res.status(500).send('Server missing Webex OAuth configuration.');
      return;
    }

    try {
      const tokenBody = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getWebexCallbackUrl(req),
      });
      const tokenRes = await fetch('https://webexapis.com/v1/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
      });
      if (!tokenRes.ok) {
        throw new Error(`Webex token exchange failed (HTTP ${tokenRes.status})`);
      }
      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!tokenData.access_token) {
        throw new Error('Webex access token missing from response.');
      }

      const meRes = await fetch('https://webexapis.com/v1/people/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const meData = meRes.ok
        ? ((await meRes.json()) as { displayName?: string; emails?: string[] })
        : {};
      const email = (meData.emails?.[0] || '').trim().toLowerCase();
      const displayName = meData.displayName || email || 'Webex Host';

      webexAccountsById.set(stateEntry.hostId, {
        hostId: stateEntry.hostId,
        accountLabel: email ? `${displayName} (${email})` : displayName,
        email,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_in ? Date.now() + tokenData.expires_in * 1000 : undefined,
        mode: 'oauth',
      });

      res.send(`
        <html><body style="font-family:sans-serif;padding:24px;">
          <p>Webex account connected (${displayName}). This window will close automatically...</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({
                type: 'WEBEX_OAUTH_SUCCESS',
                hostId: ${JSON.stringify(stateEntry.hostId)},
                email: ${JSON.stringify(email)},
                displayName: ${JSON.stringify(displayName)}
              }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body></html>
      `);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webex connection error';
      res.status(500).send(`
        <html><body style="font-family:sans-serif;padding:24px;">
          <h3>Webex Connection Failed</h3>
          <p>${msg}</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'WEBEX_OAUTH_ERROR', error: ${JSON.stringify(msg)} }, '*');
            }
          </script>
        </body></html>
      `);
    }
  });

  app.post('/api/webex/connect-token', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller || caller.email !== SUPER_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only Super Admin can connect Webex host tokens.' });
      return;
    }

    const { hostId: rawHostId, token: rawToken } = (req.body || {}) as {
      hostId?: string;
      token?: string;
    };
    const hostId = String(rawHostId || 'webex_primary').trim() || 'webex_primary';
    const token = String(rawToken || '').trim();
    if (!token) {
      res.status(400).json({ error: 'Please paste a Webex Access Token.' });
      return;
    }

    try {
      const meRes = await fetch('https://webexapis.com/v1/people/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!meRes.ok) {
        res.status(meRes.status === 401 ? 401 : 400).json({
          error:
            meRes.status === 401
              ? 'Invalid or expired Webex token. Generate a fresh token from developer.webex.com.'
              : `Webex verification failed (HTTP ${meRes.status}).`,
        });
        return;
      }
      const data = (await meRes.json()) as { displayName?: string; emails?: string[] };
      const email = (data.emails?.[0] || '').trim().toLowerCase();
      const displayName = data.displayName || email || 'Webex Host';
      const accountLabel = email ? `${displayName} (${email})` : displayName;

      webexAccountsById.set(hostId, {
        hostId,
        accountLabel,
        email,
        accessToken: token,
        mode: 'token',
      });

      res.json({ ok: true, hostId, email, displayName, accountLabel });
    } catch {
      res.status(500).json({ error: 'Network error while verifying Webex token.' });
    }
  });

  app.post('/api/webex/disconnect', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller || caller.email !== SUPER_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Only Super Admin can disconnect Webex host accounts.' });
      return;
    }
    const { hostId: rawHostId } = (req.body || {}) as { hostId?: string };
    const hostId = String(rawHostId || 'webex_primary').trim() || 'webex_primary';
    webexAccountsById.delete(hostId);
    res.json({ ok: true });
  });

  app.post('/api/webex/meetings', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authenticated institutional login required.' });
      return;
    }

    const { hostId: rawHostId, title, startIso, durationMinutes } = (req.body || {}) as {
      hostId?: string;
      title?: string;
      startIso?: string;
      durationMinutes?: number;
    };

    const requestedId = String(rawHostId || '').trim();
    let cred =
      (requestedId ? webexAccountsById.get(requestedId) : undefined) ||
      Array.from(webexAccountsById.values())[0];

    if (!cred) {
      res.status(400).json({
        error:
          'No Webex host account is currently connected. Ask Super Admin (director@spmniwas.in) to connect Webex under Super Admin → Live Accounts.',
      });
      return;
    }

    const refreshed = await refreshWebexCredentialIfNeeded(cred);
    if (!refreshed) {
      webexAccountsById.delete(cred.hostId);
      res.status(401).json({
        error:
          'Webex host session expired. Ask Super Admin to reconnect the Webex host account.',
      });
      return;
    }
    cred = refreshed;

    const parsedStart = startIso ? new Date(startIso) : new Date(Date.now() + 10 * 60_000);
    const safeStart = Number.isNaN(parsedStart.getTime())
      ? new Date(Date.now() + 10 * 60_000)
      : parsedStart;
    const mins = Math.max(15, Math.min(240, Number(durationMinutes) || 60));
    const endDate = new Date(safeStart.getTime() + mins * 60_000);

    try {
      const apiRes = await fetch('https://webexapis.com/v1/meetings', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cred.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: String(title || 'SPM NIWAS Live Training Session').slice(0, 128),
          start: safeStart.toISOString(),
          end: endDate.toISOString(),
          enabledAutoRecordMeeting: false,
          allowAnyUserToBeCoHost: false,
        }),
      });

      if (!apiRes.ok) {
        if (apiRes.status === 401) {
          webexAccountsById.delete(cred.hostId);
          res.status(401).json({
            error:
              'Webex access token expired. Ask Super Admin to reconnect Webex in Super Admin → Live Accounts.',
          });
          return;
        }
        res.status(502).json({
          error: `Webex meeting creation failed (HTTP ${apiRes.status}).`,
        });
        return;
      }

      const meetingData = (await apiRes.json()) as {
        webLink?: string;
        meetingNumber?: string;
      };
      if (!meetingData.webLink) {
        res.status(502).json({ error: 'Webex did not return a meeting URL.' });
        return;
      }

      res.json({
        ok: true,
        webLink: meetingData.webLink,
        meetingNumber: meetingData.meetingNumber || '',
        hostEmail: cred.email,
      });
    } catch {
      res.status(500).json({ error: 'Network error while creating Webex meeting.' });
    }
  });

  // -------------------------------------------------------------------------
  // Vite Dev Middleware or Static Production Build
  // -------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(templatePath, 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
