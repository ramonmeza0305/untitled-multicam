import React from 'react';
import type { LiveReaction, CameraFeed } from '../types/index.ts';
import { sportsWs } from '../services/websocket.ts';

interface LiveReactionsProps {
  reactions: LiveReaction[];
}

export const LiveReactionsOverlay: React.FC<LiveReactionsProps> = ({ reactions }) => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-30">
      {reactions.map((react) => (
        <div
          key={react.id}
          className="absolute bottom-16 flex flex-col items-center animate-float-fade"
          style={{
            left: `${react.xPosition}%`,
            animation: 'floatUp 2.8s cubic-bezier(0.16, 1, 0.3, 1) forwards'
          }}
        >
          <span className="text-4xl select-none filter drop-shadow-md">
            {react.emoji}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-900/90 text-[10px] font-bold text-white uppercase tracking-wider backdrop-blur-sm border border-slate-700 mt-1 whitespace-nowrap shadow-md">
            {react.label}
          </span>
        </div>
      ))}
      <style>{`
        @keyframes floatUp {
          0% {
            opacity: 0;
            transform: translateY(20px) scale(0.6);
          }
          15% {
            opacity: 1;
            transform: translateY(0px) scale(1.2);
          }
          80% {
            opacity: 0.9;
            transform: translateY(-160px) scale(1);
          }
          100% {
            opacity: 0;
            transform: translateY(-240px) scale(0.8);
          }
        }
      `}</style>
    </div>
  );
};

interface LiveCameraVotingBarProps {
  activeCamera?: CameraFeed | null;
  onVote: (voteType: 'up' | 'down') => void;
}

export const LiveCameraVotingBar: React.FC<LiveCameraVotingBarProps> = ({ activeCamera, onVote }) => {
  const votesUp = activeCamera?.votesUp || 0;
  const votesDown = activeCamera?.votesDown || 0;
  const total = votesUp + votesDown;
  const approval = total > 0 ? Math.round((votesUp / total) * 100) : 100;

  return (
    <div className="w-full bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
      
      {/* Left: Active Camera Approval Bar */}
      <div className="flex items-center gap-3">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <span>Calificación de la Cámara Activa:</span>
            <span className="text-blue-600 font-heading">{activeCamera?.angleLabel || 'Cámara'}</span>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-mono">
            <span>Aprobación: <strong className="text-emerald-600">{approval}%</strong></span>
            <span>·</span>
            <span>{total} votos totales</span>
          </div>
        </div>
      </div>

      {/* Right: Only Thumbs Up / Down Voting Buttons */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={() => onVote('up')}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs active:scale-95 transition-all shadow-xs"
          title="Votar: Buen ángulo y seguimiento"
        >
          <span className="text-xl">👍</span>
          <span>Mano Arriba</span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-200/80 font-mono text-[11px] font-extrabold text-emerald-900">
            {votesUp}
          </span>
        </button>

        <button
          onClick={() => onVote('down')}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 font-bold text-xs active:scale-95 transition-all shadow-xs"
          title="Votar: Mal ángulo o fuera de foco"
        >
          <span className="text-xl">👎</span>
          <span>Mano Abajo</span>
          <span className="px-2 py-0.5 rounded-full bg-rose-200/80 font-mono text-[11px] font-extrabold text-rose-900">
            {votesDown}
          </span>
        </button>
      </div>

    </div>
  );
};
