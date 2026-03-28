import PartySocket from "partysocket";
import { Vector3 } from "three";
import type { RoomUser, ReactionEvent, RivalryRoomState } from "./types/index";

type Callback = (data: any) => void;

/**
 * RivalryRoomClient: Client-side PartyKit wrapper for real-time 3D multiplayer.
 * Handles automatic reconnection, reaction broadcasting, and playback state syncing.
 */
export class RivalryRoomClient {
  private socket: PartySocket | null = null;
  private listeners: Map<string, Callback[]> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor(private host: string) {}

  /**
   * Connect to a specific Rivalry Room with exponential backoff.
   */
  async connect(roomId: string, userId: string, token?: string): Promise<void> {
    this.socket = new PartySocket({
      host: this.host,
      room: roomId,
      id: userId,
      query: token ? { token } : {},
      maxRetries: this.maxReconnectAttempts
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
    };

    return new Promise((resolve) => {
      this.socket?.addEventListener("open", () => {
        this.reconnectAttempts = 0;
        resolve();
      });
    });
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
  on(event: string, callback: Callback): void {
    const list = this.listeners.get(event) || [];
    list.push(callback);
    this.listeners.set(event, list);
  }

  private emit(event: string, data: any): void {
    const list = this.listeners.get(event) || [];
    list.forEach(cb => cb(data));
  }

  disconnect(): void {
    this.socket?.close();
    this.listeners.clear();
  }
}
