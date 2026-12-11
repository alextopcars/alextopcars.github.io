(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const form = byId('request'), vin = byId('vin'), country = byId('country');
  const feedback = byId('feedback'), ready = byId('ready'), report = byId('decodeResult');
  const submit = byId('vin-submit'), telegram = byId('telegram');
  let active;
  const validVIN = /^[A-HJ-NPR-Z0-9]{17}$/;

  function add(parent, tag, value, cls) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  function record(parent, label, value) {
    const row = add(parent, 'div', '', 'record');
    add(row, 'span', label);
    add(row, 'span', value);
  }
  function clear() {
    active?.abort();
    active = undefined;
    ready.hidden = true;
    report.replaceChildren();
    report.removeAttribute('aria-busy');
    submit.disabled = false;
    submit.textContent = 'Собрать отчёт по VIN';
    vin.removeAttribute('aria-invalid');
    feedback.hidden = true;
    telegram.removeAttribute('href');
  }
  async function get(url, signal) {
    const response = await fetch(url, { signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('HTTP '+response.status);
    return response.json();
  }
  function clean(raw) {
    const value = typeof raw === 'string' ? raw.trim() : '';
    return /^(unknown|not applicable|not available)$/i.test(value) ? '' : value;
  }
  const specs = [['Make','Марка'],['Model','Модель'],['ModelYear','Модельный год'],['BodyClass','Кузов'],
    ['PlantCountry','Страна сборки'],['FuelTypePrimary','Топливо'],['DisplacementL','Двигатель, л']];
  vin.addEventListener('input', () => { vin.value = vin.value.toUpperCase(); clear(); });
  country.addEventListener('change', clear);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clear();
    const value = vin.value.trim().toUpperCase();
    if (!validVIN.test(value)) {
      feedback.textContent = 'Введите 17 латинских букв и цифр без I, O и Q.';
      feedback.hidden = false;
      vin.setAttribute('aria-invalid','true');
      vin.focus();
      return;
    }
    const controller = new AbortController();
    active = controller;
    const timer = setTimeout(() => controller.abort(), 17000);
    byId('vinout').textContent = value;
    const msg = 'Здравствуйте! Хочу уточнить возможность проверки истории авто через TOPCAR CHECK. VIN: '+value+'. Страна эксплуатации: '+country.value+'.';
    telegram.href = 'https://t.me/+79192826666?text='+encodeURIComponent(msg);
    ready.hidden = false;
    report.setAttribute('aria-busy','true');
    submit.disabled = true;
    submit.textContent = 'Собираю отчёт…';
    const technical = add(report, 'section', '', 'vin-source');
    const recalls = add(report, 'section', '', 'vin-source');
    add(technical, 'h3', 'Характеристики · NHTSA vPIC');
    const technicalStatus = add(technical, 'p', 'Запрашиваем данные производителя…', 'hint');
    add(recalls, 'h3', 'Отзывные кампании · NHTSA');
    const recallStatus = add(recalls, 'p', 'Ожидаем определение модели и года…', 'hint');
    try {
      let row;
      try {
        const data = await get('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(value)+'?format=json',controller.signal);
        if (active !== controller) return;
        row = data?.Results?.[0];
        if (!row || typeof row !== 'object') throw new Error('unexpected response');
      } catch {
        if (active !== controller) return;
        technicalStatus.textContent = 'Сведения не получены: источник не ответил или вернул ошибку.';
        recallStatus.textContent = 'Не проверено: без модели и года запрос невозможен.';
        return;
      }
      const data = specs.map(([key,label])=>[label,clean(row[key])]).filter(([,v])=>v);
      const decodeOk = clean(row.ErrorCode) === '0';
      technicalStatus.textContent = data.length ? (decodeOk ? 'Сведения получены. Сверьте их с документами.' : 'Частичная расшифровка: источник вернул предупреждение. Сверьте данные с документами.') : 'В источнике нет читаемых характеристик для этого VIN.';
      data.forEach(([label,v])=>record(technical,label,v));
      const make=clean(row.Make), model=clean(row.Model), modelYear=clean(row.ModelYear);
      if (!decodeOk || !make || !model || !/^\d{4}$/.test(modelYear)) {
        recallStatus.textContent = 'Не проверено: марка, модель и год не определены без предупреждений.';
        return;
      }
      try {
        // The second source receives only the decoded make, model, and year, never the VIN.
        const params = new URLSearchParams({make,model,modelYear});
        const data = await get('https://api.nhtsa.gov/recalls/recallsByVehicle?'+params,controller.signal);
        if (active !== controller) return;
        if (!Array.isArray(data?.results)) throw new Error('unexpected response');
        const campaigns = [...new Map(data.results.filter(x=>clean(x?.NHTSACampaignNumber)).map(x=>[x.NHTSACampaignNumber,x])).values()];
        if (data.results.length > 0 && !campaigns.length) throw new Error('invalid results');
        recallStatus.textContent = campaigns.length
          ? 'Найдено кампаний по модели и году: '+campaigns.length+'. Это не проверка конкретного VIN и не признак того, что работы не выполнены.'
          : 'По модели и году нет записей в ответе американской базы. Это не подтверждает отсутствие отзывов для конкретной машины.';
        campaigns.slice(0,8).forEach(item=>record(recalls,clean(item.NHTSACampaignNumber),[clean(item.ReportReceivedDate),clean(item.Component)].filter(Boolean).join(' · ') || 'Детали у источника'));
        if(campaigns.length>8) add(recalls,'p','Показаны первые восемь кампаний. Полный список доступен у NHTSA.','hint');
      } catch {
        if (active !== controller) return;
        recallStatus.textContent = 'Не проверено: источник не ответил или вернул ошибку.';
      }
    } finally {
      clearTimeout(timer);
      if (active === controller) {
        report.removeAttribute('aria-busy');
        submit.disabled=false;
        submit.textContent='Повторить запрос';
      }
    }
  });
})();
