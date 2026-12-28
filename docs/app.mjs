import { viewOf, filteredRows, rubles } from "./model.mjs";

const $ = (selector) => document.querySelector(selector);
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

let data, view, filter = "all";

function node(tag, cls, value) {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (value != null) element.textContent = value;
  return element;
}

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("class","ico");
  svg.setAttribute("aria-hidden","true");
  const use = document.createElementNS(svg.namespaceURI,"use");
  use.setAttribute("href","#" + name);
  svg.append(use);
  return svg;
}

function itemLine(row) {
  const tr = node("tr", row.matched ? "" : "pending");
  const item = node("th","description");
  item.scope = "row";
  const original = data.items.find((item) => item.id === row.id);
  function shortField(cls, label, value) {
    const el = node("div",cls);
    el.append(node("span","item-label",label + ": "),node("span","field-value",value));
    return el;
  }
  if (row.matched) {
    const proposal = node("div","offer-title");
    proposal.append(node("span","item-label","Предлагаем: "),document.createTextNode(row.offer));
    item.append(proposal);
    if (original && original.supplierSku) {
      item.append(shortField("sku","Артикул",original.supplierSku));
    }
    item.append(shortField("request-text","Вы запросили",row.request));
  } else {
    item.append(node("div","offer-title",row.request),node("span","waiting-badge","Ожидает подбора"));
  }
  item.append(shortField("price","Цена", rubles(row.price) + (row.matched ? " / " + row.unit : "")));
  const lead = row.matched ? (row.lead || "Уточняется").replace(" после оплаты","").replace(/(\d)-(\d)/,"$1–$2") : "Пока неизвестна";
  item.append(shortField("lead","Отгрузка",lead));
  function numericField(cls,label,value) {
    const td = node("td",cls);
    td.append(node("span","mobile-label",label),node("span","field-value",value));
    return td;
  }
  tr.append(item,numericField("qty","Количество",row.qty + " " + row.unit),numericField("total","Сумма",rubles(row.total)));
  return tr;
}

function showRows(announce = false) {
  const rows = filteredRows(view.rows,filter);
  $("#lines tbody").replaceChildren(...rows.map(itemLine));
  $("#lines").hidden = rows.length === 0;
  $("#empty").hidden = rows.length !== 0;
  $("#empty").textContent = filter === "waiting" ? "Все позиции уже подобраны." : "Подобранных позиций пока нет.";
  document.querySelectorAll("[data-filter]").forEach((b) => {
    const f = b.dataset.filter;
    b.setAttribute("aria-pressed",String(f === filter));
    b.querySelector("span").textContent = {all: view.rows.length,quoted:view.quoted,waiting:view.waiting}[f];
  });
  if (announce) $("#announce").textContent = "Показано позиций: " + rows.length;
}

function show(key, {announce=false, updateURL=false} = {}) {
  view = viewOf(data,key);
  filter = "all";
  $("#scenario").value = view.key;
  if (updateURL) {
    const u = new URL(location.href);
    u.searchParams.set("scene",view.key);
    history.replaceState(null,"",u);
  }
  $("#stage-title").textContent = "Статус: " + stageTitles[view.stage];
  $("#stage-index").textContent = "Этап " + (view.stage + 1) + " из 4";
  $("#stage-copy").textContent = copy[view.stage];
  $("#steps").replaceChildren(...phases.map((name,i) => {
     const marker = node("span","marker");
     marker.setAttribute("aria-hidden","true");
     if (i < view.stage) marker.append(icon("check")); else marker.textContent = String(i+1);
     const current = i === view.stage;
     const li = node("li",i < view.stage ? "done" : current ? "current" : "later");
     if (current) li.setAttribute("aria-current","step");
     const caption = node("small","step-caption",i < view.stage ? "Пройден" : current ? "Текущий этап" : "Впереди");
     caption.setAttribute("aria-hidden","true");
     li.append(marker,node("span","stepname",name),caption,node("span","visually-hidden",i < view.stage ? " — завершено" : current ? " — сейчас" : " — впереди"));
     return li;
  }));
  $("#stage-action").replaceChildren();
  if (view.key === "partial") {
    const confirm = node("button","confirm","Согласовать 9 позиций");
    confirm.type = "button";
    confirm.onclick = () => {
      show("confirmed",{announce:true,updateURL:true});
      $("#stage-title").setAttribute("tabindex","-1");
      $("#stage-title").focus({preventScroll:true});
    };
    $("#stage-action").append(confirm);
  }
  const amount = view.quoted ? rubles(view.total) : "—";
  $("#card-sum").textContent = view.quoted ? amount : "Пока нет оценки";
  $("#card-count").textContent = view.quoted + " из " + view.rows.length;
  $("#sum").textContent = view.quoted ? amount : "Пока нет оценки";
  $("#sum").classList.toggle("noamount",!view.quoted);
  $("#total-title").textContent = view.key === "confirmed" ? "Согласовано" : "Итого";
  $("#total-matched").textContent = view.quoted + " из " + view.rows.length;
  $("#total-waiting").textContent = String(view.waiting);
  $("#total-note").textContent = view.key === "confirmed" ? "Оставшаяся позиция в счёт не входит." : "Итог может измениться после завершения подбора.";
  $("#invoice-note").textContent = invoiceNotes[view.key];
  $("#invoice-caption").textContent = view.key === "confirmed" ? "Согласованная сумма" : "Предварительный итог";
  $("#payment").textContent = paymentNames[view.payment];
  $("#payment").dataset.status = view.payment;
  $("#invoice-number").textContent = view.invoice ? "№ " + view.invoice : "Счёт ещё не готов";
  $("#doc-note").textContent = view.invoice ? "Учебный PDF · Не для оплаты" : "Будет доступен после проверки.";
  const action = $("#invoice-action");
  action.replaceChildren();
  if (view.invoice) {
    const a = node("a","download-main");
    a.href = "./materials/invoice-demo.pdf";
    a.download = "Счёт-" + view.invoice + ".pdf";
    a.setAttribute("aria-label","Скачать счёт № " + view.invoice + " за " + view.quoted + " позиций в PDF");
    a.append(icon("down"),node("span","","Скачать счёт"),node("small","pdf-label","PDF"));
    action.append(a);
  } else {
    action.append(node("span","no-invoice","Скачать счёт пока нельзя"));
  }
  $("#summary").replaceChildren(node("strong","",view.quoted + " из " + view.rows.length),document.createTextNode(" подобрано"));
  showRows();
  $("#content").hidden = false;
  if (announce) $("#announce").textContent = stageTitles[view.stage] + ". Подобрано позиций: " + view.quoted + ". " + paymentNames[view.payment] + ".";
}

// Keep the shell's location indicator consistent with native anchors and Back/Forward.
function syncShellNavigation() {
  const links = [...document.querySelectorAll(".shell-nav a")];
  const active = links.find(link => link.hash === location.hash) || links[0];
  links.forEach(link => {
    if (link === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("hashchange", syncShellNavigation);
syncShellNavigation();

async function init() {
  try {
    const response = await fetch(new URL("./data/order.json",import.meta.url));
    if (!response.ok) throw Error("http");
    data = await response.json();
    $("#number").textContent = "№ " + data.number;
    $("#request-number").textContent = "№ " + data.number;
    $("#position-count").textContent = data.items.length;
    const entries = [
      ["Организация / плательщик",data.payer.name],
      ["ИНН / КПП",data.payer.inn + " / " + data.payer.kpp],
      ["Адрес",data.payer.address],
      ["Электронная почта",data.payer.email],
    ];
    $("#details").replaceChildren(...entries.map(([term,definition]) => {
      const div = node("div");
      div.append(node("dt","",term),node("dd","",definition));
      return div;
    }));
    $("#scenario").onchange = (e) => show(e.target.value,{announce:true,updateURL:true});
    document.querySelectorAll("[data-filter]").forEach(b => b.onclick = () => {filter=b.dataset.filter;showRows(true);});
    show(new URLSearchParams(location.search).get("scene") || "partial");
  } catch {
    $("#load-error").hidden = false;
    $("#scenario").disabled = true;
    $("#reload").onclick = () => location.reload();
  }
}
init();
