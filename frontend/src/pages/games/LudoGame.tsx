import Dice from "./Dice";
import type { LudoState } from "../../types";
import {
  LUDO_COLORS,
  LUDO_PATH,
  LUDO_SAFE,
  LUDO_START,
  LUDO_THEME,
  LUDO_YARD,
  tokenCell,
  type Color,
} from "./shared";

type Props = {
  ludo: LudoState;
  name: string;
  onPlay: (action: string, payload?: object) => Promise<void>;
};

function cellKind(r: number, c: number): string {
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return "center";
  if (c === 7 && r >= 9 && r <= 13) return "home-red";
  if (r === 7 && c >= 1 && c <= 5) return "home-green";
  if (c === 7 && r >= 1 && r <= 5) return "home-yellow";
  if (r === 7 && c >= 9 && c <= 13) return "home-blue";
  if (r < 6 && c < 6) return "yard-green";
  if (r < 6 && c > 8) return "yard-yellow";
  if (r > 8 && c < 6) return "yard-red";
  if (r > 8 && c > 8) return "yard-blue";
  if ((r >= 6 && r <= 8) || (c >= 6 && c <= 8)) return "path";
  return "void";
}

function cellFill(r: number, c: number, kind: string) {
  const yard = (edge: boolean, ink: string) => (edge ? ink : "#fbf6ee");
  if (kind === "yard-red") return yard(r === 9 || r === 14 || c === 0 || c === 5, "#8b2e1f");
  if (kind === "yard-green") return yard(r === 0 || r === 5 || c === 0 || c === 5, "#2f5d3a");
  if (kind === "yard-yellow") return yard(r === 0 || r === 5 || c === 9 || c === 14, "#c9a227");
  if (kind === "yard-blue") return yard(r === 9 || r === 14 || c === 9 || c === 14, "#1d4e89");
  if (kind === "home-red") return "#8b2e1f";
  if (kind === "home-green") return "#2f5d3a";
  if (kind === "home-yellow") return "#c9a227";
  if (kind === "home-blue") return "#1d4e89";
  if (kind === "center") {
    if (r === 6) return "#c9a227";
    if (r === 8) return "#8b2e1f";
    if (c === 6) return "#2f5d3a";
    if (c === 8) return "#1d4e89";
    return "#1c1410";
  }
  if (kind === "path") return (r + c) % 2 ? "#fffdf8" : "#f3eadc";
  return "#3a241c";
}

function posLabel(pos: number) {
  if (pos < 0) return "in the yard";
  if (pos === 0) return "on start";
  if (pos >= 56) return "home";
  if (pos >= 51) return `home lane ${pos - 50}`;
  return `square ${pos}`;
}

export default function LudoGame({ ludo, name, onPlay }: Props) {
  const myColor = (LUDO_COLORS.find((c) => ludo.seats[c] === name) || null) as Color | null;
  const myTurn = ludo.status === "playing" && myColor === ludo.turn && !ludo.winner;
  const humans = LUDO_COLORS.filter((c) => ludo.seats[c] && !String(ludo.seats[c]).startsWith("Bot "));

  const occupants: Record<string, { color: Color; token: number }[]> = {};
  for (const color of LUDO_COLORS) {
    if (!ludo.seats[color] || !ludo.tokens[color]) continue;
    ludo.tokens[color].forEach((pos, token) => {
      const [r, c] = pos < 0 ? LUDO_YARD[color][token] : tokenCell(color, pos);
      const key = `${r}-${c}`;
      (occupants[key] ||= []).push({ color, token });
    });
  }

  const startKeys = new Set(
    LUDO_COLORS.map((color) => {
      const [r, c] = LUDO_PATH[LUDO_START[color]];
      return `${r}-${c}`;
    }),
  );
  const safeKeys = new Set(
    [...LUDO_SAFE].map((i) => {
      const [r, c] = LUDO_PATH[i];
      return `${r}-${c}`;
    }),
  );

  return (
    <section className="rounded-2xl bg-white p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">Ludo</h3>
          <p className="text-sm opacity-60">Need a 6 to leave the yard. Only people on this table QR can sit a colour.</p>
        </div>
        {ludo.status !== "lobby" && (
          <button onClick={() => onPlay("ludo_reset", { name })} className="text-xs underline opacity-60">
            New game
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LUDO_COLORS.map((color) => {
          const seatedName = ludo.seats[color];
          const theme = LUDO_THEME[color];
          const mine = seatedName === name;
          const taken = seatedName && !mine;
          return (
            <button
              key={color}
              disabled={!!taken}
              onClick={() => {
                if (mine && ludo.status !== "lobby") return;
                onPlay(mine ? "ludo_leave" : "ludo_join", { name, color });
              }}
              className="rounded-xl px-3 py-2 text-left text-sm disabled:opacity-50"
              style={{ background: theme.fill, color: theme.ink }}
            >
              <p className="text-[10px] uppercase tracking-widest opacity-80">{theme.label}</p>
              <p className="truncate font-medium">{seatedName || "Sit here"}</p>
            </button>
          );
        })}
      </div>

      {ludo.status === "lobby" && (
        <div className="mt-3">
          <button
            onClick={() => onPlay("ludo_start", { name })}
            disabled={humans.length < 2}
            className="rounded-full bg-[#1c1410] px-4 py-2 text-sm text-white disabled:opacity-40"
          >
            Start {humans.length ? `(${humans.length} at this table)` : ""}
          </button>
          {humans.length < 2 && (
            <p className="mt-2 text-sm opacity-60">Waiting for someone else at this table. They scan this same QR and sit a colour.</p>
          )}
        </div>
      )}

      {ludo.status !== "lobby" && (
        <>
          <div className="mt-4 flex items-center gap-4 rounded-2xl bg-[#f6efe4] p-3">
            <Dice
              value={ludo.dice ?? ludo.last ?? null}
              disabled={!myTurn || ludo.dice !== null}
              waiting={myTurn && ludo.dice === null}
              onClick={() => onPlay("ludo_roll", { name })}
              label="Roll Ludo dice"
            />
            <div className="min-w-0 text-sm">
              {ludo.winner ? (
                <p className="font-display text-2xl text-[#8b2e1f]">{ludo.winner} wins</p>
              ) : (
                <>
                  <p>
                    Turn:{" "}
                    <span className="font-semibold" style={{ color: LUDO_THEME[ludo.turn].fill }}>
                      {ludo.seats[ludo.turn] || ludo.turn}
                    </span>
                    {ludo.dice ? ` · ${ludo.dice}` : ""}
                  </p>
                  {myTurn && ludo.dice === null && <p className="opacity-60">Tap the dice</p>}
                  {myTurn && ludo.dice !== null && ludo.can_move.length > 1 && (
                    <p className="opacity-60">Choose a piece below</p>
                  )}
                  {myTurn && ludo.dice !== null && ludo.can_move.length === 1 && (
                    <p className="opacity-60">Moving that piece…</p>
                  )}
                  {!myTurn && <p className="opacity-60">Waiting on this table…</p>}
                </>
              )}
            </div>
          </div>

          {myTurn && myColor && ludo.dice !== null && ludo.can_move.length > 1 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ludo.can_move.map((token) => (
                <button
                  key={token}
                  onClick={() => onPlay("ludo_move", { name, token })}
                  className="rounded-xl px-3 py-3 text-left text-sm font-semibold text-white"
                  style={{ background: LUDO_THEME[myColor].fill }}
                >
                  Piece {token + 1}
                  <span className="mt-0.5 block text-xs font-normal opacity-80">
                    {posLabel(ludo.tokens[myColor][token])}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="relative mt-4 overflow-hidden rounded-xl border border-black/15 bg-[#2a1c16] p-1">
            <div
              className="grid aspect-square w-full gap-[1px]"
              style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
            >
              {Array.from({ length: 15 }, (_, r) =>
                Array.from({ length: 15 }, (_, c) => {
                  const kind = cellKind(r, c);
                  const key = `${r}-${c}`;
                  const start = startKeys.has(key);
                  const safe = safeKeys.has(key);
                  const startColor = LUDO_COLORS.find((col) => {
                    const [sr, sc] = LUDO_PATH[LUDO_START[col]];
                    return sr === r && sc === c;
                  });
                  return (
                    <div
                      key={key}
                      className="relative"
                      style={{ background: start && startColor ? LUDO_THEME[startColor].fill : cellFill(r, c, kind) }}
                    >
                      {kind === "center" && r === 7 && c === 7 && (
                        <span className="absolute inset-0 grid place-items-center font-display text-[7px] text-[#c9a227] sm:text-[10px]">
                          HOME
                        </span>
                      )}
                      {safe && !start && kind === "path" && (
                        <span className="absolute inset-0 grid place-items-center text-[9px] text-[#c9a227]">★</span>
                      )}
                    </div>
                  );
                }),
              )}
            </div>
            <div className="pointer-events-none absolute inset-1">
              {LUDO_COLORS.flatMap((color) => {
                if (!ludo.seats[color] || !ludo.tokens[color]) return [];
                return ludo.tokens[color].map((pos, token) => {
                  const [r, c] = pos < 0 ? LUDO_YARD[color][token] : tokenCell(color, pos);
                  const here = occupants[`${r}-${c}`] || [];
                  const i = here.findIndex((t) => t.color === color && t.token === token);
                  const stacked = here.length > 1;
                  const cell = 100 / 15;
                  const size = stacked ? 0.42 : 0.76;
                  const inset = stacked ? 0.06 : 0.12;
                  const colOff = stacked ? (i % 2 === 0 ? 0 : 0.46) : 0;
                  const rowOff = stacked ? (i < 2 ? 0 : 0.46) : 0;
                  const glow = myTurn && myColor === color && ludo.can_move.includes(token);
                  return (
                    <button
                      key={`${color}-${token}`}
                      type="button"
                      disabled={!glow}
                      onClick={() => onPlay("ludo_move", { name, token })}
                      className={`game-token pointer-events-auto absolute z-[1] rounded-full border-2 shadow-md ${
                        glow ? "z-10 animate-pulse border-[#c9a227] ring-2 ring-[#c9a227]" : "border-white"
                      }`}
                      style={{
                        background: LUDO_THEME[color].fill,
                        left: `${(c + inset + colOff) * cell}%`,
                        top: `${(r + inset + rowOff) * cell}%`,
                        width: `${size * cell}%`,
                        height: `${size * cell}%`,
                        boxShadow: "0 1px 2px rgba(0,0,0,.45)",
                      }}
                      title={`${LUDO_THEME[color].label} ${token + 1}`}
                    >
                      <span className="block text-center text-[8px] font-bold text-white sm:text-[10px]">
                        {token + 1}
                      </span>
                    </button>
                  );
                });
              })}
            </div>
          </div>
        </>
      )}

      {ludo.log.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs opacity-60">
          {ludo.log.slice().reverse().map((line, i) => (
            <li key={`${i}-${line}`}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
