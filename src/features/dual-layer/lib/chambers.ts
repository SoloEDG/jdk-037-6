import { SIZE, type Grid, type Piece } from '../../../shared/board';
import type { PieceSource } from '../../board/model/source';
import type { ChamberBlock, ChamberMove, DualBoard, Side, SideClaims, SettleChambersResult } from '../model/types';

interface SimBead {
  piece: Piece;
  side: Side;
  shared: boolean;
  x: number;
  y: number;
}

type Owner = Side | 'shared' | 'conflict' | null;

const cellKey = (x: number, y: number) => `${x}:${y}`;

export function choosePriority(previous: SideClaims | null | undefined, initiator: Side): Side {
  if (!previous || previous.front === previous.back) return initiator;
  return previous.front < previous.back ? 'front' : 'back';
}

export function cloneDualBoard(board: DualBoard): DualBoard {
  const cloneGrid = (grid: Grid): Grid => ({ pieces: grid.pieces.slice(), armor: grid.armor.slice() });
  return {
    front: cloneGrid(board.front),
    back: cloneGrid(board.back),
    ports: board.ports.slice(),
    ...(board.columns ? { columns: board.columns } : {}),
  };
}

/**
 * 按“拍”模拟两面晶石下落。
 *
 * 关键不变量：
 * 1. 普通石只进入自己面的 occupancy；
 * 2. 贯穿石是 shared bead，同时占据两面；
 * 3. 共用舱在一拍开始时确定 owner，避免本拍刚离开的舱被另一面瞬间穿过；
 * 4. 同一拍两个普通石争同一个空舱时，由 priority 指定的一面进入；
 *    输的珠子不动，因此它身后同列的珠子也会被挡住。
 */
export function settleChambers(
  board: DualBoard,
  options: { priority?: Side; source?: PieceSource; maxBeats?: number; fill?: boolean; size?: number; columns?: number; rows?: number } = {},
): SettleChambersResult {
  const columns = options.columns ?? board.columns ?? options.size ?? (Number.isInteger(Math.sqrt(board.front.pieces.length))
    ? Math.sqrt(board.front.pieces.length)
    : SIZE);
  const rows = options.rows ?? board.front.pieces.length / columns;
  const cellCount = columns * rows;
  const priority: Side = options.priority ?? 'front';
  const portSet = new Set(board.ports);
  const beads: SimBead[] = [];
  const seen = new Set<number>();

  const xy = (index: number) => ({ x: index % columns, y: Math.floor(index / columns) });

  // 同 id 且在同一坐标的 through 石是两面共用的同一块石头。
  for (let index = 0; index < cellCount; index += 1) {
    const piece = board.front.pieces[index];
    const opposite = board.back.pieces[index];
    if (piece?.through && opposite?.id === piece.id && !seen.has(piece.id)) {
      const { x, y } = xy(index);
      beads.push({ piece, side: 'front', shared: true, x, y });
      seen.add(piece.id);
    }
  }

  (['front', 'back'] as Side[]).forEach(side => {
    const grid = board[side];
    for (let index = 0; index < cellCount; index += 1) {
      const piece = grid.pieces[index];
      if (!piece || seen.has(piece.id)) continue;
      const { x, y } = xy(index);
      beads.push({ piece, side, shared: false, x, y });
      seen.add(piece.id);
    }
  });

  // 为每一面的每个空格生成后备珠子，放在棋盘上方的虚拟行。
  // 若该面因对面占据共用舱而少一个可用位置，多出的虚拟珠最终保留在 y<0 并丢弃。
  if (options.source && options.fill !== false) {
    (['front', 'back'] as Side[]).forEach(side => {
      const grid = board[side];
      for (let x = 0; x < columns; x += 1) {
        let empty = 0;
        for (let y = 0; y < rows; y += 1) {
          if (!grid.pieces[y * columns + x]) empty += 1;
        }
        for (let k = 0; k < empty; k += 1) {
          const piece = options.source!.piece(options.source!.color());
          beads.push({ piece, side, shared: false, x, y: -1 - k });
        }
      }
    });
  }

  const claimedSets: Record<Side, Set<number>> = { front: new Set(), back: new Set() };
  const claims: SideClaims = { front: 0, back: 0 };
  const entries: SideClaims = { front: 0, back: 0 };
  const wins: SideClaims = { front: 0, back: 0 };
  const moves: ChamberMove[] = [];
  const blocks: ChamberBlock[] = [];
  const maxBeats = options.maxBeats ?? cellCount * 4 + 16;
  let beats = 0;

  for (let beat = 1; beat <= maxBeats; beat += 1) {
    beats = beat;
    const occupancy: Record<Side, Map<string, SimBead>> = { front: new Map(), back: new Map() };
    for (const bead of beads) {
      const key = cellKey(bead.x, bead.y);
      if (bead.shared) {
        occupancy.front.set(key, bead);
        occupancy.back.set(key, bead);
      } else {
        occupancy[bead.side].set(key, bead);
      }
    }

    const owners = new Map<number, Owner>();
    for (const port of board.ports) {
      const { x, y } = xy(port);
      const key = cellKey(x, y);
      const frontBead = occupancy.front.get(key);
      const backBead = occupancy.back.get(key);
      let owner: Owner = null;
      if (frontBead && backBead) {
        owner = frontBead.piece.id === backBead.piece.id ? 'shared' : 'conflict';
      } else if (frontBead) owner = 'front';
      else if (backBead) owner = 'back';
      owners.set(port, owner);
    }

    const reservations = new Map<number, Side | 'shared'>();
    for (const port of board.ports) {
      if (owners.get(port)) continue;
      const { x, y } = xy(port);
      const above = cellKey(x, y - 1);
      const frontBead = occupancy.front.get(above);
      const backBead = occupancy.back.get(above);
      if (frontBead && backBead && frontBead.piece.id === backBead.piece.id) {
        reservations.set(port, 'shared');
      } else if (frontBead && backBead) {
        const winner = priority;
        const loser: Side = winner === 'front' ? 'back' : 'front';
        const loserBead = loser === 'front' ? frontBead : backBead;
        reservations.set(port, winner);
        wins[winner] += 1;
        blocks.push({ beat, side: loser, pieceId: loserBead.piece.id, port, reason: 'contest' });
      } else if (frontBead) {
        reservations.set(port, 'front');
      } else if (backBead) {
        reservations.set(port, 'back');
      }
    }

    // 低位置珠子先处理；它若离开，上方珠子本拍即可跟进一格。
    const ordered = beads
      .slice()
      .sort((a, b) => b.y - a.y || a.x - b.x || a.piece.id - b.piece.id);

    let moved = 0;
    for (const bead of ordered) {
      const fromKey = cellKey(bead.x, bead.y);
      const nextY = bead.y + 1;
      if (nextY >= rows) continue;
      const toKey = cellKey(bead.x, nextY);
      const targetIndex = nextY >= 0 ? nextY * columns + bead.x : -1;
      const targetIsPort = nextY >= 0 && portSet.has(targetIndex);

      if (bead.shared) {
        if (occupancy.front.has(toKey) || occupancy.back.has(toKey)) continue;
        if (targetIsPort) {
          const owner = owners.get(targetIndex);
          if (owner && owner !== 'shared') continue;
          if (owner == null && reservations.get(targetIndex) !== 'shared') continue;
        }
        occupancy.front.delete(fromKey);
        occupancy.back.delete(fromKey);
        bead.y = nextY;
        occupancy.front.set(toKey, bead);
        occupancy.back.set(toKey, bead);
        moved += 1;
        moves.push({ beat, side: 'shared', pieceId: bead.piece.id, x: bead.x, fromY: bead.y - 1, toY: bead.y,
          port: targetIsPort ? targetIndex : undefined });
        continue;
      }

      const side = bead.side;
      if (occupancy[side].has(toKey)) continue;

      if (targetIsPort) {
        const owner = owners.get(targetIndex);
        if (owner === 'shared' || owner === 'conflict') {
          blocks.push({ beat, side, pieceId: bead.piece.id, port: targetIndex, reason: 'occupied' });
          continue;
        }
        if (owner && owner !== side) {
          blocks.push({ beat, side, pieceId: bead.piece.id, port: targetIndex, reason: 'occupied' });
          continue;
        }
        if (owner == null && reservations.get(targetIndex) !== side) {
          // 争舱失败的 block 已在 reservations 阶段记录；这里只负责不让它穿过。
          continue;
        }
      }

      occupancy[side].delete(fromKey);
      bead.y = nextY;
      occupancy[side].set(toKey, bead);
      moved += 1;
      if (targetIsPort) {
        claimedSets[side].add(targetIndex);
        entries[side] += 1;
      }
      moves.push({ beat, side, pieceId: bead.piece.id, x: bead.x, fromY: bead.y - 1, toY: bead.y,
        port: targetIsPort ? targetIndex : undefined });
    }

    if (moved === 0) break;
  }

  const pieces: Record<Side, (Piece | null)[]> = {
    front: Array<Piece | null>(cellCount).fill(null),
    back: Array<Piece | null>(cellCount).fill(null),
  };

  for (const bead of beads) {
    if (bead.y < 0) continue;
    const index = bead.y * columns + bead.x;
    if (index < 0 || index >= cellCount) continue;
    if (bead.shared) {
      pieces.front[index] = bead.piece;
      pieces.back[index] = bead.piece;
    } else {
      pieces[bead.side][index] = bead.piece;
    }
  }

  // 被固定/共享障碍分隔出的下段可能无法从棋盘顶部补珠。正式对局中在该段顶部直接补入
  // 本面的新普通石；纯调度测试不传 source，因此仍可观察未补珠的真实空位。
  if (options.source && options.fill !== false) {
    for (const port of board.ports) {
      if (!pieces.front[port] && !pieces.back[port]) {
        const piece = options.source.piece(options.source.color());
        pieces[priority][port] = piece;
        claimedSets[priority].add(port);
      }
    }

    (['front', 'back'] as Side[]).forEach(side => {
      const other: Side = side === 'front' ? 'back' : 'front';
      for (let index = 0; index < cellCount; index += 1) {
        if (pieces[side][index]) continue;
        if (portSet.has(index) && pieces[other][index]) continue;
        if (portSet.has(index) && !pieces.front[index] && !pieces.back[index]) {
          const piece = options.source!.piece(options.source!.color());
          pieces[priority][index] = piece;
          claimedSets[priority].add(index);
          continue;
        }
        if (portSet.has(index)) continue;
        pieces[side][index] = options.source!.piece(options.source!.color());
      }
    });
  }

  (['front', 'back'] as Side[]).forEach(side => {
    claims[side] = claimedSets[side].size;
  });

  const heldPortLists: Record<Side, number[]> = { front: [], back: [] };
  for (const port of board.ports) {
    const frontPiece = pieces.front[port];
    const backPiece = pieces.back[port];
    if (frontPiece && !backPiece) heldPortLists.front.push(port);
    else if (backPiece && !frontPiece) heldPortLists.back.push(port);
  }
  const held: SideClaims = { front: heldPortLists.front.length, back: heldPortLists.back.length };
  heldPortLists.front.sort((a, b) => a - b);
  heldPortLists.back.sort((a, b) => a - b);

  return {
    front: { pieces: pieces.front, armor: board.front.armor.slice() },
    back: { pieces: pieces.back, armor: board.back.armor.slice() },
    claims,
    claimedPorts: { front: [...claimedSets.front].sort((a, b) => a - b), back: [...claimedSets.back].sort((a, b) => a - b) },
    held,
    heldPorts: heldPortLists,
    entries,
    wins,
    beats,
    moves,
    blocks: dedupeBlocks(blocks),
  };
}

function dedupeBlocks(blocks: ChamberBlock[]): ChamberBlock[] {
  const seen = new Set<string>();
  return blocks.filter(block => {
    const key = `${block.beat}:${block.side}:${block.pieceId}:${block.port}:${block.reason}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** 只推进一拍，便于逐拍观察争舱和“停在上一格”。 */
export function stepChambers(
  board: DualBoard,
  options: Omit<Parameters<typeof settleChambers>[1], 'maxBeats'> = {},
): SettleChambersResult {
  return settleChambers(board, { ...options, maxBeats: 1 });
}

export const simulateDualGravity = settleChambers;
export const resolveDualGravity = settleChambers;
export const chamberPriority = choosePriority;
export const getChamberPriority = choosePriority;

