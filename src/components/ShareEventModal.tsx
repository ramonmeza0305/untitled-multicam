import React, { useState } from 'react';
import { 
  Copy, 
  Check, 
  QrCode, 
  Video, 
  Users, 
  X, 
  Smartphone, 
  Radio
} from 'lucide-react';
import type { CameraAngle, SportsMatch } from '../types/index.ts';
import { QRCodeDisplay } from './QRCodeDisplay.tsx';

interface ShareEventModalProps {
  match: SportsMatch;
  isOpen: boolean;
  onClose: () => void;
  onJoinAsCameraman: () => void;
}

export const ShareEventModal: React.FC<ShareEventModalProps> = ({
  match,
  isOpen,
  onClose,
  onJoinAsCameraman
}) => {
  const [activeTab, setActiveTab] = useState<'qr_camera' | 'spectator_link'>('qr_camera');
  const [selectedAngle, setSelectedAngle] = useState<CameraAngle>('goal_north');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSpectator, setCopiedSpectator] = useState(false);

  if (!isOpen) return null;

  const origin = window.location.origin;

  const angleOptions: { angle: CameraAngle; label: string; icon: string }[] = [
    { angle: 'main', label: 'Grada Central (General)', icon: '🏟️' },
    { angle: 'goal_north', label: 'Portería Norte', icon: '🥅' },
    { angle: 'goal_south', label: 'Portería Sur', icon: '🥅' },
    { angle: 'sideline', label: 'Banda & Zona Técnica', icon: '🏃' },
    { angle: 'aerial', label: 'Tribuna Alta / Elevada', icon: '🛸' },
    { angle: 'bench', label: 'Banca de Suplentes', icon: '🪑' }
  ];

  const currentAngleObj = angleOptions.find(a => a.angle === selectedAngle) || angleOptions[1];
  
  // Specific cameraman URL encoded with the chosen angle
  const cameramanUrl = `${origin}/?event=${match.code}&role=cameraman&angle=${selectedAngle}&label=${encodeURIComponent(currentAngleObj.label)}`;
  const spectatorUrl = `${origin}/?event=${match.code}&role=spectator`;

  const copyToClipboard = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-fade-in text-slate-900">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl relative flex flex-col overflow-hidden max-h-[92vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-base text-slate-900">
                Vincular Cámaras e Invitar al Partido
              </h3>
              <p className="text-xs text-slate-500">
                Torneo: <span className="font-semibold text-blue-700">{match.tournament}</span> · Código: <span className="font-mono font-bold text-slate-900">{match.code}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-100 bg-slate-50/60 p-1">
          <button
            onClick={() => setActiveTab('qr_camera')}
            className={`flex-1 py-2.5 px-4 text-xs font-heading font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
              activeTab === 'qr_camera'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Escanear QR para Transmitir (Cámaras)</span>
          </button>

          <button
            onClick={() => setActiveTab('spectator_link')}
            className={`flex-1 py-2.5 px-4 text-xs font-heading font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
              activeTab === 'spectator_link'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Enlace para Espectadores</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {activeTab === 'qr_camera' ? (
            /* ================================================================ */
            /* TAB 1: QR CODE LINKING FOR CAMERAS                               */
            /* ================================================================ */
            <div className="flex flex-col items-center gap-4">
              
              {/* Angle Selector */}
              <div className="w-full">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                  1. Selecciona la ubicación o ángulo para esta cámara:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {angleOptions.map((opt) => (
                    <button
                      key={opt.angle}
                      type="button"
                      onClick={() => setSelectedAngle(opt.angle)}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2 text-xs transition-all ${
                        selectedAngle === opt.angle
                          ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold ring-1 ring-blue-500 shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <span className="text-base">{opt.icon}</span>
                      <span className="truncate">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* QR Code Container */}
              <div className="w-full p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center gap-3">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-blue-700 uppercase tracking-wider">
                    <Radio className="w-3.5 h-3.5 animate-pulse text-red-500" />
                    <span>2. Apunta la cámara de tu móvil a este código</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Se abrirá el visor web del camarógrafo listo para transmitir desde: <strong>{currentAngleObj.label}</strong>
                  </p>
                </div>

                {/* Scannable QR Component */}
                <QRCodeDisplay
                  url={cameramanUrl}
                  size={190}
                  label={`Vincular móvil para: ${currentAngleObj.label}`}
                />

                {/* 3 Steps instructions */}
                <div className="w-full grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 text-center text-[10px] text-slate-600">
                  <div className="p-2 rounded bg-white border border-slate-200 shadow-2xs">
                    <span className="font-bold text-slate-900 block">Paso 1</span>
                    Abre la cámara de tu teléfono móvil
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200 shadow-2xs">
                    <span className="font-bold text-slate-900 block">Paso 2</span>
                    Toca la notificación amarilla del enlace
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200 shadow-2xs">
                    <span className="font-bold text-slate-900 block">Paso 3</span>
                    Pulsa "Transmitir en Vivo"
                  </div>
                </div>
              </div>

              {/* Connected Cameras Indicator */}
              <div className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-700">
                    Cámaras activas en esta transmisión:
                  </span>
                </div>
                <span className="font-mono font-bold text-blue-700 px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-200">
                  {match.cameras.length} en línea
                </span>
              </div>

              {/* Direct Open Button on Current Device */}
              <button
                onClick={() => {
                  onClose();
                  onJoinAsCameraman();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors border border-slate-200 shadow-2xs"
              >
                <Video className="w-4 h-4 text-blue-600" />
                <span>O transmitir usando la webcam de este mismo dispositivo</span>
              </button>

            </div>
          ) : (
            /* ================================================================ */
            /* TAB 2: SPECTATOR DIRECT ACCESS                                   */
            /* ================================================================ */
            <div className="space-y-4">
              
              {/* Match Code Box */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Código de Partido
                </div>
                <div className="text-3xl font-extrabold font-mono text-blue-700 tracking-widest my-1">
                  {match.code}
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  Los espectadores pueden entrar directamente con este código sin necesidad de registrarse.
                </p>
                <button
                  onClick={() => copyToClipboard(match.code, setCopiedCode)}
                  className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors border border-slate-200 shadow-2xs"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? '¡Código Copiado!' : 'Copiar Código'}</span>
                </button>
              </div>

              {/* Direct Spectator Link */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-600" />
                    Enlace de Acceso Directo con 1 Clic
                  </span>
                  <button
                    onClick={() => copyToClipboard(spectatorUrl, setCopiedSpectator)}
                    className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    {copiedSpectator ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSpectator ? 'Copiado' : 'Copiar enlace'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-700 break-all select-all">
                  {spectatorUrl}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Comparte este enlace por WhatsApp, Telegram o redes sociales. Los usuarios entrarán directamente al partido en vivo con vista multicámara y marcador.
                </p>
              </div>

              {/* QR for Spectators */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center gap-3">
                <span className="text-xs font-bold text-slate-700">
                  O comparte este código QR para ver el partido en vivo:
                </span>
                <QRCodeDisplay
                  url={spectatorUrl}
                  size={160}
                  label="Escanear para ver la transmisión en directo"
                />
              </div>

            </div>
          )}
        </div>

      </div>
    </div>
  );
};
