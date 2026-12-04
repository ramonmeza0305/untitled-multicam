import React, { useEffect, useRef } from 'react';
import type { CameraAngle, SportType } from '../types/index.ts';

interface ProceduralCameraFeedProps {
  angle: CameraAngle;
  cameraName: string;
  sport?: SportType;
  isLive: boolean;
  realFrameData?: string;
  isMuted?: boolean;
  className?: string;
  matchMinute?: number;
}

export const ProceduralCameraFeed: React.FC<ProceduralCameraFeedProps> = ({
  angle,
  cameraName,
  sport = 'futbol',
  isLive,
  realFrameData,
  className = '',
  matchMinute = 73
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (realFrameData) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = Math.random() * 1000;
    let ballX = 0.5;
    let ballY = 0.5;
    let ballVx = 0.0035;
    let ballVy = 0.0025;

    const render = () => {
      time += 0.02;

      // Ball movement
      ballX += ballVx;
      ballY += ballVy;
      if (ballX < 0.15 || ballX > 0.85) ballVx = -ballVx;
      if (ballY < 0.2 || ballY > 0.8) ballVy = -ballVy;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (sport === 'basquetbol') {
        // ====================================================================
        // SPORT: BÁSQUETBOL (DUELA DE MADERA PARQUET Y AROS)
        // ====================================================================
        // Polished parquet floor gradient
        const courtGrad = ctx.createLinearGradient(0, 0, w, h);
        courtGrad.addColorStop(0, '#d97706'); // warm golden wood
        courtGrad.addColorStop(0.5, '#b45309');
        courtGrad.addColorStop(1, '#92400e');
        ctx.fillStyle = courtGrad;
        ctx.fillRect(0, 0, w, h);

        // Wood plank lines
        ctx.strokeStyle = 'rgba(0,0,0,0.06)';
        ctx.lineWidth = 1;
        for (let y = 0; y < h; y += 12) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Court outer borders & paint
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.06, h * 0.12, w * 0.88, h * 0.76);

        // Half court line & center circle
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.12);
        ctx.lineTo(w * 0.5, h * 0.88);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, h * 0.18, 0, Math.PI * 2);
        ctx.stroke();

        // Key / Paint areas (Left & Right)
        ctx.fillStyle = 'rgba(37, 99, 235, 0.25)'; // Blue paint key
        ctx.fillRect(w * 0.06, h * 0.35, w * 0.18, h * 0.3);
        ctx.strokeRect(w * 0.06, h * 0.35, w * 0.18, h * 0.3);

        ctx.fillStyle = 'rgba(234, 88, 12, 0.25)'; // Orange paint key
        ctx.fillRect(w * 0.76, h * 0.35, w * 0.18, h * 0.3);
        ctx.strokeRect(w * 0.76, h * 0.35, w * 0.18, h * 0.3);

        // Three-point arcs
        ctx.beginPath();
        ctx.arc(w * 0.06, h * 0.5, h * 0.36, -Math.PI / 2.2, Math.PI / 2.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.94, h * 0.5, h * 0.36, Math.PI / 1.8, -Math.PI / 1.8);
        ctx.stroke();

        // Hoops & Backboards
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 5;
        // Left hoop
        ctx.beginPath();
        ctx.arc(w * 0.12, h * 0.5, 9, 0, Math.PI * 2);
        ctx.stroke();
        // Right hoop
        ctx.beginPath();
        ctx.arc(w * 0.88, h * 0.5, 9, 0, Math.PI * 2);
        ctx.stroke();

        // Basketball players (Titanes Orange vs Guerreros Blue)
        const bAPlayers = [{ x: 0.35, y: 0.45 }, { x: 0.42, y: 0.65 }, { x: 0.65, y: 0.52 }, { x: 0.75, y: 0.48 }, { x: 0.82, y: 0.55 }];
        const bBPlayers = [{ x: 0.32, y: 0.48 }, { x: 0.45, y: 0.60 }, { x: 0.68, y: 0.48 }, { x: 0.78, y: 0.52 }, { x: 0.85, y: 0.46 }];

        bAPlayers.forEach((p, idx) => {
          const px = (p.x + Math.sin(time * 2 + idx) * 0.02) * w;
          const py = (p.y + Math.cos(time * 2 + idx) * 0.02) * h;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        bBPlayers.forEach((p, idx) => {
          const px = (p.x + Math.sin(time * 1.8 + idx) * 0.02) * w;
          const py = (p.y + Math.cos(time * 1.8 + idx) * 0.02) * h;
          ctx.fillStyle = '#2563eb';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // Orange Basketball bouncing
        const bbX = (ballX + Math.sin(time * 3) * 0.03) * w;
        const bbY = (ballY + Math.abs(Math.sin(time * 4)) * -0.05) * h;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bbX, bbY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();

      } else if (sport === 'voleibol' || sport === 'padel') {
        // ====================================================================
        // SPORT: VOLEIBOL / PÁDEL (PISTA AZUL CON RED CENTRAL)
        // ====================================================================
        // Blue court surface
        const courtGrad = ctx.createLinearGradient(0, 0, 0, h);
        courtGrad.addColorStop(0, '#1e3a8a');
        courtGrad.addColorStop(1, '#1e40af');
        ctx.fillStyle = courtGrad;
        ctx.fillRect(0, 0, w, h);

        // Orange outer run-off area
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, w, h * 0.12);
        ctx.fillRect(0, h * 0.88, w, h * 0.12);

        // White court boundary lines
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.1, h * 0.15, w * 0.8, h * 0.7);

        // Center line & Net
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.15);
        ctx.lineTo(w * 0.5, h * 0.85);
        ctx.stroke();

        // 3m attack lines
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(w * 0.35, h * 0.15);
        ctx.lineTo(w * 0.35, h * 0.85);
        ctx.moveTo(w * 0.65, h * 0.15);
        ctx.lineTo(w * 0.65, h * 0.85);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center Net representation (Thick white net bar with mesh)
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.1);
        ctx.lineTo(w * 0.5, h * 0.9);
        ctx.stroke();

        // Players on each side
        const vAPlayers = [{ x: 0.25, y: 0.35 }, { x: 0.25, y: 0.65 }, { x: 0.42, y: 0.48 }];
        const vBPlayers = [{ x: 0.75, y: 0.35 }, { x: 0.75, y: 0.65 }, { x: 0.58, y: 0.52 }];

        vAPlayers.forEach((p, idx) => {
          const px = (p.x + Math.sin(time + idx) * 0.02) * w;
          const py = (p.y + Math.cos(time + idx) * 0.02) * h;
          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        vBPlayers.forEach((p, idx) => {
          const px = (p.x + Math.sin(time + idx) * 0.02) * w;
          const py = (p.y + Math.cos(time + idx) * 0.02) * h;
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // Volleyball in flight across net
        const vbX = (0.5 + Math.sin(time * 2.5) * 0.25) * w;
        const vbY = (0.5 + Math.sin(time * 5) * -0.2) * h;
        ctx.fillStyle = '#fef08a'; // Yellow ball
        ctx.beginPath();
        ctx.arc(vbX, vbY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0284c7'; // Blue stripes
        ctx.lineWidth = 1.5;
        ctx.stroke();

      } else if (sport === 'beisbol') {
        // ====================================================================
        // SPORT: BÉISBOL (DIAMANTE Y CÉSPED)
        // ====================================================================
        // Green outfield
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 0, w, h);

        // Infield brown dirt arc
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.8, w * 0.35, Math.PI, 0);
        ctx.fill();

        // Infield grass diamond
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.85); // Home
        ctx.lineTo(w * 0.68, h * 0.65); // 1st
        ctx.lineTo(w * 0.5, h * 0.45); // 2nd
        ctx.lineTo(w * 0.32, h * 0.65); // 3rd
        ctx.closePath();
        ctx.fill();

        // Baseline chalk
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Pitcher mound
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.65, 10, 0, Math.PI * 2);
        ctx.fill();

        // White Bases
        ctx.fillStyle = '#ffffff';
        [{ x: 0.5, y: 0.85 }, { x: 0.68, y: 0.65 }, { x: 0.5, y: 0.45 }, { x: 0.32, y: 0.65 }].forEach(b => {
          ctx.fillRect(b.x * w - 5, b.y * h - 5, 10, 10);
        });

        // Pitcher and Batter
        ctx.fillStyle = '#dc2626'; // Batter
        ctx.beginPath();
        ctx.arc(w * 0.48, h * 0.85, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1d4ed8'; // Pitcher
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.65, 7, 0, Math.PI * 2);
        ctx.fill();

        // Baseball in play
        const bbx = (0.5 + Math.sin(time * 3) * 0.1) * w;
        const bby = (0.75 + Math.cos(time * 3) * 0.1) * h;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bbx, bby, 4, 0, Math.PI * 2);
        ctx.fill();

      } else if (sport === 'boxeo') {
        // ====================================================================
        // SPORT: BOXEO / MMA (RING CON CUERDAS Y ESQUINAS)
        // ====================================================================
        // Dark arena floor background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);

        // Canvas mat
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(w * 0.2, h * 0.2, w * 0.6, h * 0.6);

        // Ring inner center logo
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.3)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, h * 0.16, 0, Math.PI * 2);
        ctx.stroke();

        // 4 Corner pads (Red, Blue, White, White)
        const corners = [
          { x: w * 0.2, y: h * 0.2, color: '#dc2626' }, // Red corner
          { x: w * 0.8, y: h * 0.8, color: '#2563eb' }, // Blue corner
          { x: w * 0.8, y: h * 0.2, color: '#ffffff' }, // Neutral
          { x: w * 0.2, y: h * 0.8, color: '#ffffff' }  // Neutral
        ];

        // Ropes (4 perimeter rings)
        [0.2, 0.215, 0.23].forEach((offset) => {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(w * offset, h * offset, w * (1 - offset * 2), h * (1 - offset * 2));
        });

        corners.forEach((c) => {
          ctx.fillStyle = c.color;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // 2 Boxers moving and sparring in the center
        const boxer1X = (0.45 + Math.sin(time * 2.5) * 0.05) * w;
        const boxer1Y = (0.5 + Math.cos(time * 2) * 0.04) * h;
        const boxer2X = (0.55 - Math.sin(time * 2.5) * 0.05) * w;
        const boxer2Y = (0.5 - Math.cos(time * 2) * 0.04) * h;

        // Red Boxer
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(boxer1X, boxer1Y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Red Gloves
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(boxer1X + 8, boxer1Y, 4, 0, Math.PI * 2);
        ctx.arc(boxer1X + 4, boxer1Y + 6, 4, 0, Math.PI * 2);
        ctx.fill();

        // Blue Boxer
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(boxer2X, boxer2Y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Blue Gloves
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.arc(boxer2X - 8, boxer2Y, 4, 0, Math.PI * 2);
        ctx.arc(boxer2X - 4, boxer2Y - 6, 4, 0, Math.PI * 2);
        ctx.fill();

      } else {
        // ====================================================================
        // SPORT: FÚTBOL (CÉSPED VERDE Y PORTERÍAS)
        // ====================================================================
        const grassGrad = ctx.createLinearGradient(0, h * 0.2, 0, h);
        grassGrad.addColorStop(0, '#15803d');
        grassGrad.addColorStop(1, '#166534');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(0, h * 0.15, w, h * 0.85);

        // Stadium stands (Background crowd)
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, w, h * 0.15);

        // Field markings
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2.5;

        // Sidelines
        ctx.strokeRect(w * 0.08, h * 0.22, w * 0.84, h * 0.72);
        // Halfway line
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.22);
        ctx.lineTo(w * 0.5, h * 0.94);
        ctx.stroke();
        // Center circle
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.58, h * 0.16, 0, Math.PI * 2);
        ctx.stroke();

        // Penalty boxes
        ctx.strokeRect(w * 0.08, h * 0.38, w * 0.15, h * 0.4);
        ctx.strokeRect(w * 0.77, h * 0.38, w * 0.15, h * 0.4);

        // Soccer Players
        const teamAPos = [{ x: 0.25, y: 0.58 }, { x: 0.38, y: 0.35 }, { x: 0.55, y: 0.48 }, { x: 0.65, y: 0.62 }];
        const teamBPos = [{ x: 0.75, y: 0.58 }, { x: 0.62, y: 0.42 }, { x: 0.45, y: 0.52 }, { x: 0.35, y: 0.65 }];

        teamAPos.forEach((p, idx) => {
          const px = (p.x + Math.sin(time + idx) * 0.03) * w;
          const py = (p.y + Math.cos(time * 0.8 + idx) * 0.03) * h;
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        teamBPos.forEach((p, idx) => {
          const px = (p.x + Math.sin(time * 1.1 + idx) * 0.03) * w;
          const py = (p.y + Math.cos(time * 0.9 + idx) * 0.03) * h;
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // Soccer Ball
        const bx = (ballX + Math.sin(time * 1.5) * 0.04) * w;
        const by = (ballY + Math.cos(time * 1.2) * 0.04) * h;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(bx, by, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Broadcast Scanline/Vignette Effect
      const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.7);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [angle, realFrameData, sport]);

  return (
    <div className={`relative w-full h-full bg-slate-950 overflow-hidden flex items-center justify-center select-none ${className}`}>
      {realFrameData ? (
        <img
          src={realFrameData}
          alt={cameraName}
          className="w-full h-full object-cover"
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="w-full h-full object-cover"
        />
      )}

      {/* Camera angle indicator HUD watermark */}
      <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none z-10">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/75 backdrop-blur-md border border-white/10 text-xs font-semibold text-white">
          <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-red-500 animate-pulse' : 'bg-slate-500'}`} />
          <span className="tracking-wider uppercase text-[11px] font-heading">{cameraName}</span>
        </div>
        <div className="px-2 py-1 rounded bg-black/60 backdrop-blur-md text-[10px] font-mono tabular-nums text-slate-300 border border-white/10">
          {matchMinute}' · 60 FPS
        </div>
      </div>
    </div>
  );
};
