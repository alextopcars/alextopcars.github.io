/* ALEX.TOPCARS — two audience-facing sections.
 * "offer" appears in the stock listings at the owner's request, but MUST
 * retain an individual confirmation-required badge and never imply verified availability.
 */
(function(root){
 'use strict';
 const definitions=[
  {id:'abroad',label:'01 / АВТО ПОД ЗАКАЗ',title:'Под заказ и за рубежом',
   detail:'Подбор из Кореи, Китая и Европы. Наличие, стоимость доставки и сроки уточняются перед сделкой.'},
  {id:'stock',label:'02 / КАТАЛОГ ПРЕДЛОЖЕНИЙ',title:'Автомобили в наличии',
   detail:'Автомобили из публикаций и актуальных предложений. По части машин наличие нужно подтвердить лично перед покупкой.'}
 ];
 function classify(car){
  const status=String(car?.status||'').toLowerCase();
  const label=String(car?.availabilityLabel||'').toLowerCase();
  if(status==='order'||(status==='stock'&&/(?:за\s+рубежом|за\s+границей|в\s+китае|в\s+корее|в\s+европе)/i.test(label)))return 'abroad';
  return 'stock';
 }
 function group(items){
  const buckets=new Map(definitions.map(g=>[g.id,[]]));
  (Array.isArray(items)?items:[]).forEach(item=>{
   if(item&&typeof item==='object')buckets.get(classify(item)).push(item);
  });
  return definitions.map(d=>({...d,items:buckets.get(d.id)}));
 }
 const api=Object.freeze({classify,group});
 root.TopcarsCatalogGrouping=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
