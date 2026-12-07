import {
  auth,
  getWorkspaceAccessToken,
  requestGmailSendAuthorization,
} from '../firebase';
import {
  CertificateRenderInput,
  renderCertificateCanvasDataUrl,
} from '../utils/certificateRenderer';

export interface SendCertificateEmailResult {
  status: 'sent' | 'simulated' | 'auth_required' | 'failed';
  recipient: string;
  message: string;
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function encodeBase64Url(text: string): string {
  return encodeUtf8Base64(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeSubjectRfc2047(subject: string): string {
  return `=?UTF-8?B?${encodeUtf8Base64(subject)}?=`;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendCourseCompletionCertificateEmail(
  input: CertificateRenderInput
): Promise<SendCertificateEmailResult> {
  const recipient = (input.participantEmail || '').trim();
  if (!recipient) {
    return {
      status: 'failed',
      recipient: '',
      message: 'No recipient email address found for your account.',
    };
  }

  // Design preview mode (unauthenticated local preview)
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return {
      status: 'simulated',
      recipient,
      message: `Certificate email prepared for ${recipient}. Sign in with a live Google account to dispatch via Gmail.`,
    };
  }

  let accessToken = getWorkspaceAccessToken();
  if (!accessToken) {
    try {
      accessToken = await requestGmailSendAuthorization();
    } catch {
      return {
        status: 'auth_required',
        recipient,
        message: 'Gmail permission is required to send the certificate email.',
      };
    }
  }

  if (!accessToken) {
    return {
      status: 'auth_required',
      recipient,
      message: 'Click "Email Certificate" to authorize Gmail and send your certificate.',
    };
  }

  let certificatePngBase64 = '';
  try {
    const dataUrl = await renderCertificateCanvasDataUrl(input);
    certificatePngBase64 = dataUrl.split(',')[1] || '';
  } catch {
    certificatePngBase64 = '';
  }

  const subject = `Course Completion Certificate — ${input.courseName} (Batch ${input.batchNumber})`;
  const safeName = escapeHtml(input.participantName || recipient);
  const safeCourse = escapeHtml(input.courseName);
  const safeBatch = escapeHtml(input.batchNumber);
  const safeDate = escapeHtml(input.issueDateFormatted);
  const safeCertId = escapeHtml(input.certificateId);
  const safeFileName = `Pathshala_Certificate_${(input.certificateId || 'NIWAS').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;

  const htmlBody = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #0f172a; max-width: 640px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden;">
      <div style="background: #0B2545; color: #ffffff; padding: 20px 24px;">
        <div style="font-size: 12px; font-weight: bold; color: #5eead4; letter-spacing: 0.06em; text-transform: uppercase;">
          Pathshala — SPM NIWAS LMS
        </div>
        <h2 style="margin: 6px 0 0; font-size: 20px;">Congratulations on Completing Your Course!</h2>
      </div>
      <div style="padding: 24px; line-height: 1.6; font-size: 14px;">
        <p style="margin-top: 0;">Dear <strong>${safeName}</strong>,</p>
        <p>
          Congratulations! You have successfully completed all prescribed modules and chapters of the capacity building program:
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0d9488; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
          <div style="font-weight: bold; color: #0B2545; font-size: 15px;">${safeCourse}</div>
          <div style="color: #475569; font-size: 13px; margin-top: 4px;">
            Batch ${safeBatch} &nbsp;·&nbsp; Completed on ${safeDate}
          </div>
          <div style="color: #0f766e; font-family: monospace; font-size: 12px; margin-top: 6px;">
            Certificate ID: ${safeCertId}
          </div>
        </div>
        <p>
          Your official Course Completion Certificate is attached to this email and can also be downloaded anytime from your Pathshala Participant Portal.
        </p>
        <p style="margin-bottom: 0; color: #475569; font-size: 12px;">
          Dr. Syama Prasad Mookerjee National Institute of Water and Sanitation (SPM-NIWAS)<br />
          Department of Drinking Water &amp; Sanitation, Ministry of Jal Shakti, Govt. of India
        </p>
      </div>
    </div>
  `.trim();

  const boundary = `niwas_cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const lines: string[] = [
    `To: ${recipient}`,
    `Subject: ${encodeSubjectRfc2047(subject)}`,
    'MIME-Version: 1.0',
  ];

  if (certificatePngBase64) {
    const wrappedBase64 = certificatePngBase64.match(/.{1,76}/g)?.join('\r\n') || certificatePngBase64;
    lines.push(
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      encodeUtf8Base64(htmlBody).match(/.{1,76}/g)?.join('\r\n') || encodeUtf8Base64(htmlBody),
      '',
      `--${boundary}`,
      `Content-Type: image/png; name="${safeFileName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${safeFileName}"`,
      '',
      wrappedBase64,
      '',
      `--${boundary}--`
    );
  } else {
    lines.push(
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      encodeUtf8Base64(htmlBody).match(/.{1,76}/g)?.join('\r\n') || encodeUtf8Base64(htmlBody)
    );
  }

  const rawMessage = encodeBase64Url(lines.join('\r\n'));

  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawMessage }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        status: 'failed',
        recipient,
        message: errText.includes('401') || res.status === 401
          ? 'Your Gmail session expired. Click "Email Certificate" to reconnect and send.'
          : `Could not send certificate email via Gmail (HTTP ${res.status}).`,
      };
    }

    return {
      status: 'sent',
      recipient,
      message: `Course completion certificate emailed to ${recipient}.`,
    };
  } catch {
    return {
      status: 'failed',
      recipient,
      message: 'Network error while sending your certificate email.',
    };
  }
}
