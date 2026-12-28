<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import ProductRow from './ProductRow.vue'
import { viewOf, filteredRows, rubles } from './model.mjs'

const phases = ["Приём", "Подбор", "Предложение", "Согласование"];
const stageTitles = ["Заявка принята", "Идёт подбор", "Готовы 9 из 10 позиций", "9 позиций согласованы"];
const copy = [
  "Менеджер проверит требования и запросит цены. От вас пока ничего не нужно.",
  "Менеджер уточняет предложения по остальным товарам. Счёт появится после сверки.",
  "Можно согласовать готовые товары сейчас или дождаться предложения по тройнику DN160/110.",
  "Менеджер продолжает подбор последней позиции. Счёт выставлен только за согласованную часть."
];
const paymentNames = { not_billed: "Не выставлен", unpaid: "Не оплачен", paid: "Оплачен" };
const invoiceNotes = {
  received: "Цены пока неизвестны.",
  sourcing: "Оценка трёх позиций. Это ещё не счёт.",
  partial: "За 9 позиций. Ещё одна без цены: итог может измениться.",
  confirmed: "За 9 согласованных позиций. Оставшийся товар в сумму не входит."
};


const base = import.meta.env.BASE_URL
const order = shallowRef(null)
const scene = ref(new URLSearchParams(location.search).get('scene') || 'partial')
const filter = ref('all')
const announcement = ref('')
const loadError = ref(false)
const stageHeading = ref(null)
const activeAnchor = ref('#main')
const view = computed(() => order.value ? viewOf(order.value, scene.value) : null)
const rows = computed(() => filteredRows(view.value.rows, filter.value))
const confirmed = computed(() => view.value.key === 'confirmed')
const matchedCount = computed(() => view.value.quoted + ' из ' + view.value.rows.length)
const filters = computed(() => [
  { key: 'all', label: 'Все', count: view.value.rows.length },
  { key: 'quoted', label: 'Подобраны', count: view.value.quoted },
  { key: 'waiting', label: 'В подборе', count: view.value.waiting },
])
const buyerDetails = computed(() => {
  const payer = order.value.payer
  return [
    ['Организация / плательщик', payer.name],
    ['ИНН / КПП', payer.inn + ' / ' + payer.kpp],
    ['Адрес', payer.address],
    ['Электронная почта', payer.email],
  ]
})

function selectFilter(key) {
  filter.value = key
  announcement.value = 'Показано позиций: ' + rows.value.length
}

function selectScene(key) {
  scene.value = key
  filter.value = 'all'
  const url = new URL(location.href)
  const { stage, quoted, payment } = view.value
  url.searchParams.set('scene', view.value.key)
  history.replaceState(null, '', url)
  announcement.value = stageTitles[stage] + '. Подобрано позиций: ' + quoted + '. ' + paymentNames[payment] + '.'
}

async function confirmOffer() {
  selectScene('confirmed')
  await nextTick()
  stageHeading.value?.focus({ preventScroll: true })
}

function syncAnchor() {
  const anchors = ['#main', '#positions', '#buyer', '#invoice']
  activeAnchor.value = anchors.includes(location.hash) ? location.hash : '#main'
}

async function loadOrder() {
  loadError.value = false
  try {
    const response = await fetch(base + 'data/order.json')
    if (!response.ok) throw new Error('Order data unavailable')
    order.value = await response.json()
    await nextTick()
    if (activeAnchor.value !== '#main') document.getElementById(activeAnchor.value.slice(1))?.scrollIntoView()
  } catch {
    loadError.value = true
  }
}

onMounted(() => {
  syncAnchor()
  window.addEventListener('hashchange', syncAnchor)
  loadOrder()
})
onUnmounted(() => window.removeEventListener('hashchange', syncAnchor))
</script>

<template>

    <a class="skip" href="#main" :aria-current="activeAnchor === '#main' ? 'location' : undefined">Перейти к заявке</a>
    <svg class="symbols" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <symbol id="down" viewBox="0 0 24 24">
        <path d="M12 3v11m-4-4 4 4 4-4M4 16v4h16v-4" />
      </symbol>
      <symbol id="check" viewBox="0 0 24 24">
        <path d="m5 12.5 4.2 4.2L19 7" />
      </symbol>
      <symbol id="chev" viewBox="0 0 24 24"><path d="m6 15 6-6 6 6" /></symbol>
      <symbol id="sheet" viewBox="0 0 24 24">
        <path
          d="M13 3H6a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5V9.5zM13 3v6.5h6.5M8 13h8M8 16.5h5"
        />
      </symbol>
    </svg>
    <header class="heading-band">
      <div class="header-inner">
        <a
          class="shell-brand"
          href="#main"
          aria-label="Кабинет покупателя, к обзору заявки"
         :aria-current="activeAnchor === '#main' ? 'location' : undefined">
          <img :src="base + 'icon.svg'" width="34" height="34" alt="" />Линия снабжения
        </a>
        <nav class="shell-nav" aria-label="Разделы заявки">
          <a href="#main" :aria-current="activeAnchor === '#main' ? 'location' : undefined">Обзор</a>
          <a href="#positions" :aria-current="activeAnchor === '#positions' ? 'location' : undefined">Состав заявки</a>
          <a class="org" href="#buyer" :aria-current="activeAnchor === '#buyer' ? 'location' : undefined">Реквизиты</a>
          <a href="#invoice" :aria-current="activeAnchor === '#invoice' ? 'location' : undefined">Счёт</a>
        </nav>
        <div class="demo">
          <label for="scenario"
            ><svg viewBox="0 0 20 20" aria-hidden="true">
              <path
                d="M3 5h14M3 10h14M3 15h14"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <circle
                cx="7"
                cy="5"
                r="2"
                fill="white"
                stroke="currentColor"
                stroke-width="1.5"
              />
              <circle
                cx="13"
                cy="10"
                r="2"
                fill="white"
                stroke="currentColor"
                stroke-width="1.5"
              />
              <circle
                cx="8"
                cy="15"
                r="2"
                fill="white"
                stroke="currentColor"
                stroke-width="1.5"
              /></svg
            ><span>Демо</span></label
          ><select id="scenario" :value="view?.key" :disabled="!view" @change="selectScene($event.target.value)" aria-label="Демонстрационный сценарий">
            <option value="received">Заявка принята</option>
            <option value="sourcing">Идёт подбор</option>
            <option value="partial">Частичное предложение</option>
            <option value="confirmed">Часть согласована</option>
          </select>
        </div>
      </div>
    </header>
    <main class="page" id="main" tabindex="-1">

      <p id="load-error" class="notice" v-if="loadError">
        Не удалось загрузить заявку.
        <button id="reload" type="button" @click="loadOrder">Повторить</button>
      </p>
      <div id="content" v-if="view">
        <header class="quote-heading">
          <div>
            <h1>Заявка <span id="number">{{ "№ " + order.number }}</span></h1>
            <p>Комплектующие для наружной канализации</p>
          </div>
          <h2 id="stage-title" ref="stageHeading" tabindex="-1">{{ stageTitles[view.stage] }}</h2>
        </header>
        <ol id="steps" aria-label="Этапы обработки">
          <li v-for="(phase, index) in phases" :key="phase"
              :class="index < view.stage ? 'done' : index === view.stage ? 'current' : 'later'"
              :aria-current="index === view.stage ? 'step' : undefined">
            <span class="marker" aria-hidden="true">
              <svg v-if="index < view.stage" class="ico"><use href="#check" /></svg>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <span class="stepname">{{ phase }}</span>
            <small class="step-caption" aria-hidden="true">{{ index < view.stage ? 'Пройден' : index === view.stage ? 'Текущий этап' : 'Впереди' }}</small>
            <span class="visually-hidden">{{ index < view.stage ? ' — завершено' : index === view.stage ? ' — сейчас' : ' — впереди' }}</span>
          </li>
        </ol>
        <div class="quote-grid">
          <div class="rail">
            <aside
              class="summary-panel"
              id="invoice"
              aria-labelledby="summary-title"
            >
              <h3 id="summary-title">Предложение</h3>
              <dl>
                <div>
                  <dt>Подобрано</dt>
                  <dd id="total-matched">{{ matchedCount }}</dd>
                </div>
                <div>
                  <dt>В подборе</dt>
                  <dd id="total-waiting">{{ view.waiting }}</dd>
                </div>
                <div class="grand-total">
                  <dt id="total-title">Итого</dt>
                  <dd id="sum" :class="{ noamount: !view.quoted }">{{ view.quoted ? rubles(view.total) : 'Пока нет оценки' }}</dd>
                </div>
              </dl>
              <p id="invoice-caption" class="visually-hidden">{{ confirmed ? 'Согласованная сумма' : 'Предварительный итог' }}</p>
              <p id="invoice-note">{{ invoiceNotes[view.key] }}</p>
              <div class="payment-line">
                <span>Счёт</span><b id="payment" :data-status="view.payment">{{ paymentNames[view.payment] }}</b>
              </div>
              <div class="invoice-details">
                <span id="invoice-number">{{ view.invoice ? '№ ' + view.invoice : 'Счёт ещё не готов' }}</span><small id="doc-note">{{ view.invoice ? 'Учебный PDF · Не для оплаты' : 'Будет доступен после проверки.' }}</small>
              </div>
              <div id="invoice-action">
                <a v-if="view.invoice" class="download-main" :href="base + 'materials/invoice-demo.pdf'"
                   :download="'Счёт-' + view.invoice + '.pdf'"
                   :aria-label="'Скачать счёт № ' + view.invoice + ' за ' + view.quoted + ' позиций в PDF'">
                  <svg class="ico" aria-hidden="true"><use href="#down" /></svg>
                  <span>Скачать счёт</span><small class="pdf-label">PDF</small>
                </a>
                <span v-else class="no-invoice">Скачать счёт пока нельзя</span>
              </div>
              <div id="stage-action">
                <button v-if="view.key === 'partial'" class="confirm" type="button" @click="confirmOffer">Согласовать 9 позиций</button>
              </div>
              <p id="stage-copy">{{ copy[view.stage] }}</p>
            </aside>
            <section
              class="info-panel"
              id="buyer"
              aria-labelledby="buyer-title"
            >
              <h3 id="buyer-title">Покупатель</h3>
              <dl id="details">
                <div v-for="[term, value] in buyerDetails" :key="term"><dt>{{ term }}</dt><dd>{{ value }}</dd></div>
              </dl>
            </section>
          </div>
          <section
            class="items"
            id="positions"
            aria-labelledby="products-title"
          >
            <header class="section-title">
              <h3 id="products-title">Состав заявки</h3>
              <p class="visually-hidden" id="summary"><strong>{{ matchedCount }}</strong> подобрано</p>
            </header>
            <div class="filters" role="group" aria-label="Фильтр по подбору">
              <button v-for="option in filters" :key="option.key" type="button" :data-filter="option.key"
                      :aria-pressed="filter === option.key" @click="selectFilter(option.key)">
                {{ option.label }} <span>{{ option.count }}</span>
              </button>
            </div>
            <div class="table-wrap">
              <table id="lines" :hidden="!rows.length">
                <caption class="visually-hidden">
                  Запрошенные позиции и предложения поставщика: наименование,
                  цена, количество, сумма и срок отгрузки.
                </caption>
                <colgroup>
                  <col class="c-item" />
                  <col class="c-lead" />
                  <col class="c-price" />
                  <col class="c-qty" />
                  <col class="c-total" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Предложение поставщика</th>
                    <th scope="col">Отгрузка</th>
                    <th scope="col">Цена за ед.</th>
                    <th scope="col" class="quantity-heading">Кол-во</th>
                    <th scope="col" class="total-heading">Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  <ProductRow v-for="row in rows" :key="row.id" :row="row" />
                </tbody>
              </table>
              <p id="empty" :hidden="rows.length > 0">{{ filter === 'waiting' ? 'Все позиции уже подобраны.' : 'Подобранных позиций пока нет.' }}</p>
            </div>
            <p class="footnote">
              Сроки отгрузки отсчитываются после оплаты; время доставки до
              объекта в них не входит.
            </p>
            <p id="total-note">{{ confirmed ? 'Оставшаяся позиция в счёт не входит.' : 'Итог может измениться после завершения подбора.' }}</p>
          </section>
        </div>
      </div>
      <span
        id="announce"
        class="visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      >{{ announcement }}</span>
    </main>
</template>
