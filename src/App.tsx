import React, { useState, useEffect, useCallback } from 'react';
import { 
  Video, 
  Sparkles, 
  Clock, 
  Smartphone, 
  ChevronRight,
  Trophy,
  Plus
} from 'lucide-react';
import type { SportsMatch, LiveReaction, SportType } from './types/index.ts';
import { SPORTS_CATALOG } from './types/index.ts';
import { sportsWs } from './services/websocket.ts';
import { Navbar } from './components/Navbar.tsx';
import { Scoreboard } from './components/Scoreboard.tsx';
import { MultiCamPlayer } from './components/MultiCamPlayer.tsx';
import { CameramanStudio } from './components/CameramanStudio.tsx';
import { HighlightsGallery } from './components/HighlightsGallery.tsx';
import { LiveReactionsOverlay, LiveCameraVotingBar } from './components/LiveReactions.tsx';
import { ShareEventModal } from './components/ShareEventModal.tsx';
import { SportsSelectorBar, type EventSummary } from './components/SportsSelectorBar.tsx';
import { CreateMatchModal } from './components/CreateMatchModal.tsx';
import { DeleteEventModal } from './components/DeleteEventModal.tsx';
import { AddCameraModal } from './components/AddCameraModal.tsx';

// Helper to detect any obsolete demo fixture across all versions
export function isDemoMatch(match: any): boolean {
  if (!match) return true;
  const code = (match.code || '').toUpperCase();
  const id = (match.id || '').toLowerCase();
  const title = (match.title || '').toLowerCase();
  const teamAShort = (match.teamA?.shortName || '').toUpperCase();
  const teamBShort = (match.teamB?.shortName || '').toUpperCase();

  // Known demo codes
  if (['FUTBOL-2026', 'BASKET-2026', 'VOLEY-2026', 'PADEL-2026', 'BEISBOL-2026', 'BOXEO-2026', 'TORNEO-2026', 'DEMO-1', 'DEMO-2'].includes(code)) {
    return true;
  }

  // Known demo IDs
  if (id.startsWith('match-futbol-2026') || id.startsWith('match-basket-') || id.startsWith('match-voley-') || id.startsWith('match-padel-') || id.startsWith('match-beisbol-') || id.startsWith('match-boxeo-') || id.startsWith('demo-')) {
    return true;
  }

  // Known demo titles from initial seed
  if (
    title.includes('san pedro') ||
    title.includes('titanes vs guerreros') ||
    title.includes('panteras vs truenos') ||
    title.includes('gonzález/díaz') ||
    title.includes('martínez/ríos') ||
    title.includes('clásico metropolitano') ||
    title.includes('semifinal de voleibol') ||
    title.includes('torneo máster de pádel')
  ) {
    return true;
  }

  // Known demo team short names from initial demo seed
  if (
    (teamAShort === 'HAL' && teamBShort === 'ATJ') ||
    (teamAShort === 'TIT' && teamBShort === 'GUE') ||
    (teamAShort === 'PAN' && teamBShort === 'TRU') ||
    (teamAShort === 'G-D' && teamBShort === 'M-R') ||
    (teamAShort === 'DIA' && teamBShort === 'CAR')
  ) {
    return true;
  }

  return false;
}

// One-time startup purge of obsolete demo fixtures from client localStorage
try {
  const raw = localStorage.getItem('multicam_user_matches');
  if (raw) {
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      const cleaned = list.filter((m: any) => !isDemoMatch(m));
      localStorage.setItem('multicam_user_matches', JSON.stringify(cleaned));
    }
  }
  const activeCode = localStorage.getItem('multicam_active_event_code');
  if (activeCode && isDemoMatch({ code: activeCode })) {
    localStorage.removeItem('multicam_active_event_code');
  }
} catch (e) {
  console.warn('Could not clean localStorage demo fixtures:', e);
}

export default function App() {
  const [currentEventCode, setCurrentEventCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlEvent = params.get('event');
    if (urlEvent && !isDemoMatch({ code: urlEvent })) return urlEvent;
    const stored = localStorage.getItem('multicam_active_event_code');
    if (stored && !isDemoMatch({ code: stored })) return stored;
    return '';
  });
  const [match, setMatch] = useState<SportsMatch | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [activeCameraId, setActiveCameraId] = useState<string>('cam-main');
  const [viewMode, setViewMode] = useState<'director' | 'quad'>('director');
  const [isCameramanMode, setIsCameramanMode] = useState<boolean>(false);
  const [reactions, setReactions] = useState<LiveReaction[]>([]);
  const [realFrames, setRealFrames] = useState<Map<string, string>>(new Map());
  
  // Multi-Sport Events catalog state
  const [eventsList, setEventsList] = useState<EventSummary[]>([]);
  const [selectedSportFilter, setSelectedSportFilter] = useState<SportType | 'all'>('all');
  const [isCreateMatchOpen, setIsCreateMatchOpen] = useState(false);
  const [isAddCameraOpen, setIsAddCameraOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ code: string; title: string } | null>(null);

  // Modals & Panels
  const [isHighlightsOpen, setIsHighlightsOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [cameraNotification, setCameraNotification] = useState<string | null>(null);

  // Helper to persist match in browser localStorage (Double-Armor persistence)
  const saveMatchToStorage = useCallback((m: SportsMatch) => {
    if (!m || isDemoMatch(m)) return;
    try {
      const raw = localStorage.getItem('multicam_user_matches');
      const existing: SportsMatch[] = raw ? JSON.parse(raw) : [];
      const nonDemo = existing.filter(item => !isDemoMatch(item));
      const updated = [m, ...nonDemo.filter(item => item.code.toUpperCase() !== m.code.toUpperCase())];
      localStorage.setItem('multicam_user_matches', JSON.stringify(updated.slice(0, 30)));
    } catch (e) {
      console.warn('Could not save match to local storage:', e);
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/events');
      if (res.ok) {
        const data = await res.json();
        const serverEvents: EventSummary[] = Array.isArray(data.events) 
          ? data.events.filter((e: any) => !isDemoMatch(e))
          : [];

        // Check local storage for genuine user matches that server might have lost (e.g. cloud container restart)
        try {
          const rawLocal = localStorage.getItem('multicam_user_matches');
          const localMatches: SportsMatch[] = rawLocal ? JSON.parse(rawLocal) : [];
          
          const missingOnServer = localMatches.filter(lm => 
            !isDemoMatch(lm) &&
            !serverEvents.some(se => se.code.toUpperCase() === lm.code.toUpperCase())
          );

          if (missingOnServer.length > 0) {
            await fetch('/api/events/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ matches: missingOnServer })
            });

            const reRes = await fetch('/api/events');
            if (reRes.ok) {
              const reData = await reRes.json();
              if (Array.isArray(reData.events)) {
                const reEvents = reData.events.filter((e: any) => !isDemoMatch(e));
                setEventsList(reEvents);
                if (reEvents.length > 0) {
                  setCurrentEventCode(prev => {
                    const exists = reEvents.some((e: any) => e.code.toUpperCase() === prev.toUpperCase());
                    if (exists && prev && !isDemoMatch({ code: prev })) return prev;
                    const firstCode = reEvents[0].code;
                    localStorage.setItem('multicam_active_event_code', firstCode);
                    return firstCode;
                  });
                }
                return;
              }
            }
          }
        } catch (syncErr) {
          console.warn('Sync check error:', syncErr);
        }

        setEventsList(serverEvents);

        if (serverEvents.length > 0) {
          setCurrentEventCode(prev => {
            const exists = serverEvents.some((e: any) => e.code.toUpperCase() === prev.toUpperCase());
            if (exists && prev && !isDemoMatch({ code: prev })) return prev;
            const firstCode = serverEvents[0].code;
            localStorage.setItem('multicam_active_event_code', firstCode);
            return firstCode;
          });
        } else {
          setMatch(null);
          setCurrentEventCode('');
        }
      }
    } catch (err) {
      console.error('Error fetching events catalog:', err);
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  // Initial fast load of current event via HTTP to avoid cold-start lag
  useEffect(() => {
    if (!currentEventCode) {
      setIsInitialLoading(false);
      return;
    }
    fetch(`/api/events/${currentEventCode}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.match) {
          setMatch(data.match);
          saveMatchToStorage(data.match);
          if (data.match.cameras?.length > 0) {
            setActiveCameraId(data.match.cameras[0].id);
          }
        }
      })
      .catch(err => console.warn('Initial event load error:', err))
      .finally(() => setIsInitialLoading(false));
  }, [currentEventCode, saveMatchToStorage]);

  // Connect to WebSocket and register listeners once on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get('role');

    if (roleParam === 'cameraman' || roleParam === 'cam') {
      setIsCameramanMode(true);
    }

    // Connect to WebSocket server for current event
    sportsWs.connect(currentEventCode, roleParam === 'cameraman' ? 'cameraman' : 'spectator');
    fetchEvents();

    // Subscribe to WebSocket events
    const unsubInit = sportsWs.on('init_state', (data) => {
      if (data.match) {
        setMatch(data.match);
        if (data.match.cameras?.length > 0) {
          setActiveCameraId(prev => {
            // Keep active camera if it exists in the new match
            const exists = data.match.cameras.some((c: any) => c.id === prev);
            return exists ? prev : data.match.cameras[0].id;
          });
        }
      }
    });

    const unsubCameras = sportsWs.on('cameras_updated', (data) => {
      setMatch(prev => {
        if (!prev) return prev;
        const newCams = data.cameras;
        if (newCams.length > prev.cameras.length) {
          const added = newCams[newCams.length - 1];
          setCameraNotification(`¡Nueva cámara vinculada: ${added.angleLabel} (${added.cameraman})!`);
          setTimeout(() => setCameraNotification(null), 5000);
        }
        return { ...prev, cameras: newCams };
      });
    });

    const unsubVoted = sportsWs.on('camera_voted', (data) => {
      setMatch(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          cameras: prev.cameras.map(c => 
            c.id === data.cameraId 
              ? { ...c, votesUp: data.votesUp, votesDown: data.votesDown } 
              : c
          )
        };
      });
    });

    const unsubFrame = sportsWs.on('camera_frame_relay', (data) => {
      setRealFrames(prev => {
        const next = new Map(prev);
        next.set(data.cameraId, data.frameData);
        return next;
      });
    });

    const unsubScore = sportsWs.on('score_updated', (data) => {
      const targetCode = (data.matchCode || currentEventCode || '').toUpperCase();
      setMatch(prev => {
        if (!prev) return prev;
        if (targetCode && prev.code.toUpperCase() !== targetCode) return prev;
        const updated = {
          ...prev,
          teamA: data.teamA,
          teamB: data.teamB,
          matchMinute: typeof data.matchMinute === 'number' ? data.matchMinute : prev.matchMinute,
          matchSecond: typeof data.matchSecond === 'number' ? data.matchSecond : (prev.matchSecond || 0),
          half: typeof data.half === 'number' ? data.half : prev.half,
          isClockRunning: typeof data.isClockRunning === 'boolean' ? data.isClockRunning : prev.isClockRunning,
          sportDetails: data.sportDetails ? { ...(prev.sportDetails || {}), ...data.sportDetails } : prev.sportDetails,
          events: data.events || prev.events
        };
        saveMatchToStorage(updated);
        return updated;
      });

      // Update score in selector cards list in real time
      setEventsList(prev => prev.map(e => 
        e.code.toUpperCase() === targetCode
          ? { 
              ...e, 
              teamA: data.teamA, 
              teamB: data.teamB, 
              matchMinute: typeof data.matchMinute === 'number' ? data.matchMinute : e.matchMinute,
              matchSecond: typeof data.matchSecond === 'number' ? data.matchSecond : (e.matchSecond || 0),
              isClockRunning: typeof data.isClockRunning === 'boolean' ? data.isClockRunning : e.isClockRunning,
              half: typeof data.half === 'number' ? data.half : e.half 
            }
          : e
      ));
    });

    const unsubClip = sportsWs.on('new_highlight', (data) => {
      const targetCode = (data.matchCode || currentEventCode || '').toUpperCase();
      setMatch(prev => {
        if (!prev) return prev;
        if (targetCode && prev.code.toUpperCase() !== targetCode) return prev;
        const exists = prev.highlights.some(h => h.id === data.clip.id);
        const updatedHighlights = exists ? prev.highlights : [data.clip, ...prev.highlights];
        const updated = {
          ...prev,
          highlights: updatedHighlights
        };
        saveMatchToStorage(updated);
        return updated;
      });
    });

    const unsubReaction = sportsWs.on('reaction_broadcast', (data) => {
      setReactions(prev => [...prev, data.reaction]);
      setTimeout(() => {
        setReactions(prev => prev.filter(r => r.id !== data.reaction.id));
      }, 3000);
    });

    const unsubAudience = sportsWs.on('audience_update', (data) => {
      setMatch(prev => prev ? { ...prev, spectatorCount: data.spectatorCount } : prev);
      fetchEvents();
    });

    const unsubTick = sportsWs.on('match_time_tick', (data) => {
      const targetCode = data.matchCode ? data.matchCode.toUpperCase() : '';
      setMatch(prev => {
        if (!prev) return prev;
        if (targetCode && prev.code.toUpperCase() !== targetCode) return prev;
        const updated = { 
          ...prev, 
          matchMinute: data.matchMinute,
          matchSecond: typeof data.matchSecond === 'number' ? data.matchSecond : (prev.matchSecond || 0),
          isClockRunning: typeof data.isClockRunning === 'boolean' ? data.isClockRunning : prev.isClockRunning
        };
        saveMatchToStorage(updated);
        return updated;
      });
      if (targetCode) {
        setEventsList(prev => prev.map(e =>
          e.code.toUpperCase() === targetCode
            ? {
                ...e,
                matchMinute: data.matchMinute,
                matchSecond: typeof data.matchSecond === 'number' ? data.matchSecond : (e.matchSecond || 0),
                isClockRunning: typeof data.isClockRunning === 'boolean' ? data.isClockRunning : e.isClockRunning
              }
            : e
        ));
      }
    });

    const unsubLike = sportsWs.on('clip_liked', (data) => {
      setMatch(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          highlights: prev.highlights.map(h => h.id === data.clipId ? { ...h, likes: data.likes } : h)
        };
      });
    });

    const unsubHighlights = sportsWs.on('highlights_updated', (data) => {
      setMatch(prev => prev ? { ...prev, highlights: data.highlights } : prev);
    });

    const unsubCreated = sportsWs.on('event_created', (data) => {
      if (data.event) {
        setEventsList(prev => {
          const exists = prev.some(e => e.code === data.event.code);
          return exists ? prev : [data.event, ...prev];
        });
      }
    });

    const unsubActiveCam = sportsWs.on('active_camera_changed', (data) => {
      if (data.cameraId) {
        setActiveCameraId(data.cameraId);
      }
    });

    const unsubDeleted = sportsWs.on('event_deleted', (data) => {
      setCameraNotification(`El evento deportivo ${data.deletedCode} fue eliminado.`);
      setTimeout(() => setCameraNotification(null), 5000);
      fetchEvents();
      if (data.deletedCode.toUpperCase() === currentEventCode.toUpperCase()) {
        setEventsList(prev => {
          const remaining = prev.filter(e => e.code.toUpperCase() !== data.deletedCode.toUpperCase());
          if (remaining.length > 0) {
            handleSelectEvent(remaining[0].code);
          } else {
            setMatch(null);
            setCurrentEventCode('');
            localStorage.removeItem('multicam_active_event_code');
          }
          return remaining;
        });
      }
    });

    return () => {
      unsubInit();
      unsubCameras();
      unsubVoted();
      unsubFrame();
      unsubScore();
      unsubClip();
      unsubReaction();
      unsubAudience();
      unsubTick();
      unsubLike();
      unsubHighlights();
      unsubCreated();
      unsubActiveCam();
      unsubDeleted();
      sportsWs.disconnect();
    };
  }, []);

  // Synchronize WebSocket room whenever currentEventCode changes
  useEffect(() => {
    if (!currentEventCode) return;
    const roleParam = new URLSearchParams(window.location.search).get('role');
    sportsWs.connect(currentEventCode, roleParam === 'cameraman' || roleParam === 'cam' ? 'cameraman' : 'spectator');
  }, [currentEventCode]);

  const handleSelectEvent = (eventCode: string) => {
    const code = eventCode.toUpperCase();

    localStorage.setItem('multicam_active_event_code', code);
    setCurrentEventCode(code);
    setRealFrames(new Map());

    // Update URL query parameter smoothly
    const url = new URL(window.location.href);
    url.searchParams.set('event', code);
    window.history.pushState({}, '', url.toString());

    // Instant optimistic update from events list (0 ms visual delay!)
    const existingSummary = eventsList.find(e => e.code.toUpperCase() === code);
    if (existingSummary && match) {
      setMatch(prev => prev ? {
        ...prev,
        code: existingSummary.code,
        title: existingSummary.title,
        sport: existingSummary.sport,
        tournament: existingSummary.tournament,
        location: existingSummary.location,
        teamA: existingSummary.teamA,
        teamB: existingSummary.teamB,
        half: existingSummary.half,
        matchMinute: existingSummary.matchMinute,
        matchSecond: existingSummary.matchSecond || 0,
        isClockRunning: existingSummary.isClockRunning !== false,
        spectatorCount: existingSummary.spectatorCount
      } : prev);
    }

    // Fast parallel HTTP load for instant complete match data
    fetch(`/api/events/${code}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.match) {
          setMatch(data.match);
          saveMatchToStorage(data.match);
          if (data.match.cameras?.length > 0) {
            setActiveCameraId(data.match.cameras[0].id);
          }
        }
      })
      .catch(err => console.warn('Fast event HTTP fetch error:', err));

    // Switch room on existing open WebSocket without closing the connection!
    sportsWs.connect(code, isCameramanMode ? 'cameraman' : 'spectator');
  };

  const handleConfirmDeleteEvent = async (code: string) => {
    const res = await fetch(`/api/events/${code}`, {
      method: 'DELETE'
    });

    if (!res.ok) {
      throw new Error('No se pudo eliminar el evento deportivo.');
    }

    // Refresh events catalog
    const eventsRes = await fetch('/api/events');
    let remainingEvents: EventSummary[] = [];
    if (eventsRes.ok) {
      const data = await eventsRes.json();
      remainingEvents = data.events || [];
      setEventsList(remainingEvents);
    }

    setCameraNotification(`Evento ${code} eliminado con éxito.`);
    setTimeout(() => setCameraNotification(null), 5000);

    // Also remove from local storage
    try {
      const rawLocal = localStorage.getItem('multicam_user_matches');
      if (rawLocal) {
        const localMatches: SportsMatch[] = JSON.parse(rawLocal);
        const filtered = localMatches.filter(m => m.code.toUpperCase() !== code.toUpperCase());
        localStorage.setItem('multicam_user_matches', JSON.stringify(filtered));
      }
    } catch (e) {
      console.warn('Error updating local storage after deletion:', e);
    }

    // If current event was deleted, select next available event
    if (code.toUpperCase() === currentEventCode.toUpperCase()) {
      const nextMatch = remainingEvents.find(e => e.code.toUpperCase() !== code.toUpperCase());
      if (nextMatch) {
        handleSelectEvent(nextMatch.code);
      } else {
        setMatch(null);
        setCurrentEventCode('');
        localStorage.removeItem('multicam_active_event_code');
      }
    }
  };

  const handleVoteCamera = (cameraId: string, voteType: 'up' | 'down') => {
    sportsWs.voteCamera(cameraId, voteType);
    sportsWs.sendReaction(
      voteType === 'up' ? '👍' : '👎',
      voteType === 'up' ? '¡Buen ángulo!' : 'Cambiar ángulo'
    );
  };

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-600 animate-pulse flex items-center justify-center font-black text-white text-xl shadow-md">
            ▶
          </div>
          <span className="font-heading font-extrabold text-lg tracking-wide uppercase text-slate-900">
            Conectando con la Sala Multicámara...
          </span>
          <span className="text-xs text-slate-500 font-mono">Sincronizando feeds y eventos deportivos</span>
        </div>
      </div>
    );
  }

  // If user entered Cameraman Mode, render the dedicated mobile viewfinder (requires active match)
  if (isCameramanMode && match) {
    return (
      <CameramanStudio
        match={match}
        onExit={() => setIsCameramanMode(false)}
        activeCameraId={activeCameraId}
      />
    );
  }

  const activeCamera = match
    ? (match.cameras.find(c => c.id === activeCameraId) || match.cameras[0])
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col relative selection:bg-blue-600 selection:text-white">
      
      {/* Top Bar (Zone 1: Brand, Zone 2: Nav, Zone 3: Action) */}
      <Navbar
        match={match}
        activeView={viewMode}
        onChangeView={setViewMode}
        onOpenHighlights={() => setIsHighlightsOpen(true)}
        onOpenShare={() => setIsShareOpen(true)}
        onSwitchToCameraman={() => setIsCameramanMode(true)}
        isCameramanMode={isCameramanMode}
        onOpenAddCamera={() => setIsAddCameraOpen(true)}
      />

      {/* Sport Category Filter Bar & Live Matches Selector Strip */}
      <SportsSelectorBar
        currentMatchCode={currentEventCode}
        events={eventsList}
        selectedSportFilter={selectedSportFilter}
        onSelectSportFilter={setSelectedSportFilter}
        onSelectEvent={handleSelectEvent}
        onOpenCreateMatch={() => setIsCreateMatchOpen(true)}
        onDeleteEvent={(code, title) => setDeleteTarget({ code, title })}
      />

      {/* Broadcast Score Bug / Referee Scoreboard */}
      {match ? (
        <>
          <Scoreboard
            match={match}
            onDeleteEvent={() => setDeleteTarget({ code: match.code, title: match.title })}
            onScoreUpdated={(updatedMatch) => {
              setMatch(updatedMatch);
              saveMatchToStorage(updatedMatch);
              setEventsList(prev => prev.map(e => e.code.toUpperCase() === updatedMatch.code.toUpperCase() ? { ...e, teamA: updatedMatch.teamA, teamB: updatedMatch.teamB, matchMinute: updatedMatch.matchMinute, matchSecond: updatedMatch.matchSecond || 0, isClockRunning: updatedMatch.isClockRunning !== false, half: updatedMatch.half } : e));
            }}
          />

      {/* Main Stadium Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-5">
        
        {/* Floating New Camera Alert Toast */}
        {cameraNotification && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-300 text-blue-900 text-xs font-semibold flex items-center justify-between shadow-md animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-ping" />
              <span>{cameraNotification}</span>
            </div>
            <button
              onClick={() => setCameraNotification(null)}
              className="text-blue-700 hover:text-blue-900 text-xs underline font-bold"
            >
              Entendido
            </button>
          </div>
        )}

        {/* Floating Reactions Overlay over Video */}
        <div className="relative w-full">
          <LiveReactionsOverlay reactions={reactions} />
          
          {/* Multi-Camera HD Player & Angle Switcher */}
          <MultiCamPlayer
            match={match}
            activeCameraId={activeCameraId}
            onSelectCamera={(id) => {
              setActiveCameraId(id);
              sportsWs.selectActiveCamera(id);
            }}
            viewMode={viewMode}
            onToggleViewMode={setViewMode}
            realFrames={realFrames}
            onOpenReplay={() => setIsHighlightsOpen(true)}
            onOpenShare={() => setIsShareOpen(true)}
            onVoteCamera={handleVoteCamera}
            onOpenAddCamera={() => setIsAddCameraOpen(true)}
          />
        </div>

        {/* Camera Quality Voting Bar (Thumbs Up / Down) */}
        <LiveCameraVotingBar
          activeCamera={activeCamera}
          onVote={(voteType) => handleVoteCamera(activeCameraId, voteType)}
        />

        {/* Stadium Info & Match Incidents */}
        <div className="flex flex-col gap-4">
          
          {/* Live Match Incidents Timeline */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col gap-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 font-heading font-bold text-sm text-slate-900">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Incidencias Oficiales del Partido</span>
              </div>
              <span className="text-xs text-slate-500 font-mono font-semibold">
                {match.events.length} registradas
              </span>
            </div>

            <div className="space-y-2.5">
              {match.events.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-extrabold text-blue-700 w-8">
                      {evt.minute}'
                    </span>
                    <span className="text-base">
                      {evt.type === 'goal'
                        ? (match.sport === 'basquetbol' ? '🏀' : match.sport === 'voleibol' ? '🏐' : match.sport === 'padel' ? '🎾' : match.sport === 'beisbol' ? '🏃' : match.sport === 'boxeo' ? '🥊' : '⚽')
                        : evt.type === 'yellow_card'
                        ? (match.sport === 'basquetbol' ? '🎯' : match.sport === 'voleibol' ? '🛡️' : match.sport === 'padel' ? '💥' : match.sport === 'beisbol' ? '⚾' : match.sport === 'boxeo' ? '💥' : '🟨')
                        : evt.type === 'red_card'
                        ? (match.sport === 'basquetbol' ? '1️⃣' : match.sport === 'voleibol' ? '⚡' : match.sport === 'padel' ? '🎯' : match.sport === 'beisbol' ? '💨' : match.sport === 'boxeo' ? '⏱️' : '🟥')
                        : '⚠️'}
                    </span>
                    <div>
                      <span className="font-bold text-slate-900 mr-1.5">{evt.player}</span>
                      <span className="text-slate-600">({evt.team === 'A' ? match.teamA.name : match.teamB.name})</span>
                      {evt.detail && <span className="text-slate-400 ml-1.5">· {evt.detail}</span>}
                    </div>
                  </div>

                  <button
                    onClick={() => setIsHighlightsOpen(true)}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700 border border-slate-200 transition-colors shrink-0 flex items-center gap-1 shadow-2xs"
                  >
                    <span>Ver Repetición</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              ))}

              {match.events.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-400">
                  Sin incidencias registradas aún en el partido.
                </div>
              )}
            </div>
          </div>

          {/* Participatory MultiCam Guide Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50/80 via-white to-slate-50 border border-blue-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/20 shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-heading font-bold text-sm text-slate-900">
                  ¿Estás presente en la cancha o gradería?
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Vincula la cámara de tu teléfono móvil escaneando el código QR para transmitir en directo y capturar repeticiones de las mejores jugadas.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                onClick={() => setIsShareOpen(true)}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider whitespace-nowrap shadow-sm transition-colors"
              >
                Escanear Código QR
              </button>
              <button
                onClick={() => setIsCameramanMode(true)}
                className="px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap border border-slate-200 shadow-2xs transition-colors"
              >
                Abrir Cámara Local
              </button>
            </div>
          </div>

        </div>

      </main>

      {/* Floating Action Bar on Mobile: Replays & Quick Vote */}
      <div className="lg:hidden sticky bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 p-2.5 px-4 flex items-center justify-between gap-2 z-30 shadow-lg">
        <button
          onClick={() => setIsHighlightsOpen(true)}
          className="flex-1 py-2 px-3 rounded-lg bg-slate-100 text-xs font-semibold text-amber-700 flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>Repeticiones ({match.highlights.length})</span>
        </button>

        <button
          onClick={() => handleVoteCamera(activeCameraId, 'up')}
          className="flex-1 py-2 px-3 rounded-lg bg-emerald-50 text-xs font-bold text-emerald-800 border border-emerald-300 flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
        >
          <span>👍</span>
          <span>Votar Ángulo</span>
        </button>

        <button
          onClick={() => setIsCameramanMode(true)}
          className="py-2 px-3.5 rounded-lg bg-blue-600 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Video className="w-4 h-4" />
          <span>Grabar</span>
        </button>
      </div>

          {/* Instant Replay & Highlights Gallery Modal */}
          {isHighlightsOpen && (
            <HighlightsGallery
              match={match}
              isOpen={isHighlightsOpen}
              onClose={() => setIsHighlightsOpen(false)}
            />
          )}

          {/* Share & Invite Modal with QR Code */}
          {isShareOpen && (
            <ShareEventModal
              match={match}
              isOpen={isShareOpen}
              onClose={() => setIsShareOpen(false)}
              onJoinAsCameraman={() => setIsCameramanMode(true)}
            />
          )}
        </>
      ) : (
        <main className="flex-1 max-w-2xl w-full mx-auto p-6 my-10 flex items-center justify-center">
          <div className="w-full p-8 sm:p-12 bg-white border border-slate-200 rounded-3xl text-center shadow-lg flex flex-col items-center gap-4 animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200 shadow-sm">
              <Trophy className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-xl text-slate-900">
                ¡Bienvenido a MultiCam Sports!
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-md">
                No hay partidos activos en este momento. Crea un nuevo evento deportivo o vincula tu transmisión de YouTube / Facebook Live para comenzar.
              </p>
            </div>
            <button
              onClick={() => setIsCreateMatchOpen(true)}
              className="mt-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Evento Deportivo</span>
            </button>
          </div>
        </main>
      )}

      {/* Create New Sports Event Modal */}
      <CreateMatchModal
        isOpen={isCreateMatchOpen}
        onClose={() => setIsCreateMatchOpen(false)}
        onMatchCreated={(createdMatch: any) => {
          if (createdMatch && typeof createdMatch === 'object' && createdMatch.code) {
            const newMatch: SportsMatch = createdMatch;
            setEventsList(prev => {
              const summary: EventSummary = {
                id: newMatch.id,
                code: newMatch.code,
                title: newMatch.title,
                sport: newMatch.sport,
                tournament: newMatch.tournament,
                location: newMatch.location,
                status: newMatch.status,
                teamA: newMatch.teamA,
                teamB: newMatch.teamB,
                half: newMatch.half,
                matchMinute: newMatch.matchMinute,
                camerasCount: newMatch.cameras?.length || 4,
                spectatorCount: newMatch.spectatorCount || 1
              };
              return [summary, ...prev.filter(e => e.code !== newMatch.code)];
            });
            setMatch(newMatch);
            saveMatchToStorage(newMatch);
            if (newMatch.cameras && newMatch.cameras.length > 0) {
              setActiveCameraId(newMatch.cameras[0].id);
            }
            handleSelectEvent(newMatch.code);
            setCameraNotification(`¡Evento ${newMatch.code} creado y transmitiendo en vivo!`);
            setTimeout(() => setCameraNotification(null), 5000);
          } else if (typeof createdMatch === 'string') {
            handleSelectEvent(createdMatch);
          }
          fetchEvents();
        }}
      />

      {/* Delete Event Confirmation Modal */}
      {deleteTarget && (
        <DeleteEventModal
          isOpen={!!deleteTarget}
          eventCode={deleteTarget.code}
          eventTitle={deleteTarget.title}
          onClose={() => setDeleteTarget(null)}
          onConfirmDelete={handleConfirmDeleteEvent}
        />
      )}

      {/* Add Camera / YouTube Stream Modal */}
      <AddCameraModal
        isOpen={isAddCameraOpen}
        onClose={() => setIsAddCameraOpen(false)}
        eventCode={currentEventCode}
        onCameraAdded={() => {
          fetchEvents();
          setCameraNotification('¡Nuevo ángulo / transmisión vinculado con éxito!');
          setTimeout(() => setCameraNotification(null), 5000);
        }}
      />

    </div>
  );
}
