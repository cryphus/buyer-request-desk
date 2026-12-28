import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {viewOf,filteredRows,rubles} from "../src/model.mjs";
const file=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const data=JSON.parse(file('public/data/order.json'));
test("официальный источник: 853933, 10 строк, 9 предложений на 13178600 копеек",()=>{
 const v=viewOf(data);assert.equal(data.number,"853933");assert.equal(v.rows.length,10);assert.equal(v.quoted,9);assert.equal(v.waiting,1);
 assert.equal(v.total,13178600);assert.equal(v.total,data.totalKopecks);assert.equal(v.invoice,'DEMO-853933');
});
test("каждая строка сохраняет исходное/предложенное название, единицу и расчёт в копейках",()=>{
 const v=viewOf(data);for(const [i,r] of v.rows.entries()){const src=data.items[i];
 assert.deepEqual([r.id,r.request,r.offer,r.qty,r.unit,r.price,r.total,r.lead],
 [src.id,src.clientName,src.supplierName,src.quantity,src.unit,src.unitPriceKopecks,src.lineTotalKopecks,src.shippingEta]);}
});
test("четыре тройника не бесплатны; фильтр ожидания не теряет исходное количество",()=>{
 const list=filteredRows(viewOf(data).rows,'waiting');assert.equal(list.length,1);const [r]=list;
 assert.equal(r.request,'Тройник DN160/110 45°');assert.equal(r.qty,4);assert.equal(r.price,null);assert.equal(r.total,null);assert.equal(rubles(null),'—');
});
test("при приёме нет цены и документа; предварительная оценка не является счётом",()=>{
 const v=viewOf(data,"received");assert.equal(v.total,null);assert.equal(v.invoice,null);assert.equal(v.quoted,0);
 const p=viewOf(data,'sourcing');assert.equal(p.quoted,3);assert.equal(p.invoice,null);assert.equal(p.payment,'not_billed');assert.ok(p.total>0);
});
test("согласование только девяти строк не меняет оплату/состав/файл",()=>{
 const a=viewOf(data,"partial"),b=viewOf(data,"confirmed");assert.notEqual(a.stage,b.stage);assert.equal(a.payment,b.payment);assert.equal(b.payment,"unpaid");assert.equal(a.invoice,b.invoice);assert.deepEqual(a.rows,b.rows);
});
test("неизвестный параметр возвращает основной сценарий; исходный JSON не мутирует",()=>{
 const before=JSON.stringify(data);for(const k of ['foo','__proto__','constructor',null])assert.equal(viewOf(data,k).key,'partial');assert.equal(before,JSON.stringify(data));
});
test("PDF в сборке идентичен оригиналу из материалов",()=>{
 const bytes=file('public/materials/invoice-demo.pdf');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd');
});
test("копейки не теряются при форматировании",()=>{assert.match(rubles(1099),/10,99/);assert.match(rubles(1200),/12/);});

