import { adjacent } from '../../../shared/board';
import { hasColorSwap, matchingGroups } from '../../board/lib/matching';
import type { PieceSource } from '../../board/model/source';
import { cloneDualBoard, choosePriority } from './chambers';
import { resolveDualWave } from './resolveDual';
import type { DualBoard, DualTurn, Side, SideClaims } from '../model/types';

function dimensions(board: DualBoard): [number, number] {
  const columns = board.columns ?? (Math.round(Math.sqrt(board.front.pieces.length)) || 8);
  return [columns, board.front.pieces.length / columns];
}

function playable(board: DualBoard): boolean {
  const [columns, rows] = dimensions(board);
  return hasColorSwap(board.front, columns, rows) || hasColorSwap(board.back, columns, rows);
}

/**
 * 在当前可见面执行一次交换，并同步跑完整个双层连锁。
 * 所有随机性仍来自调用方传入的 deterministic source。
 */
export function playDualTurn(
  board: DualBoard,
  from: number,
  to: number,
  side: Side,
  source: PieceSource,
): DualTurn {
  const invalid = (reason: string): DualTurn => ({ legal: false, swap: board, reason });

  if (!adjacent(from, to)) return invalid('只能交换相邻晶石');
  const visible = board[side];
  if (!visible.pieces[from] || !visible.pieces[to]) return invalid('交换位置缺少晶石');
  if (visible.pieces[from]?.through || visible.pieces[to]?.through) {
    return invalid('贯穿晶石嵌在共用舱中，请交换它旁边的晶石来形成匹配');
  }

  const swap = cloneDualBoard(board);
  const grid = swap[side];
  const fromPiece = grid.pieces[from];
  grid.pieces[from] = grid.pieces[to];
  grid.pieces[to] = fromPiece;

  const [columns, rows] = dimensions(swap);
  if (!matchingGroups(swap.front, [], columns, rows).length && !matchingGroups(swap.back, [], columns, rows).length) {
    return { legal: false, swap, reason: '交换未形成消除' };
  }

  const waves = [];
  let current: DualBoard = swap;
  let previousClaims: SideClaims = { front: 0, back: 0 };

  for (let depth = 1; depth <= 64; depth += 1) {
    const priority = choosePriority(previousClaims, side);
    const wave = resolveDualWave(current, depth, source, priority);
    if (!wave) break;
    waves.push(wave);
    current = wave.board;
    previousClaims = wave.claims;
  }

  const reshuffled = waves.length === 64 || !playable(current);
  // 双层棋盘的不可行重排保留真实舱位；极端死局时由下一次开局/重开处理。
  return { legal: true, swap, waves, final: current, reshuffled, combo: null };
}
