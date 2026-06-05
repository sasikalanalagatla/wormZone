
const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL ||
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.hostname}:8080/ws/game`;

type SocketCallback = (payload: any) => void;

export class GameSocket {
  private ws: WebSocket | null = null;
  private callbacks: Record<string, Set<SocketCallback>> = {};
  private roomCode: string;
  private playerId: string;
  private isIntentionalDisconnect = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: any = null;

  constructor(roomCode: string, playerId: string) {
    this.roomCode = roomCode;
    this.playerId = playerId;
  }

  connect() {
    this.isIntentionalDisconnect = false;
    const params = new URLSearchParams({
      roomCode: this.roomCode,
      playerId: this.playerId,
    });
    const url = `${WS_BASE_URL}?${params.toString()}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      console.log('WebSocket connection established.');
      this.reconnectAttempts = 0;
      this.trigger('connect', null);
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg && msg.type) {
          this.trigger(msg.type, msg.payload);
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    this.ws.onclose = (event) => {
      console.log(`WebSocket closed: Code ${event.code}, Reason: ${event.reason}`);
      this.trigger('disconnect', null);

      if (!this.isIntentionalDisconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 8000);
        console.log(`Reconnecting in ${delay}ms... (Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
        
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          this.connect();
        }, delay);
      }
    };

    this.ws.onerror = (err) => {
      console.error('WebSocket error occurred:', err);
      this.trigger('error', err);
    };
  }

  disconnect() {
    this.isIntentionalDisconnect = true;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  on(event: string, callback: SocketCallback) {
    if (!this.callbacks[event]) {
      this.callbacks[event] = new Set();
    }
    this.callbacks[event].add(callback);
    return () => this.off(event, callback);
  }

  off(event: string, callback: SocketCallback) {
    if (this.callbacks[event]) {
      this.callbacks[event].delete(callback);
    }
  }

  private trigger(event: string, payload: any) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach((cb) => {
        try {
          cb(payload);
        } catch (err) {
          console.error(`Error executing callback for event ${event}:`, err);
        }
      });
    }
  }

  send(type: string, payload: any = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    } else {
      console.warn('Cannot send message, WebSocket is not open.');
    }
  }

  sendMove(angle: number, boost: boolean) {
    this.send('MOVE', { angle, boost });
  }

  sendStart() {
    this.send('START');
  }
}
