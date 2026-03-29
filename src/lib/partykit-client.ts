import PartySocket from "partysocket";
import { Vector3 } from "three";
import type { RoomUser, ReactionEvent, RivalryRoomState } from "./types/schema";

type Callback<T = unknown> = (data: T) => void;

/**
 * RivalryRoomClient: Client-side PartyKit wrapper for real-time 3D multiplayer.
 * Handles automatic reconnection, reaction broadcasting, and playback state syncing.
 */
export class RivalryRoomClient {
  private socket: PartySocket | null = null;
  private listeners: Map<string, Callback<unknown>[]> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private roomId: string = "";
  private userId: string = "";
  private token?: string;

  constructor(private host: string) {}

  /**
   * Connect to a specific Rivalry Room with exponential backoff.
   */
  async connect(roomId: string, userId: string, token?: string): Promise<void> {
    this.roomId = roomId;
    this.userId = userId;
    this.token = token;

    this.socket = new PartySocket({
      host: this.host,
      room: roomId,
      id: userId,
      query: token ? { token } : {},
    });

    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.emit(data.type, data);
    };

    this.socket.onerror = (err) => {
      console.error("[PartySocket Error]", err);
      this.emit("error", err);
    };

    this.socket.onclose = () => {
      this.emit("close", null);
      this.handleReconnect();
    };

    return new Promise((resolve) => {
      this.socket?.addEventListener("open", () => {
        this.reconnectAttempts = 0;
        this.emit("connected", null);
        resolve();
      });
    });
  }

  /**
   * Handles automatic reconnection with exponential backoff.
   */
  private handleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("[PartySocket] Max reconnection attempts reached");
      this.emit("reconnectFailed", null);
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 16000);
    this.reconnectAttempts++;

    console.log(`[PartySocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
    
    this.reconnectTimeout = setTimeout(() => {
      this.connect(this.roomId, this.userId, this.token);
    }, delay);
  }

  /**
   * Broadcast a 3D reaction to all users in the room.
   */
  sendReaction(emoji: string, position3d: Vector3): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    
    this.socket.send(JSON.stringify({
      type: "reaction",
      id: Math.random().toString(36).slice(2),
      emoji,
      position3d: position3d.toArray(),
      userId: this.socket.id,
      timestamp: Date.now()
    }));
  }

  /**
   * Syncs playback state for all guests (Host only).
   */
  sendPlaybackState(frame: number, playing: boolean): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    
    this.socket.send(JSON.stringify({
      type: "playbackState",
      frame,
      playing
    }));
  }

  /**
   * Notifies the room that the client is fully loaded and ready for sync.
   */
  sendReady(): void {
    this.socket?.send(JSON.stringify({ type: "ready", userId: this.socket?.id }));
  }

  /**
   * Event subscription mechanism.
   */
  on(event: string, callback: Callback<unknown>): void {
    const list = this.listeners.get(event) || [];
    list.push(callback);
    this.listeners.set(event, list);
  }

  private emit(event: string, data: unknown): void {
    const list = this.listeners.get(event) || [];
    list.forEach(cb => cb(data));
  }

  disconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.socket?.close();
    this.socket = null;
    this.listeners.clear();
    this.reconnectAttempts = 0;
  }
}
