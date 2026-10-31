import { describe, expect, it } from "vitest";
import { benchmarkValues } from "../engine";
import { CFG, makeScenario } from "../engine/__tests__/fixtures";
import type { RoomView, ServerMsg } from "./protocol";
import { HostCore } from "./session";
import { standings } from "./standings";

/** Bellek içi sahte bağlantılarla oda sahibi + iki uzak oyuncu. */
function setup() {
  let t = 0;
  const inbox: Record<string, ServerMsg[]> = { host: [], r1: [], r2: [] };
  const core = new HostCore((m) => inbox.host.push(m), () => t);
  for (const id of ["r1", "r2"]) core.addLink(id, { send: (m) => inbox[id].push(m), close: () => {} });
  const last = (id: string): RoomView => {
    const s = inbox[id].filter((m): m is Extract<ServerMsg, { t: "state" }> => m.t === "state");
    return s[s.length - 1].room;
  };
  return { core, inbox, last, advance: (ms: number) => (t += ms) };
}

describe("oda sahibi çekirdeği", () => {
  it("yerel ve uzak oyuncular aynı oda durumunu görür; tam oyun oynanır", () => {
    const { core, inbox, last } = setup();
    core.fromLocal({ t: "create", name: "Ev", code: "ABCD" });
    core.fromRemote("r1", { t: "join", code: "ABCD", name: "Bir" });
    core.fromRemote("r2", { t: "join", code: "ABCD", name: "İki" });
    expect(last("host").players.map((p) => p.name)).toEqual(["Ev", "Bir", "İki"]);
    expect(last("r2").players).toHaveLength(3);

    core.fromLocal({ t: "start", scenarioId: "TEST-1", seed: "abcd1234", assetCount: 4, rounds: 6, roundSeconds: 60 });
    const plans = {
      host: [25, 25, 25, 25],
      r1: [0, 0, 0, 0],
      r2: [100, 0, 0, 0],
    };
    for (let r = 0; r < 6; r++) {
      core.fromLocal({ t: "submit", round: r, targets: r === 0 ? plans.host : [null, null, null, null] });
      core.fromRemote("r1", { t: "submit", round: r, targets: plans.r1 });
      core.fromRemote("r2", { t: "submit", round: r, targets: r === 0 ? plans.r2 : [null, null, null, null] });
    }
    const room = last("r1");
    expect(room.phase).toBe("finished");
    expect(inbox.r2.some((m) => m.t === "welcome")).toBe(true);

    const s = makeScenario();
    const bench = benchmarkValues(s, CFG);
    const table = standings(s, CFG, bench, room.game!, room.players);
    expect(table).toHaveLength(3);
    table.forEach((x) => expect(x.score).not.toBeNull());
    // Eşit ağırlıklı oynayan oda sahibi benchmark ile aynı: tam 100
    expect(table.find((x) => x.name === "Ev")!.score).toBe(100);
    // Sıralama skora göre azalan
    expect(table.map((x) => x.score!)).toEqual([...table.map((x) => x.score!)].sort((a, b) => b - a));
  });

  it("tanımadığı bağlantıdan gelen mesajı yok sayar; kopan oyuncuyu işaretler", () => {
    const { core, last } = setup();
    core.fromLocal({ t: "create", name: "Ev", code: "ABCD" });
    core.fromRemote("yabanci", { t: "join", code: "ABCD", name: "X" });
    expect(last("host").players).toHaveLength(1);
    core.fromRemote("r1", { t: "join", code: "ABCD", name: "Bir" });
    core.drop("r1");
    expect(last("host").players.find((p) => p.name === "Bir")!.connected).toBe(false);
  });

  it("kapatınca herkese haber verir", () => {
    const { core, inbox } = setup();
    core.fromLocal({ t: "create", name: "Ev", code: "ABCD" });
    core.fromRemote("r1", { t: "join", code: "ABCD", name: "Bir" });
    core.close();
    expect(inbox.r1[inbox.r1.length - 1]).toEqual({ t: "closed" });
  });

  it("kalp atışını yalnızca uzak oyunculara gönderir", () => {
    const { core, inbox } = setup();
    core.fromLocal({ t: "create", name: "Ev", code: "ABCD" });
    core.ping();
    expect(inbox.r1[inbox.r1.length - 1]).toEqual({ t: "ping" });
    expect(inbox.r2[inbox.r2.length - 1]).toEqual({ t: "ping" });
    expect(inbox.host.some((m) => m.t === "ping")).toBe(false);
  });

  it("süre dolunca tick turu kapatır", () => {
    const { core, last, advance } = setup();
    core.fromLocal({ t: "create", name: "Ev", code: "ABCD" });
    core.fromRemote("r1", { t: "join", code: "ABCD", name: "Bir" });
    core.fromLocal({ t: "start", scenarioId: "TEST-1", seed: "abcd1234", assetCount: 4, rounds: 6, roundSeconds: 60 });
    advance(61_000);
    core.tick();
    expect(last("r1").game!.round).toBe(1);
  });
});
