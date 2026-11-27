<script setup lang="ts">
import { computed } from 'vue';
import { ArrowDownUp, Repeat } from 'lucide-vue-next';
import { CELL_COUNT, SIZE, type Color } from '../../../shared/board';
import GemTile from '../../board/ui/GemTile.vue';
import type { Side } from '../model/types';
import type { DualBoard } from '../model/types';

const props = defineProps<{
  board: DualBoard;
  side: Side;
  selected: number | null;
  hits: Record<Side, number[]>;
  busy: boolean;
}>();

const emit = defineEmits<{
  select: [index: number];
  flip: [];
  showSide: [side: Side];
}>();

const opposite = computed<Side>(() => (props.side === 'front' ? 'back' : 'front'));
const names: Record<Color, string> = { ruby: '红', amber: '黄', emerald: '绿', sapphire: '蓝', violet: '紫' };
const sideName = (side: Side) => (side === 'front' ? '正面' : '背面');

function state(index: number) {
  const piece = props.board[props.side].pieces[index];
  const otherPiece = props.board[opposite.value].pieces[index];
  const isPort = props.board.ports.includes(index);
  const shared = !!(isPort && piece?.through && otherPiece?.id === piece.id);
  const blockedByOther = isPort && !piece && !!otherPiece;
  return { piece, otherPiece, isPort, shared, blockedByOther };
}

function label(index: number) {
  const { piece, otherPiece, isPort, shared, blockedByOther } = state(index);
  const armor = props.board[props.side].armor[index] ?? 0;
  const parts = [
    `第 ${Math.floor(index / SIZE) + 1} 行第 ${index % SIZE + 1} 列`,
    sideName(props.side),
    piece ? names[piece.color] + (piece.through ? '贯穿晶石' : piece.special ? '特殊晶石' : '晶石') : '空格',
  ];
  if (shared) parts.push('两面共用贯穿舱');
  else if (isPort && blockedByOther && otherPiece) parts.push(`贯穿舱被${sideName(opposite.value)}的${names[otherPiece.color]}晶石占用`);
  else if (isPort) parts.push('贯穿舱');
  if (armor) parts.push(`${armor} 层霜`);
  return parts.join('，');
}
</script>

<template>
  <section class="dual-shell" aria-label="双层共振试炼棋盘">
    <div class="dual-toolbar">
      <div class="side-tabs" role="tablist" aria-label="选择棋盘面">
        <button type="button" role="tab" :aria-selected="side === 'front'" :data-testid="'side-tab-front'"
          :class="{ active: side === 'front' }" @click="emit('showSide', 'front')">正面</button>
        <button type="button" role="tab" :aria-selected="side === 'back'" :data-testid="'side-tab-back'"
          :class="{ active: side === 'back' }" @click="emit('showSide', 'back')">背面</button>
      </div>
      <button type="button" class="flip-button" data-testid="flip-side" data-flip-board="true"
        :aria-label="`翻面，切换到${side === 'front' ? '背面' : '正面'}`" @click="emit('flip')">
        <Repeat :size="15" aria-hidden="true" />翻面到{{ side === 'front' ? '背面' : '正面' }}
      </button>
    </div>

    <div class="board-shell" :data-testid="'dual-face-' + side" :data-side="side">
      <div class="columns" aria-hidden="true"><span v-for="char in 'ABCDEFGH'" :key="char">{{ char }}</span></div>
      <div class="rows" aria-hidden="true"><span v-for="row in SIZE" :key="row">{{ row }}</span></div>
      <div class="board-grid" data-testid="dual-board" :data-side="side" :aria-busy="busy">
        <button
          v-for="index in CELL_COUNT" :key="index - 1" type="button" class="cell"
          :data-cell="index - 1" :data-side="side" :data-testid="'dual-cell-' + (index - 1)"
          :data-color="board[side].pieces[index - 1]?.color"
          :data-piece-id="state(index - 1).piece?.id ?? state(index - 1).otherPiece?.id"
          :data-occupant-side="state(index - 1).piece ? side : state(index - 1).blockedByOther ? opposite : undefined"
          :data-through="board[side].pieces[index - 1]?.through ? 'true' : undefined"
          :data-shared="state(index - 1).shared ? 'true' : undefined"
          :data-port="board.ports.includes(index - 1) ? 'true' : undefined"
          :data-blocked-by="state(index - 1).blockedByOther ? opposite : undefined"
          :data-armor="board[side].armor[index - 1]"
          :aria-label="label(index - 1)" :aria-pressed="selected === index - 1" :aria-disabled="busy"
          :class="{
            selected: selected === index - 1,
            hit: hits[side].includes(index - 1),
            frost: board[side].armor[index - 1] > 0,
            hard: board[side].armor[index - 1] > 1,
            port: state(index - 1).isPort,
            shared: state(index - 1).shared,
            blocked: state(index - 1).blockedByOther,
          }"
          @click="!busy && emit('select', index - 1)"
        >
          <GemTile v-if="state(index - 1).piece" :piece="state(index - 1).piece!"
            :class="{ through: state(index - 1).shared }" />
          <template v-else-if="state(index - 1).blockedByOther">
            <GemTile :piece="state(index - 1).otherPiece!" class="foreign" />
            <span class="foreign-tag" aria-hidden="true">{{ opposite === 'back' ? '背' : '正' }}</span>
          </template>
          <span v-else-if="state(index - 1).isPort" class="port-empty" aria-hidden="true"><ArrowDownUp :size="15" /></span>
          <span v-if="board[side].pieces[index - 1]?.through" class="through-mark" aria-hidden="true"><ArrowDownUp :size="12" /></span>
          <span v-if="board[side].armor[index - 1]" class="armor" aria-hidden="true">{{ board[side].armor[index - 1] }}</span>
        </button>
      </div>
    </div>
    <p class="occupancy-hint" data-testid="occupancy-hint" aria-live="polite">
      当前查看{{ sideName(side) }}；金边舱为共用贯穿舱，暗显晶石表示另一面正占用该舱。
    </p>
  </section>
</template>

<style scoped>
.dual-shell { width: 100%; }
.dual-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 9px; }
.side-tabs { display: inline-flex; padding: 3px; gap: 3px; border: 1px solid var(--line); border-radius: 7px; background: #141d21; }
.side-tabs button { min-height: 30px; padding: 4px 14px; border: 0; border-radius: 5px; color: var(--muted); background: transparent; font-size: 13px; font-weight: 700; }
.side-tabs button.active { color: #201b12; background: var(--amber); }
.flip-button { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 5px 11px; border: 1px solid #77643e; border-radius: 6px; color: #ffe3a3; background: #332d20; font-size: 12px; font-weight: 700; }
.flip-button:hover { background: #443a27; }
.board-shell { display: grid; grid-template: 20px 1fr / 18px 1fr; padding: 11px 13px 13px 6px; background: #131b1e; border: 1px solid var(--line); border-radius: 8px; }
.columns, .rows { font: 10px var(--mono); color: var(--muted); display: grid; text-align: center; align-items: center; }
.columns { grid-area: 1 / 2; grid-template-columns: repeat(8,1fr); }
.rows { grid-area: 2 / 1; grid-template-rows: repeat(8,1fr); }
.board-grid { grid-area: 2 / 2; display: grid; grid-template: repeat(8,minmax(0,1fr)) / repeat(8,minmax(0,1fr)); gap: clamp(2px, .38vw, 5px); aspect-ratio: 1; background: #141b1e; }
.cell { display: grid; width: 100%; min-width: 0; min-height: 0; place-items: center; border: 1px solid #354248; border-radius: 5px; background: #222e34; position: relative; padding: 0; transition: background .15s, border-color .15s, box-shadow .15s; }
.cell:nth-child(2n) { background: #20292e; }
.cell:hover, .cell.selected { border-color: #f0c578; background: #454034; }
.cell.frost { border-color: #5f8c9a; background: repeating-linear-gradient(135deg,#354f5b,#354f5b 8px,#2a414a 8px,#2a414a 16px); }
.cell.hard { border-color: #b7e1e9; box-shadow: inset 0 0 0 2px #7194a5; }
.cell.port { border-style: dashed; border-color: #b99a57; box-shadow: inset 0 0 0 1px rgba(243,202,128,.22); }
.cell.shared { border-style: solid; border-color: #8fe3f4; box-shadow: inset 0 0 0 2px rgba(143,221,250,.28), 0 0 10px rgba(143,221,250,.16); }
.cell.blocked { border-color: #c47f61; background: #3a2c27; }
.cell.hit { background: #f3cf74; border-color: #fff1bb; }
.cell.hit .gem { opacity: .38; }
.gem.through { filter: drop-shadow(0 0 5px #91e6ff); outline: 2px solid rgba(190,244,255,.8); outline-offset: -3px; }
.gem.foreign { opacity: .34; filter: grayscale(.7); }
.foreign-tag { position: absolute; left: 2px; top: 1px; z-index: 2; display: grid; place-items: center; width: 15px; height: 15px; border-radius: 50%; background: #c47f61; color: #1d1714; font-size: 10px; font-weight: 900; }
.through-mark { position: absolute; left: 2px; top: 1px; z-index: 2; color: #d9fbff; filter: drop-shadow(0 0 2px #123); }
.port-empty { color: rgba(243,202,128,.55); display: grid; place-items: center; }
.armor { position: absolute; right: 2px; bottom: 2px; font: 10px var(--mono); color: #f2feff; line-height: 1; z-index: 3; }
.occupancy-hint { margin: 8px 2px 0; color: var(--muted); font-size: 11px; line-height: 1.45; }
</style>
