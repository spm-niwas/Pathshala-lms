export function toTitleCaseWords(str: string): string {
  return (str || '').replace(/\b([a-zA-Z])/g, (m) => m.toUpperCase());
}

export function toSentenceCase(str: string): string {
  const s = String(str || '');
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function isValidGoogleEmail(email: string): boolean {
  const clean = (email || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)) return false;
  const domain = clean.split('@')[1];
  const blockedConsumerDomains = [
    'yahoo.com',
    'yahoo.co.in',
    'hotmail.com',
    'outlook.com',
    'live.com',
    'aol.com',
    'icloud.com',
    'rediffmail.com',
    'protonmail.com',
    'zoho.com'
  ];
  if (domain === 'gmail.com' || domain === 'googlemail.com') return true;
  return !blockedConsumerDomains.includes(domain);
}

export function normalizeIndianMobile(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  const ten = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? ten : '';
}

export function formatMobileWithSeparator(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function formatDateDDMMYYYY(rawDate: string): string {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function extractYouTubeVideoId(rawUrl: string): string {
  const str = String(rawUrl || '').trim();
  if (!str) return 'LXb3EKWsInQ';
  const watchMatch = str.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
  if (watchMatch) return watchMatch[1];
  const shortMatch = str.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (shortMatch) return shortMatch[1];
  const embedMatch = str.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/);
  if (embedMatch) return embedMatch[1];
  if (/^[a-zA-Z0-9_-]{6,20}$/.test(str)) return str;
  return 'LXb3EKWsInQ';
}

export function parseGoogleDrivePdfUrl(rawUrl: string): {
  isDrive: boolean;
  previewUrl: string;
  openUrl: string;
  fileId: string;
} {
  const url = String(rawUrl || '').trim();
  if (!url) return { isDrive: false, previewUrl: '', openUrl: '', fileId: '' };

  const fileDMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileDMatch) {
    const fileId = fileDMatch[1];
    return {
      isDrive: true,
      fileId,
      previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      openUrl: `https://drive.google.com/file/d/${fileId}/view`
    };
  }

  const openIdMatch = url.match(/drive\.google\.com\/(?:open|uc)\?.*[?&]?id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch) {
    const fileId = openIdMatch[1];
    return {
      isDrive: true,
      fileId,
      previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      openUrl: `https://drive.google.com/file/d/${fileId}/view`
    };
  }

  const docsMatch = url.match(/docs\.google\.com\/(?:document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch) {
    const fileId = docsMatch[1];
    const previewUrl = url.replace(/\/(edit|view).*$/, '/preview');
    return {
      isDrive: true,
      fileId,
      previewUrl,
      openUrl: url
    };
  }

  return {
    isDrive: false,
    fileId: '',
    previewUrl: url.startsWith('http://') || url.startsWith('https://') ? url : '',
    openUrl: url
  };
}

export function countWordsFromHtml(html: string): number {
  if (typeof document === 'undefined') return 0;
  const div = document.createElement('div');
  div.innerHTML = html || '';
  const text = (div.textContent || div.innerText || '').trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

export function hasVisibleHtmlText(html?: string): boolean {
  if (!html || typeof document === 'undefined') return false;
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return Boolean((tmp.textContent || tmp.innerText || '').trim());
}

export function sanitizeRichHtml(html: string): string {
  if (typeof document === 'undefined') return '';
  const container = document.createElement('div');
  container.innerHTML = html || '';
  // Remove any script/style/iframe tags for safety
  container.querySelectorAll('script, style, iframe, object, embed, form').forEach((el) => el.remove());
  container.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      }
      if (name === 'href') {
        const val = attr.value.trim().toLowerCase();
        if (val.startsWith('javascript:') || val.startsWith('data:')) {
          el.removeAttribute('href');
        } else {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
      }
    });
  });
  return container.innerHTML;
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 320,
  maxBytes = 150000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const tryType = file.type === 'image/png' ? 'image/png' : 'image/webp';
        let dataUrl = canvas.toDataURL(tryType, 0.86);
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.58);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function slugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}
