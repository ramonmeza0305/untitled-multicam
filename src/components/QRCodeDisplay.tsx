import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QrCode, Check, Copy } from 'lucide-react';

interface QRCodeDisplayProps {
  url: string;
  size?: number;
  label?: string;
  className?: string;
}

export const QRCodeDisplay: React.FC<QRCodeDisplayProps> = ({
  url,
  size = 200,
  label,
  className = ''
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1.5,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      },
      errorCorrectionLevel: 'M'
    })
      .then((dataUrl) => {
        if (isMounted) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch((err) => {
        console.error('Error generating QR code:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [url, size]);

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      {/* White high-contrast card around QR for guaranteed mobile camera readability */}
      <div className="p-3 bg-white rounded-xl shadow-lg border border-slate-200 flex flex-col items-center justify-center">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="Código QR para vincular cámara móvil"
            style={{ width: `${size}px`, height: `${size}px` }}
            className="block rounded-lg"
          />
        ) : (
          <div
            style={{ width: `${size}px`, height: `${size}px` }}
            className="flex items-center justify-center bg-slate-100 text-slate-400 rounded-lg animate-pulse"
          >
            <QrCode className="w-10 h-10 animate-spin" />
          </div>
        )}
      </div>

      {label && (
        <span className="text-xs font-semibold text-slate-300 text-center max-w-xs">
          {label}
        </span>
      )}

      {/* Quick copy link fallback button */}
      <button
        onClick={handleCopy}
        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors border border-slate-700"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? '¡Enlace Copiado!' : 'Copiar Enlace Directo'}</span>
      </button>
    </div>
  );
};
