/**
 * Multiplayer bağlantısı (PeerJS, tarayıcıdan tarayıcıya).
 *
 * Oda sahibi: `baskan-dedi-ki-v1-<KOD>` kimliğiyle PeerJS'e kaydolur, HostCore'u (oda
 * yöneticisi) kendi sekmesinde çalıştırır. Diğer oyuncular bu kimliğe veri kanalı açar.
 * Eşleştirme için PeerJS'in ücretsiz bulut sunucusu (0.peerjs.com) kullanılır; oyun verisi
 * doğrudan tarayıcılar arasında akar. Oda sahibi sekmeyi kapatırsa oda kapanır.
 */
import Peer, { type DataConnection } from "peerjs";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMsg, MpTargets, RoomView, ServerMsg } from "./protocol";
import { newRoomCode } from "./rooms";
import { HostCore } from "./session";

const PEER_PREFIX = "baskan-dedi-ki-v1-";
const RETRY_MS = 3000;
const MAX_RETRIES = 10;
/** Oda sahibinin kimliği eşleştirme sunucusunda artık yoksa (sekme kapandı) bu kadar denemeden sonra vazgeç. */
const MAX_HOST_GONE_RETRIES = 2;
/** "closed" mesajının karşıya ulaşması için bağlantıları kapatmadan önce beklenen süre. */
const CLOSE_FLUSH_MS = 700;
/** Oda sahibi bu aralıkla kalp atışı gönderir; misafir bu kadar süre ses alamazsa bağlantıyı koptu sayar. */
const PING_EVERY_MS = 3000;
const SILENCE_LIMIT_MS = 8000;

export type MpStatus = "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "failed";

export interface MpState {
  status: MpStatus;
  role: "host" | "guest" | null;
  room: RoomView | null;
  myId: string | null;
  error: string | null;
  /** Yerel saat ile oda sahibinin saati arasındaki fark (ms). */
  clockOffset: number;
}

const INITIAL: MpState = { status: "idle", role: null, room: null, myId: null, error: null, clockOffset: 0 };

function savedPlayerId(code: string): string | undefined {
  try {
    return sessionStorage.getItem(`bdk:mp:pid:${code}`) ?? undefined;
  } catch {
    return undefined;
  }
}

function savePlayerId(code: string, id: string) {
  try {
    sessionStorage.setItem(`bdk:mp:pid:${code}`, id);
  } catch {
    /* yok say */
  }
}

function errorText(type: string): string {
  switch (type) {
    case "peer-unavailable":
      return "Oda bulunamadı. Kodu kontrol et ya da oda sahibinin sekmesinin açık olduğundan emin ol.";
    case "browser-incompatible":
      return "Tarayıcın bu bağlantı türünü desteklemiyor.";
    case "network":
    case "server-error":
    case "socket-error":
    case "socket-closed":
      return "Bağlantı sunucusuna ulaşılamadı. İnternet bağlantını kontrol et.";
    default:
      return "Bağlantı kurulamadı.";
  }
}

export function useMultiplayer() {
  const [state, setState] = useState<MpState>(INITIAL);
  const peerRef = useRef<Peer | null>(null);
  const hostRef = useRef<HostCore | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const tickRef = useRef<number | null>(null);
  const retryRef = useRef<number | null>(null);
  const closingRef = useRef(false);

  const onServerMsg = useCallback((msg: ServerMsg, code: string) => {
    if (!msg || typeof msg !== "object") return;
    switch (msg.t) {
      case "welcome":
        savePlayerId(code, msg.playerId);
        setState((s) => ({ ...s, myId: msg.playerId, status: "connected", error: null }));
        break;
      case "state":
        setState((s) => ({ ...s, room: msg.room, status: "connected", clockOffset: msg.room.serverTime - Date.now() }));
        break;
      case "error":
        setState((s) => ({ ...s, error: msg.message }));
        break;
      case "closed":
        closingRef.current = true;
        setState((s) => ({ ...s, status: "closed", error: "Oda sahibi odayı kapattı." }));
        break;
      case "left":
      case "ping":
        break;
    }
  }, []);

  const teardown = useCallback(() => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    if (retryRef.current) window.clearTimeout(retryRef.current);
    tickRef.current = null;
    retryRef.current = null;
    hostRef.current?.close();
    hostRef.current = null;
    try {
      connRef.current?.close();
    } catch {
      /* yok say */
    }
    connRef.current = null;
    peerRef.current?.destroy();
    peerRef.current = null;
  }, []);

  useEffect(() => teardown, [teardown]);

  /** Odayı kur: boş bir kod bulunana kadar dener. */
  const create = useCallback(
    (name: string, attempt = 0) => {
      teardown();
      closingRef.current = false;
      const code = newRoomCode();
      setState({ ...INITIAL, status: "connecting", role: "host" });
      const peer = new Peer(PEER_PREFIX + code, { debug: 0 });
      peerRef.current = peer;
      peer.on("open", () => {
        const core = new HostCore((m) => onServerMsg(m, code));
        hostRef.current = core;
        core.fromLocal({ t: "create", name, code, playerId: savedPlayerId(code) });
        let n = 0;
        tickRef.current = window.setInterval(() => {
          core.tick();
          if (++n % Math.round(PING_EVERY_MS / 1000) === 0) core.ping();
        }, 1000);
      });
      let seq = 0;
      peer.on("connection", (conn) => {
        const id = `${conn.peer}#${++seq}`;
        conn.on("open", () => hostRef.current?.addLink(id, { send: (m) => conn.send(m), close: () => conn.close() }));
        conn.on("data", (d) => hostRef.current?.fromRemote(id, d));
        conn.on("close", () => hostRef.current?.drop(id));
        conn.on("error", () => hostRef.current?.drop(id));
      });
      peer.on("disconnected", () => {
        // Eşleştirme sunucusundan koptuk; açık veri kanalları çalışmaya devam eder
        if (!closingRef.current && !peer.destroyed) peer.reconnect();
      });
      peer.on("error", (err: { type: string }) => {
        if (err.type === "unavailable-id" && attempt < 5) return create(name, attempt + 1);
        if (!hostRef.current) setState((s) => ({ ...s, status: "failed", error: errorText(err.type) }));
      });
    },
    [onServerMsg, teardown],
  );

  /** Koda göre odaya katıl; bağlantı koparsa birkaç kez yeniden dener. */
  const join = useCallback(
    (rawCode: string, name: string) => {
      teardown();
      closingRef.current = false;
      const code = rawCode.trim().toUpperCase();
      setState({ ...INITIAL, status: "connecting", role: "guest" });
      const peer = new Peer({ debug: 0 });
      peerRef.current = peer;
      let everConnected = false;
      let retries = 0;
      let hostGone = 0;
      let lastHeard = Date.now();
      let open = false;

      const scheduleRetry = () => {
        if (retryRef.current) window.clearTimeout(retryRef.current);
        retryRef.current = window.setTimeout(connect, RETRY_MS);
      };

      const connect = () => {
        if (closingRef.current) return;
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: "json" });
        connRef.current = conn;
        conn.on("open", () => {
          everConnected = true;
          open = true;
          retries = 0;
          hostGone = 0;
          lastHeard = Date.now();
          const msg: ClientMsg = { t: "join", code, name, playerId: savedPlayerId(code) };
          conn.send(msg);
        });
        conn.on("data", (d) => {
          lastHeard = Date.now();
          onServerMsg(d as ServerMsg, code);
        });
        conn.on("close", () => {
          if (connRef.current === conn) open = false;
          if (closingRef.current || connRef.current !== conn) return;
          if (retries >= MAX_RETRIES) {
            setState((s) => ({ ...s, status: "failed", error: "Oda sahibiyle bağlantı koptu." }));
            return;
          }
          retries++;
          setState((s) => ({ ...s, status: "reconnecting" }));
          scheduleRetry();
        });
      };

      // Oda sahibinden uzun süre ses gelmezse (sekmesi aniden kapandıysa) bağlantıyı koptu say
      tickRef.current = window.setInterval(() => {
        if (open && !closingRef.current && Date.now() - lastHeard > SILENCE_LIMIT_MS) {
          open = false;
          connRef.current?.close();
        }
      }, 1000);

      peer.on("open", connect);
      peer.on("disconnected", () => {
        if (!closingRef.current && !peer.destroyed) peer.reconnect();
      });
      peer.on("error", (err: { type: string }) => {
        if (closingRef.current) return;
        if (err.type === "peer-unavailable" && everConnected) {
          // Oda sahibinin kimliği artık yok: sekmesi kapanmış olabilir. Kısa bir denemeden sonra odayı kapalı say.
          if (++hostGone > MAX_HOST_GONE_RETRIES) {
            closingRef.current = true;
            if (retryRef.current) window.clearTimeout(retryRef.current);
            setState((s) => ({ ...s, status: "closed", error: "Oda sahibi oyundan ayrıldı." }));
          } else {
            setState((s) => ({ ...s, status: "reconnecting" }));
            scheduleRetry();
          }
          return;
        }
        setState((s) => ({ ...s, status: "failed", error: errorText(err.type) }));
      });
    },
    [onServerMsg, teardown],
  );

  const send = useCallback((msg: ClientMsg) => {
    if (hostRef.current) hostRef.current.fromLocal(msg);
    else connRef.current?.send(msg);
  }, []);

  const start = useCallback(
    (opts: { scenarioId: string; seed: string; assetCount: number; rounds: number; roundSeconds: number }) => send({ t: "start", ...opts }),
    [send],
  );
  const submit = useCallback((round: number, targets: MpTargets) => send({ t: "submit", round, targets }), [send]);

  /**
   * Odadan çık (oda sahibiyse odayı kapat). Mesajların karşıya ulaşması için bağlantılar
   * kısa bir süre açık tutulur; dönen söz bu süre dolunca tamamlanır.
   */
  const leave = useCallback((): Promise<void> => {
    closingRef.current = true;
    if (tickRef.current) window.clearInterval(tickRef.current);
    if (retryRef.current) window.clearTimeout(retryRef.current);
    tickRef.current = null;
    retryRef.current = null;
    if (hostRef.current) {
      hostRef.current.close();
      hostRef.current = null;
    } else {
      try {
        connRef.current?.send({ t: "leave" } satisfies ClientMsg);
      } catch {
        /* yok say */
      }
    }
    setState(INITIAL);
    return new Promise((resolve) =>
      window.setTimeout(() => {
        teardown();
        resolve();
      }, CLOSE_FLUSH_MS),
    );
  }, [teardown]);

  const clearError = useCallback(() => setState((s) => ({ ...s, error: null })), []);

  return { ...state, create, join, start, submit, leave, clearError };
}
