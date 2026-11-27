import { COLORS, type Grid } from '../../../shared/board';
import type { Level } from '../../../shared/levels';
import { matchingGroups } from '../../board/lib/matching';
import { replacePieces } from '../../board/model/generator';
import type { PieceSource } from '../../board/model/source';
import type { DualBoard } from '../model/types';

export const DEFAULT_DUAL_PORTS = [18, 42, 21, 45];

export function emptyDualBoard(ports: number[] = [], size = 8): DualBoard {
  const length = size * size;
  return {
    front: { pieces: Array(length).fill(null), armor: Array(length).fill(0) },
    back: { pieces: Array(length).fill(null), armor: Array(length).fill(0) },
    ports: ports.slice(),
    columns: size,
  };
}

export function createDualBoard(level: Level, source: PieceSource): DualBoard {
  return openDualBoard(level, source);
}

function armorArray(entries: [number, number][] | undefined): number[] {
  const armor = Array<number>(64).fill(0);
  for (const [index, layers] of entries ?? []) armor[index] = layers;
  return armor;
}

function hasAnyMatch(board: Grid): boolean {
  return matchingGroups(board).length > 0;
}

function installThroughCrystals(front: Grid, back: Grid, ports: number[], source: PieceSource): boolean {
  for (const port of ports) {
    const previousFront = front.pieces[port];
    const previousBack = back.pieces[port];
    let installed = false;

    for (const color of COLORS) {
      const piece = { ...source.piece(color), through: true as const };
      front.pieces[port] = piece;
      back.pieces[port] = piece;
      if (!hasAnyMatch(front) && !hasAnyMatch(back)) {
        installed = true;
        break;
      }
    }

    if (!installed) {
      front.pieces[port] = previousFront;
      back.pieces[port] = previousBack;
      return false;
    }
  }
  return true;
}

export function openDualBoard(level: Level, source: PieceSource): DualBoard {
  const ports = level.ports?.length ? level.ports.slice() : DEFAULT_DUAL_PORTS;
  const frontArmor = armorArray(level.armor);
  const backArmor = armorArray(level.backArmor);

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const front = replacePieces(source, frontArmor);
    const back = replacePieces(source, backArmor);
    if (installThroughCrystals(front, back, ports, source)) {
      return { front, back, ports };
    }
  }

  // 极小概率所有候选颜色都成三；最后一次仍返回可玩棋盘，只是不额外保证初始无现成匹配。
  const front = replacePieces(source, frontArmor);
  const back = replacePieces(source, backArmor);
  for (const port of ports) {
    const piece = { ...source.piece(source.color()), through: true as const };
    front.pieces[port] = piece;
    back.pieces[port] = piece;
  }
  return { front, back, ports };
}
