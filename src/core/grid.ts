/** Cells are numbered row by row on a square board. Row 0 is the back row. */
export const column = (cell: number, size: number) => cell % size;
export const row = (cell: number, size: number) => Math.floor(cell / size);

export function neighbors(cell: number, size: number): number[] {
  const result: number[] = [];
  if (row(cell, size) > 0) result.push(cell - size);
  if (row(cell, size) < size - 1) result.push(cell + size);
  if (column(cell, size) > 0) result.push(cell - 1);
  if (column(cell, size) < size - 1) result.push(cell + 1);
  return result;
}
