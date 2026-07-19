import type { GridCell } from './types.ts';
import { COLS, ROWS } from './constants.ts';

export function createEmptyGrid(cols = COLS): GridCell[][] {
  const grid: GridCell[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const row: GridCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({ row: r, col: c, heroId: null });
    }
    grid.push(row);
  }
  return grid;
}

export function getCell(grid: GridCell[][], row: number, col: number): GridCell | null {
  const cols = grid[0]?.length ?? COLS;
  if (row < 0 || row >= ROWS || col < 0 || col >= cols) return null;
  return grid[row]![col]!;
}

export function canPlaceHero(grid: GridCell[][], row: number, col: number): boolean {
  const cell = getCell(grid, row, col);
  return !!cell && cell.heroId === null;
}
