/**
 * Oda yöneticisi: ağdan bağımsız, saf durum makinesi.
 * Odayı kuran oyuncunun tarayıcısında çalışır (bkz. session.ts). Her çağrı gönderilecek
 * mesajların listesini döndürür; bağlantı katmanı bunları ilgili oyunculara iletir.
 * Zaman `now` ile dışarıdan verilir (test edilebilir).
 */
import {
  isValidTargets,
  MAX_PLAYERS,
  ROUND_SECONDS_OPTIONS,
  sanitizePlayerName,
  type ClientMsg,
  type MpTargets,
  type RoomView,
  type ServerMsg,
} from "./protocol";

function randomInt(max: number): number {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0] % max;
}

function randomId(): string {
  const bytes = new Uint8Array(9);
  globalThis.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function newRoomCode(): string {
  return Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
}

export function isRoomCode(code: unknown): code is string {
  return typeof code === "string" && /^[A-HJ-NP-Z]{4}$/.test(code);
}

export interface Outgoing {
  to: string[]; // bağlantı kimlikleri
  msg: ServerMsg;
}

interface Player {
  id: string;
  name: string;
  connId: string | null;
  joinedAt: number;
}

interface Game {
  scenarioId: string;
  seed: string;
  assetCount: number;
  rounds: number;
  roundSeconds: number;
  round: number;
  deadline: number;
  pending: Map<string, MpTargets>;
  history: Map<string, MpTargets[]>;
}

interface Room {
  code: string;
  hostId: string;
  phase: "lobby" | "playing" | "finished";
  players: Map<string, Player>;
  game: Game | null;
  lastActivity: number;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // I ve O yok
export const MAX_ROOMS = 500;
export const ROOM_IDLE_MS = 2 * 60 * 60 * 1000;

export class RoomManager {
  private rooms = new Map<string, Room>();
  private connToPlayer = new Map<string, { code: string; playerId: string }>();

  constructor(private now: () => number = Date.now) {}

  get roomCount() {
    return this.rooms.size;
  }

  handle(connId: string, raw: unknown): Outgoing[] {
    const msg = raw as ClientMsg;
    if (!msg || typeof msg !== "object" || typeof (msg as { t?: unknown }).t !== "string") return this.err(connId, "Geçersiz mesaj");
    switch (msg.t) {
      case "create":
        return this.create(connId, msg.name, msg.playerId, msg.code);
      case "join":
        return this.join(connId, msg.code, msg.name, msg.playerId);
      case "start":
        return this.start(connId, msg);
      case "submit":
        return this.submit(connId, msg.round, msg.targets);
      case "leave":
        return this.leave(connId);
      default:
        return this.err(connId, "Bilinmeyen mesaj");
    }
  }

  /** Bağlantı koptu: oyuncu odada kalır (yeniden bağlanabilir), sadece çevrimdışı görünür. */
  disconnect(connId: string): Outgoing[] {
    const ref = this.connToPlayer.get(connId);
    this.connToPlayer.delete(connId);
    if (!ref) return [];
    const room = this.rooms.get(ref.code);
    const p = room?.players.get(ref.playerId);
    if (!room || !p || p.connId !== connId) return [];
    p.connId = null;
    this.migrateHostIfNeeded(room);
    // Bağlı kimse kalmadıysa bekleyen tur için gereksiz bekleme olmasın
    return [...this.maybeAdvance(room), ...this.broadcast(room)];
  }

  /** Süre dolan turları ilerletir ve boş odaları temizler; saniyede bir çağrılır. */
  tick(): Outgoing[] {
    const out: Outgoing[] = [];
    const t = this.now();
    for (const room of this.rooms.values()) {
      if (room.phase === "playing" && room.game && t >= room.game.deadline) {
        this.advance(room);
        out.push(...this.broadcast(room));
      }
      const anyone = [...room.players.values()].some((p) => p.connId);
      if (!anyone && t - room.lastActivity > ROOM_IDLE_MS) this.rooms.delete(room.code);
    }
    return out;
  }

  view(code: string): RoomView | null {
    const room = this.rooms.get(code);
    return room ? this.toView(room) : null;
  }

  /* ------------------------------------------------------------------ */

  private create(connId: string, rawName: unknown, playerId?: string, wantedCode?: unknown): Outgoing[] {
    const name = sanitizePlayerName(rawName);
    if (!name) return this.err(connId, "Bir isim yaz");
    if (this.rooms.size >= MAX_ROOMS) return this.err(connId, "Sunucu dolu, biraz sonra dene");
    this.detach(connId);
    let code = isRoomCode(wantedCode) && !this.rooms.has(wantedCode) ? wantedCode : "";
    while (!code || this.rooms.has(code)) code = newRoomCode();
    const id = validId(playerId) ? playerId! : newId();
    const room: Room = { code, hostId: id, phase: "lobby", players: new Map(), game: null, lastActivity: this.now() };
    room.players.set(id, { id, name, connId, joinedAt: this.now() });
    this.rooms.set(code, room);
    this.connToPlayer.set(connId, { code, playerId: id });
    return [{ to: [connId], msg: { t: "welcome", playerId: id, code } }, ...this.broadcast(room)];
  }

  private join(connId: string, rawCode: unknown, rawName: unknown, playerId?: string): Outgoing[] {
    const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
    const room = this.rooms.get(code);
    if (!room) return this.err(connId, "Oda bulunamadı");
    this.detach(connId);
    const existing = validId(playerId) ? room.players.get(playerId!) : undefined;
    if (existing) {
      // Yeniden bağlanma: oyun sürse bile kaldığı yerden devam eder
      existing.connId = connId;
      const nm = sanitizePlayerName(rawName);
      if (nm) existing.name = nm;
    } else {
      if (room.phase !== "lobby") return this.err(connId, "Bu odada oyun başladı");
      if (room.players.size >= MAX_PLAYERS) return this.err(connId, "Oda dolu");
      const name = sanitizePlayerName(rawName);
      if (!name) return this.err(connId, "Bir isim yaz");
      const id = newId();
      room.players.set(id, { id, name: uniqueName(name, room), connId, joinedAt: this.now() });
      playerId = id;
    }
    const id = existing ? existing.id : playerId!;
    room.lastActivity = this.now();
    this.connToPlayer.set(connId, { code, playerId: id });
    this.migrateHostIfNeeded(room);
    return [{ to: [connId], msg: { t: "welcome", playerId: id, code } }, ...this.broadcast(room)];
  }

  private start(connId: string, m: Extract<ClientMsg, { t: "start" }>): Outgoing[] {
    const ctx = this.ctx(connId);
    if (!ctx) return this.err(connId, "Odada değilsin");
    const { room, player } = ctx;
    if (room.hostId !== player.id) return this.err(connId, "Oyunu sadece oda sahibi başlatabilir");
    if (room.phase === "playing") return this.err(connId, "Oyun zaten sürüyor");
    const okNums =
      Number.isInteger(m.assetCount) && m.assetCount >= 2 && m.assetCount <= 8 &&
      Number.isInteger(m.rounds) && m.rounds >= 1 && m.rounds <= 16 &&
      (ROUND_SECONDS_OPTIONS as readonly number[]).includes(m.roundSeconds);
    if (!okNums || typeof m.scenarioId !== "string" || !/^[A-Z]+-\d{1,6}$/.test(m.scenarioId) || typeof m.seed !== "string" || m.seed.length > 64) {
      return this.err(connId, "Geçersiz oyun ayarı");
    }
    room.phase = "playing";
    room.game = {
      scenarioId: m.scenarioId,
      seed: m.seed,
      assetCount: m.assetCount,
      rounds: m.rounds,
      roundSeconds: m.roundSeconds,
      round: 0,
      deadline: this.now() + m.roundSeconds * 1000,
      pending: new Map(),
      history: new Map([...room.players.keys()].map((id) => [id, []])),
    };
    room.lastActivity = this.now();
    return this.broadcast(room);
  }

  private submit(connId: string, round: unknown, targets: unknown): Outgoing[] {
    const ctx = this.ctx(connId);
    if (!ctx) return this.err(connId, "Odada değilsin");
    const { room, player } = ctx;
    const g = room.game;
    if (room.phase !== "playing" || !g) return this.err(connId, "Oyun sürmüyor");
    if (round !== g.round) return this.err(connId, "Bu tur kapandı");
    if (!g.history.has(player.id)) return this.err(connId, "Bu oyunda değilsin");
    if (!isValidTargets(targets, g.assetCount)) return this.err(connId, "Geçersiz dağılım");
    g.pending.set(player.id, targets.slice());
    room.lastActivity = this.now();
    return [...this.maybeAdvance(room), ...this.broadcast(room)];
  }

  private leave(connId: string): Outgoing[] {
    const ref = this.connToPlayer.get(connId);
    if (!ref) return [{ to: [connId], msg: { t: "left" } }];
    this.connToPlayer.delete(connId);
    const room = this.rooms.get(ref.code);
    const out: Outgoing[] = [{ to: [connId], msg: { t: "left" } }];
    if (!room) return out;
    if (room.phase === "lobby") room.players.delete(ref.playerId);
    else {
      const p = room.players.get(ref.playerId);
      if (p) p.connId = null; // oyun içindeyse kararları sıralamada kalır
    }
    if (room.players.size === 0) {
      this.rooms.delete(room.code);
      return out;
    }
    this.migrateHostIfNeeded(room);
    return [...out, ...this.maybeAdvance(room), ...this.broadcast(room)];
  }

  /** Bağlı herkes gönderdiyse turu bitir. */
  private maybeAdvance(room: Room): Outgoing[] {
    const g = room.game;
    if (room.phase !== "playing" || !g) return [];
    const active = [...room.players.values()].filter((p) => p.connId && g.history.has(p.id));
    if (active.length > 0 && active.every((p) => g.pending.has(p.id))) this.advance(room);
    return [];
  }

  /** Turu kapatır: göndermeyenler "değiştirmeden devam" (hepsi null) sayılır. */
  private advance(room: Room) {
    const g = room.game!;
    const hold: MpTargets = Array(g.assetCount).fill(null);
    for (const [id, hist] of g.history) hist.push(g.pending.get(id) ?? hold);
    g.pending.clear();
    g.round += 1;
    if (g.round >= g.rounds) room.phase = "finished";
    else g.deadline = this.now() + g.roundSeconds * 1000;
  }

  private migrateHostIfNeeded(room: Room) {
    const host = room.players.get(room.hostId);
    if (host?.connId) return;
    const next = [...room.players.values()].filter((p) => p.connId).sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (next) room.hostId = next.id;
  }

  private detach(connId: string) {
    if (this.connToPlayer.has(connId)) this.leave(connId);
  }

  private ctx(connId: string) {
    const ref = this.connToPlayer.get(connId);
    const room = ref && this.rooms.get(ref.code);
    const player = room && room.players.get(ref.playerId);
    return room && player ? { room, player } : null;
  }

  private toView(room: Room): RoomView {
    const g = room.game;
    return {
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      players: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, connected: !!p.connId })),
      game: g
        ? {
            scenarioId: g.scenarioId,
            seed: g.seed,
            assetCount: g.assetCount,
            rounds: g.rounds,
            roundSeconds: g.roundSeconds,
            round: g.round,
            deadline: g.deadline,
            submitted: [...g.pending.keys()],
            history: Object.fromEntries([...g.history].map(([id, h]) => [id, h.map((t) => t.slice())])),
          }
        : null,
      serverTime: this.now(),
    };
  }

  private broadcast(room: Room): Outgoing[] {
    const to = [...room.players.values()].map((p) => p.connId).filter((c): c is string => !!c);
    return to.length ? [{ to, msg: { t: "state", room: this.toView(room) } }] : [];
  }

  private err(connId: string, message: string): Outgoing[] {
    return [{ to: [connId], msg: { t: "error", message } }];
  }
}

function newId(): string {
  return randomId();
}

function validId(id: unknown): boolean {
  return typeof id === "string" && /^[A-Za-z0-9_-]{8,32}$/.test(id);
}

function uniqueName(name: string, room: Room): string {
  const taken = new Set([...room.players.values()].map((p) => p.name.toLocaleLowerCase("tr-TR")));
  if (!taken.has(name.toLocaleLowerCase("tr-TR"))) return name;
  for (let i = 2; ; i++) {
    const n = `${name.slice(0, 13)} ${i}`;
    if (!taken.has(n.toLocaleLowerCase("tr-TR"))) return n;
  }
}
