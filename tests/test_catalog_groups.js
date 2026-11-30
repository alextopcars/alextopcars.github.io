/* Node-only regression tests for ordering and availability-label honesty. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {classify,group}=require('../assets/catalog-groups.js');
const examples=[
  {status:'offer',availabilityLabel:'Наличие уточняется',title:'Предложение'},
  {status:'stock',availabilityLabel:'В наличии',title:'Местный склад'},
  {status:'stock',availabilityLabel:'В наличии за рубежом',title:'Склад за рубежом'},
  {status:'order',availabilityLabel:'Под заказ',title:'Заказ'}
];
assert.equal(classify(examples[0]),'stock');
assert.equal(classify(examples[1]),'stock');
assert.equal(classify(examples[2]),'abroad');
assert.equal(classify(examples[3]),'abroad');
assert.equal(classify({status:'stock',availabilityLabel:'В наличии в Китае'}),'abroad');
assert.equal(classify({status:'unknown',availabilityLabel:'Неизвестно'}),'stock');
const rows=group(examples);
assert.deepEqual(rows.map(x=>x.id),['abroad','stock']);
assert.deepEqual(rows.map(x=>x.items.map(y=>y.title)),
  [['Склад за рубежом','Заказ'],['Предложение','Местный склад']]);
assert.equal(rows.reduce((n,x)=>n+x.items.length,0),examples.length);
assert.equal(rows[1].items[0].availabilityLabel,'Наличие уточняется');

const root=path.join(__dirname,'..');
const manual=JSON.parse(fs.readFileSync(path.join(root,'data/cars.json'),'utf8'));
const telegram=JSON.parse(fs.readFileSync(path.join(root,'data/telegram-cars.json'),'utf8'));
const active=[...manual,...telegram].filter(c=>c.active===true);
const output=group(active);
assert.equal(output.reduce((n,x)=>n+x.items.length,0),active.length);
assert.equal(new Set(output.flatMap(x=>x.items.map(c=>c.sourceId||c.title))).size,
  output.flatMap(x=>x.items).length);
assert(output[0].items.every(c=>c.status==='order'||
  (c.status==='stock' && /(?:за рубежом|за границей|в китае|в корее|в европе)/i.test(c.availabilityLabel||''))));
assert(output[1].items.every(c=>(c.status==='stock'||c.status==='offer')&&
  !/(?:за рубежом|за границей|в китае|в корее|в европе)/i.test(c.availabilityLabel||'')));
assert(output[1].items.filter(c=>c.status==='offer').every(c=>c.availabilityLabel==='Наличие уточняется'));

const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(html.includes('class="catalog-groups" id="stockGrid"'));
assert(html.includes('assets/catalog-groups.js'));
assert(html.includes('assets/homepage-clean.css'));
const css=fs.readFileSync(path.join(root,'assets/homepage-clean.css'),'utf8');
assert(css.includes('.catalog-group__grid') && css.includes('.catalog-group__heading'));
assert.equal((html.match(/<link[^>]+href="assets\/[^"\n]+\.css/g)||[]).length,1);
assert(html.includes('window.__topcarsRenderGroupedCatalog=renderGroupedCatalog'));
const script=fs.readFileSync(path.join(root,'assets/approved-home.js'),'utf8');
assert(script.includes("typeof grouped === 'function') grouped(selected)"));
console.log('Catalog grouping and availability labels verified:',output.map(g=>g.title+': '+g.items.length).join(' → '));
