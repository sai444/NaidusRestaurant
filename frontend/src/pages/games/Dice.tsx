import { useEffect, useRef, useState } from "react";

type Props = {
  value: number | null;
  disabled?: boolean;
  waiting?: boolean;
  onClick?: () => void | Promise<void>;
  label?: string;
};

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export default function Dice({ value, disabled, waiting, onClick, label }: Props) {
  const [spinning, setSpinning] = useState(false);
  const [face, setFace] = useState(value && value >= 1 && value <= 6 ? value : 0);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (spinning) return;
    setFace(value && value >= 1 && value <= 6 ? value : 0);
  }, [value, spinning]);

  useEffect(
    () => () => {
      if (spinRef.current) clearInterval(spinRef.current);
    },
    [],
  );

  async function roll() {
    if (disabled || spinning || !onClick) return;
    setSpinning(true);
    spinRef.current = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 55);
    const started = Date.now();
    try {
      await onClick();
    } finally {
      const remain = Math.max(0, 580 - (Date.now() - started));
      await new Promise((r) => window.setTimeout(r, remain));
      if (spinRef.current) clearInterval(spinRef.current);
      spinRef.current = null;
      setSpinning(false);
    }
  }

  const n = spinning ? face || 1 : face;

  return (
    <button
      type="button"
      onClick={() => void roll()}
      disabled={disabled || spinning}
      aria-label={label || "Roll dice"}
      className={`grid h-[4.25rem] w-[4.25rem] shrink-0 place-items-center rounded-2xl border border-black/10 bg-white shadow-[0_6px_0_#1c1410] disabled:opacity-45 enabled:active:translate-y-0.5 enabled:active:shadow-none ${
        spinning ? "game-dice-roll" : waiting && !disabled ? "game-dice-turn" : ""
      }`}
    >
      {n === 0 ? (
        <span className="font-display text-sm text-[#8b2e1f]">Roll</span>
      ) : (
        <span className="grid h-12 w-12 grid-cols-3 grid-rows-3 gap-0.5 p-1">
          {Array.from({ length: 9 }, (_, i) => (
            <span
              key={i}
              className={`m-auto h-2 w-2 rounded-full ${PIPS[n].includes(i) ? "bg-[#1c1410]" : "bg-transparent"}`}
            />
          ))}
        </span>
      )}
    </button>
  );
}
