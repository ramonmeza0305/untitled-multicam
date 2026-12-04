import React, { useState } from 'react';
import { X, Youtube, Facebook, PlusCircle, CheckCircle2, Video, Radio, Sparkles } from 'lucide-react';
import { extractYouTubeId, isFacebookUrl, type CameraAngle } from '../types/index.ts';

interface AddCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventCode: string;
  onCameraAdded: () => void;
}

export const AddCameraModal: React.FC<AddCameraModalProps> = ({
  isOpen,
  onClose,
  eventCode,
  onCameraAdded
}) => {
  const [cameraType, setCameraType] = useState<'youtube' | 'facebook' | 'custom'>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [angleLabel, setAngleLabel] = useState('');
  const [cameraman, setCameraman] = useState('');
  const [angle, setAngle] = useState<CameraAngle>('sideline');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectedYtId = extractYouTubeId(youtubeUrl);
  const isFbValid = isFacebookUrl(facebookUrl);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (cameraType === 'youtube' && !detectedYtId) {
      setError('Por favor ingresa un enlace de YouTube válido (ej. https://youtu.be/ID o https://www.youtube.com/watch?v=ID).');
      return;
    }

    if (cameraType === 'facebook' && !isFbValid) {
      setError('Por favor ingresa un enlace de Facebook Live válido (ej. https://www.facebook.com/watch/live/?v=... o https://fb.watch/...).');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/events/${eventCode}/cameras`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          angleLabel: angleLabel.trim() || (cameraType === 'youtube' ? 'Stream YouTube' : cameraType === 'facebook' ? 'Stream Facebook Live' : 'Cámara Extra'),
          cameraman: cameraman.trim() || (cameraType === 'youtube' ? 'Canal YouTube' : cameraType === 'facebook' ? 'Página Facebook Live' : 'Camarógrafo Invitado'),
          youtubeUrl: cameraType === 'youtube' && youtubeUrl ? youtubeUrl.trim() : undefined,
          facebookUrl: cameraType === 'facebook' && facebookUrl ? facebookUrl.trim() : undefined,
          angle,
          resolution: cameraType === 'youtube' ? '1080p · YouTube Live' : cameraType === 'facebook' ? '1080p · Facebook Live' : '1080p · 60 FPS'
        })
      });

      if (!res.ok) {
        throw new Error('No se pudo añadir el nuevo ángulo de cámara');
      }

      onCameraAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al conectar con el servidor');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl text-slate-900 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shadow-xs">
              <Youtube className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-slate-900">Añadir Ángulo de Cámara</h3>
              <p className="text-xs text-slate-500">Agrega un stream de YouTube o un nuevo ángulo al evento</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Tab selection: YouTube vs Facebook Live vs Mobile Camera */}
        <div className="grid grid-cols-3 gap-1.5 mt-4 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setCameraType('youtube')}
            className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              cameraType === 'youtube'
                ? 'bg-white border border-slate-200 text-red-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Youtube className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span className="truncate">YouTube</span>
          </button>

          <button
            type="button"
            onClick={() => setCameraType('facebook')}
            className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              cameraType === 'facebook'
                ? 'bg-white border border-slate-200 text-blue-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Facebook className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="truncate">Facebook Live</span>
          </button>

          <button
            type="button"
            onClick={() => setCameraType('custom')}
            className={`py-2 px-1 rounded-lg text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all ${
              cameraType === 'custom'
                ? 'bg-white border border-slate-200 text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Video className="w-3.5 h-3.5 text-slate-700 shrink-0" />
            <span className="truncate">Cámara Extra</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          
          {/* YouTube input if selected */}
          {cameraType === 'youtube' && (
            <div className="p-3 bg-red-50/50 rounded-xl border border-red-200/80 space-y-2">
              <label className="block text-[11px] font-bold text-red-900">
                Enlace de Transmisión o Video de YouTube
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... o https://youtu.be/..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-red-500 font-mono"
                  required
                />
                <Youtube className="w-4 h-4 text-red-600 absolute left-2.5 top-2.5" />
              </div>

              {detectedYtId ? (
                <div className="p-2 rounded-lg bg-white border border-emerald-300 flex items-center gap-2.5 animate-fade-in shadow-2xs">
                  <img
                    src={`https://img.youtube.com/vi/${detectedYtId}/mqdefault.jpg`}
                    alt="YouTube Preview"
                    className="w-14 h-9 object-cover rounded shrink-0"
                  />
                  <div className="text-[11px] text-emerald-900 truncate">
                    <p className="font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
                      Stream válido detectado
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">ID: {detectedYtId}</p>
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">
                  Acepta transmisiones en vivo (YouTube Live), videos estándar y enlaces acortados youtu.be.
                </p>
              )}
            </div>
          )}

          {/* Facebook Live input if selected */}
          {cameraType === 'facebook' && (
            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200/80 space-y-2">
              <label className="block text-[11px] font-bold text-blue-900">
                Enlace de Transmisión en Vivo de Facebook Live
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://www.facebook.com/.../videos/... o https://fb.watch/..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-blue-600 font-mono"
                  required
                />
                <Facebook className="w-4 h-4 text-blue-600 absolute left-2.5 top-2.5" />
              </div>

              {isFbValid ? (
                <div className="p-2 rounded-lg bg-white border border-emerald-300 flex items-center gap-2.5 animate-fade-in shadow-2xs">
                  <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <Facebook className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] text-emerald-900 truncate">
                    <p className="font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
                      Facebook Live válido detectado
                    </p>
                    <p className="text-[10px] text-slate-500">Reproducción mediante iframe oficial de Meta</p>
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">
                  Pega un enlace de video o directo de Facebook (ej. https://www.facebook.com/watch/live/?v=... o https://fb.watch/...).
                </p>
              )}
            </div>
          )}

          {/* Angle Label */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Nombre o Etiqueta del Ángulo
            </label>
            <input
              type="text"
              value={angleLabel}
              onChange={(e) => setAngleLabel(e.target.value)}
              placeholder={
                cameraType === 'youtube'
                  ? 'Ej: Transmisión YouTube Oficial'
                  : cameraType === 'facebook'
                  ? 'Ej: Transmisión Facebook Live'
                  : 'Ej: Cámara Detrás del Banquillo'
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Cameraman / Channel */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Operador de Cámara, Canal o Página
            </label>
            <input
              type="text"
              value={cameraman}
              onChange={(e) => setCameraman(e.target.value)}
              placeholder={
                cameraType === 'youtube'
                  ? 'Ej: Canal Deportes TV'
                  : cameraType === 'facebook'
                  ? 'Ej: Página Oficial del Club (FB)'
                  : 'Ej: Javier M. (Móvil)'
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Angle Perspective */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Tipo de Perspectiva
            </label>
            <select
              value={angle}
              onChange={(e) => setAngle(e.target.value as CameraAngle)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600 font-medium"
            >
              <option value="main">Plano General Principal</option>
              <option value="sideline">Banda / Lateral / Zona Técnica</option>
              <option value="goal_north">Portería / Aro Norte</option>
              <option value="goal_south">Portería / Aro Sur</option>
              <option value="aerial">Vista Aérea / Dron / Elevada</option>
              <option value="bench">Banquillo & Reacciones</option>
            </select>
          </div>

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-2.5 px-4 font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm text-white ${
                cameraType === 'youtube'
                  ? 'bg-red-600 hover:bg-red-700 disabled:opacity-50'
                  : cameraType === 'facebook'
                  ? 'bg-blue-600 hover:bg-blue-700 disabled:opacity-50'
                  : 'bg-slate-900 hover:bg-slate-800 disabled:opacity-50'
              }`}
            >
              {isSubmitting ? (
                <span>Vinculando Ángulo...</span>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    {cameraType === 'youtube'
                      ? 'Vincular Stream de YouTube'
                      : cameraType === 'facebook'
                      ? 'Vincular Stream de Facebook Live'
                      : 'Agregar Ángulo de Cámara'}
                  </span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
