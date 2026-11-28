/* ALEX.TOPCARS — predictable catalogue sections, independent of Telegram order.
 * Each vehicle belongs to exactly one section; unknown status is NOT stock. */
(function(root){
  'use strict';
  const definitions=[
    {
      id:'abroad',
      label:'01 / АВТОМОБИЛИ ЗА РУБЕЖОМ',
      title:'Под заказ и за рубежом',
      detail:'Автомобили для заказа и предложения, уже находящиеся за рубежом. Наличие, сроки и условия доставки уточняются перед покупкой.'
    },
    {
      id:'stock',
      label:'02 / ДОСТУПНЫЕ ПРЕДЛОЖЕНИЯ',
      title:'Автомобили в наличии',
      detail:'Автомобили, отмеченные в каталоге или публикации как находящиеся в наличии. Актуальность подтверждается перед сделкой.'
    },
    {
      id:'verify',
      label:'03 / ДОПОЛНИТЕЛЬНЫЙ ПОДБОР',
      title:'Наличие уточняется',
      detail:'Другие опубликованные предложения: местонахождение, доступность и окончательную цену необходимо уточнить.'
    }
  ];
  function classify(car){
    const status=String(car&&car.status||'').trim().toLowerCase();
    const label=String(car&&car.availabilityLabel||'').toLowerCase();
    // A car explicitly in stock ABROAD belongs with foreign/order offerings,
    // but keeps its truthful "В наличии за рубежом" card badge.
    if(status==='order'||(status==='stock'&&/(?:за\s+рубежом|за\s+границей|в\s+китае|в\s+корее|в\s+европе)/i.test(label)))return 'abroad';
    if(status==='stock')return 'stock';
    return 'verify';
  }
  function group(items){
    const buckets=new Map(definitions.map(entry=>[entry.id,[]]));
    (Array.isArray(items)?items:[]).forEach(item=>{
      if(!item||typeof item!=='object')return;
      buckets.get(classify(item)).push(item);
    });
    return definitions.map(entry=>({
      id:entry.id,label:entry.label,title:entry.title,detail:entry.detail,
      items:buckets.get(entry.id)
    }));
  }
  const api=Object.freeze({classify,group});
  root.TopcarsCatalogGrouping=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
