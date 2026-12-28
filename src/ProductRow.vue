<script setup>
import { computed } from 'vue'
import { rubles } from './model.mjs'

const { row } = defineProps({ row: { type: Object, required: true } })
const image = computed(() => import.meta.env.BASE_URL + 'parts/' + row.id + '.svg')
const dispatch = computed(() => {
  if (!row.matched) return '—'
  return (row.lead || 'Уточняется').replace(' после оплаты', '').replace(/(\d)-(\d)/, '$1–$2')
})
const fields = computed(() => [
  { key: 'dispatch', label: 'Отгрузка', value: dispatch.value },
  { key: 'price', label: 'Цена', value: rubles(row.price) },
  { key: 'qty', label: 'Количество', value: row.qty + ' ' + row.unit },
  { key: 'total', label: 'Сумма', value: rubles(row.total) },
])
</script>

<template>
  <tr :class="{ pending: !row.matched }">
    <th class="description" scope="row">
      <img class="product" :src="image" alt="" />
      <div class="offer-title">{{ row.matched ? row.offer : row.request }}</div>
      <template v-if="row.matched">
        <div v-if="row.sku" class="sku">
          <span class="item-label">Артикул: </span><span class="field-value">{{ row.sku }}</span>
        </div>
        <div class="request-text">
          <span class="item-label">Вы запросили: </span><span class="field-value">{{ row.request }}</span>
        </div>
      </template>
      <span v-else class="waiting-badge">Ожидает подбора</span>
    </th>
    <td v-for="field in fields" :key="field.key" :class="field.key">
      <span class="mobile-label">{{ field.label }}</span><span class="field-value">{{ field.value }}</span>
    </td>
  </tr>
</template>
