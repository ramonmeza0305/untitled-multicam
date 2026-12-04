export type SportType = 'futbol' | 'basquetbol' | 'voleibol' | 'padel' | 'beisbol' | 'boxeo';

export type CameraAngle = 'main' | 'goal_north' | 'goal_south' | 'sideline' | 'aerial' | 'bench';

export interface SportMetadata {
  id: SportType;
  name: string;
  emoji: string;
  scoringLabel: string;
  scoringIncrements: number[];
  periodLabel: string;
  defaultPeriods: number;
  themeColor: string;
  courtType: 'grass' | 'wood' | 'court_net' | 'diamond' | 'ring';
}

export const SPORTS_CATALOG: Record<SportType, SportMetadata> = {
  futbol: {
    id: 'futbol',
    name: 'Fútbol',
    emoji: '⚽',
    scoringLabel: 'Goles',
    scoringIncrements: [1],
    periodLabel: 'Tiempo',
    defaultPeriods: 2,
    themeColor: '#0284c7',
    courtType: 'grass'
  },
  basquetbol: {
    id: 'basquetbol',
    name: 'Básquetbol',
    emoji: '🏀',
    scoringLabel: 'Puntos',
    scoringIncrements: [1, 2, 3],
    periodLabel: 'Cuarto',
    defaultPeriods: 4,
    themeColor: '#ea580c',
    courtType: 'wood'
  },
  voleibol: {
    id: 'voleibol',
    name: 'Voleibol',
    emoji: '🏐',
    scoringLabel: 'Puntos',
    scoringIncrements: [1],
    periodLabel: 'Set',
    defaultPeriods: 3,
    themeColor: '#0284c7',
    courtType: 'court_net'
  },
  padel: {
    id: 'padel',
    name: 'Pádel / Tenis',
    emoji: '🎾',
    scoringLabel: 'Juegos',
    scoringIncrements: [1],
    periodLabel: 'Set',
    defaultPeriods: 3,
    themeColor: '#059669',
    courtType: 'court_net'
  },
  beisbol: {
    id: 'beisbol',
    name: 'Béisbol / Sóftbol',
    emoji: '⚾',
    scoringLabel: 'Carreras',
    scoringIncrements: [1],
    periodLabel: 'Inning',
    defaultPeriods: 9,
    themeColor: '#b45309',
    courtType: 'diamond'
  },
  boxeo: {
    id: 'boxeo',
    name: 'Boxeo / MMA',
    emoji: '🥊',
    scoringLabel: 'Puntos',
    scoringIncrements: [1],
    periodLabel: 'Round',
    defaultPeriods: 10,
    themeColor: '#dc2626',
    courtType: 'ring'
  }
};

export interface CameraFeed {
  id: string;
  name: string;
  angle: CameraAngle;
  angleLabel: string;
  cameraman: string;
  isLive: boolean;
  isRealDevice: boolean;
  batteryLevel?: number;
  fps: number;
  resolution: string;
  streamUrl?: string;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  facebookUrl?: string;
  thumbnail?: string;
  joinedAt: number;
  votesUp: number;
  votesDown: number;
}

export function extractYouTubeId(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const regex = /(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?|live|shorts)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regex);
  return match ? match[1] : null;
}

export function isFacebookUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  return (
    (trimmed.includes('facebook.com') || trimmed.includes('fb.watch')) &&
    (trimmed.includes('/videos/') ||
      trimmed.includes('/watch') ||
      trimmed.includes('/live') ||
      trimmed.includes('video.php') ||
      trimmed.includes('fb.watch/') ||
      trimmed.includes('/posts/'))
  );
}

export function extractFacebookEmbedUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!isFacebookUrl(trimmed)) return null;
  const fullUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(fullUrl)}&show_text=false&autoplay=true`;
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'goal' | 'yellow_card' | 'red_card' | 'foul' | 'sub' | 'penalty';
  team: 'A' | 'B';
  player: string;
  detail?: string;
  timestamp: number;
}

export interface HighlightClip {
  id: string;
  title: string;
  description?: string;
  cameraName: string;
  angle: CameraAngle;
  minute: number;
  durationSeconds: number;
  videoUrl: string;
  thumbnailUrl?: string;
  createdAt: number;
  expiresAt: number;
  cameraman: string;
  likes: number;
  fileSize?: string;
}

export interface SportsMatch {
  id: string;
  code: string;
  title: string;
  tournament: string;
  sport: SportType;
  location: string;
  teamA: {
    name: string;
    shortName: string;
    color: string;
    score: number;
    logo?: string;
  };
  teamB: {
    name: string;
    shortName: string;
    color: string;
    score: number;
    logo?: string;
  };
  status: 'live' | 'halftime' | 'ended' | 'scheduled';
  half: number;
  matchMinute: number;
  matchSecond?: number;
  isClockRunning?: boolean;
  sportDetails?: Record<string, any>;
  startTime: number;
  events: MatchEvent[];
  cameras: CameraFeed[];
  highlights: HighlightClip[];
  spectatorCount: number;
}

export interface LiveReaction {
  id: string;
  emoji: string;
  label: string;
  sender: string;
  xPosition: number;
  timestamp: number;
}
