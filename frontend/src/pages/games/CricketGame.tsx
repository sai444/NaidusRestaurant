import type { CricketState } from "../../types";

type Props = {
  cricket: CricketState;
  name: string;
  onPlay: (action: string, payload?: object) => Promise<void>;
};

export default function CricketGame({ cricket, name, onPlay }: Props) {
  const seat = cricket.a === name ? "a" : cricket.b === name ? "b" : null;
  const batting = cricket[cricket.batsman];
  const bowling = cricket[cricket.batsman === "a" ? "b" : "a"];
  const picked = seat ? Boolean(cricket.ready?.[seat]) : false;
  const canPick = cricket.status === "playing" && !!seat && !picked && !cricket.winner;

  return (
    <section className="rounded-2xl bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">Hand cricket</h3>
          <p className="text-sm opacity-60">Two people at this table. Both flash 1–6. Same number and the batter is out.</p>
        </div>
        {cricket.status !== "lobby" && (
          <button onClick={() => onPlay("cricket_reset", { name })} className="text-xs underline opacity-60">
            New match
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["a", "b"] as const).map((s) => (
          <button
            key={s}
            onClick={() => onPlay("cricket_join", { name, seat: s })}
            disabled={cricket.status === "playing" && cricket[s] !== name && !!cricket[s]}
            className={`rounded-xl border px-3 py-2 text-left disabled:opacity-70 ${
              cricket[s] === name ? "border-[#c9a227] bg-[#c9a227]/15" : "border-black/10"
            }`}
          >
            <p className="text-xs uppercase tracking-widest opacity-50">{s === "a" ? "Batter first" : "Bowl first"}</p>
            <p className="font-medium">{cricket[s] || "Sit here"}</p>
            <p className="font-display text-2xl">{cricket.scores[s]}</p>
            {cricket.status === "playing" && cricket.ready?.[s] && !cricket.winner && (
              <p className="text-xs text-[#2f5d3a]">Hand ready</p>
            )}
          </button>
        ))}
      </div>

      {cricket.status === "lobby" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => onPlay("cricket_start", { name })}
            disabled={!cricket.a || !cricket.b || cricket.a.startsWith("Bot ") || cricket.b.startsWith("Bot ")}
            className="rounded-full bg-[#1c1410] px-4 py-2 text-sm text-white disabled:opacity-40"
          >
            Start match
          </button>
          {(!cricket.a || !cricket.b) && (
            <p className="text-sm opacity-60">Need a batter and a bowler from this table.</p>
          )}
        </div>
      )}

      {cricket.status !== "lobby" && (
        <div className="mt-3 rounded-xl bg-[#f6efe4] p-3 text-sm">
          {cricket.winner === "draw" ? (
            <p className="font-display text-2xl">Tie game</p>
          ) : cricket.winner ? (
            <p className="font-display text-2xl text-[#2f5d3a]">{cricket.winner} wins</p>
          ) : (
            <>
              <p>
                Innings {cricket.innings} · <span className="font-semibold">{batting}</span> batting
                {bowling ? ` · ${bowling} bowling` : ""}
              </p>
              {cricket.target ? <p className="opacity-60">Need {cricket.target} to win</p> : null}
            </>
          )}
          {cricket.last && (
            <div key={`${cricket.last.a}-${cricket.last.b}-${cricket.log[cricket.log.length - 1] || ""}`} className="mt-3 flex gap-3">
              <Hand n={cricket.last.a} label={cricket.a || "A"} />
              <Hand n={cricket.last.b} label={cricket.b || "B"} />
            </div>
          )}
        </div>
      )}

      {cricket.status === "playing" && !cricket.winner && (
        <div className="mt-3">
          <p className="text-sm opacity-60">
            {!seat ? "Watching this match" : picked ? "Waiting for the other hand…" : "Show a number"}
          </p>
          <div className="mt-2 grid grid-cols-6 gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                disabled={!canPick}
                onClick={() => onPlay("cricket_pick", { name, n })}
                className="rounded-xl bg-[#8b2e1f] py-4 font-display text-2xl text-white shadow-[0_4px_0_#5c1c14] disabled:opacity-30 enabled:active:translate-y-0.5 enabled:active:shadow-none"
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {cricket.log.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs opacity-60">
          {cricket.log.slice().reverse().map((line, i) => (
            <li key={`${i}-${line}`}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Hand({ n, label }: { n: number; label: string }) {
  return (
    <div className="game-pop flex-1 rounded-xl bg-white p-3 text-center">
      <p className="text-[10px] uppercase tracking-widest opacity-50">{label}</p>
      <p className="font-display text-4xl">{n}</p>
    </div>
  );
}
