import type { Tally } from '../../../shared/levels';
import type { DualWave } from '../model/types';

/**
 * 双层波次计分。
 * rewardPieceIds 已对同一块贯穿石去重，因此实物收集和基础消除分都不会双算；
 * armorHits 保留正反两面的独立霜层命中，所以两面清霜分别计分。
 */
export function tallyDualWave(before: Tally, wave: DualWave): Tally {
  const colors = { ...before.colors };
  for (const color of wave.colors) colors[color] += 1;

  return {
    colors,
    armor: before.armor + wave.armorHits.length,
    score: before.score + wave.depth * (10 * wave.rewardPieceIds.length + 16 * wave.armorHits.length),
    bestChain: Math.max(before.bestChain, wave.depth),
  };
}
