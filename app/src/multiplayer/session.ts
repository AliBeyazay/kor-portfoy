/**
 * Oda sahibinin tarayıcısında çalışan çekirdek: RoomManager'ı bağlantılara bağlar.
 * Ağ katmanından (PeerJS) bağımsızdır; bağlantılar `Link` arayüzüyle verilir.
 * Oda sahibinin kendi oyuncusu "host" bağlantı kimliğini kullanır.
 */
import type { ClientMsg, ServerMsg } from "./protocol";
import { RoomManager, type Outgoing } from "./rooms";

export const HOST_CONN = "host";

export interface Link {
  send(msg: ServerMsg): void;
  close(): void;
}

export class HostCore {
  readonly rm: RoomManager;
  private links = new Map<string, Link>();

  constructor(
    private toLocal: (msg: ServerMsg) => void,
    now: () => number = Date.now,
  ) {
    this.rm = new RoomManager(now);
  }

  addLink(connId: string, link: Link) {
    this.links.set(connId, link);
  }

  /** Uzak oyuncudan gelen mesaj (güvenilmeyen girdi; RoomManager doğrular). */
  fromRemote(connId: string, data: unknown) {
    if (!this.links.has(connId)) return;
    this.dispatch(this.rm.handle(connId, data));
  }

  fromLocal(msg: ClientMsg) {
    this.dispatch(this.rm.handle(HOST_CONN, msg));
  }

  drop(connId: string) {
    this.links.delete(connId);
    this.dispatch(this.rm.disconnect(connId));
  }

  tick() {
    this.dispatch(this.rm.tick());
  }

  /** Odayı kapatır: herkese haber verir ve bağlantıları keser. */
  close() {
    for (const link of this.links.values()) {
      try {
        link.send({ t: "closed" });
        link.close();
      } catch {
        /* zaten kopmuş */
      }
    }
    this.links.clear();
  }

  private dispatch(out: Outgoing[]) {
    for (const o of out) {
      for (const to of o.to) {
        if (to === HOST_CONN) this.toLocal(o.msg);
        else {
          try {
            this.links.get(to)?.send(o.msg);
          } catch {
            /* gönderilemeyen bağlantı, kapanınca drop edilir */
          }
        }
      }
    }
  }
}
