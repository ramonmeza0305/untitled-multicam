import React, { useState } from 'react';
import { 
  Maximize2, 
  Volume2, 
  VolumeX, 
  LayoutGrid, 
  MonitorPlay, 
  Radio, 
  Eye, 
  Camera, 
  Layers, 
  Sparkles, 
  Share2,
  Youtube,
  Facebook,
  PlusCircle
} from 'lucide-react';
import type { CameraFeed, SportsMatch } from '../types/index.ts';
import { ProceduralCameraFeed } from './ProceduralCameraFeed.tsx';
import { sportsWs } from '../services/websocket.ts';

interface MultiCamPlayerProps {
  match: SportsMatch;
  activeCameraId: string;
  onSelectCamera: (id: string) => void;
  viewMode: 'director' | 'quad';
  onToggleViewMode: (mode: 'director' | 'quad') => void;
  realFrames: Map<string, string>;
  onOpenReplay?: () => void;
  onOpenShare?: () => void;
  onVoteCamera?: (cameraId: string, voteType: 'up' | 'down') => void;
  onOpenAddCamera?: () => void;
}

export const MultiCamPlayer: React.FC<MultiCamPlayerProps> = ({
  match,
  activeCameraId,
  onSelectCamera,
  viewMode,
  onToggleViewMode,
  realFrames,
  onOpenReplay,
  onOpenShare,
  onVoteCamera,
  onOpenAddCamera
}) => {
  const [isMuted, setIsMuted] = useState(true);
  const [pipCameraId, setPipCameraId] = useState<string | null>(null);
  const [showPip, setShowPip] = useState(false);
  const [isCapturingClip, setIsCapturingClip] = useState(false);
  const [captureToast, setCaptureToast] = useState<string | null>(null);

  const activeCamera = match.cameras.find(c => c.id === activeCameraId) || match.cameras[0];
  const pipCamera = match.cameras.find(c => c.id === pipCameraId) || match.cameras.find(c => c.id !== activeCameraId);

  const handleCapture10s = async () => {
    if (isCapturingClip) return;
    setIsCapturingClip(true);
    setCaptureToast('Guardando captura de video (10s)...');

    try {
      const container = document.getElementById('multicam-screen-container');
      const canvasEl = container?.querySelector('canvas') as HTMLCanvasElement | null;
      let videoBase64: string | undefined = undefined;

      if (canvasEl) {
        try {
          videoBase64 = canvasEl.toDataURL('image/jpeg', 0.8);
        } catch (e) {}
      }

      const secStr = String(match.matchSecond || 0).padStart(2, '0');
      const clipPayload = {
        videoBase64,
        title: `Captura en vivo · ${activeCamera.angleLabel}`,
        description: `Jugada destacada registrada en ${match.matchMinute}:${secStr}`,
        cameraName: activeCamera.name,
        angle: activeCamera.angle,
        minute: match.matchMinute,
        durationSeconds: 10,
        cameraman: activeCamera.cameraman || 'Espectador / Director'
      };

      const res = await fetch(`/api/events/${match.code}/highlights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clipPayload)
      });

      if (res.ok) {
        const data = await res.json();
        if (data.clip) {
          sportsWs.publishClip(data.clip, match.code);
        }
        setCaptureToast('¡Captura guardada en Repeticiones (24h)!');
        setTimeout(() => setCaptureToast(null), 3500);
      } else {
        setCaptureToast('Error al registrar captura');
        setTimeout(() => setCaptureToast(null), 2500);
      }
    } catch (err) {
      console.warn('Error capturing highlight clip:', err);
      setCaptureToast('Error al procesar clip');
      setTimeout(() => setCaptureToast(null), 2500);
    } finally {
      setIsCapturingClip(false);
    }
  };

  // Toggle fullscreen on video container
  const handleToggleFullscreen = () => {
    const el = document.getElementById('multicam-screen-container');
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(err => console.warn(err));
    } else {
      document.exitFullscreen().catch(err => console.warn(err));
    }
  };

  // Swap main camera with PIP
  const handleSwapPip = () => {
    if (pipCamera) {
      const prevActive = activeCamera.id;
      onSelectCamera(pipCamera.id);
      setPipCameraId(prevActive);
    }
  };

  const totalVotes = (activeCamera?.votesUp || 0) + (activeCamera?.votesDown || 0);
  const approvalRate = totalVotes > 0 
    ? Math.round(((activeCamera?.votesUp || 0) / totalVotes) * 100) 
    : 100;

  return (
    <div className="w-full flex flex-col gap-3.5">
      {/* Video Viewport Container */}
      <div 
        id="multicam-screen-container" 
        className="relative w-full aspect-video md:aspect-[21/9] lg:aspect-[16/9] max-h-[70vh] bg-slate-950 rounded-xl overflow-hidden border border-slate-300 shadow-lg flex items-center justify-center group"
      >
        {viewMode === 'director' ? (
          /* ==================================================================== */
          /* 1. MODO DIRECTOR (ÁNGULO PRINCIPAL + PIP OPCIONAL)                   */
          /* ==================================================================== */
          <div className="relative w-full h-full bg-black">
            {activeCamera?.youtubeVideoId ? (
              <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activeCamera.youtubeVideoId}?autoplay=1&mute=${isMuted ? 1 : 0}&playsinline=1&rel=0&modestbranding=1`}
                  title={activeCamera.name}
                  className="w-full h-full border-0 absolute inset-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
                
                {/* Floating YouTube Live Channel Indicator on Top Left */}
                <div className="absolute top-4 left-4 z-20 pointer-events-none flex items-center gap-2">
                  <div className="px-2.5 py-1 rounded-lg bg-red-600/95 backdrop-blur-md text-white font-heading font-extrabold text-[11px] uppercase tracking-wider flex items-center gap-1.5 shadow-lg border border-red-400/30">
                    <Youtube className="w-3.5 h-3.5 fill-white text-white" />
                    <span>Transmisión YouTube Live</span>
                  </div>
                </div>
              </div>
            ) : activeCamera?.facebookUrl ? (
              <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                <iframe
                  src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(activeCamera.facebookUrl)}&show_text=false&autoplay=true&t=0`}
                  title={activeCamera.name}
                  className="w-full h-full border-0 absolute inset-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
                
                {/* Floating Facebook Live Indicator on Top Left */}
                <div className="absolute top-4 left-4 z-20 pointer-events-none flex items-center gap-2">
                  <div className="px-2.5 py-1 rounded-lg bg-blue-600/95 backdrop-blur-md text-white font-heading font-extrabold text-[11px] uppercase tracking-wider flex items-center gap-1.5 shadow-lg border border-blue-400/30">
                    <Facebook className="w-3.5 h-3.5 fill-white text-white" />
                    <span>Transmisión Facebook Live</span>
                  </div>
                </div>
              </div>
            ) : (
              <ProceduralCameraFeed
                angle={activeCamera?.angle || 'main'}
                cameraName={activeCamera?.name || 'Cámara Principal'}
                sport={match.sport}
                isLive={activeCamera?.isLive ?? true}
                realFrameData={realFrames.get(activeCamera?.id || '')}
                isMuted={isMuted}
                matchMinute={match.matchMinute}
                className="w-full h-full"
              />
            )}

            {/* DIRECT ON-SCREEN CAMERA QUALITY VOTING (👍 / 👎) */}
            <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 shadow-xl text-white">
                <span className="hidden sm:inline-block text-[10px] font-bold text-slate-300 uppercase tracking-wider pl-2 pr-1">
                  Votar cámara:
                </span>

                {/* Thumbs Up button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onVoteCamera?.(activeCamera.id, 'up');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs active:scale-90 transition-all shadow-sm"
                  title="Votar: Buen ángulo y calidad"
                >
                  <span className="text-base select-none">👍</span>
                  <span className="tabular-nums">{activeCamera.votesUp || 0}</span>
                </button>

                {/* Thumbs Down button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onVoteCamera?.(activeCamera.id, 'down');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono font-bold text-xs active:scale-90 transition-all shadow-sm"
                  title="Votar: Mal ángulo o fuera de foco"
                >
                  <span className="text-base select-none">👎</span>
                  <span className="tabular-nums">{activeCamera.votesDown || 0}</span>
                </button>

                <div className="hidden md:flex items-center px-2 text-[10px] font-mono text-emerald-400 font-bold border-l border-white/10">
                  {approvalRate}% 👍
                </div>
              </div>
            </div>

            {/* Picture-in-Picture Secondary Window */}
            {showPip && pipCamera && (
              <div 
                onClick={handleSwapPip}
                className="absolute bottom-16 right-4 w-40 sm:w-56 aspect-video rounded-lg overflow-hidden border-2 border-blue-500 shadow-2xl cursor-pointer hover:scale-105 transition-transform z-20 group/pip bg-black"
                title="Hacer clic para cambiar a este ángulo principal"
              >
                {pipCamera.youtubeVideoId ? (
                  <div className="relative w-full h-full bg-slate-950 flex items-center justify-center">
                    <img
                      src={`https://img.youtube.com/vi/${pipCamera.youtubeVideoId}/mqdefault.jpg`}
                      alt={pipCamera.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-[8px] font-bold text-white uppercase flex items-center gap-1 shadow-xs">
                      <Youtube className="w-2 h-2 fill-white text-white" />
                      <span>LIVE</span>
                    </div>
                  </div>
                ) : pipCamera.facebookUrl ? (
                  <div className="relative w-full h-full bg-gradient-to-br from-blue-900 to-slate-950 flex flex-col items-center justify-center p-2 text-center">
                    <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs mb-1">
                      <Facebook className="w-3.5 h-3.5 fill-white text-white" />
                    </div>
                    <span className="text-[8px] font-bold text-white truncate max-w-full">{pipCamera.name}</span>
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-blue-600 text-[8px] font-bold text-white uppercase flex items-center gap-1 shadow-xs">
                      <Facebook className="w-2 h-2 fill-white text-white" />
                      <span>LIVE</span>
                    </div>
                  </div>
                ) : (
                  <ProceduralCameraFeed
                    angle={pipCamera.angle}
                    cameraName={pipCamera.name}
                    sport={match.sport}
                    isLive={pipCamera.isLive}
                    realFrameData={realFrames.get(pipCamera.id)}
                    matchMinute={match.matchMinute}
                    className="w-full h-full"
                  />
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/pip:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px] font-bold uppercase tracking-wider gap-1">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  <span>Alternar</span>
                </div>
                <div className="absolute top-1 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono font-bold text-white uppercase">
                  PIP · {pipCamera.angle}
                </div>
              </div>
            )}

            {/* Broadcast Lower-Third Live Bug */}
            <div className="absolute bottom-14 left-4 z-20 pointer-events-none hidden sm:flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-lg bg-black/80 backdrop-blur-md border border-white/10 text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <div className="flex flex-col">
                  <span className="text-xs font-heading font-extrabold tracking-wide uppercase text-white">
                    {activeCamera?.angleLabel}
                  </span>
                  <span className="text-[10px] text-slate-300">
                    Operador: {activeCamera?.cameraman} · 👍 {activeCamera?.votesUp || 0} / 👎 {activeCamera?.votesDown || 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ==================================================================== */
          /* 2. MODO MOSAICO (QUAD-VIEW 2X2 DE TODAS LAS CÁMARAS SIMULTÁNEAS)    */
          /* ==================================================================== */
          <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-1 p-1 bg-slate-900">
            {match.cameras.slice(0, 4).map((cam, idx) => {
              const isSelected = cam.id === activeCameraId;
              return (
                <div
                  key={cam.id}
                  onClick={() => {
                    onSelectCamera(cam.id);
                    onToggleViewMode('director');
                  }}
                  className={`relative w-full h-full rounded overflow-hidden cursor-pointer group/quad border transition-all ${
                    isSelected ? 'border-blue-500 ring-2 ring-blue-500/50' : 'border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {cam.youtubeVideoId ? (
                    <div className="relative w-full h-full bg-slate-950 flex items-center justify-center">
                      <img
                        src={`https://img.youtube.com/vi/${cam.youtubeVideoId}/hqdefault.jpg`}
                        alt={cam.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <div className="w-9 h-6 rounded-md bg-red-600 flex items-center justify-center text-white shadow-md">
                          <Youtube className="w-4 h-4 fill-white text-white" />
                        </div>
                      </div>
                      <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-red-600 text-white font-mono font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        YOUTUBE LIVE
                      </div>
                    </div>
                  ) : cam.facebookUrl ? (
                    <div className="relative w-full h-full bg-gradient-to-br from-blue-950 via-slate-900 to-black flex flex-col items-center justify-center p-2 text-center">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md mb-1.5">
                        <Facebook className="w-5 h-5 fill-white text-white" />
                      </div>
                      <span className="text-[11px] font-bold text-white truncate max-w-full px-1">{cam.name}</span>
                      <span className="text-[9px] text-blue-300">Click para seleccionar</span>
                      <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-blue-600 text-white font-mono font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        FB LIVE
                      </div>
                    </div>
                  ) : (
                    <ProceduralCameraFeed
                      angle={cam.angle}
                      cameraName={cam.name}
                      sport={match.sport}
                      isLive={cam.isLive}
                      realFrameData={realFrames.get(cam.id)}
                      matchMinute={match.matchMinute}
                      className="w-full h-full"
                    />
                  )}
                  <div className="absolute inset-0 bg-blue-500/10 opacity-0 group-hover/quad:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="px-2.5 py-1 rounded bg-black/80 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-blue-400" />
                      Hacer Principal
                    </span>
                  </div>
                  
                  {/* Top-Right Vote HUD in Quad Mode */}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white flex items-center gap-1.5">
                    <span>CAM {idx + 1}</span>
                    <span className="text-emerald-400">👍{cam.votesUp || 0}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Floating Player Control Bar */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 flex items-center justify-between text-white z-20">
          
          {/* Left: View Mode Controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onToggleViewMode('director')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'director' ? 'bg-blue-600 text-white shadow-sm' : 'bg-black/60 hover:bg-black/80 text-slate-200'
              }`}
              title="Modo Director con 1 cámara principal"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Director</span>
            </button>

            <button
              onClick={() => onToggleViewMode('quad')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'quad' ? 'bg-blue-600 text-white shadow-sm' : 'bg-black/60 hover:bg-black/80 text-slate-200'
              }`}
              title="Modo Mosaico (Quad-View 4 Cámaras)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mosaico (4x)</span>
            </button>

            {viewMode === 'director' && (
              <button
                onClick={() => setShowPip(!showPip)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  showPip ? 'bg-sky-600 text-white' : 'bg-black/60 hover:bg-black/80 text-slate-200'
                }`}
                title="Activar ventana Picture-in-Picture con ángulo secundario"
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden md:inline">PIP</span>
              </button>
            )}
          </div>

          {/* Center: Live indicator and spectators */}
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="flex items-center gap-1.5 px-2 py-1 rounded bg-red-600 text-white font-bold uppercase text-[10px] tracking-wider shadow-sm">
              <Radio className="w-3 h-3 text-white animate-pulse" />
              EN VIVO
            </span>
            <span className="hidden md:flex items-center gap-1 text-slate-200 text-xs">
              <Eye className="w-3.5 h-3.5 text-slate-300" />
              <span>{match.spectatorCount} viendo</span>
            </span>
          </div>

          {/* Right: Audio, Capture, Replay, Share, Fullscreen */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCapture10s}
              disabled={isCapturingClip}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
              title="Capturar y guardar repetición de 10 segundos en el servidor (24h)"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isCapturingClip ? 'Guardando...' : 'Capturar 10s'}</span>
            </button>

            {onOpenReplay && (
              <button
                onClick={onOpenReplay}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                title="Ver repeticiones de goles y mejores jugadas"
              >
                <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
                <span className="hidden sm:inline">Repeticiones ({match.highlights.length})</span>
              </button>
            )}

            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-slate-200 hover:text-white transition-colors"
              title={isMuted ? 'Activar sonido del estadio' : 'Silenciar sonido'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            {onOpenShare && (
              <button
                onClick={onOpenShare}
                className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-slate-200 hover:text-white transition-colors hidden sm:flex"
                title="Compartir evento e invitar cámaras con código QR"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={handleToggleFullscreen}
              className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-slate-200 hover:text-white transition-colors"
              title="Pantalla completa"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Floating Capture Toast */}
        {captureToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-slate-900/90 text-white text-xs font-bold border border-slate-700 shadow-xl flex items-center gap-2 animate-fade-in pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{captureToast}</span>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* ANGLE SWITCHER TRAY (CON VOTOS EN CADA MINIATURA)                     */}
      {/* ==================================================================== */}
      <div className="w-full flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-slate-600 px-1">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Camera className="w-4 h-4 text-blue-600" />
            <span className="font-heading uppercase tracking-wide">Ángulos y Calificación del Público ({match.cameras.length})</span>
            <span className="hidden sm:inline text-[11px] text-slate-500 font-normal">· Vota 👍 o 👎 en la imagen para evaluar el ángulo</span>
          </div>

          <div className="flex items-center gap-2">
            {onOpenAddCamera && (
              <button
                onClick={onOpenAddCamera}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-2xs"
                title="Añadir transmisión de YouTube o ángulo adicional al evento"
              >
                <Youtube className="w-3.5 h-3.5" />
                <span>+ Stream YouTube</span>
              </button>
            )}
            <span className="text-[11px] text-blue-600 font-mono font-bold hidden md:inline">0 ms latencia</span>
          </div>
        </div>

        {/* Thumbnail Selector Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {match.cameras.map((cam, idx) => {
            const isCurrent = cam.id === activeCameraId;
            const camVotesTotal = (cam.votesUp || 0) + (cam.votesDown || 0);
            const camApproval = camVotesTotal > 0 ? Math.round(((cam.votesUp || 0) / camVotesTotal) * 100) : 100;

            return (
              <button
                key={cam.id}
                onClick={() => {
                  onSelectCamera(cam.id);
                  if (viewMode === 'quad') onToggleViewMode('director');
                }}
                className={`group relative flex flex-col rounded-xl overflow-hidden border text-left transition-all p-2 ${
                  isCurrent
                    ? 'bg-blue-50/70 border-blue-600 shadow-md ring-1 ring-blue-500'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                {/* Small preview viewport */}
                <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black mb-2 shadow-xs">
                  {cam.youtubeVideoId ? (
                    <div className="relative w-full h-full bg-slate-950 flex items-center justify-center">
                      <img
                        src={`https://img.youtube.com/vi/${cam.youtubeVideoId}/mqdefault.jpg`}
                        alt={cam.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-bold text-white uppercase flex items-center gap-1 shadow-xs">
                        <Youtube className="w-2.5 h-2.5 fill-white text-white" />
                        <span>LIVE</span>
                      </div>
                    </div>
                  ) : cam.facebookUrl ? (
                    <div className="relative w-full h-full bg-gradient-to-br from-blue-900 to-slate-950 flex flex-col items-center justify-center p-2 text-center">
                      <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs mb-1">
                        <Facebook className="w-3.5 h-3.5 fill-white text-white" />
                      </div>
                      <span className="text-[9px] font-bold text-white truncate max-w-full px-1">{cam.name}</span>
                      <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-blue-600 text-[9px] font-bold text-white uppercase flex items-center gap-1 shadow-xs">
                        <Facebook className="w-2.5 h-2.5 fill-white text-white" />
                        <span>LIVE</span>
                      </div>
                    </div>
                  ) : (
                    <ProceduralCameraFeed
                      angle={cam.angle}
                      cameraName={cam.name}
                      sport={match.sport}
                      isLive={cam.isLive}
                      realFrameData={realFrames.get(cam.id)}
                      matchMinute={match.matchMinute}
                      className="w-full h-full"
                    />
                  )}

                  {isCurrent && (
                    <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-blue-600 text-white font-mono font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      EN EL AIRE
                    </div>
                  )}
                  
                  {/* Floating Vote Badge on Thumbnail */}
                  <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/85 text-[9px] font-mono font-bold text-white flex items-center gap-1">
                    <span className="text-emerald-400">👍{cam.votesUp || 0}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-rose-400">👎{cam.votesDown || 0}</span>
                  </div>

                  <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono font-bold text-slate-300">
                    CAM {idx + 1}
                  </div>
                </div>

                {/* Angle Name & Operator */}
                <div className="px-0.5 flex flex-col min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {cam.youtubeVideoId && (
                        <Youtube className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      )}
                      {cam.facebookUrl && (
                        <Facebook className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                      <span className={`font-heading font-bold text-xs truncate ${
                        isCurrent ? 'text-blue-900' : 'text-slate-900'
                      }`}>
                        {cam.angleLabel}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-600 shrink-0">
                      {camApproval}%
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 truncate mt-0.5">
                    {cam.cameraman}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
