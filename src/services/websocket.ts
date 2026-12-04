import type { SportsMatch, CameraFeed, HighlightClip, LiveReaction, MatchEvent } from '../types/index.ts';

type MessageHandler = (data: any) => void;

class SportsWebSocketService {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<MessageHandler>> = new Map();
  private reconnectTimer: any = null;
  private currentMatchCode = 'TORNEO-2026';
  private currentRole: 'spectator' | 'cameraman' | 'director' = 'spectator';
  private currentUserName = 'Espectador';
  private isConnected = false;
  private sendQueue: string[] = [];

  public connect(matchCode: string = 'TORNEO-2026', role: 'spectator' | 'cameraman' | 'director' = 'spectator', userName = 'Espectador') {
    this.currentMatchCode = matchCode;
    this.currentRole = role;
    this.currentUserName = userName;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      this.joinRoom();
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.joinRoom();
        // Flush queue
        while (this.sendQueue.length > 0) {
          const msg = this.sendQueue.shift();
          if (msg && this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(msg);
          }
        }
        this.emit('connection_status', { connected: true });
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.emit(payload.type, payload);
        } catch (e) {
          console.error('Failed to parse WebSocket message', e);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit('connection_status', { connected: false });
        this.scheduleReconnect();
      };

      this.ws.onerror = (err) => {
        console.warn('WebSocket connection error:', err);
      };
    } catch (e) {
      console.error('Error instantiating WebSocket:', e);
      this.scheduleReconnect();
    }
  }

  private joinRoom() {
    this.send({
      type: 'join',
      matchCode: this.currentMatchCode,
      role: this.currentRole,
      userName: this.currentUserName
    });
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect(this.currentMatchCode, this.currentRole, this.currentUserName);
    }, 2500);
  }

  public send(payload: object, overrideMatchCode?: string) {
    const code = (overrideMatchCode || (payload as any).matchCode || this.currentMatchCode || '').toUpperCase();
    const json = JSON.stringify({ ...payload, matchCode: code });
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(json);
    } else {
      this.sendQueue.push(json);
    }
  }

  public registerCamera(camera: Partial<CameraFeed>, matchCode?: string) {
    this.send({
      type: 'register_camera',
      camera
    }, matchCode);
  }

  public sendCameraFrame(cameraId: string, frameData: string, fps = 30, resolution = '720p', matchCode?: string) {
    this.send({
      type: 'camera_frame',
      cameraId,
      frameData,
      fps,
      resolution
    }, matchCode);
  }

  public updateScore(
    team?: 'A' | 'B',
    delta?: number,
    newEvent?: Partial<MatchEvent>,
    matchCode?: string,
    extra?: {
      scoreA?: number;
      scoreB?: number;
      matchMinute?: number;
      matchSecond?: number;
      half?: number;
      isClockRunning?: boolean;
      sportDetails?: Record<string, any>;
    }
  ) {
    this.send({
      type: 'update_score',
      team,
      delta,
      newEvent,
      ...(extra || {})
    }, matchCode);
  }

  public publishClip(clip: Partial<HighlightClip>, matchCode?: string) {
    this.send({
      type: 'publish_clip',
      clip
    }, matchCode);
  }

  public sendReaction(emoji: string, label: string) {
    this.send({
      type: 'send_reaction',
      emoji,
      label,
      sender: this.currentUserName
    });
  }

  public voteCamera(cameraId: string, voteType: 'up' | 'down') {
    this.send({
      type: 'vote_camera',
      cameraId,
      voteType
    });
  }

  public likeClip(clipId: string) {
    this.send({
      type: 'like_clip',
      clipId
    });
  }

  public selectActiveCamera(cameraId: string) {
    this.send({
      type: 'set_active_camera',
      cameraId
    });
  }

  public on(eventType: string, handler: MessageHandler) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(handler);
    return () => this.off(eventType, handler);
  }

  public off(eventType: string, handler: MessageHandler) {
    const handlers = this.listeners.get(eventType);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(eventType: string, data: any) {
    const handlers = this.listeners.get(eventType);
    if (handlers) {
      handlers.forEach(fn => fn(data));
    }
  }

  public disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }
}

export const sportsWs = new SportsWebSocketService();
