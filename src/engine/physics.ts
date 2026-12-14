export const DT = 1 / 60;
export const clamp = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : 0;
export class FixedClock {
  private remainder = 0;
  advance(seconds: number, step: () => void) {
    this.remainder += clamp(seconds, 0, 0.1);
    while (this.remainder + 1e-12 >= DT) {
      step();
      this.remainder -= DT;
    }
  }
}
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
