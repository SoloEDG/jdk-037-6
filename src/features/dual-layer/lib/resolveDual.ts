import type { Color, Piece } from '../../../shared/board';
import { matchingGroups } from '../../board/lib/matching';
import type { PieceSource } from '../../board/model/source';
import { choosePriority, settleChambers } from './chambers';
import type { ArmorHitEvent, DualBoard, DualWave, Side, SideClaims } from '../model/types';

const sides: Side[] = ['front', 'back'];

function uniqueIndices(groups: { cells: number[] }[]): number[] {
  return [...new Set(groups.flatMap(group => group.cells))].sort((a, b) => a - b);
}

/**
 * 同步结算一波：
 * - 两面各自匹配、各自扣自己的霜；
 * - through 石的 id 只发放一次实物收益；
 * - 从任一面消除 through 石时，另一面同 id 石头和共用舱也同步消失；
 * - 随后用共享舱调度器让两面同时完成本波掉落。
 */
export function resolveDualWave(
  board: DualBoard,
  depth: number,
  source: PieceSource,
  priority: Side,
): DualWave | null {
  const columns = board.columns ?? (Math.round(Math.sqrt(board.front.pieces.length)) || 8);
  const rows = board.front.pieces.length / columns;
  const frontGroups = matchingGroups(board.front, [], columns, rows);
  const backGroups = matchingGroups(board.back, [], columns, rows);
  if (!frontGroups.length && !backGroups.length) return null;

  const directHits: Record<Side, number[]> = {
    front: uniqueIndices(frontGroups),
    back: uniqueIndices(backGroups),
  };
  const groupCells: Record<Side, number[][]> = {
    front: frontGroups.map(group => group.cells.slice()),
    back: backGroups.map(group => group.cells.slice()),
  };

  const pieces: Record<Side, (Piece | null)[]> = {
    front: board.front.pieces.slice(),
    back: board.back.pieces.slice(),
  };
  const armor: Record<Side, number[]> = {
    front: board.front.armor.slice(),
    back: board.back.armor.slice(),
  };
  const damaged: Record<Side, Set<number>> = { front: new Set(), back: new Set() };
  const hits: Record<Side, Set<number>> = { front: new Set(directHits.front), back: new Set(directHits.back) };
  const armorHits: ArmorHitEvent[] = [];
  const rewardIds = new Set<number>();
  const colors: Color[] = [];
  const throughClears = new Set<number>();

  function reward(piece: Piece | null | undefined) {
    if (!piece || rewardIds.has(piece.id)) return;
    rewardIds.add(piece.id);
    colors.push(piece.color);
  }

  function damageFrost(side: Side, index: number) {
    if (damaged[side].has(index) || armor[side][index] <= 0) return;
    damaged[side].add(index);
    armor[side][index] -= 1;
    armorHits.push({ side, index });
  }

  // 先记录本波直接匹配到的 through 石。
  for (const side of sides) {
    for (const index of directHits[side]) {
      const piece = board[side].pieces[index];
      if (piece?.through) throughClears.add(piece.id);
    }
  }

  // 消除两面各自的匹配石并结算该面格子上的霜。
  for (const side of sides) {
    for (const index of directHits[side]) {
      reward(pieces[side][index]);
      pieces[side][index] = null;
      damageFrost(side, index);
    }
  }

  // 贯穿石是同一块物理石头：从另一面同步移除，但收益 id 去重。
  for (const id of throughClears) {
    for (const side of sides) {
      const index = pieces[side].findIndex(piece => piece?.id === id);
      if (index < 0) continue;
      reward(pieces[side][index]);
      pieces[side][index] = null;
      hits[side].add(index);
      damageFrost(side, index);
    }
  }

  const cleared: DualBoard = {
    front: { pieces: pieces.front, armor: armor.front },
    back: { pieces: pieces.back, armor: armor.back },
    ports: board.ports.slice(),
  };

  const chamber = settleChambers(cleared, { priority, source, fill: true });
  const nextBoard: DualBoard = {
    front: chamber.front,
    back: chamber.back,
    ports: board.ports.slice(),
    ...(board.columns ? { columns: board.columns } : {}),
  };

  const claims: SideClaims = chamber.claims;

  return {
    depth,
    hits: { front: [...hits.front].sort((a, b) => a - b), back: [...hits.back].sort((a, b) => a - b) },
    groups: groupCells,
    rewardPieceIds: [...rewardIds].sort((a, b) => a - b),
    colors,
    armorHits,
    throughClears: [...throughClears].sort((a, b) => a - b),
    priority,
    claims,
    chamber,
    board: nextBoard,
  };
}

export { choosePriority };
