import { Board, Matcher, classifyMatches } from 'miaoda-game-match3-core';
import { SIZE, type Grid } from '../../../shared/board';

function matcherOf(grid: Grid, columns = SIZE, rows = SIZE) {
  const symbols = new Board({ width: columns, height: rows });
  grid.pieces.forEach((piece, index) => {
    symbols.set(index % columns, Math.floor(index / columns), piece?.color ?? null);
  });
  return new Matcher(symbols);
}

export function matchingGroups(grid: Grid, preferred: number[] = [], columns = SIZE, rows = SIZE) {
  const runs = matcherOf(grid, columns, rows).matchAll(3);
  const indexOf = (x: number, y: number) => y * columns + x;
  return classifyMatches(runs).map(group => {
    const cells = group.tiles.map(cell => indexOf(cell.x, cell.y));
    const pivot = preferred.find(index => cells.includes(index)) ?? indexOf(group.pivot.x, group.pivot.y);
    return { cells, pivot, shape: group.shape, across: group.tiles.every(cell => cell.y === group.tiles[0].y) };
  });
}

export const hasColorSwap = (grid: Grid, columns = SIZE, rows = SIZE) =>
  matcherOf(grid, columns, rows).hasLegalSwap(3);
