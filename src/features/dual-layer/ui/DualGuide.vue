<script setup lang="ts">
import { ArrowDownUp, Layers3, Snowflake, Users } from 'lucide-vue-next';
</script>

<template>
  <section class="work-panel guide dual-guide" aria-labelledby="dual-guide-title">
    <h2 id="dual-guide-title">双层共振规则</h2>
    <ul>
      <li><ArrowDownUp :size="15" aria-hidden="true" /><span>可随时切换正面与背面；金边虚线格是两面共用的贯穿舱。</span></li>
      <li><Layers3 :size="15" aria-hidden="true" /><span>贯穿晶石在任一面被消除，都会同步腾出两面的舱位；同一块石头只计一次收集与得分。</span></li>
      <li><Snowflake :size="15" aria-hidden="true" /><span>正反两面的霜层分别扣除，翻面可核对另一侧的真实占位。</span></li>
      <li><Users :size="15" aria-hidden="true" /><span>普通石只在本面掉落。同拍争舱时，上一波获得舱位较少的一面优先；相同则本步发起面优先，败者停在上一格并挡住后方。</span></li>
    </ul>
  </section>
</template>

<style scoped>
.dual-guide ul { list-style: none; margin: 9px 0 0; padding: 0; display: grid; gap: 9px; }
.dual-guide li { display: grid; grid-template-columns: 18px 1fr; gap: 7px; align-items: start; color: var(--muted); font-size: 12px; line-height: 1.5; }
.dual-guide svg { color: var(--amber); margin-top: 2px; }
</style>
