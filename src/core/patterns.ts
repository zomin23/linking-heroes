import { column, row } from './grid.ts';

/** Which tiles a hero hits besides the ones they walk over. */
export type Pattern = 'forward' | 'sides' | 'finish' | 'diagonal';

export function attackArea(pattern: Pattern, route: readonly number[], size: number): Set<number> {
  const area = new Set(route);
  const mark = (x: number, y: number) => {
    if (x >= 0 && x < size && y >= 0 && y < size) area.add(y * size + x);
  };

  for (let i = 1; i < route.length; i++) {
    const x = column(route[i], size), y = row(route[i], size);
    const dx = x - column(route[i - 1], size), dy = y - row(route[i - 1], size);
    switch (pattern) {
      case 'forward':
        mark(x + dx, y + dy);
        mark(x + 2 * dx, y + 2 * dy);
        break;
      case 'sides':
        mark(x + dy, y - dx);
        mark(x - dy, y + dx);
        break;
      case 'finish':
        if (i < route.length - 2) break;
        for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) mark(x + ox, y + oy);
        break;
      case 'diagonal':
        for (const ox of [-1, 1]) for (const oy of [-1, 1]) mark(x + ox, y + oy);
        break;
    }
  }
  return area;
}
