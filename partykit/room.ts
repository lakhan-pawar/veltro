import type { Party, PartyConnection, PartyServer } from "partykit/server";

interface RoomUser {
  id: string;
  name: string;
  color: string;
  isLoaded: boolean;
}

interface RoomState {
  hostId: string | null;
  users: Map<string, RoomUser>;
  playbackFrame: number;
  isPlaying: boolean;
  reactions: Array<{
    id: string;
    emoji: string;
    position3d: [number, number, number];
    userId: string;
    timestamp: number;
  }>;
}

/**
 * Veltro Rivalry Room Server (PartyKit).
 * Synchronizes 3D playback and real-time reactions across 2-20 users.
 */
export default class VeltroRoom implements PartyServer {
  state: RoomState = {
    hostId: null,
    users: new Map(),
    playbackFrame: 0,
    isPlaying: false,
    reactions: []
  };

  constructor(public party: Party) {}

  onConnect(connection: PartyConnection) {
    // Add user to room
    const userId = connection.id;
    const isFirst = this.state.users.size === 0;
    
    if (isFirst) this.state.hostId = userId;
    
    const newUser: RoomUser = {
      id: userId,
      name: `Prophet ${userId.slice(0, 4)}`,
      color: `#${Math.floor(Math.random() * 16777215).toString(16)}`,
      isLoaded: false
    };

    this.state.users.set(userId, newUser);

    // Enforce capacity (Free: 4, Ultra: 20)
    // Metadata is passed via query params or room tags in prod
    const isUltra = this.party.id.startsWith("ultra-");
    const limit = isUltra ? 20 : 4;
    
    if (this.state.users.size > limit) {
      connection.send(JSON.stringify({ type: "error", message: "Room is full" }));
      connection.close();
      return;
    }

    // Broadcast updated roster
    this.broadcastRoster();
  }

  onMessage(message: string, sender: PartyConnection) {
    const data = JSON.parse(message);

    switch (data.type) {
      case "reaction":
        // Store reaction (max 100, ring buffer)
        const reaction = {
          id: `${sender.id}-${Date.now()}`,
          emoji: data.emoji,
          position3d: data.position3d,
          userId: sender.id,
          timestamp: Date.now()
        };
        
        this.state.reactions.push(reaction);
        if (this.state.reactions.length > 100) {
          this.state.reactions.shift(); // Remove oldest
        }
        
        // Broadcast reaction to all other users
        this.party.broadcast(message, [sender.id]);
        break;

      case "playbackState":
        // Only host can sync playback
        if (sender.id === this.state.hostId) {
          this.state.playbackFrame = data.frame;
          this.state.isPlaying = data.playing;
          this.party.broadcast(message, [sender.id]);
        }
        break;

      case "ready":
        const user = this.state.users.get(sender.id);
        if (user) {
          user.isLoaded = true;
          this.broadcastRoster();
          
          // If everyone is ready, trigger sync start
          const allReady = Array.from(this.state.users.values()).every(u => u.isLoaded);
          if (allReady && this.state.users.size > 1) {
            this.party.broadcast(JSON.stringify({ type: "syncStart", countdown: 3 }));
          }
        }
        break;
    }
  }

  onClose(connection: PartyConnection) {
    this.state.users.delete(connection.id);
    if (this.state.hostId === connection.id) {
      const nextHost = this.state.users.keys().next().value;
      this.state.hostId = nextHost || null;
    }
    this.broadcastRoster();
  }

  private broadcastRoster() {
    this.party.broadcast(JSON.stringify({
      type: "rosterUpdate",
      users: Array.from(this.state.users.values()),
      hostId: this.state.hostId
    }));
  }
}
