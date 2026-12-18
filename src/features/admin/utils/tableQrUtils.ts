import QRCode from 'qrcode';
import type { AdminRestaurantTable } from '@/types';

export function buildTableMenuQrUrl(origin: string, qrToken: string): string {
  return `${origin.replace(/\/$/, '')}/menu?table=${encodeURIComponent(qrToken)}`;
}

/**
 * Generates a print-ready branded PNG poster (`600 x 760`) containing
 * House of Flavours branding, Table number, QR code, and scan prompt.
 */
export async function downloadTableQrPng(
  table: Pick<AdminRestaurantTable, 'tableNumber' | 'tableName' | 'qrToken'>,
  qrUrl: string,
): Promise<void> {
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 380,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#222831',
      light: '#FFFFFF',
    },
  });

  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.fillStyle = '#222831';
  ctx.fillRect(16, 16, canvas.width - 32, 130);

  ctx.fillStyle = '#FFBE33';
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText('House of Flavours', canvas.width / 2, 78);

  ctx.fillStyle = '#F1F2F3';
  ctx.font = '600 17px sans-serif';
  ctx.fillText('100% Vegetarian Restaurant · Nahan', canvas.width / 2, 114);

  ctx.fillStyle = '#F58220';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('DINE-IN TABLE', canvas.width / 2, 198);

  ctx.fillStyle = '#222831';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(`Table ${table.tableNumber}`, canvas.width / 2, 254);

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to render QR code graphic.'));
    img.src = qrDataUrl;
  });

  const qrSize = 360;
  const qrX = (canvas.width - qrSize) / 2;
  const qrY = 278;
  ctx.strokeStyle = '#FFBE33';
  ctx.lineWidth = 3;
  ctx.strokeRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = '#222831';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Scan to View Menu & Order', canvas.width / 2, 696);

  ctx.fillStyle = '#6B7280';
  ctx.font = '500 14px sans-serif';
  ctx.fillText(table.tableName, canvas.width / 2, 724);

  const pngUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = pngUrl;
  link.download = `house-of-flavours-table-${table.tableNumber}-qr.png`;
  link.click();
}
