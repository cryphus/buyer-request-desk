/** The supplied JSON is an immutable snapshot. Earlier/later demo states are views, not edits to order.json. */
export const scenarios = Object.freeze({
  received:{stage:0,count:0,invoiced:false},
  sourcing:{stage:1,count:3,invoiced:false},
  partial:{stage:2,count:Infinity,invoiced:true},
  confirmed:{stage:3,count:Infinity,invoiced:true}
});
export function viewOf(order, key='partial') {
  const selected=Object.hasOwn(scenarios,key)?key:'partial';
  const state=scenarios[selected];
  let included=0;
  const rows=order.items.map(item=>{
    const matched=item.status==='matched' && included<state.count;
    if(matched) included++;
    const price=matched?item.unitPriceKopecks:null;
    return {id:item.id,request:item.clientName,qty:item.quantity,unit:item.unit,matched,
      offer:matched?item.supplierName:null,price,total:matched?price*item.quantity:null,lead:matched?item.shippingEta:null};
  });
  const quoted=rows.filter(row=>row.matched);
  return {...state,key:selected,rows,quoted:quoted.length,waiting:rows.length-quoted.length,
    // Only round/format at the view boundary. Null means unknown, never a discount/free product.
    total:quoted.length?quoted.reduce((s,r)=>s+r.total,0):null,
    invoice:state.invoiced?order.invoice.number:null,payment:state.invoiced?order.paymentStatus:'not_billed'};
}
export const filteredRows=(rows,filter)=>rows.filter(row=>filter==='all'||(filter==='quoted'?row.matched:!row.matched));
const fmt = new Intl.NumberFormat('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:2});
export const rubles = kopecks => kopecks === null?'—':fmt.format(kopecks/100)+' ₽';
