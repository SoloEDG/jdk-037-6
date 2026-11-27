import type { Color, Grid } from '../../../shared/board';

export type Side = 'front' | 'back';
export type PrioritySide = Side;

export interface DualBoard {
  front: Grid;
  back: Grid;
  /** 两面共用的贯穿舱坐标。 */
  ports: number[];
  /** 非 8×8 沙盘时可显式指定列数。 */
  columns?: number;
}

export interface SideClaims {
  front: number;
  back: number;
}

export interface ChamberMove {
  beat: number;
  side: Side | 'shared';
  pieceId: number;
  x: number;
  fromY: number;
  toY: number;
  port?: number;
}

export interface ChamberBlock {
  beat: number;
  side: Side;
  pieceId: number;
  port: number;
  reason: 'contest' | 'occupied' | 'route';
}

export interface SettleChambersResult {
  front: Grid;
  back: Grid;
  claims: SideClaims;
  claimedPorts: Record<Side, number[]>;
  /** 稳定后实际由某一面普通石占住的舱。 */
  held: SideClaims;
  heldPorts: Record<Side, number[]>;
  entries: SideClaims;
  wins: SideClaims;
  beats: number;
  moves: ChamberMove[];
  blocks: ChamberBlock[];
}

export interface ArmorHitEvent {
  side: Side;
  index: number;
}

export interface DualWave {
  depth: number;
  /** 每一面本波实际消失的格子，包含贯穿石在另一面的同步消失。 */
  hits: Record<Side, number[]>;
  groups: Record<Side, number[][]>;
  /** 去重后的石头 id；同一块贯穿石不会重复发放收益。 */
  rewardPieceIds: number[];
  colors: Color[];
  armorHits: ArmorHitEvent[];
  throughClears: number[];
  priority: PrioritySide;
  claims: SideClaims;
  chamber: SettleChambersResult;
  board: DualBoard;
}

export type DualTurn =
  | { legal: false; swap: DualBoard; reason: string }
  | { legal: true; swap: DualBoard; waves: DualWave[]; final: DualBoard; reshuffled: boolean; combo: string | null };
