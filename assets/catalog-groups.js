/* ALEX.TOPCARS — order-only examples for the homepage catalog. */
(function(root){
 'use strict';
 const definition={id:'abroad',label:'АВТО ПОД ЗАКАЗ ИЗ-ЗА РУБЕЖА',title:'Автомобили под заказ из-за рубежа',detail:'Примеры подбора из Кореи, Китая и Европы. Цена, комплектация и сроки уточняются по заявке.'};
 function classify(car){return String(car?.status||'').toLowerCase()==='order'?'abroad':'stock';}
 function group(items){const abroad=(Array.isArray(items)?items:[]).filter(item=>item&&typeof item==='object'&&classify(item)==='abroad');return [{...definition,items:abroad}];}
 const api=Object.freeze({classify,group});
 root.TopcarsCatalogGrouping=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
