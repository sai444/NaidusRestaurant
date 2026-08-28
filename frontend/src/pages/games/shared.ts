export const LUDO_COLORS = ["red", "green", "yellow", "blue"] as const;
export type Color = (typeof LUDO_COLORS)[number];

export const LUDO_THEME: Record<Color, { fill: string; ink: string; label: string }> = {
  red: { fill: "#8b2e1f", ink: "#fff", label: "Red" },
  green: { fill: "#2f5d3a", ink: "#fff", label: "Green" },
  yellow: { fill: "#c9a227", ink: "#1c1410", label: "Yellow" },
  blue: { fill: "#1d4e89", ink: "#fff", label: "Blue" },
};

export const LUDO_START: Record<Color, number> = { red: 0, green: 13, yellow: 26, blue: 39 };
export const LUDO_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/** 52 outer squares, clockwise from red's start. Matches backend Ludo. */
export const LUDO_PATH: [number, number][] = [
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
];

export const LUDO_HOME: Record<Color, [number, number][]> = {
  red: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  yellow: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
};

export const LUDO_YARD: Record<Color, [number, number][]> = {
  green: [[2, 2], [2, 3], [3, 2], [3, 3]],
  yellow: [[2, 11], [2, 12], [3, 11], [3, 12]],
  red: [[11, 2], [11, 3], [12, 2], [12, 3]],
  blue: [[11, 11], [11, 12], [12, 11], [12, 12]],
};

export function tokenCell(color: Color, pos: number): [number, number] {
  if (pos < 0) return LUDO_YARD[color][0];
  if (pos <= 50) return LUDO_PATH[(LUDO_START[color] + pos) % 52];
  if (pos <= 55) return LUDO_HOME[color][pos - 51];
  return [7, 7];
}

export const SNAKES: Record<number, number> = {
  16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78,
};
export const LADDERS: Record<number, number> = {
  1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100,
};

export function diceFace(n: number | null) {
  if (!n) return "🎲";
  return ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][n - 1] || "🎲";
}
