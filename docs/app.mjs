import { viewOf, filteredRows, rubles } from "./model.mjs";
const $ = (s) => document.querySelector(s);
const phases = ["Приём", "Запрос цен", "Предложение", "Согласовано"];
const stageTitles = [
  "Заявка принята",
  "Ищем предложения",
  "Готовы 9 из 10 позиций",
  "9 позиций согласованы",
];
const copy = [
  "Мы получили список из 10 товаров. Менеджер проверит требования и запросит цены. От вас пока ничего не нужно.",
  "По трём товарам уже есть цены. Менеджер уточняет остальные предложения. Счёт будет доступен после сверки.",
  "Четыре тройника DN160/110 ещё в подборе. Можно согласовать готовые позиции сейчас или дождаться полного предложения.",
  "Скачайте счёт за согласованную часть. Последняя позиция остаётся за менеджером: он предложит её отдельно. Принимать оплату этот демокабинет не может.",
];
const paymentNames = {
  not_billed: "Не выставлен",
  unpaid: "Не оплачен",
  paid: "Оплачен",
};
const docIcon =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/></svg>';
let data,
  view,
  filter = "all";
function node(tag, cls, value) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (value != null) n.textContent = value;
  return n;
}
function line(row) {
  const tr = node("tr", row.matched ? "" : "pending");
  const no = node("td", "row-no", String(row.id).padStart(2, "0"));
  const title = node("th", "description");
  title.scope = "row";
  const pair = (name, value, cls) => {
    const p = node("div", cls);
    p.append(node("span", "row-label", name), node("span", "row-value", value));
    return p;
  };
  title.append(pair("Вы запросили", row.request, "requested"));
  if (row.matched) title.append(pair("Предлагаем", row.offer, "offered"));
  else title.append(node("span", "waiting-badge", "Ожидает подбора"));
  const field = (cls, label, value) => {
    const td = node("td", cls);
    td.append(
      node("span", "mob-label", label),
      node("span", "field-value", value),
    );
    return td;
  };
  tr.append(
    no,
    title,
    field("num qty", "Количество", row.qty + " " + row.unit),
    field("num price", "Цена", rubles(row.price)),
    field("num total", "Сумма", rubles(row.total)),
    field(
      "lead",
      "Отгрузка",
      row.matched ? row.lead || "Уточняется" : "Пока неизвестна",
    ),
  );
  return tr;
}
function showRows(announce = false) {
  const rows = filteredRows(view.rows, filter);
  $("#lines tbody").replaceChildren(...rows.map(line));
  $("#lines").hidden = rows.length === 0;
  $("#empty").hidden = rows.length !== 0;
  $("#empty").textContent =
    filter === "waiting"
      ? "Все позиции уже подобраны."
      : "Подобранных позиций пока нет.";
  document.querySelectorAll("[data-filter]").forEach((b) => {
    const f = b.dataset.filter;
    b.setAttribute("aria-pressed", String(f === filter));
    b.querySelector("span").textContent = {
      all: view.rows.length,
      quoted: view.quoted,
      waiting: view.waiting,
    }[f];
  });
  if (announce) $("#announce").textContent = "Показано позиций: " + rows.length;
}
// Keep the current step explicit on narrow screens, not just differentiated by color.
function mobileStepCaption(index, stage) {
  const label = node(
    "small",
    "step-caption",
    index < stage ? "Пройден" : index === stage ? "Текущий этап" : "Впереди",
  );
  label.setAttribute("aria-hidden", "true"); // Screen readers already get aria-current and text.
  return label;
}
function show(key, { announce = false, updateURL = false } = {}) {
  view = viewOf(data, key);
  filter = "all";
  $("#scenario").value = view.key;
  if (updateURL) {
    const u = new URL(location.href);
    u.searchParams.set("scene", view.key);
    history.replaceState(null, "", u);
  }
  $("#stage-index").textContent = "Этап " + (view.stage + 1) + " из 4";
  $("#stage-title").textContent = stageTitles[view.stage];
  $("#stage-copy").textContent = copy[view.stage];
  const nodes = phases.map((name, i) => {
    const li = node(
      "li",
      i < view.stage ? "done" : i === view.stage ? "current" : "later",
    );
    if (i === view.stage) li.setAttribute("aria-current", "step");
    li.append(
      node("span", "track", ""),
      node("span", "stepname", name),
      mobileStepCaption(i, view.stage),
      node(
        "span",
        "visually-hidden",
        i < view.stage
          ? " — завершено"
          : i === view.stage
            ? " — сейчас"
            : " — впереди",
      ),
    );
    return li;
  });
  $("#steps").replaceChildren(...nodes);
  $("#stage-action").replaceChildren();
  if (view.key === "partial") {
    const confirm = node("button", "confirm", "Согласовать 9 позиций");
    confirm.type = "button";
    confirm.onclick = () => {
      show("confirmed", { announce: true, updateURL: true });
      $("#stage-title").setAttribute("tabindex", "-1");
      $("#stage-title").focus({ preventScroll: true });
    };
    $("#stage-action").append(confirm);
  }
  $("#payment").textContent = paymentNames[view.payment];
  $("#payment").dataset.status = view.payment;
  $("#invoice-caption").textContent = view.invoice ? "К оплате по счёту" : "Сумма подобранных товаров";
  $("#sum").textContent = view.quoted ? rubles(view.total) : "Пока нет оценки";
  $("#sum").classList.toggle("noamount", !view.quoted);
  const invoiceNotes = {
    received:
      "Цен пока нет. Вы увидите счёт, когда появится проверенное предложение.",
    sourcing: "Предварительная оценка трёх товаров. Это ещё не счёт на оплату.",
    partial:
      "За 9 из 10 позиций. Цена оставшейся позиции неизвестна, поэтому итог заявки может измениться.",
    confirmed:
      "Согласованная часть: 9 позиций. Десятая позиция не включена в этот счёт.",
  };
  $("#invoice-note").textContent = invoiceNotes[view.key];
  const action = $("#invoice-action");
  action.replaceChildren();
  if (view.invoice) {
    const a = node("a", "btn download");
    a.href = "./materials/invoice-demo.pdf";
    a.download = "Счёт-" + view.invoice + ".pdf";
    a.innerHTML = docIcon;
    a.append(
      node("span", "", "Скачать счёт"),
      node("small", "pdf-label", "PDF"),
    );
    a.setAttribute(
      "aria-label",
      "Скачать счёт № " +
        view.invoice +
        " за " +
        view.quoted +
        " позиций в PDF",
    );
    action.append(a, node("small", "training-note", "Учебный счёт. Не для оплаты."));
  } else action.append(node("span", "no-invoice", "PDF появится здесь позже"));
  $("#summary").replaceChildren(
    node("strong", "", view.quoted + " из " + view.rows.length),
    document.createTextNode(" подобрано"),
  );
  showRows();
  $("#content").hidden = false;
  if (announce)
    $("#announce").textContent =
      stageTitles[view.stage] +
      ". Подобрано позиций: " +
      view.quoted +
      ". " +
      paymentNames[view.payment] +
      ".";
}
async function init() {
  try {
    const response = await fetch(new URL("./data/order.json", import.meta.url));
    if (!response.ok) throw Error("http");
    data = await response.json();
    $("#number").textContent = "№ " + data.number;
    $("#buyer-name").textContent = data.payer.name;
    const entries = [
      ["Покупатель и плательщик", data.payer.name],
      ["ИНН / КПП", data.payer.inn + " / " + data.payer.kpp],
      ["Юридический адрес", data.payer.address],
      ["Электронная почта", data.payer.email],
    ];
    $("#details").replaceChildren(
      ...entries.map(([term, definition]) => {
        const div = node("div");
        div.append(node("dt", "", term), node("dd", "", definition));
        return div;
      }),
    );
    $(".org").onclick = () => {
      $("#buyer-info").open = true;
    };
    if (location.hash === "#buyer") $("#buyer-info").open = true;
    $("#scenario").onchange = (e) =>
      show(e.target.value, { announce: true, updateURL: true });
    document.querySelectorAll("[data-filter]").forEach(
      (b) =>
        (b.onclick = () => {
          filter = b.dataset.filter;
          showRows(true);
        }),
    );
    show(new URLSearchParams(location.search).get("scene") || "partial");
  } catch {
    $("#load-error").hidden = false;
    $("#scenario").disabled = true;
    $("#reload").onclick = () => location.reload();
  }
}
init();
