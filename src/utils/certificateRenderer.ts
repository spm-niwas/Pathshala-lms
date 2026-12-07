export interface CertificateRenderInput {
  participantName: string;
  participantEmail: string;
  courseName: string;
  batchNumber: string;
  issueDateFormatted: string;
  certificateId: string;
  logoDataUrl?: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let y = startY;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const width = ctx.measureText(testLine).width;
    if (width > maxWidth && line) {
      ctx.fillText(line, centerX, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, centerX, y);
    y += lineHeight;
  }
  return y;
}

export async function renderCertificateCanvasDataUrl(
  input: CertificateRenderInput
): Promise<string> {
  const width = 1600;
  const height = 1131; // A4 landscape proportion
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // White background with subtle warm-cream center radial glow
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createRadialGradient(width / 2, height / 2, 100, width / 2, height / 2, 900);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Institutional Outer Navy Border
  ctx.strokeStyle = '#0B2545';
  ctx.lineWidth = 18;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Inner Teal & Gold Accent Borders
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 4;
  ctx.strokeRect(54, 54, width - 108, height - 108);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  // Corner Ornamental Squares
  const corners: [number, number][] = [
    [54, 54],
    [width - 74, 54],
    [54, height - 74],
    [width - 74, height - 74],
  ];
  ctx.fillStyle = '#0B2545';
  corners.forEach(([x, y]) => {
    ctx.fillRect(x, y, 20, 20);
  });

  // Emblem / Logo
  const logoImg = input.logoDataUrl ? await loadImage(input.logoDataUrl) : null;
  if (logoImg) {
    const logoSize = 96;
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, 148, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, width / 2 - logoSize / 2, 100, logoSize, logoSize);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = '#0B2545';
    ctx.beginPath();
    ctx.arc(width / 2, 148, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14B8A6';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NIWAS', width / 2, 149);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Institute Headers
  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'DR. SYAMA PRASAD MOOKERJEE NATIONAL INSTITUTE OF WATER AND SANITATION (SPM-NIWAS)',
    width / 2,
    244
  );

  ctx.fillStyle = '#475569';
  ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'Department of Drinking Water & Sanitation · Ministry of Jal Shakti · Government of India',
    width / 2,
    276
  );

  // Decorative Divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, 304);
  ctx.lineTo(width / 2 + 220, 304);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = '#0B2545';
  ctx.font = 'bold 66px "Playfair Display", Georgia, serif';
  ctx.fillText('Certificate of Completion', width / 2, 392);

  // Lead-in
  ctx.fillStyle = '#475569';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('This is to proudly certify that', width / 2, 456);

  // Recipient Name
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 50px "Plus Jakarta Sans", Georgia, sans-serif';
  ctx.fillText(input.participantName || input.participantEmail, width / 2, 532);

  // Recipient Email
  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(input.participantEmail, width / 2, 568);

  // Name Underline
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 280, 588);
  ctx.lineTo(width / 2 + 280, 588);
  ctx.stroke();

  // Course Description Body
  ctx.fillStyle = '#334155';
  ctx.font = '500 25px "Plus Jakarta Sans", Arial, sans-serif';
  const nextY = wrapCenteredText(
    ctx,
    `has successfully completed all prescribed modules and chapters of the national capacity building program on`,
    width / 2,
    648,
    1120,
    38
  );

  ctx.fillStyle = '#0B2545';
  ctx.font = 'bold 31px "Plus Jakarta Sans", Arial, sans-serif';
  const afterCourseY = wrapCenteredText(
    ctx,
    `${input.courseName} (Batch ${input.batchNumber})`,
    width / 2,
    nextY + 14,
    1180,
    42
  );

  ctx.fillStyle = '#0F766E';
  ctx.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'Awarded under Pathशाला — SPM NIWAS Digital Learning & Capacity Building Portal',
    width / 2,
    Math.min(828, afterCourseY + 24)
  );

  // Bottom Footer Line
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(130, 898);
  ctx.lineTo(width - 130, 898);
  ctx.stroke();

  // Footer Left: Certificate ID & Issue Date
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 19px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`Certificate ID:  ${input.certificateId}`, 130, 954);
  ctx.fillText(`Date of Completion:  ${input.issueDateFormatted}`, 130, 992);

  // Footer Center: Seal Circle
  ctx.save();
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(width / 2, 968, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#F0FDFA';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('VERIFIED', width / 2, 963);
  ctx.fillText('COMPLETION', width / 2, 982);
  ctx.restore();

  // Footer Right: Authority Signature
  ctx.textAlign = 'right';
  ctx.strokeStyle = '#0B2545';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width - 420, 944);
  ctx.lineTo(width - 130, 944);
  ctx.stroke();

  ctx.fillStyle = '#0B2545';
  ctx.font = 'bold 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Director, SPM-NIWAS', width - 130, 978);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Kolkata, West Bengal', width - 130, 1006);

  return canvas.toDataURL('image/png');
}

export async function downloadCertificatePng(
  input: CertificateRenderInput
): Promise<string> {
  const dataUrl = await renderCertificateCanvasDataUrl(input);
  const safeId = (input.certificateId || 'NIWAS-CERTIFICATE').replace(/[^a-zA-Z0-9_-]/g, '_');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `Pathshala_Certificate_${safeId}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}
