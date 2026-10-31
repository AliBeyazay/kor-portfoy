import { useMemo, useState } from "react";
import {
  compareRounds,
  encodeDuel,
  sanitizeName,
  trSignedPct,
  type DuelChallenge,
  type GameState,
  type Scenario,
} from "../engine";
import { storage } from "../storage/local";

/** Rakibin skorunu ve tur tur sonucu gösteren VS paneli. */
export function DuelVersus({
  rival,
  rivalState,
  rivalScore,
  myState,
  myScore,
  scenario,
}: {
  rival: DuelChallenge;
  rivalState: GameState;
  rivalScore: number;
  myState: GameState;
  myScore: number;
  scenario: Scenario;
}) {
  const rounds = useMemo(() => compareRounds(myState, rivalState), [myState, rivalState]);
  const upperName = rival.name.toLocaleUpperCase("tr-TR");
  const verdict = myScore > rivalScore ? "KAZANDIN!" : myScore < rivalScore ? `${upperName} KAZANDI` : "BERABERE";
  return (
    <div className="panel">
      <div className="breaking" style={{ animation: "none", background: myScore >= rivalScore ? "#1f8a3a" : "var(--red)" }}>
        ⚔ {verdict}
      </div>
      <div className="btn-row" style={{ justifyContent: "space-around", alignItems: "center", margin: "12px 0" }}>
        <div className="center">
          <div className="small muted">SEN</div>
          <div className="score-num" style={{ fontSize: 52 }}>{myScore}</div>
        </div>
        <div className="h2">VS</div>
        <div className="center">
          <div className="small muted">{upperName}</div>
          <div className="score-num" style={{ fontSize: 52 }}>{rivalScore}</div>
        </div>
      </div>
      <div className="stat-grid" style={{ gridTemplateColumns: "auto 1fr 1fr auto" }}>
        <span className="k">Tur</span>
        <span className="k">Sen</span>
        <span className="k">{rival.name}</span>
        <span />
        {rounds.map((r) => (
          <FragmentRow key={r.round} round={r.round} mine={r.mine} theirs={r.theirs} winner={r.winner} />
        ))}
      </div>
      <details className="small" style={{ marginTop: 8 }}>
        <summary>{rival.name} hangi kararları verdi?</summary>
        {rival.targets.map((t, i) => (
          <div key={i}>
            Tur {i + 1}:{" "}
            {t.every((w) => w === null)
              ? "değiştirmeden devam"
              : t.map((w, k) => (w === null ? null : `${scenario.assets[k].label} %${Math.round(w)}`)).filter(Boolean).join(" · ")}
          </div>
        ))}
      </details>
    </div>
  );
}

function FragmentRow({ round, mine, theirs, winner }: { round: number; mine: number; theirs: number; winner: string }) {
  return (
    <>
      <span>{round}</span>
      <span className={mine >= 0 ? "up" : "down"}>{trSignedPct(mine, 2)}</span>
      <span className={theirs >= 0 ? "up" : "down"}>{trSignedPct(theirs, 2)}</span>
      <span>{winner === "ben" ? "🟩" : winner === "rakip" ? "🟥" : "🟨"}</span>
    </>
  );
}

/** Kendi düello linkini oluşturma paneli. */
export function DuelCreate({
  date,
  scenario,
  state,
  seed,
  isRematch,
}: {
  date: string;
  scenario: Scenario;
  state: GameState;
  /** Serbest oyunun başkan tohumu (günlük oyunda yok). */
  seed?: string;
  isRematch: boolean;
}) {
  const [name, setName] = useState(() => storage.loadName());
  const [status, setStatus] = useState<"" | "ok" | "fail">("");
  const link = useMemo(() => {
    const code = encodeDuel({ date, scenarioId: scenario.id, name: name || "Rakip", targets: state.rounds.map((r) => r.targets), seed });
    return `${window.location.origin}${window.location.pathname}?duello=${code}`;
  }, [date, scenario.id, name, state.rounds, seed]);
  const text = `Başkan Dedi Ki düellosu! Aynı piyasada beni yenebilir misin?\n${link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("ok");
    } catch {
      setStatus("fail");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch {
      /* iptal veya desteklenmiyor */
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="panel">
      <h2 className="h2">{isRematch ? "RÖVANŞ İSTE" : "ARKADAŞINI DÜELLOYA ÇAĞIR"}</h2>
      <p className="small" style={{ marginTop: 6 }}>
        Arkadaşın aynı senaryoyu, aynı Başkan açıklamalarıyla oynar. Bitirince skorlarınız tur tur karşılaştırılır.
      </p>
      <label className="small">
        Adın:{" "}
        <input
          value={name}
          maxLength={16}
          onChange={(e) => {
            const v = sanitizeName(e.target.value);
            setName(v);
            storage.saveName(v);
          }}
          style={{ background: "#000", border: 0, boxShadow: "0 0 0 3px var(--frame)", padding: "4px 8px", width: 170 }}
          placeholder="Oyuncu"
        />
      </label>
      <div className="btn-row" style={{ marginTop: 12 }}>
        <button className="btn" onClick={copy}>
          {status === "ok" ? "LİNK KOPYALANDI ✔" : "DÜELLO LİNKİ"}
        </button>
        {canShare && (
          <button className="btn secondary" onClick={share}>
            PAYLAŞ
          </button>
        )}
      </div>
      {status === "fail" && <div className="share-box small" style={{ wordBreak: "break-all" }}>{link}</div>}
      <p className="small muted" style={{ marginBottom: 0 }}>
        Link sadece senin kararlarını taşır; arkadaşın sonucu görmeden oynar.
      </p>
    </div>
  );
}
