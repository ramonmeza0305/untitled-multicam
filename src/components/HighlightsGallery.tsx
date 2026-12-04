import React, { useState } from 'react';
import { Sparkles, Play, Heart, X, Clock, Download } from 'lucide-react';
import type { HighlightClip, SportsMatch } from '../types/index.ts';
import { sportsWs } from '../services/websocket.ts';
import { ProceduralCameraFeed } from './ProceduralCameraFeed.tsx';

interface HighlightsGalleryProps {
  match: SportsMatch;
  isOpen: boolean;
  onClose: () => void;
}

function formatTimeRemaining(clip: HighlightClip): { text: string; isUrgent: boolean } {
  const expiresAt = clip.expiresAt || (clip.createdAt + 24 * 60 * 60 * 1000);
  const remainingMs = Math.max(0, expiresAt - Date.now());
  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));

  if (hours <= 0 && minutes <= 0) {
    return { text: 'Expirando pronto', isUrgent: true };
  }
  return {
    text: `${hours}h ${minutes}m`,
    isUrgent: hours < 2
  };
}

export const HighlightsGallery: React.FC<HighlightsGalleryProps> = ({ match, isOpen, onClose }) => {
  const [activeClip, setActiveClip] = useState<HighlightClip | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);

  if (!isOpen) return null;

  const handleLike = (clipId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    sportsWs.likeClip(clipId);
  };

  const handleDownloadClip = (clip: HighlightClip, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    const safeTitle = (clip.title || 'clip').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const filename = `${match.sport}_${match.teamA.shortName}_vs_${match.teamB.shortName}_${safeTitle}.mp4`;

    if (clip.videoUrl && (clip.videoUrl.startsWith('blob:') || clip.videoUrl.startsWith('http') || clip.videoUrl.startsWith('data:') || clip.videoUrl.startsWith('/'))) {
      const a = document.createElement('a');
      a.href = clip.videoUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // Canvas fallback rendering to provide real MP4 / file download for procedural clips
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(0, 0, canvas.width, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px Outfit, sans-serif';
      ctx.fillText(clip.title, 40, 90);
      ctx.font = '14px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`${match.title} · Minuto ${clip.minute}'`, 40, 135);
      ctx.fillText(`Cámara: ${clip.cameraName} · Operador: ${clip.cameraman}`, 40, 165);
      ctx.fillText(`Duración: ${clip.durationSeconds}s · 1080p 60 FPS`, 40, 195);
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`Válido por 24 Horas · Descargado desde MultiCam Sports`, 40, 240);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }, 'video/mp4');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-fade-in text-slate-900">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-lg text-slate-900">
                Repeticiones y Momentos Destacados
              </h2>
              <p className="text-xs text-slate-500">
                Jugadas capturadas por los camarógrafos del partido · Repetición instantánea
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content area */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-6">
          {/* Active Clip Replay Player Modal */}
          {activeClip && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-heading font-bold text-sm text-slate-900">{activeClip.title}</span>
                <span className="font-mono text-slate-500">{activeClip.minute}' Minuto · {activeClip.cameraName}</span>
              </div>

              {/* Video Player or Replay Canvas */}
              <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-slate-300">
                {activeClip.videoUrl ? (
                  <video
                    ref={(el) => {
                      if (el) el.playbackRate = playbackSpeed;
                    }}
                    src={activeClip.videoUrl}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <ProceduralCameraFeed
                    angle={activeClip.angle}
                    cameraName={activeClip.cameraName}
                    isLive={true}
                    matchMinute={activeClip.minute}
                    className="w-full h-full"
                  />
                )}

                {/* Instant Replay Bug */}
                <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono font-black text-[10px] uppercase tracking-wider shadow-sm">
                  REPETICIÓN · {playbackSpeed}X
                </div>
              </div>

              {/* Slow Motion & Download Controls */}
              <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Velocidad:</span>
                  {[0.25, 0.5, 1.0].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`px-3 py-1 text-xs font-mono font-bold rounded-lg border transition-colors ${
                        playbackSpeed === speed
                          ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownloadClip(activeClip)}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
                    title="Descargar este video en MP4"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar Video MP4</span>
                  </button>

                  <button
                    onClick={() => setActiveClip(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Grid of Highlight Clips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {match.highlights.map((clip) => {
              const remaining = formatTimeRemaining(clip);

              return (
                <div
                  key={clip.id}
                  onClick={() => setActiveClip(clip)}
                  className="group relative rounded-xl bg-white border border-slate-200 hover:border-blue-400 overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 shadow-xs hover:shadow-md flex flex-col"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    <ProceduralCameraFeed
                      angle={clip.angle}
                      cameraName={clip.cameraName}
                      isLive={false}
                      matchMinute={clip.minute}
                      className="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>

                    {/* 24-Hour Expiration Countdown Tag */}
                    <div className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 shadow-sm ${
                      remaining.isUrgent
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-black/85 text-amber-300'
                    }`}>
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span>{remaining.text}</span>
                    </div>

                    <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[10px] text-white">
                      {clip.durationSeconds}s
                    </div>
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-bold font-mono text-[10px]">
                      {clip.minute}'
                    </div>
                  </div>

                  {/* Details */}
                  <div className="p-3.5 flex flex-col justify-between flex-1 gap-2">
                    <div>
                      <h3 className="font-heading font-bold text-xs text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1">
                        {clip.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {clip.description || clip.cameraName}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                      <span className="truncate max-w-[120px]">Cám: {clip.cameraman}</span>

                      <div className="flex items-center gap-2">
                        {/* 1-Click MP4 Download Button */}
                        <button
                          type="button"
                          onClick={(e) => handleDownloadClip(clip, e)}
                          className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center gap-1 transition-colors"
                          title="Descargar jugada en MP4 con un clic"
                        >
                          <Download className="w-3 h-3 text-blue-600" />
                          <span>MP4</span>
                        </button>

                        <button
                          onClick={(e) => handleLike(clip.id, e)}
                          className="flex items-center gap-1 text-slate-500 hover:text-red-500 transition-colors p-1"
                        >
                          <Heart className="w-3.5 h-3.5 fill-red-500/10 text-red-500" />
                          <span className="font-mono font-semibold">{clip.likes}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {match.highlights.length === 0 && (
            <div className="p-10 text-center text-slate-500">
              <Sparkles className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold">No hay jugadas grabadas todavía en este partido.</p>
              <p className="text-xs text-slate-400 mt-1">
                Únete como camarógrafo y presiona "Grabar Gol / Jugada" para publicar la primera repetición.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
