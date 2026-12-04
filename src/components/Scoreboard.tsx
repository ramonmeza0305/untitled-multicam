import React, { useState, useEffect } from 'react';
import { 
  Trophy, Clock, Plus, Minus, Edit3, X, Check, Trash2, 
  Play, Pause, RotateCcw, Shield, Activity, Award, AlertCircle, Loader2
} from 'lucide-react';
import type { SportsMatch, MatchEvent } from '../types/index.ts';
import { SPORTS_CATALOG } from '../types/index.ts';
import { sportsWs } from '../services/websocket.ts';

interface ScoreboardProps {
  match: SportsMatch;
  isDirectorMode?: boolean;
  onDeleteEvent?: () => void;
  onScoreUpdated?: (updatedMatch: SportsMatch) => void;
}

const parseClampedInt = (raw: string, min: number, max: number, fallback: number): number => {
  const trimmed = raw.trim();
  if (trimmed === '') return fallback;
  const parsed = parseInt(trimmed, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
};

export const Scoreboard: React.FC<ScoreboardProps> = ({ match, onDeleteEvent, onScoreUpdated }) => {
  const sportMeta = SPORTS_CATALOG[match.sport] || SPORTS_CATALOG.futbol;
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'clock' | 'tactics' | 'incidents'>('clock');

  // Controlled string inputs for smooth mobile editing + numeric states
  const [scoreAInput, setScoreAInput] = useState<string>(String(match.teamA.score));
  const [scoreBInput, setScoreBInput] = useState<string>(String(match.teamB.score));
  const [minuteInput, setMinuteInput] = useState<string>(String(match.matchMinute));
  const [secondInput, setSecondInput] = useState<string>(String(match.matchSecond || 0).padStart(2, '0'));
  const [editHalf, setEditHalf] = useState<number>(match.half);
  const [isClockRunning, setIsClockRunning] = useState<boolean>(match.isClockRunning !== false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const editScoreA = parseClampedInt(scoreAInput, 0, 999, match.teamA.score);
  const editScoreB = parseClampedInt(scoreBInput, 0, 999, match.teamB.score);
  const editMinute = parseClampedInt(minuteInput, 0, 199, match.matchMinute);
  const editSecond = parseClampedInt(secondInput, 0, 59, match.matchSecond || 0);

  // Sport-specific tactical states
  const [tactics, setTactics] = useState<Record<string, any>>(() => ({
    foulsA: 0,
    foulsB: 0,
    extraTime: 0,
    timeoutsA: 5,
    timeoutsB: 5,
    shotClock: 24,
    setsA: 0,
    setsB: 0,
    servingTeam: 'A',
    gamesA: 0,
    gamesB: 0,
    pointsA: '0',
    pointsB: '0',
    inningHalf: 'top',
    balls: 0,
    strikes: 0,
    outs: 0,
    base1: false,
    base2: false,
    base3: false,
    knockdownsA: 0,
    knockdownsB: 0,
    isBreak: false,
    ...(match.sportDetails || {})
  }));

  // Incident form states
  const [selectedTeam, setSelectedTeam] = useState<'A' | 'B'>('A');
  const [eventType, setEventType] = useState<'goal' | 'yellow_card' | 'red_card' | 'foul'>('goal');
  const [playerName, setPlayerName] = useState('');
  const [eventDetail, setEventDetail] = useState('');

  // Sync draft state ONLY when modal is closed so live clock ticks never overwrite user edits
  useEffect(() => {
    if (showAdminModal) return;
    setScoreAInput(String(match.teamA.score));
    setScoreBInput(String(match.teamB.score));
    setMinuteInput(String(match.matchMinute));
    setSecondInput(String(match.matchSecond || 0).padStart(2, '0'));
    setEditHalf(match.half);
    setIsClockRunning(match.isClockRunning !== false);
    if (match.sportDetails) {
      setTactics(prev => ({ ...prev, ...match.sportDetails }));
    }
  }, [match, showAdminModal]);

  const openAdminModal = () => {
    setScoreAInput(String(match.teamA.score));
    setScoreBInput(String(match.teamB.score));
    setMinuteInput(String(match.matchMinute));
    setSecondInput(String(match.matchSecond || 0).padStart(2, '0'));
    setEditHalf(match.half);
    setIsClockRunning(match.isClockRunning !== false);
    if (match.sportDetails) {
      setTactics(prev => ({ ...prev, ...match.sportDetails }));
    }
    setSaveStatus(null);
    setShowAdminModal(true);
  };

  const triggerStatus = (type: 'success' | 'error', text: string) => {
    setSaveStatus({ type, text });
    setTimeout(() => {
      setSaveStatus(prev => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Direct resilient persistence handler (HTTP + auto-sync fallback + WebSocket)
  const persistScoreAndClock = async (
    override?: Partial<{
      scoreA: number;
      scoreB: number;
      matchMinute: number;
      matchSecond: number;
      half: number;
      isClockRunning: boolean;
      sportDetails: Record<string, any>;
    }>,
    options?: { closeOnSuccess?: boolean }
  ) => {
    const resolvedScoreA = override?.scoreA !== undefined ? Math.max(0, override.scoreA) : editScoreA;
    const resolvedScoreB = override?.scoreB !== undefined ? Math.max(0, override.scoreB) : editScoreB;
    const resolvedMinute = override?.matchMinute !== undefined ? Math.max(0, override.matchMinute) : editMinute;
    const resolvedSecond = override?.matchSecond !== undefined ? Math.max(0, Math.min(59, override.matchSecond)) : editSecond;
    const resolvedHalf = override?.half !== undefined ? Math.max(1, override.half) : Math.max(1, Number(editHalf));
    const resolvedRunning = override?.isClockRunning !== undefined ? override.isClockRunning : isClockRunning;
    const resolvedTactics = override?.sportDetails !== undefined ? override.sportDetails : tactics;

    // Normalize input fields immediately
    setScoreAInput(String(resolvedScoreA));
    setScoreBInput(String(resolvedScoreB));
    setMinuteInput(String(resolvedMinute));
    setSecondInput(String(resolvedSecond).padStart(2, '0'));

    const payload = {
      scoreA: resolvedScoreA,
      scoreB: resolvedScoreB,
      matchMinute: resolvedMinute,
      matchSecond: resolvedSecond,
      half: resolvedHalf,
      isClockRunning: resolvedRunning,
      sportDetails: resolvedTactics
    };

    setIsSaving(true);

    // 1. WebSocket real-time broadcast
    sportsWs.send({
      type: 'update_score',
      ...payload
    }, match.code);

    // 2. HTTP POST for durable disk save (with 404 auto-sync recovery)
    try {
      let res = await fetch(`/api/events/${match.code}/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.status === 404) {
        await fetch('/api/events/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matches: [match] })
        });
        res = await fetch(`/api/events/${match.code}/score`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      if (res.ok) {
        const data = await res.json();
        if (data.match && onScoreUpdated) {
          onScoreUpdated(data.match);
        }
        triggerStatus('success', 'Marcador y reloj guardados');
        if (options?.closeOnSuccess) {
          setTimeout(() => setShowAdminModal(false), 550);
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        triggerStatus('error', errData.error || 'No se pudo guardar en el servidor.');
      }
    } catch (e) {
      console.warn('HTTP score save error:', e);
      triggerStatus('error', 'Error de conexión al guardar cambios.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateScore = async (team: 'A' | 'B', delta: number) => {
    const nextA = team === 'A' ? Math.max(0, editScoreA + delta) : editScoreA;
    const nextB = team === 'B' ? Math.max(0, editScoreB + delta) : editScoreB;
    setScoreAInput(String(nextA));
    setScoreBInput(String(nextB));
    await persistScoreAndClock({ scoreA: nextA, scoreB: nextB });
  };

  const toggleClockRunning = async () => {
    const nextRunning = !isClockRunning;
    setIsClockRunning(nextRunning);
    await persistScoreAndClock({ isClockRunning: nextRunning });
  };

  const handleAdjustTime = async (minuteDelta: number, secondDelta: number = 0) => {
    let totalSec = (editMinute * 60) + editSecond + (minuteDelta * 60) + secondDelta;
    if (totalSec < 0) totalSec = 0;
    const nextMin = Math.floor(totalSec / 60);
    const nextSec = totalSec % 60;
    setMinuteInput(String(nextMin));
    setSecondInput(String(nextSec).padStart(2, '0'));
    await persistScoreAndClock({ matchMinute: nextMin, matchSecond: nextSec });
  };

  const handleUpdateTactics = async (key: string, value: any) => {
    const updated = { ...tactics, [key]: value };
    setTactics(updated);
    await persistScoreAndClock({ sportDetails: updated });
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) return;

    const delta = eventType === 'goal' ? (sportMeta.scoringIncrements[0] || 1) : 0;
    const nextScoreA = selectedTeam === 'A' ? editScoreA + delta : editScoreA;
    const nextScoreB = selectedTeam === 'B' ? editScoreB + delta : editScoreB;
    const incidentData: Partial<MatchEvent> = {
      minute: editMinute,
      type: eventType,
      team: selectedTeam,
      player: playerName.trim(),
      detail: eventDetail.trim() || undefined
    };

    setIsSaving(true);

    // 1. WebSocket broadcast
    sportsWs.updateScore(selectedTeam, delta, incidentData, match.code, {
      scoreA: nextScoreA,
      scoreB: nextScoreB,
      matchMinute: editMinute,
      matchSecond: editSecond,
      half: editHalf,
      isClockRunning,
      sportDetails: tactics
    });

    // 2. HTTP direct save
    try {
      const res = await fetch(`/api/events/${match.code}/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          team: selectedTeam, 
          delta, 
          newEvent: incidentData,
          scoreA: nextScoreA,
          scoreB: nextScoreB,
          matchMinute: editMinute,
          matchSecond: editSecond,
          half: editHalf,
          isClockRunning,
          sportDetails: tactics
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.match && onScoreUpdated) {
          onScoreUpdated(data.match);
        }
        setScoreAInput(String(nextScoreA));
        setScoreBInput(String(nextScoreB));
        triggerStatus('success', 'Incidencia registrada');
        setPlayerName('');
        setEventDetail('');
        setTimeout(() => setShowAdminModal(false), 450);
      } else {
        triggerStatus('error', 'No se pudo registrar la incidencia.');
      }
    } catch (err) {
      console.warn('HTTP incident save error:', err);
      triggerStatus('error', 'Error de conexión al registrar incidencia.');
    } finally {
      setIsSaving(false);
    }
  };

  // Sport-specific incident badges
  const getSportIncidents = () => {
    switch (match.sport) {
      case 'basquetbol':
        return [
          { id: 'goal', label: 'Canasta', icon: '🏀' },
          { id: 'yellow_card', label: 'Triple', icon: '🎯' },
          { id: 'red_card', label: 'Tiro Libre', icon: '1️⃣' },
          { id: 'foul', label: 'Falta', icon: '⚠️' }
        ];
      case 'voleibol':
        return [
          { id: 'goal', label: 'Remate', icon: '🏐' },
          { id: 'yellow_card', label: 'Bloqueo', icon: '🛡️' },
          { id: 'red_card', label: 'Ace', icon: '⚡' },
          { id: 'foul', label: 'Falta', icon: '⚠️' }
        ];
      case 'padel':
        return [
          { id: 'goal', label: 'Winner', icon: '🎾' },
          { id: 'yellow_card', label: 'Smash', icon: '💥' },
          { id: 'red_card', label: 'Dejada', icon: '🎯' },
          { id: 'foul', label: 'Error', icon: '❌' }
        ];
      case 'beisbol':
        return [
          { id: 'goal', label: 'Carrera', icon: '🏃' },
          { id: 'yellow_card', label: 'Jonrón', icon: '⚾' },
          { id: 'red_card', label: 'Ponche (K)', icon: '💨' },
          { id: 'foul', label: 'Out', icon: '🛑' }
        ];
      case 'boxeo':
        return [
          { id: 'goal', label: 'Golpe Poder', icon: '🥊' },
          { id: 'yellow_card', label: 'Derribo (KD)', icon: '💥' },
          { id: 'red_card', label: 'Conteo', icon: '⏱️' },
          { id: 'foul', label: 'Falta', icon: '⚠️' }
        ];
      default:
        return [
          { id: 'goal', label: 'Gol', icon: '⚽' },
          { id: 'yellow_card', label: 'Amarilla', icon: '🟨' },
          { id: 'red_card', label: 'Roja', icon: '🟥' },
          { id: 'foul', label: 'Falta', icon: '⚠️' }
        ];
    }
  };

  // Render sport-specific tactical controls for Tab 2
  const renderSportTacticalMenu = () => {
    switch (match.sport) {
      case 'basquetbol':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {/* Team A Tactics */}
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-2 truncate">{match.teamA.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Faltas Colectivas</div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  <button 
                    onClick={() => handleUpdateTactics('foulsA', Math.max(0, (tactics.foulsA || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-slate-900 w-6">{tactics.foulsA || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('foulsA', (tactics.foulsA || 0) + 1)}
                    className="p-1 rounded bg-blue-600 text-white hover:bg-blue-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mb-1">Tiempos Fuera (Timeouts)</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('timeoutsA', Math.max(0, (tactics.timeoutsA ?? 5) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-amber-600 w-6">{tactics.timeoutsA ?? 5}</span>
                  <button 
                    onClick={() => handleUpdateTactics('timeoutsA', Math.min(5, (tactics.timeoutsA ?? 5) + 1))}
                    className="p-1 rounded bg-amber-600 text-white hover:bg-amber-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Team B Tactics */}
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-2 truncate">{match.teamB.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Faltas Colectivas</div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  <button 
                    onClick={() => handleUpdateTactics('foulsB', Math.max(0, (tactics.foulsB || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-slate-900 w-6">{tactics.foulsB || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('foulsB', (tactics.foulsB || 0) + 1)}
                    className="p-1 rounded bg-red-600 text-white hover:bg-red-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mb-1">Tiempos Fuera (Timeouts)</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('timeoutsB', Math.max(0, (tactics.timeoutsB ?? 5) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-amber-600 w-6">{tactics.timeoutsB ?? 5}</span>
                  <button 
                    onClick={() => handleUpdateTactics('timeoutsB', Math.min(5, (tactics.timeoutsB ?? 5) + 1))}
                    className="p-1 rounded bg-amber-600 text-white hover:bg-amber-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Shot Clock (Reloj de Posesión) */}
            <div className="p-3 rounded-lg border border-slate-200 bg-white flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Reloj de Posesión</span>
                <span className="text-[10px] text-slate-500">Reseteo rápido según jugada</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleUpdateTactics('shotClock', 24)}
                  className="px-3 py-1.5 rounded bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold font-mono"
                >
                  24s
                </button>
                <button
                  onClick={() => handleUpdateTactics('shotClock', 14)}
                  className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold font-mono"
                >
                  14s
                </button>
              </div>
            </div>
          </div>
        );

      case 'voleibol':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamA.shortName}</div>
                <div className="text-[11px] text-slate-500 mb-1">Sets Ganados</div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  <button 
                    onClick={() => handleUpdateTactics('setsA', Math.max(0, (tactics.setsA || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-blue-700">{tactics.setsA || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('setsA', Math.min(3, (tactics.setsA || 0) + 1))}
                    className="p-1 rounded bg-blue-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  onClick={() => handleUpdateTactics('servingTeam', 'A')}
                  className={`w-full py-1 text-xs font-bold rounded border ${
                    tactics.servingTeam === 'A' 
                      ? 'bg-blue-600 text-white border-blue-600' 
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {tactics.servingTeam === 'A' ? '🏐 Al Saque' : 'Poner Saque'}
                </button>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamB.shortName}</div>
                <div className="text-[11px] text-slate-500 mb-1">Sets Ganados</div>
                <div className="flex items-center justify-center gap-2 mb-3">
                  <button 
                    onClick={() => handleUpdateTactics('setsB', Math.max(0, (tactics.setsB || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-red-700">{tactics.setsB || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('setsB', Math.min(3, (tactics.setsB || 0) + 1))}
                    className="p-1 rounded bg-red-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  onClick={() => handleUpdateTactics('servingTeam', 'B')}
                  className={`w-full py-1 text-xs font-bold rounded border ${
                    tactics.servingTeam === 'B' 
                      ? 'bg-red-600 text-white border-red-600' 
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {tactics.servingTeam === 'B' ? '🏐 Al Saque' : 'Poner Saque'}
                </button>
              </div>
            </div>
          </div>
        );

      case 'padel':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamA.shortName}</div>
                <div className="text-[11px] text-slate-500 mb-1">Games en Set</div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <button 
                    onClick={() => handleUpdateTactics('gamesA', Math.max(0, (tactics.gamesA || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-emerald-700">{tactics.gamesA || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('gamesA', (tactics.gamesA || 0) + 1)}
                    className="p-1 rounded bg-emerald-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mb-1">Puntos en Game</div>
                <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
                  {['0', '15', '30', '40', 'ADV', 'ORO'].map((pt) => (
                    <button
                      key={pt}
                      onClick={() => handleUpdateTactics('pointsA', pt)}
                      className={`py-1 rounded border ${
                        tactics.pointsA === pt 
                          ? 'bg-emerald-600 text-white border-emerald-600' 
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamB.shortName}</div>
                <div className="text-[11px] text-slate-500 mb-1">Games en Set</div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <button 
                    onClick={() => handleUpdateTactics('gamesB', Math.max(0, (tactics.gamesB || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-emerald-700">{tactics.gamesB || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('gamesB', (tactics.gamesB || 0) + 1)}
                    className="p-1 rounded bg-emerald-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mb-1">Puntos en Game</div>
                <div className="grid grid-cols-3 gap-1 text-[11px] font-bold">
                  {['0', '15', '30', '40', 'ADV', 'ORO'].map((pt) => (
                    <button
                      key={pt}
                      onClick={() => handleUpdateTactics('pointsB', pt)}
                      className={`py-1 rounded border ${
                        tactics.pointsB === pt 
                          ? 'bg-emerald-600 text-white border-emerald-600' 
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 'beisbol':
        return (
          <div className="space-y-4">
            {/* Inning & Conteo */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase font-bold mb-1">Bolas (B)</div>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4].map((b) => (
                    <button
                      key={b}
                      onClick={() => handleUpdateTactics('balls', b === tactics.balls ? b - 1 : b)}
                      className={`w-6 h-6 rounded-full font-mono text-xs font-bold border transition-colors ${
                        (tactics.balls || 0) >= b 
                          ? 'bg-emerald-500 text-white border-emerald-600' 
                          : 'bg-white text-slate-400 border-slate-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase font-bold mb-1">Strikes (S)</div>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <button
                      key={s}
                      onClick={() => handleUpdateTactics('strikes', s === tactics.strikes ? s - 1 : s)}
                      className={`w-6 h-6 rounded-full font-mono text-xs font-bold border transition-colors ${
                        (tactics.strikes || 0) >= s 
                          ? 'bg-amber-500 text-white border-amber-600' 
                          : 'bg-white text-slate-400 border-slate-200'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500 uppercase font-bold mb-1">Outs (O)</div>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3].map((o) => (
                    <button
                      key={o}
                      onClick={() => handleUpdateTactics('outs', o === tactics.outs ? o - 1 : o)}
                      className={`w-6 h-6 rounded-full font-mono text-xs font-bold border transition-colors ${
                        (tactics.outs || 0) >= o 
                          ? 'bg-red-500 text-white border-red-600' 
                          : 'bg-white text-slate-400 border-slate-200'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bases & Inning Half */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Mitad de Inning</span>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    onClick={() => handleUpdateTactics('inningHalf', 'top')}
                    className={`px-3 py-1 rounded text-xs font-bold border ${
                      tactics.inningHalf === 'top' 
                        ? 'bg-blue-600 text-white border-blue-600' 
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    ▲ Alta
                  </button>
                  <button
                    onClick={() => handleUpdateTactics('inningHalf', 'bottom')}
                    className={`px-3 py-1 rounded text-xs font-bold border ${
                      tactics.inningHalf === 'bottom' 
                        ? 'bg-blue-600 text-white border-blue-600' 
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    ▼ Baja
                  </button>
                </div>
              </div>

              {/* Bases Diamond Selector */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Bases:</span>
                {['base1', 'base2', 'base3'].map((b, idx) => (
                  <button
                    key={b}
                    onClick={() => handleUpdateTactics(b, !tactics[b])}
                    className={`w-7 h-7 rounded text-xs font-bold font-mono border transition-colors ${
                      tactics[b] 
                        ? 'bg-amber-500 text-white border-amber-600' 
                        : 'bg-white text-slate-400 border-slate-200'
                    }`}
                  >
                    {idx + 1}B
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'boxeo':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamA.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Caídas (Knockdowns)</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('knockdownsA', Math.max(0, (tactics.knockdownsA || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-blue-700">{tactics.knockdownsA || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('knockdownsA', (tactics.knockdownsA || 0) + 1)}
                    className="p-1 rounded bg-blue-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1">{match.teamB.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Caídas (Knockdowns)</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('knockdownsB', Math.max(0, (tactics.knockdownsB || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-xl font-bold text-red-700">{tactics.knockdownsB || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('knockdownsB', (tactics.knockdownsB || 0) + 1)}
                    className="p-1 rounded bg-red-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Campana & Descanso</span>
                <span className="text-[10px] text-slate-500">Estado del ring entre rounds</span>
              </div>
              <button
                onClick={() => handleUpdateTactics('isBreak', !tactics.isBreak)}
                className={`px-3 py-1.5 rounded text-xs font-bold border transition-colors ${
                  tactics.isBreak 
                    ? 'bg-amber-500 text-white border-amber-600' 
                    : 'bg-emerald-600 text-white border-emerald-600'
                }`}
              >
                {tactics.isBreak ? '⏱ En Descanso (1:00)' : '🔔 En Combate'}
              </button>
            </div>
          </div>
        );

      default: // Fútbol
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1 truncate">{match.teamA.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Faltas Cometidas</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('foulsA', Math.max(0, (tactics.foulsA || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-slate-900 w-6">{tactics.foulsA || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('foulsA', (tactics.foulsA || 0) + 1)}
                    className="p-1 rounded bg-blue-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-center">
                <div className="text-xs font-bold text-slate-700 mb-1 truncate">{match.teamB.name}</div>
                <div className="text-[11px] text-slate-500 mb-1">Faltas Cometidas</div>
                <div className="flex items-center justify-center gap-2">
                  <button 
                    onClick={() => handleUpdateTactics('foulsB', Math.max(0, (tactics.foulsB || 0) - 1))}
                    className="p-1 rounded bg-white border border-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-bold text-slate-900 w-6">{tactics.foulsB || 0}</span>
                  <button 
                    onClick={() => handleUpdateTactics('foulsB', (tactics.foulsB || 0) + 1)}
                    className="p-1 rounded bg-red-600 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tiempo Añadido / Extra */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Tiempo de Compensación (+Extra)</span>
                <span className="text-[10px] text-slate-500">Minutos adicionales agregados al final del tiempo</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3, 4, 5, 8].map((min) => (
                  <button
                    key={min}
                    onClick={() => handleUpdateTactics('extraTime', min)}
                    className={`px-2 py-1 rounded text-xs font-bold font-mono border ${
                      tactics.extraTime === min 
                        ? 'bg-blue-600 text-white border-blue-600' 
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    +{min}'
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <>
      <div className="w-full bg-slate-50/90 backdrop-blur-md border-b border-slate-200 text-slate-900 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          
          {/* Tournament & Stadium Info */}
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <span className="flex items-center gap-1.5 font-bold text-blue-700">
              <Trophy className="w-3.5 h-3.5" />
              <span className="tracking-wide uppercase font-heading">{match.tournament}</span>
            </span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="hidden md:inline text-slate-500 truncate max-w-xs">{match.location}</span>
          </div>

          {/* Center Broadcast Score Bug (Clickable to open precision control) */}
          <div 
            onClick={openAdminModal}
            className="flex items-center bg-white rounded-lg border border-slate-200/90 px-3 py-1.5 shadow-xs cursor-pointer hover:border-blue-400 hover:shadow-sm transition-all select-none"
            title="Toca para editar marcador, cronómetro y menú táctico"
          >
            {/* Team A */}
            <div className="flex items-center gap-2 pr-3 border-r border-slate-200">
              <span className="text-base" role="img" aria-label="Logo Team A">{match.teamA.logo || sportMeta.emoji}</span>
              <span className="font-heading font-bold text-sm tracking-wide text-slate-900 uppercase hidden sm:inline">
                {match.teamA.name}
              </span>
              <span className="font-heading font-bold text-sm tracking-wide text-slate-900 uppercase sm:hidden">
                {match.teamA.shortName}
              </span>
              <span className="font-mono tabular-nums font-extrabold text-xl px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                {match.teamA.score}
              </span>
            </div>

            {/* Match Clock & Status: Min:Sec */}
            <div className="px-3 flex flex-col items-center justify-center min-w-[75px]">
              <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums font-bold text-slate-800">
                <span className={`w-1.5 h-1.5 rounded-full ${match.isClockRunning !== false ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                <span>
                  {String(match.matchMinute).padStart(2, '0')}:{String(match.matchSecond || 0).padStart(2, '0')}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                {match.half}° {sportMeta.periodLabel} {match.isClockRunning === false ? '· PAUSA' : ''}
              </span>
            </div>

            {/* Team B */}
            <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
              <span className="font-mono tabular-nums font-extrabold text-xl px-2.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                {match.teamB.score}
              </span>
              <span className="font-heading font-bold text-sm tracking-wide text-slate-900 uppercase hidden sm:inline">
                {match.teamB.name}
              </span>
              <span className="font-heading font-bold text-sm tracking-wide text-slate-900 uppercase sm:hidden">
                {match.teamB.shortName}
              </span>
              <span className="text-base" role="img" aria-label="Logo Team B">{match.teamB.logo || '⚡'}</span>
            </div>
          </div>

          {/* Quick Score Action / Admin Trigger */}
          <div className="flex items-center gap-2">
            <button
              onClick={openAdminModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors"
              title="Modificar marcador, cronómetro y opciones tácticas"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Mesa de Control & Cronómetro</span>
            </button>

            {onDeleteEvent && (
              <button
                onClick={onDeleteEvent}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 shadow-2xs transition-colors"
                title="Eliminar este partido deportivo"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span className="hidden md:inline text-rose-600">Eliminar Evento</span>
              </button>
            )}
          </div>

        </div>
      </div>

      {/* Admin Scoreboard, Precision Clock & Tactical Menu Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full shadow-2xl text-slate-900 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                <div>
                  <h3 className="font-heading font-bold text-sm text-slate-900">Mesa de Control: {match.title}</h3>
                  <span className="text-[11px] text-slate-500 font-medium">Deporte: {sportMeta.name}</span>
                </div>
              </div>
              <button
                onClick={() => setShowAdminModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-white px-4 pt-2 gap-2 text-xs font-bold">
              <button
                onClick={() => setActiveTab('clock')}
                className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'clock'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Cronómetro & Reloj</span>
              </button>

              <button
                onClick={() => setActiveTab('tactics')}
                className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'tactics'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>Marcador & Menú Táctico</span>
              </button>

              <button
                onClick={() => setActiveTab('incidents')}
                className={`pb-2.5 px-3 border-b-2 flex items-center gap-1.5 transition-colors ${
                  activeTab === 'incidents'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>Incidencias Oficiales</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">

              {/* TAB 1: CRONÓMETRO DE PRECISIÓN (Minutos y Segundos) */}
              {activeTab === 'clock' && (
                <div className="space-y-4">
                  {/* Digital Clock Display & Direct Input */}
                  <div className="p-4 bg-slate-900 rounded-xl text-center text-white shadow-inner">
                    <div className="text-[11px] font-mono text-slate-400 uppercase tracking-widest mb-1">
                      Cronómetro Oficial ({isClockRunning ? 'En Marcha' : 'Pausado'})
                    </div>
                    
                    <div className="flex items-center justify-center gap-2 my-2 font-mono tabular-nums">
                      {/* Minutes input */}
                      <div className="flex flex-col items-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={minuteInput}
                          onChange={(e) => setMinuteInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
                          onBlur={() => setMinuteInput(String(editMinute))}
                          className="w-20 text-4xl font-extrabold text-center bg-slate-800 text-emerald-400 rounded-lg p-1 border border-slate-700 focus:outline-none focus:border-emerald-500"
                        />
                        <span className="text-[10px] text-slate-400 mt-1 uppercase font-sans">Minutos</span>
                      </div>

                      <span className="text-4xl font-bold text-slate-500 pb-4">:</span>

                      {/* Seconds input */}
                      <div className="flex flex-col items-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={secondInput}
                          onChange={(e) => setSecondInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
                          onBlur={() => setSecondInput(String(editSecond).padStart(2, '0'))}
                          className="w-20 text-4xl font-extrabold text-center bg-slate-800 text-emerald-400 rounded-lg p-1 border border-slate-700 focus:outline-none focus:border-emerald-500"
                        />
                        <span className="text-[10px] text-slate-400 mt-1 uppercase font-sans">Segundos</span>
                      </div>
                    </div>

                    {/* Play / Pause Toggle Button */}
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={toggleClockRunning}
                        className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm ${
                          isClockRunning
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold'
                        }`}
                      >
                        {isClockRunning ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pausar Cronómetro</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current" />
                            <span>Iniciar / Reanudar Reloj</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSecondInput('00');
                          persistScoreAndClock({ matchSecond: 0 });
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold"
                        title="Reiniciar segundos a :00"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Adjust Buttons */}
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="text-[11px] font-bold text-slate-600 uppercase block mb-2">Ajuste Rápido de Tiempo</span>
                    <div className="grid grid-cols-4 gap-2 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => handleAdjustTime(1, 0)}
                        className="py-1.5 rounded bg-white hover:bg-slate-200 text-slate-800 border border-slate-200"
                      >
                        +1 Min
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustTime(5, 0)}
                        className="py-1.5 rounded bg-white hover:bg-slate-200 text-slate-800 border border-slate-200"
                      >
                        +5 Min
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustTime(-1, 0)}
                        className="py-1.5 rounded bg-white hover:bg-slate-200 text-slate-800 border border-slate-200"
                      >
                        -1 Min
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustTime(0, 30)}
                        className="py-1.5 rounded bg-white hover:bg-slate-200 text-slate-800 border border-slate-200"
                      >
                        +30 Seg
                      </button>
                    </div>
                  </div>

                  {/* Period / Half Selector */}
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <label className="block text-[11px] text-slate-600 font-bold uppercase mb-1.5">
                      Periodo / Tiempo Oficial
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[1, 2, 3, 4].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setEditHalf(p);
                            persistScoreAndClock({ half: p });
                          }}
                          className={`py-2 rounded-lg font-bold border transition-colors ${
                            editHalf === p
                              ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {p}° {sportMeta.periodLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: MARCADOR & MENÚ TÁCTICO POR DEPORTE */}
              {activeTab === 'tactics' && (
                <div className="space-y-4">
                  {/* Score Direct Adjustment */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <div className="text-xs font-semibold text-slate-600 mb-1 truncate">{match.teamA.name}</div>
                      <div className="flex items-center justify-center gap-1 mb-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={scoreAInput}
                          onChange={(e) => setScoreAInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
                          onBlur={() => setScoreAInput(String(editScoreA))}
                          className="w-16 text-3xl font-extrabold font-mono text-blue-600 bg-white rounded border border-slate-200 text-center py-0.5 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleUpdateScore('A', -1)}
                          className="p-1.5 rounded bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold"
                          title={`Restar 1`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        {sportMeta.scoringIncrements.map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() => handleUpdateScore('A', inc)}
                            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
                            title={`Sumar +${inc}`}
                          >
                            +{inc}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <div className="text-xs font-semibold text-slate-600 mb-1 truncate">{match.teamB.name}</div>
                      <div className="flex items-center justify-center gap-1 mb-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={scoreBInput}
                          onChange={(e) => setScoreBInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
                          onBlur={() => setScoreBInput(String(editScoreB))}
                          className="w-16 text-3xl font-extrabold font-mono text-red-600 bg-white rounded border border-slate-200 text-center py-0.5 focus:border-red-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleUpdateScore('B', -1)}
                          className="p-1.5 rounded bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold"
                          title={`Restar 1`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        {sportMeta.scoringIncrements.map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() => handleUpdateScore('B', inc)}
                            className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-bold text-xs"
                            title={`Sumar +${inc}`}
                          >
                            +{inc}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sport Specific Tactical Section */}
                  <div className="pt-2">
                    <span className="text-[11px] font-bold text-slate-600 uppercase block mb-2">
                      Opciones y Menú Táctico: {sportMeta.name}
                    </span>
                    {renderSportTacticalMenu()}
                  </div>
                </div>
              )}

              {/* TAB 3: REGISTRO DE INCIDENCIAS OFICIALES */}
              {activeTab === 'incidents' && (
                <form onSubmit={handleAddEvent} className="space-y-4">
                  <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Registrar Incidencia Oficial ({editMinute}:{String(editSecond).padStart(2, '0')})
                  </div>

                  {/* Team Selector */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTeam('A')}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                        selectedTeam === 'A'
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold shadow-xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {match.teamA.shortName} · Local
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTeam('B')}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                        selectedTeam === 'B'
                          ? 'bg-red-50 border-red-500 text-red-700 font-bold shadow-xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {match.teamB.shortName} · Visitante
                    </button>
                  </div>

                  {/* Incident Type Grid Adapted to Sport */}
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    {getSportIncidents().map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setEventType(item.id as any)}
                        className={`py-2 px-1.5 rounded-lg border text-center transition-colors ${
                          eventType === item.id
                            ? 'bg-blue-50 border-blue-600 text-blue-800 font-bold'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-sm block mb-0.5">{item.icon}</span>
                        <div className="text-[10px] truncate">{item.label}</div>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    <input
                      type="text"
                      placeholder="Nombre y dorsal del jugador (Ej: M. Soto #10)"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Detalle opcional (Ej: Tiro libre, triple esquinado, falta técnica)"
                      value={eventDetail}
                      onChange={(e) => setEventDetail(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>Confirmar y Notificar a la Transmisión</span>
                  </button>
                </form>
              )}

            </div>

            {/* Sticky Modal Footer: Always-visible status feedback & primary Save action */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5 shrink-0">
              {saveStatus && (
                <div
                  className={`p-2 rounded-lg text-xs font-bold text-center flex items-center justify-center gap-1.5 border ${
                    saveStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {saveStatus.type === 'success' ? (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{saveStatus.text}</span>
                </div>
              )}

              {activeTab !== 'incidents' && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => persistScoreAndClock(undefined, { closeOnSuccess: true })}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 active:scale-[0.99] disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Guardar Marcador y Tiempo</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
