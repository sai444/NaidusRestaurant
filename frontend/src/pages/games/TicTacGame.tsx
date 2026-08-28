import type { TttState } from "../../types";

type Props = {
  ttt: TttState;
  name: string;
  onPlay: (action: string, payload?: object) => Promise<void>;
};

const WINS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function winLine(board: string[]) {
  for (const line of WINS) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return line;
  }
  return [] as number[];
}

export default function TicTacGame({ ttt, name, onPlay }: Props) {
  const mark = ttt.x === name ? "x" : ttt.o === name ? "o" : null;
  const myTurn = !!mark && ttt.turn === mark && !ttt.winner && !!ttt.x && !!ttt.o;
  const line = ttt.winner && ttt.winner !== "draw" ? winLine(ttt.board) : [];

  return (
    <section className="rounded-2xl bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">Noughts &amp; Crosses</h3>
          <p className="text-sm opacity-60">Two people at this table — one sits as X, the other as O.</p>
        </div>
        <button onClick={() => onPlay("ttt_reset", { name })} className="text-xs underline opacity-60">
          Rematch
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["x", "o"] as const).map((m) => (
          <button
            key={m}
            onClick={() => onPlay("ttt_join", { name, mark: m })}
            className={`rounded-xl border px-3 py-2 text-left ${ttt[m] === name ? "border-[#c9a227] bg-[#c9a227]/15" : "border-black/10"}`}
          >
            <p className="font-display text-2xl uppercase">{m}</p>
            <p className="text-sm opacity-60">{ttt[m] || "Sit here"}</p>
          </button>
        ))}
      </div>

      {(!ttt.x || !ttt.o) && (
        <p className="mt-3 text-sm opacity-60">Waiting for the other person at this table to sit.</p>
      )}

      <div className="mx-auto mt-4 grid max-w-[260px] grid-cols-3 gap-0 overflow-hidden rounded-2xl border-4 border-[#1c1410] bg-[#1c1410]">
        {ttt.board.map((cell, i) => (
          <button
            key={i}
            disabled={!myTurn || !!cell}
            onClick={() => onPlay("ttt_play", { name, cell: i })}
            className={`grid aspect-square place-items-center border border-[#1c1410] font-display text-5xl disabled:opacity-100 ${
              line.includes(i) ? "bg-[#c9a227]/35" : "bg-[#f6efe4]"
            }`}
          >
            {cell === "x" ? (
              <span className="game-pop text-[#8b2e1f]">X</span>
            ) : cell === "o" ? (
              <span className="game-pop text-[#1d4e89]">O</span>
            ) : (
              ""
            )}
          </button>
        ))}
      </div>

      <p className="mt-3 text-sm">
        {ttt.winner === "draw"
          ? "Draw — rematch?"
          : ttt.winner
            ? `${ttt.winner} wins`
            : !ttt.x || !ttt.o
              ? "Waiting for both seats at this table"
              : myTurn
                ? "Your move"
                : `${ttt[ttt.turn]} to play`}
      </p>
    </section>
  );
}
