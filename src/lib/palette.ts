/** Deterministic, pleasant gradient pairs for fallback backgrounds. */
const PALETTE: Array<[string, string]> = [
  ["#7c5cff", "#ff5c8a"],
  ["#00c6ff", "#0072ff"],
  ["#f857a6", "#ff5858"],
  ["#11998e", "#38ef7d"],
  ["#fc4a1a", "#f7b733"],
  ["#654ea3", "#eaafc8"],
  ["#1f4037", "#99f2c8"],
  ["#c94b4b", "#4b134f"],
];

export function gradientForIndex(i: number): [string, string] {
  return PALETTE[i % PALETTE.length];
}
