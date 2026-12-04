import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  RotateCcw, 
  Radio, 
  Square, 
  Download, 
  Sparkles, 
  CheckCircle, 
  AlertCircle,
  Activity,
  Flame,
  ArrowLeft,
  Mic,
  MicOff,
  ZoomIn,
  ZoomOut,
  Compass,
  Sliders,
  Zap,
  ZapOff,
  Gauge,
  Eye,
  Tv
} from 'lucide-react';
import type { CameraAngle, SportsMatch } from '../types/index.ts';
import { sportsWs } from '../services/websocket.ts';

export type VideoQuality = '1080p' | '720p' | '480p';

interface CameramanStudioProps {
  match: SportsMatch;
  onExit: () => void;
  activeCameraId?: string;
}

export const CameramanStudio: React.FC<CameramanStudioProps> = ({ 
  match, 
  onExit,
  activeCameraId
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const broadcastIntervalRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [cameramanName, setCameramanName] = useState(() => {
    return localStorage.getItem('multicam_cameraman_name') || 'Camarógrafo Móvil';
  });
  const [selectedAngle, setSelectedAngle] = useState<CameraAngle>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('angle') as CameraAngle) || 'goal_north';
  });
  const [customAngleLabel, setCustomAngleLabel] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('label') || 'Portería Norte (Móvil)';
  });
  
  // Broadcast state
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastTime, setBroadcastTime] = useState(0);
  const [fps, setFps] = useState(30);

  // Video Quality state (1080p, 720p, 480p)
  const [quality, setQuality] = useState<VideoQuality>('720p');

  // Zoom state (1.0x to 5.0x)
  const [zoom, setZoom] = useState<number>(1.0);
  const zoomRef = useRef<number>(1.0);
  zoomRef.current = zoom;
  const [hasHardwareZoom, setHasHardwareZoom] = useState<boolean>(false);

  // Digital Horizon Leveler state
  const [showHorizon, setShowHorizon] = useState<boolean>(true);
  const [rollAngle, setRollAngle] = useState<number>(0);

  // Torch / Flashlight state
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [hasTorch, setHasTorch] = useState<boolean>(false);

  // Tally Light On-Air Simulation toggle (for testing)
  const [manualOnAirTest, setManualOnAirTest] = useState<boolean>(false);

  // Recording Highlight state
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [clipProgress, setClipProgress] = useState(0);
  const [recordedClipUrl, setRecordedClipUrl] = useState<string | null>(null);
  const recordedBlobRef = useRef<Blob | null>(null);
  const [isUploadingClip, setIsUploadingClip] = useState(false);
  const [clipTitle, setClipTitle] = useState('¡Golazo y jugada destacada!');
  const [clipSuccessToast, setClipSuccessToast] = useState(false);

  const cameraId = useRef(`cam-device-${Math.random().toString(36).substring(2, 7)}`).current;

  // Determine if this camera is currently LIVE on the main broadcast
  const isOnAir = (isBroadcasting && (activeCameraId === cameraId)) || manualOnAirTest;

  // Quality resolution profiles
  const qualityProfiles = {
    '1080p': { width: 1920, height: 1080, fps: 60, label: '1080p FHD' },
    '720p': { width: 1280, height: 720, fps: 30, label: '720p HD (4G)' },
    '480p': { width: 854, height: 480, fps: 24, label: '480p SD (Ahorro)' }
  };

  // Start hardware camera stream
  const startCamera = async (mode: 'environment' | 'user', selectedQuality: VideoQuality) => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const profile = qualityProfiles[selectedQuality];
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: profile.width },
          height: { ideal: profile.height },
          frameRate: { ideal: profile.fps }
        },
        audio: true
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setHasPermission(true);
      setErrorMessage(null);
      setFps(profile.fps);

      // Check hardware capabilities (zoom & torch)
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities: any = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
        if (capabilities.zoom) {
          setHasHardwareZoom(true);
        }
        if (capabilities.torch) {
          setHasTorch(true);
        }
      }
    } catch (err: any) {
      console.warn('Could not access real device camera:', err);
      setHasPermission(false);
      setErrorMessage(err.message || 'No se pudo acceder a la cámara. Revisa los permisos.');
    }
  };

  useEffect(() => {
    startCamera(facingMode, quality);

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (broadcastIntervalRef.current) {
        clearInterval(broadcastIntervalRef.current);
      }
    };
  }, [facingMode, quality]);

  // Digital Horizon Gyroscope listener
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma !== null && e.gamma !== undefined) {
        let angle = Math.round(e.gamma);
        // Clamp angle between -45 and +45
        angle = Math.max(-45, Math.min(45, angle));
        setRollAngle(angle);
      }
    };

    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', handleOrientation);
    }

    return () => {
      if (window.DeviceOrientationEvent) {
        window.removeEventListener('deviceorientation', handleOrientation);
      }
    };
  }, []);

  // Apply Hardware & Canvas Zoom
  const handleSetZoom = async (newZoom: number) => {
    const clamped = Math.min(5.0, Math.max(1.0, parseFloat(newZoom.toFixed(1))));
    setZoom(clamped);

    // Apply hardware optical/digital constraint if supported
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        const capabilities: any = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
        if (capabilities.zoom) {
          const minZ = capabilities.zoom.min || 1;
          const maxZ = capabilities.zoom.max || 5;
          const targetZ = Math.min(Math.max(clamped, minZ), maxZ);
          try {
            await videoTrack.applyConstraints({ advanced: [{ zoom: targetZ } as any] });
          } catch (e) {
            console.warn('Hardware zoom application error:', e);
          }
        }
      }
    }
  };

  // Flip camera (front / rear)
  const handleToggleCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    setIsTorchOn(false);
  };

  // Toggle Torch / Flashlight
  const handleToggleTorch = async () => {
    if (!streamRef.current) return;
    const videoTrack = streamRef.current.getVideoTracks()[0];
    if (videoTrack) {
      try {
        const nextState = !isTorchOn;
        await videoTrack.applyConstraints({
          advanced: [{ torch: nextState } as any]
        });
        setIsTorchOn(nextState);
      } catch (e) {
        console.warn('Torch constraint not supported on this device/track:', e);
        // Fallback state toggle for visual indicator
        setIsTorchOn(!isTorchOn);
      }
    }
  };

  // Toggle Mute
  const handleToggleAudio = () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = isAudioMuted;
      });
      setIsAudioMuted(!isAudioMuted);
    }
  };

  // Toggle Broadcasting Live to spectators
  const handleToggleBroadcast = () => {
    if (!isBroadcasting) {
      // Start broadcasting
      sportsWs.registerCamera({
        id: cameraId,
        name: `Cámara ${cameramanName}`,
        angle: selectedAngle,
        angleLabel: customAngleLabel,
        cameraman: cameramanName,
        isLive: true,
        isRealDevice: true,
        fps: qualityProfiles[quality].fps,
        resolution: `${quality} · HD`
      });

      setIsBroadcasting(true);
      setBroadcastTime(0);

      // Setup periodic frame capture to broadcast live snapshots to room viewers
      const captureCanvas = document.createElement('canvas');
      captureCanvas.width = quality === '1080p' ? 640 : quality === '720p' ? 480 : 360;
      captureCanvas.height = Math.round(captureCanvas.width * (9 / 16));
      const ctx = captureCanvas.getContext('2d');

      broadcastIntervalRef.current = setInterval(() => {
        setBroadcastTime(prev => prev + 1);
        if (videoRef.current && ctx && videoRef.current.readyState >= 2) {
          const v = videoRef.current;
          const vw = v.videoWidth || 1280;
          const vh = v.videoHeight || 720;
          
          // Crop canvas according to current zoom level so spectators receive the zoomed frame
          const currentZ = zoomRef.current || 1;
          const cropW = vw / currentZ;
          const cropH = vh / currentZ;
          const cropX = (vw - cropW) / 2;
          const cropY = (vh - cropH) / 2;

          ctx.drawImage(v, cropX, cropY, cropW, cropH, 0, 0, captureCanvas.width, captureCanvas.height);
          const frameBase64 = captureCanvas.toDataURL('image/jpeg', 0.6);
          sportsWs.sendCameraFrame(cameraId, frameBase64, qualityProfiles[quality].fps, quality);
        }
      }, 300);
    } else {
      // Stop broadcasting
      if (broadcastIntervalRef.current) {
        clearInterval(broadcastIntervalRef.current);
        broadcastIntervalRef.current = null;
      }
      sportsWs.send({
        type: 'camera_disconnect',
        cameraId
      });
      setIsBroadcasting(false);
    }
  };

  // Record 10-Second Highlight Clip
  const handleRecordHighlight = () => {
    if (!streamRef.current || isRecordingClip) return;

    try {
      recordedChunksRef.current = [];
      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(streamRef.current, options);
      } catch (e) {
        recorder = new MediaRecorder(streamRef.current);
      }

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        recordedBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setRecordedClipUrl(url);
        setIsRecordingClip(false);
        setClipProgress(0);
      };

      recorder.start();
      setIsRecordingClip(true);
      setClipProgress(0);

      let progress = 0;
      const interval = setInterval(() => {
        progress += 1;
        setClipProgress(progress);
        if (progress >= 100) {
          clearInterval(interval);
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }
      }, 100);
    } catch (e) {
      console.error('Error starting MediaRecorder:', e);
      setIsRecordingClip(false);
    }
  };

  // Publish recorded highlight to server and match gallery with 24-hour persistence
  const handlePublishHighlight = async () => {
    if (!recordedClipUrl) return;
    setIsUploadingClip(true);

    try {
      let finalVideoUrl = recordedClipUrl;

      // If we have the recorded blob, upload and persist directly on server
      if (recordedBlobRef.current) {
        const base64Promise = new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(recordedBlobRef.current!);
        });

        const videoBase64 = await base64Promise;
        const res = await fetch(`/api/events/${match.code}/highlights`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoBase64,
            videoUrl: recordedClipUrl,
            title: (clipTitle || '').trim() || 'Jugada Destacada',
            cameraName: customAngleLabel || 'Cámara Móvil',
            angle: selectedAngle,
            minute: match.matchMinute,
            durationSeconds: 10,
            cameraman: cameramanName || 'Camarógrafo'
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.clip && data.clip.videoUrl) {
            finalVideoUrl = data.clip.videoUrl;
          }
        }
      }

      sportsWs.publishClip({
        title: clipTitle || 'Jugada Destacada',
        cameraName: customAngleLabel,
        angle: selectedAngle,
        minute: match.matchMinute,
        durationSeconds: 10,
        videoUrl: finalVideoUrl,
        cameraman: cameramanName
      }, match.code);

      setIsUploadingClip(false);
      setClipSuccessToast(true);
      setTimeout(() => {
        setClipSuccessToast(false);
        setRecordedClipUrl(null);
        recordedBlobRef.current = null;
      }, 3000);
    } catch (err) {
      console.error('Error uploading clip to server:', err);
      // Fallback: publish local URL
      sportsWs.publishClip({
        title: clipTitle || 'Jugada Destacada',
        cameraName: customAngleLabel,
        angle: selectedAngle,
        minute: match.matchMinute,
        durationSeconds: 10,
        videoUrl: recordedClipUrl,
        cameraman: cameramanName
      }, match.code);
      setIsUploadingClip(false);
      setClipSuccessToast(true);
      setTimeout(() => {
        setClipSuccessToast(false);
        setRecordedClipUrl(null);
      }, 3000);
    }
  };

  const angleOptions: { angle: CameraAngle; label: string }[] = [
    { angle: 'main', label: 'Grada Central (Plano General)' },
    { angle: 'goal_north', label: 'Portería Norte (Detrás del Arco)' },
    { angle: 'goal_south', label: 'Portería Sur (Detrás del Arco)' },
    { angle: 'sideline', label: 'Banda Lateral & Zona Técnica' },
    { angle: 'aerial', label: 'Tribuna Alta / Vista Elevada' },
    { angle: 'bench', label: 'Bancas de Suplentes' }
  ];

  const isLevel = Math.abs(rollAngle) <= 1.5;

  return (
    <div className="w-full min-h-screen bg-slate-900 text-slate-100 flex flex-col select-none">
      
      {/* Top Mobile Broadcaster Header */}
      <header className="px-3 sm:px-4 py-2.5 bg-slate-950/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between sticky top-0 z-40 shadow-md">
        <button
          onClick={onExit}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4 text-slate-300" />
          <span className="hidden sm:inline">Volver al Partido</span>
          <span className="sm:hidden">Salir</span>
        </button>

        {/* Tally Light On-Air Status Center Banner */}
        <div className="flex items-center gap-2">
          {isOnAir ? (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white font-mono text-xs font-black uppercase tracking-wider animate-pulse shadow-lg ring-2 ring-red-400">
              <Radio className="w-3.5 h-3.5 animate-spin" />
              <span>🔴 ¡EN EL AIRE! (CÁMARA PRINCIPAL)</span>
            </div>
          ) : isBroadcasting ? (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/90 text-slate-950 font-mono text-xs font-bold uppercase tracking-wider shadow-sm">
              <Tv className="w-3.5 h-3.5" />
              <span>EN ESPERA (ÁNGULO SECUNDARIO)</span>
            </div>
          ) : (
            <span className="px-3 py-1 rounded-full bg-blue-900/60 text-blue-300 text-xs font-bold border border-blue-500/30">
              Modo Camarógrafo
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Quick On-Air simulation test button */}
          <button
            onClick={() => setManualOnAirTest(!manualOnAirTest)}
            className={`px-2 py-1 rounded text-[10px] font-mono font-bold uppercase border transition-all ${
              manualOnAirTest 
                ? 'bg-red-600 border-red-400 text-white' 
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title="Probar señal luminosa de Tally Light Al Aire"
          >
            Tally {manualOnAirTest ? 'ON' : 'Test'}
          </button>

          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Torneo</div>
            <div className="text-xs font-bold text-blue-400 font-mono">{match.code}</div>
          </div>
        </div>
      </header>

      {/* Main Viewfinder / Camera Viewport */}
      <div 
        className={`relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[380px] transition-all duration-300 ${
          isOnAir 
            ? 'ring-4 sm:ring-8 ring-red-600 shadow-[inset_0_0_50px_rgba(239,68,68,0.7)]' 
            : 'border-b border-white/10'
        }`}
      >
        {hasPermission === false ? (
          <div className="p-6 text-center max-w-sm text-white">
            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
            <h3 className="font-heading font-bold text-base mb-1">Permiso de Cámara Requerido</h3>
            <p className="text-xs text-slate-300 mb-4">{errorMessage}</p>
            <button
              onClick={() => startCamera(facingMode, quality)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-bold text-white shadow-md transition-colors"
            >
              Reintentar Conexión de Cámara
            </button>
          </div>
        ) : (
          <>
            {/* The Live Video Element with Smooth Digital Zoom Transform */}
            <div className="w-full h-full overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: 'transform 120ms ease-out'
                }}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Viewfinder Overlays / Gridlines */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="w-full h-full grid grid-cols-3 grid-rows-3 opacity-25">
                <div className="border-r border-b border-white/60" />
                <div className="border-r border-b border-white/60" />
                <div className="border-b border-white/60" />
                <div className="border-r border-b border-white/60" />
                <div className="border-r border-b border-white/60" />
                <div className="border-b border-white/60" />
                <div className="border-r border-white/60" />
                <div className="border-r border-white/60" />
                <div />
              </div>
            </div>

            {/* Digital Horizon Leveler (Gyro Guided Reticle) */}
            {showHorizon && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-15">
                <div className="relative flex flex-col items-center">
                  
                  {/* Rotating Horizon Level Wings */}
                  <div 
                    className="flex items-center gap-1 transition-transform duration-100 ease-out"
                    style={{ transform: `rotate(${-rollAngle}deg)` }}
                  >
                    <div className={`w-14 sm:w-20 h-1 rounded-full shadow-sm ${
                      isLevel ? 'bg-emerald-400 shadow-emerald-400/80' : 'bg-amber-400/80'
                    }`} />
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      isLevel ? 'border-emerald-400 bg-emerald-500/20' : 'border-amber-400 bg-amber-500/20'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${isLevel ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    </div>
                    <div className={`w-14 sm:w-20 h-1 rounded-full shadow-sm ${
                      isLevel ? 'bg-emerald-400 shadow-emerald-400/80' : 'bg-amber-400/80'
                    }`} />
                  </div>

                  {/* Level Angle Badge */}
                  <div className={`mt-3 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold tracking-wider backdrop-blur-md shadow-md ${
                    isLevel 
                      ? 'bg-emerald-500/90 text-white shadow-emerald-500/30' 
                      : 'bg-black/80 text-amber-300 border border-amber-400/40'
                  }`}>
                    {isLevel ? '0° · NIVELADO' : `${rollAngle > 0 ? `+${rollAngle}°` : `${rollAngle}°`} INCLINACIÓN`}
                  </div>
                </div>
              </div>
            )}

            {/* Top HUD Stats Bar */}
            <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none z-20">
              <div className="flex items-center gap-2">
                <div className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/15 text-[11px] font-mono text-emerald-400 font-bold flex items-center gap-1.5 shadow-sm">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{match.matchMinute}' MIN · {fps} FPS</span>
                </div>
                <div className="px-2 py-1 rounded-lg bg-blue-600/80 backdrop-blur-md border border-blue-400/30 text-[10px] font-mono font-bold text-white uppercase shadow-sm">
                  {quality}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/15 text-[11px] font-mono font-bold text-white shadow-sm flex items-center gap-1.5">
                  <span className="text-emerald-400">👍 {match.cameras.find(c => c.id === cameraId)?.votesUp || 0}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-rose-400">👎 {match.cameras.find(c => c.id === cameraId)?.votesDown || 0}</span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/15 text-[11px] font-mono text-white shadow-sm font-bold">
                  {match.teamA.shortName} {match.teamA.score} - {match.teamB.score} {match.teamB.shortName}
                </div>
              </div>
            </div>

            {/* Viewfinder Lateral Floating Quick Toggles */}
            <div className="absolute top-16 right-3 flex flex-col gap-2 z-30">
              {/* Flip camera */}
              <button
                onClick={handleToggleCamera}
                className="w-10 h-10 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white flex items-center justify-center active:scale-95 transition-transform shadow-lg"
                title="Cambiar entre cámara frontal y trasera"
              >
                <RotateCcw className="w-4 h-4 text-slate-200" />
              </button>

              {/* Torch / Flashlight */}
              <button
                onClick={handleToggleTorch}
                className={`w-10 h-10 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 flex items-center justify-center active:scale-95 transition-transform shadow-lg ${
                  isTorchOn ? 'text-amber-300 ring-2 ring-amber-400 bg-amber-950/40' : 'text-slate-300'
                }`}
                title={isTorchOn ? 'Apagar Linterna / Flash' : 'Encender Linterna / Flash'}
              >
                {isTorchOn ? <Zap className="w-4 h-4 fill-amber-300" /> : <ZapOff className="w-4 h-4" />}
              </button>

              {/* Toggle Horizon Leveler */}
              <button
                onClick={() => setShowHorizon(!showHorizon)}
                className={`w-10 h-10 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 flex items-center justify-center active:scale-95 transition-transform shadow-lg ${
                  showHorizon ? 'text-emerald-400 border-emerald-500/50' : 'text-slate-400'
                }`}
                title="Activar / Desactivar Nivel de Horizonte Digital"
              >
                <Compass className="w-4 h-4" />
              </button>

              {/* Mute Audio */}
              <button
                onClick={handleToggleAudio}
                className={`w-10 h-10 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md border border-white/20 flex items-center justify-center active:scale-95 transition-transform shadow-lg ${
                  isAudioMuted ? 'text-rose-400 ring-2 ring-rose-500/50' : 'text-emerald-400'
                }`}
                title={isAudioMuted ? 'Activar Micrófono' : 'Silenciar Micrófono'}
              >
                {isAudioMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {/* Viewfinder Bottom Tactile Zoom Floating Control Bar */}
            <div className="absolute bottom-3 inset-x-3 z-30 flex flex-col items-center gap-2 pointer-events-auto">
              
              <div className="p-2 sm:px-4 py-2 rounded-2xl bg-black/85 backdrop-blur-md border border-white/20 flex items-center gap-3 shadow-2xl max-w-md w-full">
                
                {/* Current Zoom Readout Badge */}
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white font-mono font-bold text-xs shrink-0 shadow-xs">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>{zoom.toFixed(1)}x</span>
                </div>

                {/* Preset Zoom Quick Buttons: 1x, 2x, 3x, 5x */}
                <div className="flex items-center gap-1 shrink-0">
                  {[1.0, 2.0, 3.0, 5.0].map((level) => (
                    <button
                      key={level}
                      onClick={() => handleSetZoom(level)}
                      className={`px-2 py-1 rounded-lg text-xs font-mono font-bold transition-all active:scale-95 ${
                        zoom === level
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'bg-white/10 hover:bg-white/20 text-slate-200'
                      }`}
                    >
                      {level}x
                    </button>
                  ))}
                </div>

                {/* Continuous Slider for Fine Tuning */}
                <div className="flex-1 flex items-center gap-1.5">
                  <input
                    type="range"
                    min="1.0"
                    max="5.0"
                    step="0.1"
                    value={zoom}
                    onChange={(e) => handleSetZoom(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer h-1.5 bg-white/20 rounded-lg"
                    aria-label="Ajuste de zoom continuo"
                  />
                </div>

                {zoom > 1.0 && (
                  <button
                    onClick={() => handleSetZoom(1.0)}
                    className="p-1 text-slate-400 hover:text-white text-[10px] font-bold shrink-0"
                    title="Restablecer a 1x"
                  >
                    1x
                  </button>
                )}
              </div>
            </div>

            {/* Recording Clip Progress Bar */}
            {isRecordingClip && (
              <div className="absolute inset-x-0 bottom-0 bg-red-600/95 text-white p-3 flex flex-col items-center justify-center gap-2 z-40 shadow-2xl animate-fade-in">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider animate-pulse">
                  <Flame className="w-4 h-4 fill-white text-white" />
                  <span>Grabando Repetición / Jugada ({Math.ceil((100 - clipProgress) / 10)}s restantes)</span>
                </div>
                <div className="w-full max-w-md h-2 bg-black/40 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-100 ease-linear"
                    style={{ width: `${clipProgress}%` }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Broadcaster Professional Production Control Console */}
      <div className="p-4 bg-slate-950 border-t border-white/10 flex flex-col gap-4 shadow-2xl">
        
        {/* Quality Selector & Angle Configuration */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          
          {/* 1. Selector de Calidad de Transmisión */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-blue-400" />
                <span>Calidad de Video</span>
              </span>
              <span className="text-[10px] font-mono text-blue-400">{quality}</span>
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-xl border border-white/10">
              {(['1080p', '720p', '480p'] as VideoQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                    quality === q
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Punto / Ángulo de Cancha */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Punto / Ángulo de Cancha
            </label>
            <select
              value={selectedAngle}
              onChange={(e) => {
                const angle = e.target.value as CameraAngle;
                setSelectedAngle(angle);
                const found = angleOptions.find(o => o.angle === angle);
                if (found) setCustomAngleLabel(found.label);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-blue-500"
            >
              {angleOptions.map(opt => (
                <option key={opt.angle} value={opt.angle}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Nombre o Identificador */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Tu Nombre de Operador
            </label>
            <input
              type="text"
              value={cameramanName}
              onChange={(e) => {
                setCameramanName(e.target.value);
                localStorage.setItem('multicam_cameraman_name', e.target.value);
              }}
              placeholder="Ej: Mateo · Grada Norte"
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Primary Big Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {/* 1. Transmitir en Vivo Toggle */}
          <button
            onClick={handleToggleBroadcast}
            disabled={hasPermission === false}
            className={`w-full h-14 rounded-xl font-heading font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all shadow-lg active:scale-[0.98] ${
              isBroadcasting
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/40 ring-2 ring-red-400 animate-pulse'
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30'
            }`}
          >
            {isBroadcasting ? (
              <>
                <Square className="w-5 h-5 fill-white" />
                <span>Detener Transmisión en Vivo ({Math.floor(broadcastTime / 60)}:{(broadcastTime % 60).toString().padStart(2, '0')})</span>
              </>
            ) : (
              <>
                <Radio className="w-5 h-5 animate-pulse" />
                <span>Transmitir Esta Cámara en Vivo</span>
              </>
            )}
          </button>

          {/* 2. Grabar Clip / Gol 10s */}
          <button
            onClick={handleRecordHighlight}
            disabled={isRecordingClip || hasPermission === false}
            className={`w-full h-14 rounded-xl font-heading font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all shadow-lg active:scale-[0.98] ${
              isRecordingClip
                ? 'bg-amber-600 text-white animate-pulse'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
            }`}
          >
            <Flame className="w-5 h-5 fill-current" />
            <span>{isRecordingClip ? 'Capturando Jugada (10s)...' : 'Grabar Gol / Jugada (10s)'}</span>
          </button>
        </div>

        {/* Highlight Ready Preview & Publish Box */}
        {recordedClipUrl && (
          <div className="p-4 rounded-xl bg-slate-900 border border-amber-400/40 text-white flex flex-col gap-3 animate-fade-in shadow-xl">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wide">
                <Sparkles className="w-4 h-4 text-amber-400" />
                ¡Clip Grabado Exitosamente!
              </span>
              <a
                href={recordedClipUrl}
                download={`jugada-${match.code}-${Date.now()}.webm`}
                className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 font-semibold underline"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar local
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div className="aspect-video rounded-lg overflow-hidden bg-black border border-slate-700">
                <video src={recordedClipUrl} controls playsInline className="w-full h-full object-cover" />
              </div>

              <div className="sm:col-span-2 flex flex-col gap-2">
                <input
                  type="text"
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  placeholder="Título de la jugada (Ej: ¡Golazo de tiro libre!)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white focus:border-blue-500"
                />

                <div className="flex gap-2">
                  <button
                    onClick={handlePublishHighlight}
                    disabled={isUploadingClip}
                    className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>{isUploadingClip ? 'Guardando en Servidor...' : 'Publicar a Repeticiones (24h)'}</span>
                  </button>
                  <button
                    onClick={() => setRecordedClipUrl(null)}
                    className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 border border-slate-700"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Clip Success Toast */}
        {clipSuccessToast && (
          <div className="p-3 rounded-lg bg-emerald-950/80 border border-emerald-500 text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-md">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span>¡Tu clip ha sido publicado a todos los espectadores del partido!</span>
          </div>
        )}
      </div>
    </div>
  );
};
