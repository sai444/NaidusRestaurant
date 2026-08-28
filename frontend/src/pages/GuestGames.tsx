import { useEffect, useState } from "react";
import type { GameRoom } from "../types";
import CricketGame from "./games/CricketGame";
import LudoGame from "./games/LudoGame";
import SnakesGame from "./games/SnakesGame";
import TicTacGame from "./games/TicTacGame";

type Props = {
  token: string;
  room: GameRoom | null;
  name: string;
  setName: (n: string) => void;
  onPlay: (action: string, payload?: object) => Promise<void>;
  tableLabel?: string;
};

type GameId = "ludo" | "snakes" | "ttt" | "cricket" | "party";

const PICKS: { id: GameId; title: string; blurb: string; live?: (room: GameRoom) => boolean }[] = [
  { id: "ludo", title: "Ludo", blurb: "Classic 2–4. Six to leave the yard.", live: (r) => r.ludo?.status === "playing" },
  { id: "snakes", title: "Snakes & Ladders", blurb: "Race to 100 on this table.", live: (r) => r.snakes?.status === "playing" },
  { id: "ttt", title: "Noughts & Crosses", blurb: "Quick X and O while dum rests.", live: (r) => !!r.ttt?.x && !!r.ttt?.o && !r.ttt?.winner },
  { id: "cricket", title: "Hand cricket", blurb: "Pick 1–6. Same number, you're out.", live: (r) => r.cricket?.status === "playing" },
  { id: "party", title: "Party table", blurb: "Who pays, trivia, rather, lucky wheel." },
];

export default function GuestGames({ room, name, setName, onPlay, tableLabel }: Props) {
  const [game, setGame] = useState<GameId>("ludo");
  if (!room) return <p className="px-4 py-6 opacity-60">Loading the courtyard games…</p>;

  const join = () => onPlay("join", { name: name || "Guest" });
  const tablePeople = room.players.filter((p) => !p.startsWith("Bot "));
  const label = tableLabel || [room.table, room.table_name].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6 px-4 py-4">
      <div className="rounded-2xl bg-[#1c1410] p-4 text-[#f6efe4]">
        <p className="text-xs tracking-[0.3em] text-[#c9a227]">{label ? `TABLE ${label}` : "TABLE LOUNGE"}</p>
        <h2 className="font-display text-2xl">This table only</h2>
        <p className="mt-1 text-sm text-white/55">
          Games stay on this QR. Sit in with your name — others at this table join from their own phones on the same stand.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            className="flex-1 rounded-xl bg-white/10 px-3 py-2"
            placeholder="Your name at the table"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button onClick={join} className="rounded-xl bg-[#c9a227] px-4 text-[#1c1410] font-semibold">
            Sit in
          </button>
        </div>
        <p className="mt-3 text-sm text-white/60">
          At this table: {tablePeople.join(", ") || "waiting for someone to sit in"}
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {PICKS.map((p) => {
          const live = p.live?.(room);
          return (
            <button
              key={p.id}
              onClick={() => setGame(p.id)}
              className={`min-w-[9.5rem] shrink-0 rounded-2xl px-3 py-3 text-left ${
                game === p.id ? "bg-[#1c1410] text-[#f6efe4]" : "bg-white"
              }`}
            >
              <p className="font-display text-lg leading-tight">{p.title}</p>
              <p className={`mt-1 text-[11px] ${game === p.id ? "text-white/55" : "opacity-55"}`}>{p.blurb}</p>
              {live && <p className="mt-2 text-[10px] uppercase tracking-widest text-[#c9a227]">In play</p>}
            </button>
          );
        })}
      </div>

      {game === "ludo" && room.ludo && <LudoGame ludo={room.ludo} name={name || "Guest"} onPlay={onPlay} />}
      {game === "snakes" && room.snakes && <SnakesGame snakes={room.snakes} name={name || "Guest"} onPlay={onPlay} />}
      {game === "ttt" && room.ttt && <TicTacGame ttt={room.ttt} name={name || "Guest"} onPlay={onPlay} />}
      {game === "cricket" && room.cricket && (
        <CricketGame cricket={room.cricket} name={name || "Guest"} onPlay={onPlay} />
      )}
      {game === "party" && <PartyTable room={room} name={name} onPlay={onPlay} />}
    </div>
  );
}

function useDelayed<T>(value: T, dep: unknown, ms: number) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setShown(value), reduce ? 0 : ms);
    return () => window.clearTimeout(t);
  }, [value, dep, ms]);
  return shown;
}

function PartyTable({
  room,
  name,
  onPlay,
}: {
  room: GameRoom;
  name: string;
  onPlay: (action: string, payload?: object) => Promise<void>;
}) {
  const prizes = [
    "10% off dessert",
    "Free filter coffee",
    "Try again",
    "Complimentary papad",
    "5% off bill",
    "Chef's sweet surprise",
    "Better luck",
    "Priority dessert",
  ];
  const wheelColors = ["#8b2e1f", "#c9a227", "#2f5d3a", "#1d4e89", "#8b2e1f", "#c9a227", "#2f5d3a", "#1d4e89"];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-4">
        <h3 className="font-display text-xl">Who pays?</h3>
        <p className="text-sm opacity-60">Only people sitting at this table. Add names if someone here has no phone.</p>
        <textarea
          className="mt-3 w-full rounded-xl border border-black/10 p-2 text-sm"
          placeholder="People at this table, one per line"
          defaultValue={(room.spin.names.length ? room.spin.names : room.players).join("\n")}
          onBlur={(e) =>
            onPlay("spin_set_names", { names: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })
          }
        />
        <div className="relative mx-auto mt-4 h-40 w-40">
          <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-[#8b2e1f]" />
          <div
            className="grid h-full w-full place-items-center rounded-full bg-[#f6efe4] text-6xl shadow-inner"
            style={{
              transform: `rotate(${room.spin.angle}deg)`,
              transition: "transform 1.2s cubic-bezier(.15,.8,.2,1)",
            }}
          >
            🍾
          </div>
        </div>
        <button
          onClick={() => onPlay("spin_pay", { name })}
          className="mt-3 rounded-full bg-[#8b2e1f] px-4 py-2 text-white"
        >
          Spin
        </button>
        {room.spin.result && (
          <p className="font-display mt-4 text-3xl text-[#8b2e1f]">{room.spin.result} pays</p>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4">
        <h3 className="font-display text-xl">Andhra trivia</h3>
        <p className="mt-2 font-medium">{room.trivia.question}</p>
        <div className="mt-3 grid gap-2">
          {room.trivia.options.map((opt, i) => {
            const mine = room.trivia.answered[name];
            const show = room.trivia.revealed;
            const correct = i === room.trivia.answer;
            return (
              <button
                key={opt}
                disabled={mine !== undefined}
                onClick={() => onPlay("trivia_answer", { name, choice: i })}
                className={`rounded-xl border px-3 py-2 text-left ${
                  show && correct
                    ? "border-[#2f5d3a] bg-[#2f5d3a]/10"
                    : mine === i
                      ? "border-[#c9a227] bg-[#c9a227]/15"
                      : "border-black/10"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={() => onPlay("trivia_reveal", { name })} className="rounded-full border px-3 py-1 text-sm">
            Reveal
          </button>
          <button onClick={() => onPlay("trivia_next", { name })} className="rounded-full border px-3 py-1 text-sm">
            Next question
          </button>
        </div>
        <p className="mt-3 text-sm opacity-70">
          Scores:{" "}
          {Object.entries(room.trivia.scores)
            .map(([n, s]) => `${n} ${s}`)
            .join(" · ") || "—"}
        </p>
      </section>

      <section className="rounded-2xl bg-white p-4">
        <h3 className="font-display text-xl">Would you rather</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["left", "right"] as const).map((side) => (
            <button
              key={side}
              onClick={() => onPlay("rather_vote", { name, side })}
              className="rounded-2xl bg-[#f6efe4] p-4 text-left"
            >
              <p className="font-medium">{room.rather[side]}</p>
              <p className="mt-3 text-sm text-[#8b2e1f]">{room.rather.votes[side].length} votes</p>
              <p className="text-xs opacity-50">{room.rather.votes[side].join(", ")}</p>
            </button>
          ))}
        </div>
        <button onClick={() => onPlay("rather_next", { name })} className="mt-3 text-sm underline">
          New dilemma
        </button>
      </section>

      <section className="rounded-2xl bg-white p-4">
        <h3 className="font-display text-xl">Lucky wheel</h3>
        <p className="text-sm opacity-60">Staff can honour a free coffee or a small dessert discount.</p>
        <div className="relative mx-auto mt-4 h-56 w-56">
          <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[16px] border-x-transparent border-t-[#1c1410]" />
          <div
            className="h-full w-full rounded-full border-8 border-[#1c1410] shadow-lg"
            style={{
              background: `conic-gradient(${prizes
                .map((_, i) => `${wheelColors[i]} ${i * 45}deg ${(i + 1) * 45}deg`)
                .join(", ")})`,
              transform: `rotate(${room.wheel.angle}deg)`,
              transition: "transform 1.6s cubic-bezier(.15,.8,.2,1)",
            }}
          />
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="rounded-full bg-white px-3 py-1 font-display text-sm shadow">{room.wheel.result?.label || "Spin"}</span>
          </div>
        </div>
        <button
          onClick={() => onPlay("wheel_spin", { name })}
          className="mt-4 rounded-full bg-[#c9a227] px-5 py-2 font-semibold text-[#1c1410]"
        >
          Spin the wheel
        </button>
        <ul className="mt-3 text-sm opacity-60">
          {room.wheel.history.map((h, i) => (
            <li key={i}>
              {h.by}: {h.label}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

