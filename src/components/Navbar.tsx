import React from 'react';
import { Video, Share2, Sparkles, LayoutGrid, MonitorPlay, Radio, Youtube } from 'lucide-react';
import type { SportsMatch } from '../types/index.ts';

interface NavbarProps {
  match?: SportsMatch | null;
  activeView: 'director' | 'quad';
  onChangeView: (view: 'director' | 'quad') => void;
  onOpenHighlights: () => void;
  onOpenShare: () => void;
  onSwitchToCameraman: () => void;
  isCameramanMode: boolean;
  onOpenAddCamera?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  match,
  activeView,
  onChangeView,
  onOpenHighlights,
  onOpenShare,
  onSwitchToCameraman,
  isCameramanMode,
  onOpenAddCamera
}) => {
  return (
    <header className="w-full bg-white border-b border-slate-200 text-slate-900 sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
        
        {/* Zone 1: Single text element Brand Wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-600 flex items-center justify-center font-black text-white text-sm sm:text-base shadow-sm">
            ▶
          </div>
          <span className="font-heading font-extrabold text-sm sm:text-lg tracking-wider text-slate-900 uppercase whitespace-nowrap">
            MultiCam <span className="text-blue-600">Sports</span>
          </span>
          {match && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[10px] font-mono font-bold text-red-600 uppercase">
              <Radio className="w-2.5 h-2.5 animate-pulse text-red-600" />
              EN VIVO
            </span>
          )}
        </div>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold text-slate-600">
          <button
            onClick={() => onChangeView('director')}
            className={`hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 py-1 ${
              activeView === 'director' ? 'text-blue-600 border-b-2 border-blue-600 font-bold' : ''
            }`}
          >
            <MonitorPlay className="w-3.5 h-3.5" />
            <span>Director HD</span>
          </button>

          <button
            onClick={() => onChangeView('quad')}
            className={`hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 py-1 ${
              activeView === 'quad' ? 'text-blue-600 border-b-2 border-blue-600 font-bold' : ''
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Mosaico (4x)</span>
          </button>

          <button
            onClick={onOpenHighlights}
            className="hover:text-amber-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 py-1"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Repeticiones ({match?.highlights?.length || 0})</span>
          </button>

          <button
            onClick={onOpenShare}
            className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 py-1"
          >
            <span className="p-1 rounded bg-blue-50 text-blue-600 border border-blue-200/50">
              <Share2 className="w-3 h-3" />
            </span>
            <span>Vincular Cámara QR</span>
          </button>
        </nav>

        {/* Zone 3: Actions - Fully responsive & centered, no mobile overflow */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onOpenAddCamera && (
            <button
              onClick={onOpenAddCamera}
              className="px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1 sm:gap-1.5 shadow-2xs active:scale-95"
              title="Añadir transmisión en vivo de YouTube o Facebook Live"
            >
              <Youtube className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-600" />
              <span className="hidden sm:inline">+ Stream</span>
            </button>
          )}

          <button
            onClick={onSwitchToCameraman}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 sm:gap-2 shadow-sm active:scale-95"
          >
            <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white shrink-0" />
            <span className="hidden sm:inline">{isCameramanMode ? 'Volver a Espectador' : 'Transmitir como Cámara'}</span>
            <span className="sm:hidden">{isCameramanMode ? 'Salir' : 'Transmitir'}</span>
          </button>
        </div>

      </div>
    </header>
  );
};
