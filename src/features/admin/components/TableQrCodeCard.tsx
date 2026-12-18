import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';

export interface TableQrPreviewProps {
  qrUrl: string;
  tableNumber: number;
  size?: number;
}

export function TableQrPreview({ qrUrl, tableNumber, size = 84 }: TableQrPreviewProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(qrUrl, {
      width: Math.max(160, size * 2),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#222831',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [qrUrl, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded-xl border border-[var(--color-border-subtle)] bg-surface-light text-ink-muted"
      >
        <QrCode className="size-6" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR code for Table ${tableNumber}`}
      width={size}
      height={size}
      className="shrink-0 rounded-xl border border-[var(--color-border-subtle)] bg-white p-1"
    />
  );
}
