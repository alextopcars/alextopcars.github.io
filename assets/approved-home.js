/* Homepage interactions for order-only examples from data/cars.json. */
(() => {
  'use strict';
  const form = document.getElementById('approvedSearch');
  const resultsCount = document.getElementById('approvedCarCount');
  const searchNote = document.getElementById('approvedSearchNote');
  const list = document.getElementById('stockGrid');
  const listingCount = document.getElementById('stockCount');
  const inputs = {
    brand: document.getElementById('filterBrand'),
    model: document.getElementById('filterModel'),
    year: document.getElementById('filterYear'),
    price: document.getElementById('filterPrice'),
    country: document.getElementById('filterCountry'),
    status: document.getElementById('filterStatus')
  };
  if (!form || !list) return;
  const viewSwitch = document.getElementById('catalogViewSwitch');
  const viewButtons = [...(viewSwitch?.querySelectorAll('[data-catalog-view]') || [])];
  let cars = [];
  let ready = false;
  const carsWord = (n) => n % 10 === 1 && n % 100 !== 11 ? 'автомобиль' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'автомобиля' : 'автомобилей');
  function addOption(el, value, label) {
    if (!el) return;
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    el.appendChild(opt);
  }
  function populate() {
    const brands = [...new Set(cars.map(c => String(c.make || c.brand || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ru'));
    const years = [...new Set(cars.map(c => c.year==null ? null : Number(c.year)).filter(y=>Number.isInteger(y)&&y>=1950&&y<=2100))].sort((a,b) => b-a);
    if (inputs.brand) {
      inputs.brand.replaceChildren(new Option('Любая', ''));
      brands.forEach(b => addOption(inputs.brand,b,b));
    }
    if (inputs.year) {
      inputs.year.replaceChildren(new Option('Любой',''));
      years.forEach(y => addOption(inputs.year,String(y),String(y)));
    }
    updateModels();
  }
  function updateModels() {
    if (!inputs.model) return;
    const prev = inputs.model.value;
    const selectedBrand = inputs.brand?.value || '';
    const models = [...new Set(cars.filter(c => !selectedBrand || String(c.make || c.brand) === selectedBrand)
      .map(c => String(c.model || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
    inputs.model.replaceChildren(new Option('Любая',''));
    models.forEach(m => addOption(inputs.model,m,m));
    if (models.includes(prev)) inputs.model.value = prev;
  }
  function filterCars() {
    const b = inputs.brand?.value || '';
    const m = inputs.model?.value || '';
    const y = inputs.year?.value || '';
    const p = inputs.price?.value || '';
    const c = inputs.country?.value || '';
    const s = inputs.status?.value || '';
    return cars.filter(car => {
      if (b && String(car.make || car.brand) !== b) return false;
      if (m && String(car.model) !== m) return false;
      if (y && Number(car.year) !== Number(y)) return false;
      const price = car.priceRub==null ? null : Number(car.priceRub);
      const known = price!==null && Number.isFinite(price) && price>0;
      if (p === 'request' && known) return false;
      if (p && p !== 'request' && !known) return false;
      if (p === 'under2' && price > 2000000) return false;
      if (p === 'under3' && price > 3000000) return false;
      if (p === 'under5' && price > 5000000) return false;
      if (p === 'over5' && price < 5000000) return false;
      if (c && String(car.country || car.origin || '').toLowerCase() !== c) return false;
      const group = window.TopcarsCatalogGrouping?.classify(car) ?? (car.status === 'order' ? 'abroad' : 'stock');
      if (s && group !== (s === 'order' ? 'abroad' : 'stock')) return false;
      return true;
    });
  }
  function showEmpty() {
    list.replaceChildren();
    const card = document.createElement('div');card.className='stock-empty';
    const title=document.createElement('h3');title.textContent='Примеров под заказ по этим параметрам пока нет';
    const p=document.createElement('p');p.textContent='Оставьте заявку — я подберу автомобиль из Кореи, Китая или Европы под ваш бюджет.';
    const a=document.createElement('a');a.className='btn btn-gold';a.href='https://t.me/+79192826666';a.target='_blank';a.rel='noopener';a.textContent='Оставить заявку на подбор ↗';
    card.append(title,p,a);list.appendChild(card);
  }
  function search(scroll, animate = false) {
    if (!ready) return;
    const selected=filterCars();
    viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.catalogView === inputs.status?.value)));
    if (resultsCount) resultsCount.textContent=String(cars.length);
    if (listingCount) listingCount.textContent=selected.length ? 'Примеров под заказ: '+selected.length+' '+carsWord(selected.length) : (cars.length ? 'По выбранным параметрам примеров нет' : 'Примеров авто под заказ пока нет');
    window.__topcarsResetCatalogPages?.();
    const grouped=window.__topcarsRenderGroupedCatalog;
    const renderer=window.__topcarsRenderStockCar;
    if (selected.length && typeof grouped === 'function') grouped(selected);
    else if (selected.length && typeof renderer === 'function') list.replaceChildren(...selected.map(car=>renderer(car)));
    else showEmpty();
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      list.getAnimations?.().forEach(animation => animation.cancel());
      list.animate?.([{opacity:.55, transform:'translateY(5px)'}, {opacity:1, transform:'translateY(0)'}], {duration:220, easing:'ease-out'});
    }
    if (searchNote) {
      searchNote.textContent=selected.length
        ? 'Найдено: '+selected.length+' '+carsWord(selected.length)+'. Точную цену и сроки подтвержу после заявки.'
        : (cars.length ? 'Совпадений нет. Измените фильтры или оставьте заявку на подбор.' : 'Примеров авто под заказ пока нет. Оставьте заявку — подберу подходящий вариант.');
    }
    if (scroll) document.getElementById('catalog')?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  }
  function init(items) {
    cars=(Array.isArray(items)?items:[]).filter(car=>car && car.active===true &&
      car.status==='order' && car.title &&
      (car.priceRub==null || (Number.isFinite(Number(car.priceRub)) && Number(car.priceRub)>0)));
    ready=true;populate();
    const panel=document.getElementById('catalogFilterPanel');
    if(panel && cars.length>=4) panel.open=true;
    if (viewSwitch) viewSwitch.hidden = !cars.length;
    search(false);
  }
  viewButtons.forEach(button => button.addEventListener('click', () => {
    if (!ready || !inputs.status || inputs.status.value === button.dataset.catalogView) return;
    inputs.status.value = button.dataset.catalogView;
    search(false, true);
  }));
  if (inputs.brand) inputs.brand.addEventListener('change',updateModels);
  form.addEventListener('submit',e=>{e.preventDefault();search(false)});
  window.addEventListener('topcars:catalog-ready',e=>init(e.detail?.items||[]));
  if (window.__topcarsCatalog) init(window.__topcarsCatalog);
  else if (resultsCount) resultsCount.textContent='…';


})();
