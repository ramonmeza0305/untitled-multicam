import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type { SportsMatch, CameraFeed, HighlightClip, LiveReaction, MatchEvent, SportType } from './src/types/index.ts';
import { extractYouTubeId, isFacebookUrl, SPORTS_CATALOG } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// In-memory persistent state for matches
const matches: Map<string, SportsMatch> = new Map();

// Helper to build standard cameras for a match
function buildDefaultCameras(sport: SportType, customName = 'Oficial', uniqueSuffix = ''): CameraFeed[] {
  const sfx = uniqueSuffix ? `-${uniqueSuffix}` : '';
  let labels = {
    c1: 'Grada Central (Plano General)',
    c2: 'Portería Norte',
    c3: 'Banda & Zona Técnica',
    c4: 'Tribuna Alta / Elevada'
  };

  if (sport === 'basquetbol') {
    labels = {
      c1: 'Cancha Central (Transmisión)',
      c2: 'Detrás del Tablero / Aro Norte',
      c3: 'Banquillo & Zona Técnica',
      c4: 'Vista Táctica Elevada'
    };
  } else if (sport === 'voleibol' || sport === 'padel') {
    labels = {
      c1: 'Línea de Red Central',
      c2: 'Fondo de Pista Norte',
      c3: 'Fondo de Pista Sur',
      c4: 'Vista Panorámica Elevada'
    };
  } else if (sport === 'beisbol') {
    labels = {
      c1: 'Detrás de Home Plate',
      c2: 'Primera y Segunda Base',
      c3: 'Dugout & Zona de Lanzador',
      c4: 'Jardín Central (Outfield)'
    };
  } else if (sport === 'boxeo') {
    labels = {
      c1: 'Ring Central (Plano de Pelea)',
      c2: 'Esquina Roja (Primer Plano)',
      c3: 'Esquina Azul (Primer Plano)',
      c4: 'Cámara Cenital Elevada'
    };
  }

  return [
    {
      id: `cam-1-${sport}${sfx}`,
      name: `Cámara 1 · ${labels.c1}`,
      angle: 'main',
      angleLabel: labels.c1,
      cameraman: `Mateo M. (${customName})`,
      isLive: true,
      isRealDevice: false,
      fps: 60,
      resolution: '1080p · 60 FPS',
      joinedAt: Date.now() - 3600000,
      votesUp: 54,
      votesDown: 2
    },
    {
      id: `cam-2-${sport}${sfx}`,
      name: `Cámara 2 · ${labels.c2}`,
      angle: 'goal_north',
      angleLabel: labels.c2,
      cameraman: 'Sofía V. (Móvil Campo)',
      isLive: true,
      isRealDevice: false,
      fps: 60,
      resolution: '1080p · 60 FPS',
      joinedAt: Date.now() - 3000000,
      votesUp: 41,
      votesDown: 3
    },
    {
      id: `cam-3-${sport}${sfx}`,
      name: `Cámara 3 · ${labels.c3}`,
      angle: 'sideline',
      angleLabel: labels.c3,
      cameraman: 'Carlos R. (Cámara Banda)',
      isLive: true,
      isRealDevice: false,
      fps: 60,
      resolution: '720p · 60 FPS',
      joinedAt: Date.now() - 2400000,
      votesUp: 28,
      votesDown: 5
    },
    {
      id: `cam-4-${sport}${sfx}`,
      name: `Cámara 4 · ${labels.c4}`,
      angle: 'aerial',
      angleLabel: labels.c4,
      cameraman: 'Lucas P. (Dron / Torrecilla)',
      isLive: true,
      isRealDevice: false,
      fps: 60,
      resolution: '1080p · 60 FPS',
      joinedAt: Date.now() - 1800000,
      votesUp: 36,
      votesDown: 1
    }
  ];
}

// Demo fixtures removed: the application now exclusively operates with user-created events.


// Persistent storage on local disk (auto-save data from users)
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'events_store.json');
const CLIPS_DIR = path.resolve(DATA_DIR, 'clips');

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(CLIPS_DIR)) {
  fs.mkdirSync(CLIPS_DIR, { recursive: true });
}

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

function saveEventsToDisk() {
  try {
    const mapByCode = new Map<string, SportsMatch>();
    matches.forEach((m) => {
      if (m && m.code && !isDemoMatch(m)) {
        mapByCode.set(m.code.toUpperCase(), m);
      }
    });
    const uniqueMatches = Array.from(mapByCode.values());
    fs.writeFileSync(STORE_FILE, JSON.stringify(uniqueMatches, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving events store to disk:', err);
  }
}

function loadEventsFromDisk(): boolean {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const dataRaw = fs.readFileSync(STORE_FILE, 'utf-8');
      const loaded: SportsMatch[] = JSON.parse(dataRaw);
      if (Array.isArray(loaded)) {
        matches.clear();
        // Load exclusively user-created events (permanently reject obsolete demo fixtures)
        const userMatches = loaded.filter(m => !isDemoMatch(m));
        userMatches.forEach((m) => {
          matches.set(m.code.toUpperCase(), m);
        });
        return true;
      }
    }
  } catch (err) {
    console.error('Error loading events store from disk:', err);
  }
  return false;
}

// Initial boot: load user events from disk without polluting with demo fixtures
loadEventsFromDisk();

// Serve physical video clips statically
app.use('/api/clips', express.static(CLIPS_DIR));

// Endpoint to upload physical 10-second highlight video clips (24h retention)
app.post('/api/clips/upload', (req, res) => {
  try {
    const { videoBase64, filename } = req.body || {};
    if (!videoBase64 || typeof videoBase64 !== 'string') {
      return res.status(400).json({ error: 'No se recibió video válido' });
    }

    // Strip data URL scheme if present
    const base64Data = videoBase64.replace(/^data:video\/[a-zA-Z0-9.-]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    const cleanFilename = filename || `clip-${Date.now()}-${Math.random().toString(36).substring(2, 6)}.webm`;
    const targetPath = path.resolve(CLIPS_DIR, cleanFilename);

    fs.writeFileSync(targetPath, buffer);

    const videoUrl = `/api/clips/${cleanFilename}`;
    res.json({ success: true, videoUrl, filename: cleanFilename });
  } catch (err: any) {
    console.error('Error saving clip to disk:', err);
    res.status(500).json({ error: 'Error al almacenar el video en el servidor' });
  }
});

// Track connected socket clients
interface ClientSession {
  ws: WebSocket;
  matchCode: string;
  role: 'spectator' | 'cameraman' | 'director';
  cameraId?: string;
  userName?: string;
}

const clients = new Map<WebSocket, ClientSession>();

function broadcastToRoom(matchCode: string, payload: object, excludeWs?: WebSocket) {
  const json = JSON.stringify(payload);
  const targetCode = (matchCode || '').toUpperCase();
  clients.forEach((session, socket) => {
    const sessionCode = (session.matchCode || '').toUpperCase();
    if (sessionCode === targetCode && socket !== excludeWs && socket.readyState === WebSocket.OPEN) {
      socket.send(json);
    }
  });
}

// Tick clock (advances seconds and minutes when isClockRunning !== false)
setInterval(() => {
  let minuteTurned = false;
  matches.forEach((match) => {
    if (match.status === 'live' && match.isClockRunning !== false && match.matchMinute < 150) {
      const currentSec = (match.matchSecond || 0) + 1;
      if (currentSec >= 60) {
        match.matchMinute += 1;
        match.matchSecond = 0;
        minuteTurned = true;
      } else {
        match.matchSecond = currentSec;
      }

      // Broadcast every 5 seconds or when a minute turns
      if (match.matchSecond % 5 === 0 || match.matchSecond === 0) {
        broadcastToRoom(match.code, {
          type: 'match_time_tick',
          matchCode: match.code,
          matchMinute: match.matchMinute,
          matchSecond: match.matchSecond,
          isClockRunning: true
        });
      }
    }
  });
  if (minuteTurned) {
    saveEventsToDisk();
  }
}, 1000);

// 24-Hour Short Videos Expiration Cleaner (cleans memory & physical disk files)
setInterval(() => {
  const now = Date.now();
  let anyPurged = false;
  matches.forEach((match) => {
    const expiredClips = match.highlights.filter((clip) => {
      const expirationTime = clip.expiresAt || (clip.createdAt + 24 * 60 * 60 * 1000);
      return now >= expirationTime;
    });

    if (expiredClips.length > 0) {
      // Physically delete expired clip files from CLIPS_DIR
      expiredClips.forEach((clip) => {
        if (clip.videoUrl && clip.videoUrl.startsWith('/api/clips/')) {
          const filename = path.basename(clip.videoUrl);
          const filePath = path.resolve(CLIPS_DIR, filename);
          if (fs.existsSync(filePath)) {
            try {
              fs.unlinkSync(filePath);
            } catch (e) {
              console.warn('Could not delete expired video file:', e);
            }
          }
        }
      });

      match.highlights = match.highlights.filter((clip) => {
        const expirationTime = clip.expiresAt || (clip.createdAt + 24 * 60 * 60 * 1000);
        return now < expirationTime;
      });

      anyPurged = true;
      broadcastToRoom(match.code, {
        type: 'highlights_updated',
        highlights: match.highlights
      });
    }
  });

  if (anyPurged) {
    saveEventsToDisk();
  }
}, 60000);

wss.on('connection', (ws) => {
  ws.on('message', (messageRaw) => {
    try {
      const data = JSON.parse(messageRaw.toString());
      const { type, matchCode } = data;
      const normalizedCode = (matchCode && typeof matchCode === 'string') ? matchCode.toUpperCase() : '';

      let match = matches.get(normalizedCode);
      if (!match && matches.size > 0) {
        match = Array.from(matches.values())[0];
      }

      if (!match) {
        // No matches currently registered
        return;
      }

      switch (type) {
        case 'join': {
          const role = data.role || 'spectator';
          const userName = data.userName || 'Aficionado';
          const cleanCode = (matchCode && typeof matchCode === 'string') ? matchCode.toUpperCase() : match.code;
          clients.set(ws, { ws, matchCode: cleanCode, role, userName });

          match.spectatorCount = Array.from(clients.values()).filter(c => (c.matchCode || '').toUpperCase() === match.code.toUpperCase()).length;

          ws.send(JSON.stringify({
            type: 'init_state',
            match
          }));

          broadcastToRoom(match.code, {
            type: 'audience_update',
            matchCode: match.code,
            spectatorCount: match.spectatorCount
          });
          break;
        }

        case 'register_camera': {
          const { camera } = data;
          if (camera && camera.id) {
            const existingIndex = match.cameras.findIndex(c => c.id === camera.id);
            if (existingIndex >= 0) {
              match.cameras[existingIndex] = {
                ...match.cameras[existingIndex],
                ...camera,
                isLive: true,
                votesUp: match.cameras[existingIndex].votesUp || 0,
                votesDown: match.cameras[existingIndex].votesDown || 0
              };
            } else {
              match.cameras.push({
                ...camera,
                isLive: true,
                joinedAt: Date.now(),
                votesUp: 0,
                votesDown: 0
              });
            }

            const session = clients.get(ws);
            if (session) {
              session.role = 'cameraman';
              session.cameraId = camera.id;
              session.userName = camera.cameraman;
            }

            broadcastToRoom(match.code, {
              type: 'cameras_updated',
              matchCode: match.code,
              cameras: match.cameras
            });
            saveEventsToDisk();
          }
          break;
        }

        case 'vote_camera': {
          const { cameraId, voteType } = data;
          const targetCam = match.cameras.find(c => c.id === cameraId);
          if (targetCam) {
            if (voteType === 'up') targetCam.votesUp = (targetCam.votesUp || 0) + 1;
            else if (voteType === 'down') targetCam.votesDown = (targetCam.votesDown || 0) + 1;

            broadcastToRoom(match.code, {
              type: 'camera_voted',
              matchCode: match.code,
              cameraId,
              votesUp: targetCam.votesUp,
              votesDown: targetCam.votesDown,
              voteType
            });
            saveEventsToDisk();
          }
          break;
        }

        case 'camera_frame': {
          const { cameraId, frameData, fps, resolution } = data;
          broadcastToRoom(match.code, {
            type: 'camera_frame_relay',
            matchCode: match.code,
            cameraId,
            frameData,
            fps,
            resolution,
            timestamp: Date.now()
          }, ws);
          break;
        }

        case 'update_score': {
          const { team, delta = 0, newScore, scoreA, scoreB, matchMinute, matchSecond, half, isClockRunning, sportDetails, newEvent } = data;
          const parseOptNum = (v: any) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) ? Number(v) : null;
          const nScoreA = parseOptNum(scoreA);
          const nScoreB = parseOptNum(scoreB);
          const nMin = parseOptNum(matchMinute);
          const nSec = parseOptNum(matchSecond);
          const nHalf = parseOptNum(half);

          if (nScoreA !== null) {
            match.teamA.score = Math.max(0, Math.floor(nScoreA));
          }
          if (nScoreB !== null) {
            match.teamB.score = Math.max(0, Math.floor(nScoreB));
          }
          if (nMin !== null) {
            match.matchMinute = Math.max(0, Math.floor(nMin));
          }
          if (nSec !== null) {
            match.matchSecond = Math.max(0, Math.min(59, Math.floor(nSec)));
          }
          if (nHalf !== null) {
            match.half = Math.max(1, Math.floor(nHalf));
          }
          if (typeof isClockRunning === 'boolean') {
            match.isClockRunning = isClockRunning;
          }
          if (sportDetails && typeof sportDetails === 'object') {
            match.sportDetails = { ...(match.sportDetails || {}), ...sportDetails };
          }

          if (team === 'A' || team === 'B') {
            if (newScore !== undefined && typeof newScore === 'number') {
              if (team === 'A') match.teamA.score = Math.max(0, newScore);
              else if (team === 'B') match.teamB.score = Math.max(0, newScore);
            } else if (delta !== undefined) {
              if (team === 'A') {
                match.teamA.score = Math.max(0, match.teamA.score + Number(delta));
              } else if (team === 'B') {
                match.teamB.score = Math.max(0, match.teamB.score + Number(delta));
              }
            }
          }

          if (newEvent) {
            const fullEvent: MatchEvent = {
              ...newEvent,
              id: `evt-${Date.now()}`,
              timestamp: Date.now()
            };
            if (!Array.isArray(match.events)) match.events = [];
            match.events.unshift(fullEvent);
          }

          saveEventsToDisk();

          broadcastToRoom(match.code, {
            type: 'score_updated',
            matchCode: match.code,
            teamA: match.teamA,
            teamB: match.teamB,
            matchMinute: match.matchMinute,
            matchSecond: match.matchSecond || 0,
            half: match.half,
            isClockRunning: match.isClockRunning !== false,
            sportDetails: match.sportDetails || {},
            events: match.events
          });
          break;
        }

        case 'publish_clip': {
          const { clip } = data;
          if (clip) {
            const now = Date.now();
            const fullClip: HighlightClip = {
              ...clip,
              id: clip.id || `clip-${now}-${Math.random().toString(36).substring(2, 6)}`,
              createdAt: clip.createdAt || now,
              expiresAt: clip.expiresAt || (now + 24 * 60 * 60 * 1000), // 24 hours retention
              likes: clip.likes || 1
            };
            if (!Array.isArray(match.highlights)) match.highlights = [];
            if (!match.highlights.some(h => h.id === fullClip.id)) {
              match.highlights.unshift(fullClip);
            }

            saveEventsToDisk();

            broadcastToRoom(match.code, {
              type: 'new_highlight',
              matchCode: match.code,
              clip: fullClip
            });
          }
          break;
        }

        case 'set_active_camera': {
          const { cameraId } = data;
          if (cameraId) {
            broadcastToRoom(matchCode, {
              type: 'active_camera_changed',
              cameraId
            });
          }
          break;
        }

        case 'send_reaction': {
          const reaction: LiveReaction = {
            id: `react-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            emoji: data.emoji || '👍',
            label: data.label || 'Voto',
            sender: data.sender || 'Espectador',
            xPosition: Math.floor(Math.random() * 80) + 10,
            timestamp: Date.now()
          };

          broadcastToRoom(matchCode, {
            type: 'reaction_broadcast',
            reaction
          });
          break;
        }

        case 'like_clip': {
          const { clipId } = data;
          const targetClip = match.highlights.find(c => c.id === clipId);
          if (targetClip) {
            targetClip.likes += 1;
            broadcastToRoom(matchCode, {
              type: 'clip_liked',
              clipId,
              likes: targetClip.likes
            });
            saveEventsToDisk();
          }
          break;
        }
      }
    } catch (err) {
      console.error('Error handling WebSocket message:', err);
    }
  });

  ws.on('close', () => {
    const session = clients.get(ws);
    if (session) {
      const match = matches.get(session.matchCode);
      if (match) {
        if (session.cameraId) {
          const camera = match.cameras.find(c => c.id === session.cameraId);
          if (camera) {
            camera.isLive = false;
            broadcastToRoom(session.matchCode, {
              type: 'cameras_updated',
              cameras: match.cameras
            });
          }
        }
        match.spectatorCount = Math.max(1, Array.from(clients.values()).filter(c => c.matchCode === session.matchCode).length - 1);
        broadcastToRoom(session.matchCode, {
          type: 'audience_update',
          spectatorCount: match.spectatorCount
        });
      }
      clients.delete(ws);
    }
  });
});

// REST API Endpoints
app.get('/api/events', (_req, res) => {
  const mapByCode = new Map<string, SportsMatch>();
  matches.forEach((m) => {
    if (m && m.code && !isDemoMatch(m)) {
      mapByCode.set(m.code.toUpperCase(), m);
    }
  });

  const uniqueMatches = Array.from(mapByCode.values());

  res.json({
    events: uniqueMatches.map(m => ({
      id: m.id,
      code: m.code,
      title: m.title,
      sport: m.sport || 'futbol',
      tournament: m.tournament,
      location: m.location,
      status: m.status,
      teamA: m.teamA,
      teamB: m.teamB,
      half: m.half,
      matchMinute: m.matchMinute,
      matchSecond: m.matchSecond || 0,
      isClockRunning: m.isClockRunning !== false,
      sportDetails: m.sportDetails || {},
      camerasCount: m.cameras.filter(c => c.isLive).length,
      spectatorCount: m.spectatorCount
    }))
  });
});

app.get('/api/events/:code', (req, res) => {
  const match = matches.get(req.params.code.toUpperCase());
  if (!match || isDemoMatch(match)) {
    return res.status(404).json({ error: 'Partido o evento no encontrado' });
  }
  res.json({ match });
});

// Direct REST endpoint to update and persist score and match incidents
app.post('/api/events/:code/score', (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    const match = matches.get(code);
    if (!match) {
      return res.status(404).json({ error: 'Evento deportivo no encontrado' });
    }

    const { team, delta = 0, newScore, scoreA, scoreB, matchMinute, matchSecond, half, isClockRunning, sportDetails, newEvent } = req.body || {};

    const parseOptNum = (v: any) => (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) ? Number(v) : null;
    const nScoreA = parseOptNum(scoreA);
    const nScoreB = parseOptNum(scoreB);
    const nMin = parseOptNum(matchMinute);
    const nSec = parseOptNum(matchSecond);
    const nHalf = parseOptNum(half);

    if (nScoreA !== null) {
      match.teamA.score = Math.max(0, Math.floor(nScoreA));
    }
    if (nScoreB !== null) {
      match.teamB.score = Math.max(0, Math.floor(nScoreB));
    }
    if (nMin !== null) {
      match.matchMinute = Math.max(0, Math.floor(nMin));
    }
    if (nSec !== null) {
      match.matchSecond = Math.max(0, Math.min(59, Math.floor(nSec)));
    }
    if (nHalf !== null) {
      match.half = Math.max(1, Math.floor(nHalf));
    }
    if (typeof isClockRunning === 'boolean') {
      match.isClockRunning = isClockRunning;
    }
    if (sportDetails && typeof sportDetails === 'object') {
      match.sportDetails = { ...(match.sportDetails || {}), ...sportDetails };
    }

    if (team === 'A' || team === 'B') {
      if (newScore !== undefined && typeof newScore === 'number') {
        if (team === 'A') match.teamA.score = Math.max(0, newScore);
        else if (team === 'B') match.teamB.score = Math.max(0, newScore);
      } else if (delta !== undefined) {
        if (team === 'A') {
          match.teamA.score = Math.max(0, match.teamA.score + Number(delta));
        } else if (team === 'B') {
          match.teamB.score = Math.max(0, match.teamB.score + Number(delta));
        }
      }
    }

    if (newEvent) {
      const fullEvent: MatchEvent = {
        ...newEvent,
        id: `evt-${Date.now()}`,
        timestamp: Date.now()
      };
      if (!Array.isArray(match.events)) match.events = [];
      match.events.unshift(fullEvent);
    }

    // Persist immediately to disk
    saveEventsToDisk();

    // Broadcast in real-time to all connected viewers
    broadcastToRoom(match.code, {
      type: 'score_updated',
      matchCode: match.code,
      teamA: match.teamA,
      teamB: match.teamB,
      matchMinute: match.matchMinute,
      matchSecond: match.matchSecond || 0,
      half: match.half,
      isClockRunning: match.isClockRunning !== false,
      sportDetails: match.sportDetails || {},
      events: match.events
    });

    res.json({
      success: true,
      match,
      teamA: match.teamA,
      teamB: match.teamB,
      matchMinute: match.matchMinute,
      matchSecond: match.matchSecond || 0,
      half: match.half,
      isClockRunning: match.isClockRunning !== false,
      sportDetails: match.sportDetails || {},
      events: match.events
    });
  } catch (err: any) {
    console.error('Error in POST /api/events/:code/score:', err);
    res.status(500).json({ error: 'Error al actualizar el marcador' });
  }
});

// Direct REST endpoint to upload, persist and register short video highlight clips (24h retention)
app.post('/api/events/:code/highlights', (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    const match = matches.get(code);
    if (!match) {
      return res.status(404).json({ error: 'Evento deportivo no encontrado' });
    }

    const { videoBase64, filename, videoUrl, title, description, cameraName, angle, minute, durationSeconds, cameraman } = req.body || {};
    let finalVideoUrl = videoUrl || '';

    // If base64 payload provided, save to disk under /data/clips/
    if (videoBase64 && typeof videoBase64 === 'string') {
      const cleanData = videoBase64.replace(/^data:video\/[a-zA-Z0-9.-]+;base64,/, '');
      const buffer = Buffer.from(cleanData, 'base64');
      const cleanFilename = filename || `clip-${code}-${Date.now()}.webm`;
      const targetPath = path.resolve(CLIPS_DIR, cleanFilename);
      fs.writeFileSync(targetPath, buffer);
      finalVideoUrl = `/api/clips/${cleanFilename}`;
    }

    const now = Date.now();
    const fullClip: HighlightClip = {
      id: `clip-${now}-${Math.random().toString(36).substring(2, 6)}`,
      title: (title && typeof title === 'string' && title.trim()) ? title.trim() : 'Jugada Destacada',
      description: (description && typeof description === 'string') ? description.trim() : '',
      cameraName: cameraName || 'Cámara Móvil',
      angle: angle || 'main',
      minute: typeof minute === 'number' ? minute : match.matchMinute,
      durationSeconds: durationSeconds || 10,
      videoUrl: finalVideoUrl,
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000, // 24 hours retention
      cameraman: cameraman || 'Camarógrafo Móvil',
      likes: 1
    };

    if (!Array.isArray(match.highlights)) {
      match.highlights = [];
    }
    match.highlights.unshift(fullClip);

    // Save state to disk immediately
    saveEventsToDisk();

    // Broadcast new clip to all viewers in this match room
    broadcastToRoom(match.code, {
      type: 'new_highlight',
      matchCode: match.code,
      clip: fullClip
    });

    res.status(201).json({
      success: true,
      clip: fullClip,
      highlights: match.highlights
    });
  } catch (err: any) {
    console.error('Error in POST /api/events/:code/highlights:', err);
    res.status(500).json({ error: 'Error al registrar la captura de video' });
  }
});

// Sync endpoint: client uploads offline/localStorage matches if container restarted or server lost state
app.post('/api/events/sync', (req, res) => {
  try {
    const { matches: clientMatches } = req.body || {};
    if (!Array.isArray(clientMatches)) {
      return res.status(400).json({ error: 'Array de partidos requerido' });
    }

    let addedCount = 0;

    clientMatches.forEach((clientMatch: SportsMatch) => {
      if (!clientMatch || !clientMatch.code || isDemoMatch(clientMatch)) return;
      const code = clientMatch.code.toUpperCase();
      const existing = matches.get(code);
      if (!existing) {
        matches.set(code, clientMatch);
        addedCount++;
      } else {
        // Merge any new highlights/clips that the server might have lost
        if (Array.isArray(clientMatch.highlights) && clientMatch.highlights.length > 0) {
          const existingClipIds = new Set((existing.highlights || []).map(h => h.id));
          const newClips = clientMatch.highlights.filter(h => !existingClipIds.has(h.id));
          if (newClips.length > 0) {
            existing.highlights = [...newClips, ...(existing.highlights || [])];
            addedCount++;
          }
        }
      }
    });

    if (addedCount > 0) {
      saveEventsToDisk();
    }

    res.json({ success: true, total: matches.size, added: addedCount });
  } catch (err: any) {
    console.error('Error in /api/events/sync:', err);
    res.status(500).json({ error: 'Error al sincronizar eventos' });
  }
});

app.post('/api/events', (req, res) => {
  try {
    const { title, tournament, location, sport = 'futbol', teamAName, teamBName, teamAColor, teamBColor, youtubeUrl, facebookUrl } = req.body || {};
    
    // Ensure sport is valid
    const cleanSport: SportType = (sport && typeof sport === 'string' && sport.toLowerCase() in SPORTS_CATALOG)
      ? (sport.toLowerCase() as SportType)
      : 'futbol';

    const cleanTitle = (title && typeof title === 'string' && title.trim())
      ? title.trim()
      : `Partido de ${SPORTS_CATALOG[cleanSport]?.name || 'Fútbol'}`;

    const cleanTournament = (tournament && typeof tournament === 'string' && tournament.trim())
      ? tournament.trim()
      : 'Torneo Local 2026';

    const cleanLocation = (location && typeof location === 'string' && location.trim())
      ? location.trim()
      : 'Polideportivo Municipal';

    const cleanTeamA = (teamAName && typeof teamAName === 'string' && teamAName.trim())
      ? teamAName.trim()
      : 'Equipo Local';

    const cleanTeamB = (teamBName && typeof teamBName === 'string' && teamBName.trim())
      ? teamBName.trim()
      : 'Equipo Visitante';

    const code = `${cleanSport.substring(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const uniqueSuffix = Date.now().toString(36);

    let camerasList = buildDefaultCameras(cleanSport, 'Oficial', uniqueSuffix);
    
    const extraFeeds: CameraFeed[] = [];
    if (youtubeUrl && typeof youtubeUrl === 'string' && youtubeUrl.trim()) {
      const ytId = extractYouTubeId(youtubeUrl.trim());
      if (ytId) {
        extraFeeds.push({
          id: `cam-yt-${Date.now()}`,
          name: 'Cámara 1 · Transmisión YouTube Oficial',
          angle: 'main',
          angleLabel: 'Stream Oficial YouTube',
          cameraman: 'Canal Oficial YouTube',
          isLive: true,
          isRealDevice: true,
          fps: 60,
          resolution: '1080p · YouTube Live',
          youtubeUrl: youtubeUrl.trim(),
          youtubeVideoId: ytId,
          thumbnail: `https://img.youtube.com/vi/${ytId}/mqdefault.jpg`,
          joinedAt: Date.now(),
          votesUp: 24,
          votesDown: 1
        });
      }
    }

    if (facebookUrl && typeof facebookUrl === 'string' && isFacebookUrl(facebookUrl)) {
      extraFeeds.push({
        id: `cam-fb-${Date.now()}`,
        name: extraFeeds.length > 0 ? 'Cámara 2 · Transmisión Facebook Live' : 'Cámara 1 · Transmisión Facebook Live',
        angle: extraFeeds.length > 0 ? 'sideline' : 'main',
        angleLabel: 'Stream Facebook Live',
        cameraman: 'Página Facebook Live',
        isLive: true,
        isRealDevice: true,
        fps: 60,
        resolution: '1080p · Facebook Live',
        facebookUrl: facebookUrl.trim(),
        joinedAt: Date.now(),
        votesUp: 18,
        votesDown: 0
      });
    }

    if (extraFeeds.length > 0) {
      camerasList = [...extraFeeds, ...camerasList.slice(extraFeeds.length)];
    }

    const sportIcons: Record<SportType, string> = {
      futbol: '⚽',
      basquetbol: '🏀',
      voleibol: '🏐',
      padel: '🎾',
      beisbol: '⚾',
      boxeo: '🥊'
    };

    const newMatch: SportsMatch = {
      id: `match-${Date.now()}`,
      code,
      sport: cleanSport,
      title: cleanTitle,
      tournament: cleanTournament,
      location: cleanLocation,
      teamA: {
        name: cleanTeamA,
        shortName: cleanTeamA.substring(0, 3).toUpperCase(),
        color: teamAColor || '#0284c7',
        score: 0,
        logo: sportIcons[cleanSport] || '⭐'
      },
      teamB: {
        name: cleanTeamB,
        shortName: cleanTeamB.substring(0, 3).toUpperCase(),
        color: teamBColor || '#dc2626',
        score: 0,
        logo: '⚡'
      },
      status: 'live',
      half: 1,
      matchMinute: 0,
      startTime: Date.now(),
      spectatorCount: 1,
      cameras: camerasList,
      events: [],
      highlights: []
    };

    matches.set(code, newMatch);
    saveEventsToDisk();

    // Broadcast new event to all active client sockets
    const eventSummary = {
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
      camerasCount: newMatch.cameras.filter(c => c.isLive).length,
      spectatorCount: newMatch.spectatorCount
    };

    clients.forEach((session, socket) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({
          type: 'event_created',
          event: eventSummary
        }));
      }
    });

    return res.status(201).json({ success: true, match: newMatch });
  } catch (err: any) {
    console.error('Error in POST /api/events:', err);
    return res.status(500).json({ error: err.message || 'Error interno al crear el partido' });
  }
});

app.post('/api/events/:code/cameras', (req, res) => {
  const code = req.params.code.toUpperCase();
  const match = matches.get(code);
  if (!match) {
    return res.status(404).json({ error: 'Evento deportivo no encontrado' });
  }

  const { angleLabel, cameraman, youtubeUrl, facebookUrl, resolution = '1080p · HD', angle = 'sideline' } = req.body;
  const ytId = youtubeUrl ? extractYouTubeId(youtubeUrl) : null;
  const isFb = !!facebookUrl && isFacebookUrl(facebookUrl);
  const newCamId = `cam-custom-${Date.now()}`;

  const newCamera: CameraFeed = {
    id: newCamId,
    name: angleLabel || (ytId ? 'Transmisión YouTube' : isFb ? 'Transmisión Facebook Live' : 'Cámara Adicional'),
    angle: angle || 'sideline',
    angleLabel: angleLabel || (ytId ? 'Ángulo YouTube' : isFb ? 'Ángulo Facebook Live' : 'Cámara Extra'),
    cameraman: cameraman || (ytId ? 'Canal YouTube' : isFb ? 'Página Facebook Live' : 'Camarógrafo Móvil'),
    isLive: true,
    isRealDevice: !!ytId || isFb,
    fps: 60,
    resolution: ytId ? '1080p · YouTube Live' : isFb ? '1080p · Facebook Live' : resolution,
    youtubeUrl: youtubeUrl || undefined,
    youtubeVideoId: ytId || undefined,
    facebookUrl: isFb ? facebookUrl.trim() : undefined,
    thumbnail: ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : undefined,
    joinedAt: Date.now(),
    votesUp: 0,
    votesDown: 0
  };

  match.cameras.push(newCamera);
  saveEventsToDisk();

  broadcastToRoom(code, {
    type: 'cameras_updated',
    cameras: match.cameras
  });

  res.json({ success: true, camera: newCamera, cameras: match.cameras });
});

app.delete('/api/events/:code', (req, res) => {
  const code = req.params.code.toUpperCase();
  const match = matches.get(code);
  if (!match) {
    return res.status(404).json({ error: 'Evento deportivo no encontrado' });
  }

  // Clean up physical clip files from disk
  if (Array.isArray(match.highlights)) {
    match.highlights.forEach((clip) => {
      if (clip.videoUrl && clip.videoUrl.startsWith('/api/clips/')) {
        const filename = path.basename(clip.videoUrl);
        const filePath = path.resolve(CLIPS_DIR, filename);
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }
        }
      }
    });
  }

  // Delete from in-memory map
  matches.delete(code);
  if (matches.get('TORNEO-2026')?.code === code) {
    matches.delete('TORNEO-2026');
  }

  // Broadcast deletion to all users connected to this match room
  broadcastToRoom(code, {
    type: 'event_deleted',
    deletedCode: code
  });

  // Re-save updated catalog to disk
  saveEventsToDisk();

  res.json({ success: true, deletedCode: code });
});

async function startServer() {
  const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`MultiCam Sports Live server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
