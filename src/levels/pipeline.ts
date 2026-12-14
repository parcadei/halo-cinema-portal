// One cell is a token budget unit, independent of SIMD register width.
export function bestRow(used: number[], size: number) {
  if (!Number.isInteger(size) || size < 1 || size > 8) throw new RangeError('Invalid block size');
  let row = used.length;
  used.forEach((n, i) => {
    if (n + size <= 8 && (row === used.length || n > used[row])) row = i;
  });
  return row;
}
export function pack(sizes: number[]) {
  const used: number[] = [];
  return [...sizes]
    .sort((a, b) => b - a)
    .map((size) => {
      const row = bestRow(used, size),
        start = used[row] ?? 0;
      used[row] = start + size;
      return { row, start, size };
    });
}
