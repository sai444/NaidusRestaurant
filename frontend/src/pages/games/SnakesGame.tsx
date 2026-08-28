import Dice from "./Dice";
import type { SnakesState } from "../../types";
import { LADDERS, LUDO_THEME, SNAKES, type Color } from "./shared";

type Props = {
  snakes: SnakesState;
  name: string;
  onPlay: (action: string, payload?: object) => Promise<void>;
};

function squareNumber(row: number, col: number) {
  const fromBottom = 9 - row;
  const ltr = fromBottom % 2 === 0;
  return fromBottom * 10 + (ltr ? col + 1 : 10 - col);
}

function squarePos(n: number) {
  const fromBottom = Math.floor((n - 1) / 10);
  const row = 9 - fromBottom;
  const offset = (n - 1) % 10;
  const ltr = fromBottom % 2 === 0;
  const col = ltr ? offset : 9 - offset;
  return { row, col, x: col + 0.5, y: row + 0.5 };
}

const BOARD_COLORS = ["#f6efe4", "#efe4cc", "#e8d5b5", "#f3eadc"];

export default function SnakesGame({ snakes, name, onPlay }: Props) {
  const joined = snakes.pawns.some((p) => p.name === name);
  const current = snakes.pawns[snakes.turn];
  const myTurn = snakes.status === "playing" && current?.name === name && !snakes.winner;

  const bySquare: Record<number, typeof snakes.pawns> = {};
  for (const pawn of snakes.pawns) {
    if (pawn.pos < 1) continue;
    (bySquare[pawn.pos] ||= []).push(pawn);
  }

  return (
    <section className="rounded-2xl bg-white p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">Snakes &amp; Ladders</h3>
          <p className="text-sm opacity-60">Race to 100 with people at this table. Exact roll to finish.</p>
        </div>
        {snakes.status !== "lobby" && (
          <button onClick={() => onPlay("snakes_reset", { name })} className="text-xs underline opacity-60">
            New game
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!joined && snakes.pawns.length < 4 && snakes.status !== "finished" && (
          <button
            onClick={() => onPlay("snakes_join", { name })}
            className="rounded-full bg-[#2f5d3a] px-4 py-2 text-sm text-white"
          >
            Join board
          </button>
        )}
        {snakes.status === "lobby" && (
          <>
            <button
              onClick={() => onPlay("snakes_start", { name })}
              disabled={snakes.pawns.filter((p) => !p.name.startsWith("Bot ")).length < 2}
              className="rounded-full bg-[#1c1410] px-4 py-2 text-sm text-white disabled:opacity-40"
            >
              Start race
            </button>
            {snakes.pawns.filter((p) => !p.name.startsWith("Bot ")).length < 2 && (
              <p className="w-full text-sm opacity-60">Need two people at this table. The other phone scans this QR and taps Join board.</p>
            )}
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {snakes.pawns.map((p) => (
          <span
            key={p.name}
            className="rounded-full px-3 py-1 text-white"
            style={{ background: LUDO_THEME[(p.color as Color) || "red"].fill }}
          >
            {p.name} · {p.pos || "start"}
          </span>
        ))}
        {snakes.pawns.length === 0 && <span className="opacity-50">Nobody on the board yet</span>}
      </div>

      {snakes.status !== "lobby" && (
        <>
          <div className="mt-4 flex items-center gap-4 rounded-2xl bg-[#f6efe4] p-3">
            <Dice
              value={snakes.dice}
              disabled={!myTurn}
              waiting={myTurn}
              onClick={() => onPlay("snakes_roll", { name })}
              label="Roll snakes dice"
            />
            <div className="text-sm">
              {snakes.winner ? (
                <p className="font-display text-2xl text-[#2f5d3a]">{snakes.winner} reached 100</p>
              ) : (
                <p>
                  Turn: <span className="font-semibold">{current?.name}</span>
                  {snakes.dice ? ` · rolled ${snakes.dice}` : myTurn ? " — tap the dice" : " — waiting"}
                </p>
              )}
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-xl border border-black/10">
            <div className="grid aspect-square w-full grid-cols-10">
              {Array.from({ length: 10 }, (_, row) =>
                Array.from({ length: 10 }, (_, col) => {
                  const n = squareNumber(row, col);
                  const snake = SNAKES[n];
                  const ladder = LADDERS[n];
                  return (
                    <div
                      key={n}
                      className={`relative border p-[2px] text-[8px] leading-none sm:text-[10px] ${
                        snakes.landed === n ? "border-[#c9a227] ring-2 ring-[#c9a227]/70" : "border-black/5"
                      }`}
                      style={{ background: snake ? "#f3d6d0" : ladder ? "#d7eadc" : BOARD_COLORS[n % 4] }}
                    >
                      <span className="font-semibold opacity-55">{n}</span>
                    </div>
                  );
                }),
              )}
            </div>
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 10 10">
              {Object.entries(LADDERS).map(([from, to]) => {
                const a = squarePos(Number(from));
                const b = squarePos(Number(to));
                return (
                  <g key={`l${from}`}>
                    <line x1={a.x - 0.12} y1={a.y} x2={b.x - 0.12} y2={b.y} stroke="#2f5d3a" strokeWidth="0.08" />
                    <line x1={a.x + 0.12} y1={a.y} x2={b.x + 0.12} y2={b.y} stroke="#2f5d3a" strokeWidth="0.08" />
                  </g>
                );
              })}
              {Object.entries(SNAKES).map(([from, to]) => {
                const a = squarePos(Number(from));
                const b = squarePos(Number(to));
                const mx = (a.x + b.x) / 2 + 0.35;
                const my = (a.y + b.y) / 2;
                return (
                  <path
                    key={`s${from}`}
                    d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                    fill="none"
                    stroke="#8b2e1f"
                    strokeWidth="0.14"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 z-[1]">
              {snakes.pawns
                .filter((p) => p.pos >= 1)
                .map((p) => {
                  const { row, col } = squarePos(p.pos);
                  const stack = bySquare[p.pos] || [];
                  const i = Math.max(0, stack.findIndex((x) => x.name === p.name));
                  return (
                    <span
                      key={p.name}
                      className="game-token absolute h-[9%] w-[9%] rounded-full border-2 border-white shadow"
                      style={{
                        background: LUDO_THEME[(p.color as Color) || "red"].fill,
                        left: `${col * 10 + 5.5 + i * 1.2}%`,
                        top: `${row * 10 + 5.5}%`,
                      }}
                    />
                  );
                })}
            </div>
          </div>
        </>
      )}

      {snakes.log.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs opacity-60">
          {snakes.log.slice().reverse().map((line, i) => (
            <li key={`${i}-${line}`}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
