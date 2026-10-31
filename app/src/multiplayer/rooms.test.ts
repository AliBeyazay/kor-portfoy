import { describe, expect, it } from "vitest";
import type { RoomView, ServerMsg } from "./protocol";
import { RoomManager, type Outgoing } from "./rooms";

function setup() {
  let t = 1_000_000;
  const rm = new RoomManager(() => t);
  const advance = (ms: number) => (t += ms);
  return { rm, advance };
}

const lastState = (out: Outgoing[], conn: string): RoomView | null => {
  const msgs = out.filter((o) => o.to.includes(conn)).map((o) => o.msg).filter((m): m is Extract<ServerMsg, { t: "state" }> => m.t === "state");
  return msgs.length ? msgs[msgs.length - 1].room : null;
};
const welcome = (out: Outgoing[]) => out.find((o) => o.msg.t === "welcome")!.msg as Extract<ServerMsg, { t: "welcome" }>;
const error = (out: Outgoing[]) => out.find((o) => o.msg.t === "error")?.msg as Extract<ServerMsg, { t: "error" }> | undefined;
const START = { t: "start", scenarioId: "S-0001", seed: "abc12345", assetCount: 2, rounds: 2, roundSeconds: 60 } as const;

function twoPlayers() {
  const s = setup();
  const w1 = welcome(s.rm.handle("c1", { t: "create", name: "Ayşe" }));
  const w2 = welcome(s.rm.handle("c2", { t: "join", code: w1.code, name: "Mehmet" }));
  return { ...s, code: w1.code, a: w1.playerId, b: w2.playerId };
}

describe("oda yöneticisi", () => {
  it("oda kurar, katılır, oda sahibi başlatır", () => {
    const { rm, code, a } = twoPlayers();
    expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(rm.view(code)!.players).toHaveLength(2);
    expect(error(rm.handle("c2", START))?.message).toMatch(/oda sahibi/);
    const st = lastState(rm.handle("c1", START), "c2")!;
    expect(st.phase).toBe("playing");
    expect(st.hostId).toBe(a);
    expect(st.game!.round).toBe(0);
  });

  it("herkes gönderince tur ilerler; kararlar tur bitene kadar gizli", () => {
    const { rm, code, a, b } = twoPlayers();
    rm.handle("c1", START);
    const mid = lastState(rm.handle("c1", { t: "submit", round: 0, targets: [60, 40] }), "c2")!;
    expect(mid.game!.submitted).toEqual([a]);
    expect(mid.game!.history[a]).toEqual([]); // henüz görünmez
    const after = lastState(rm.handle("c2", { t: "submit", round: 0, targets: [null, 50] }), "c1")!;
    expect(after.game!.round).toBe(1);
    expect(after.game!.history).toEqual({ [a]: [[60, 40]], [b]: [[null, 50]] });
    expect(rm.view(code)!.game!.submitted).toEqual([]);
  });

  it("süre dolunca göndermeyen 'değiştirmeden devam' sayılır; son turda oyun biter", () => {
    const { rm, advance, code, b } = twoPlayers();
    rm.handle("c1", START);
    rm.handle("c1", { t: "submit", round: 0, targets: [100, 0] });
    advance(59_000);
    expect(rm.tick()).toEqual([]);
    advance(2_000);
    const st = lastState(rm.tick(), "c2")!;
    expect(st.game!.round).toBe(1);
    expect(st.game!.history[b]).toEqual([[null, null]]);
    advance(61_000);
    rm.tick();
    expect(rm.view(code)!.phase).toBe("finished");
  });

  it("geçersiz girdileri reddeder", () => {
    const { rm } = twoPlayers();
    rm.handle("c1", START);
    expect(error(rm.handle("c1", { t: "submit", round: 0, targets: [80, 80] }))).toBeDefined();
    expect(error(rm.handle("c1", { t: "submit", round: 0, targets: [10] }))).toBeDefined();
    expect(error(rm.handle("c1", { t: "submit", round: 3, targets: [10, 10] }))).toBeDefined();
    expect(error(rm.handle("c3", { t: "join", code: "ZZZZ", name: "x" }))).toBeDefined();
    expect(error(rm.handle("c3", { t: "create", name: "<>" }))).toBeDefined();
    expect(error(rm.handle("c3", null))).toBeDefined();
  });

  it("oyun başladıktan sonra yeni oyuncu katılamaz ama kopan oyuncu geri döner", () => {
    const { rm, code, b } = twoPlayers();
    rm.handle("c1", START);
    expect(error(rm.handle("c9", { t: "join", code, name: "Geç" }))).toBeDefined();
    rm.disconnect("c2");
    expect(rm.view(code)!.players.find((p) => p.id === b)!.connected).toBe(false);
    const back = welcome(rm.handle("c5", { t: "join", code, name: "Mehmet", playerId: b }));
    expect(back.playerId).toBe(b);
    expect(rm.view(code)!.players.find((p) => p.id === b)!.connected).toBe(true);
  });

  it("kopan oyuncuyu beklemeden tur ilerler ve oda sahipliği devredilir", () => {
    const { rm, code, b } = twoPlayers();
    rm.handle("c1", START);
    rm.handle("c2", { t: "submit", round: 0, targets: [50, 50] });
    rm.disconnect("c1");
    const v = rm.view(code)!;
    expect(v.game!.round).toBe(1);
    expect(v.hostId).toBe(b);
  });

  it("istenen oda kodunu kullanır, geçersizse yenisini üretir", () => {
    const { rm } = setup();
    expect(welcome(rm.handle("h1", { t: "create", name: "A", code: "QWER" })).code).toBe("QWER");
    expect(welcome(rm.handle("h2", { t: "create", name: "B", code: "QWER" })).code).not.toBe("QWER");
    expect(welcome(rm.handle("h3", { t: "create", name: "C", code: "io!!" })).code).toMatch(/^[A-HJ-NP-Z]{4}$/);
  });

  it("aynı isimleri ayırt eder ve 8 kişiyle sınırlar", () => {
    const { rm } = setup();
    const { code } = welcome(rm.handle("h", { t: "create", name: "Ali" }));
    rm.handle("x1", { t: "join", code, name: "ali" });
    expect(rm.view(code)!.players.map((p) => p.name)).toEqual(["Ali", "ali 2"]);
    for (let i = 2; i < 8; i++) rm.handle(`x${i}`, { t: "join", code, name: `P${i}` });
    expect(error(rm.handle("x9", { t: "join", code, name: "Fazla" }))?.message).toMatch(/dolu/);
  });
});
