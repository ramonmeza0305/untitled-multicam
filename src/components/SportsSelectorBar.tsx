import React from 'react';
import { Plus, Radio, Video, Trophy, Flame, Trash2 } from 'lucide-react';
import type { SportType, SportsMatch } from '../types/index.ts';
import { SPORTS_CATALOG } from '../types/index.ts';

export interface EventSummary {
  id: string;
  code: string;
  title: string;
  sport: SportType;
  tournament: string;
  location: string;
  status: string;
  teamA: {
    name: string;
    shortName: string;
    score: number;
    color: string;
    logo?: string;
  };
  teamB: {
    name: string;
    shortName: string;
    score: number;
    color: string;
    logo?: string;
  };
  half: number;
  matchMinute: number;
  matchSecond?: number;
  isClockRunning?: boolean;
  camerasCount: number;
  spectatorCount: number;
}

interface SportsSelectorBarProps {
  currentMatchCode: string;
  events: EventSummary[];
  selectedSportFilter: SportType | 'all';
  onSelectSportFilter: (sport: SportType | 'all') => void;
  onSelectEvent: (eventCode: string) => void;
  onOpenCreateMatch: () => void;
  onDeleteEvent: (eventCode: string, eventTitle: string) => void;
}

export const SportsSelectorBar: React.FC<SportsSelectorBarProps> = ({
  currentMatchCode,
  events,
  selectedSportFilter,
  onSelectSportFilter,
  onSelectEvent,
  onOpenCreateMatch,
  onDeleteEvent
}) => {
  const sportsList: Array<{ id: SportType | 'all'; name: string; emoji: string }> = [
    { id: 'all', name: 'Todos los Deportes', emoji: '🏆' },
    { id: 'futbol', name: 'Fútbol', emoji: '⚽' },
    { id: 'basquetbol', name: 'Básquetbol', emoji: '🏀' },
    { id: 'voleibol', name: 'Voleibol', emoji: '🏐' },
    { id: 'padel', name: 'Pádel / Tenis', emoji: '🎾' },
    { id: 'beisbol', name: 'Béisbol', emoji: '⚾' },
    { id: 'boxeo', name: 'Boxeo / MMA', emoji: '🥊' }
  ];

  const filteredEvents = selectedSportFilter === 'all'
    ? events
    : events.filter(e => e.sport === selectedSportFilter);

  return (
    <section className="w-full bg-white border-b border-slate-200/90 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
        
        {/* Top Filter Tabs + Create Match Button */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <span className="text-[11px] font-heading font-bold text-slate-500 uppercase tracking-wider mr-1 hidden sm:inline flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-blue-600" />
              Deportes:
            </span>
            
            {sportsList.map((sport) => {
              const isSelected = selectedSportFilter === sport.id;
              return (
                <button
                  key={sport.id}
                  onClick={() => onSelectSportFilter(sport.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 border ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <span>{sport.emoji}</span>
                  <span>{sport.name}</span>
                </button>
              );
            })}
          </div>

          {/* "+ Crear Nuevo Partido" Button */}
          <button
            onClick={onOpenCreateMatch}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>+ Crear Evento Deportivo</span>
          </button>
        </div>

        {/* Horizontal Event Cards Carousel */}
        {filteredEvents.length === 0 ? (
          <div className="p-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 text-center flex flex-col items-center justify-center gap-2 my-1">
            <Trophy className="w-7 h-7 text-slate-400" />
            <p className="text-xs font-bold text-slate-700">No tienes partidos registrados en esta sección</p>
            <p className="text-[11px] text-slate-500 max-w-sm">
              Haz clic en "+ Crear Evento Deportivo" para registrar tu partido y comenzar a transmitir multicámara.
            </p>
            <button
              onClick={onOpenCreateMatch}
              className="mt-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Partido Ahora</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
            {filteredEvents.map((evt) => {
              const isCurrent = evt.code.toUpperCase() === currentMatchCode.toUpperCase();
              const sportMeta = SPORTS_CATALOG[evt.sport] || SPORTS_CATALOG.futbol;

            return (
              <div
                key={evt.code}
                onClick={() => onSelectEvent(evt.code)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all relative flex flex-col justify-between gap-2 ${
                  isCurrent
                    ? 'bg-blue-50/80 border-blue-600 ring-2 ring-blue-500/30 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Header Tag with Sport & Live Pill */}
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-heading font-extrabold uppercase px-1.5 py-0.5 rounded bg-white border border-slate-200/80 text-slate-800 flex items-center gap-1 truncate">
                    <span>{sportMeta.emoji}</span>
                    <span className="truncate">{sportMeta.name}</span>
                  </span>

                  {isCurrent ? (
                    <span className="font-mono font-bold text-blue-700 text-[10px] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                      EN PANTALLA
                    </span>
                  ) : (
                    <span className="font-mono text-slate-500 text-[10px] flex items-center gap-1">
                      <Radio className="w-2.5 h-2.5 text-red-500 animate-pulse" />
                      EN VIVO
                    </span>
                  )}
                </div>

                {/* Scoreboard line */}
                <div className="my-0.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span className="truncate max-w-[85px]">{evt.teamA.shortName}</span>
                    <span className="font-mono text-sm px-1.5 py-0.2 rounded bg-white border border-slate-200 text-blue-700 tabular-nums">
                      {evt.teamA.score} - {evt.teamB.score}
                    </span>
                    <span className="truncate max-w-[85px] text-right">{evt.teamB.shortName}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate mt-0.5 font-medium">
                    {evt.title}
                  </div>
                </div>

                {/* Footer with Cameras & Time + Delete Button */}
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-200/60 font-mono">
                  <span>{evt.half}° {sportMeta.periodLabel} · {String(evt.matchMinute).padStart(2, '0')}:{String(evt.matchSecond || 0).padStart(2, '0')}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="flex items-center gap-1 text-slate-600 font-semibold">
                      <Video className="w-3 h-3 text-blue-600" />
                      <span>{evt.camerasCount || 4}</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteEvent(evt.code, evt.title);
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Eliminar este evento deportivo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      </div>
    </section>
  );
};
