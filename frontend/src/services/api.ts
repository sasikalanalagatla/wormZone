const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:8080`;

export interface RoomActionResponse {
  roomCode: string;
  playerId: string;
  playerName: string;
  color: string;
}

export interface Score {
  id: number;
  playerName: string;
  score: number;
  achievedAt: string;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  host: boolean;
  alive: boolean;
  score: number;
  disconnected: boolean;
}

export interface WormPosition {
  x: number;
  y: number;
}

export interface Worm {
  playerId: string;
  playerName: string;
  color: string;
  segments: WormPosition[];
  angle: number;
  speed: number;
  alive: boolean;
}

export interface Food {
  id: string;
  x: number;
  y: number;
  value: number;
  color: string;
}

export interface Room {
  code: string;
  hostId: string;
  players: Record<string, Player>;
  worms: Record<string, Worm>;
  foods: Food[];
  status: 'LOBBY' | 'PLAYING' | 'ENDED';
  mapWidth: number;
  mapHeight: number;
  maxPlayers: number;
}

export const api = {
  async createRoom(hostName: string): Promise<RoomActionResponse> {
    const res = await fetch(`${API_BASE_URL}/rooms/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostName }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || 'Failed to create room');
    }
    return res.json();
  },

  async joinRoom(roomCode: string, playerName: string): Promise<RoomActionResponse> {
    const res = await fetch(`${API_BASE_URL}/rooms/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerName }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || 'Failed to join room');
    }
    return res.json();
  },

  async getRoom(code: string): Promise<Room> {
    const res = await fetch(`${API_BASE_URL}/rooms/${code}`);
    if (!res.ok) {
      throw new Error('Room not found');
    }
    return res.json();
  },

  async getLeaderboard(): Promise<Score[]> {
    const res = await fetch(`${API_BASE_URL}/leaderboard`);
    if (!res.ok) {
      throw new Error('Failed to fetch leaderboard');
    }
    return res.json();
  },
};
