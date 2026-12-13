/* ALEX.TOPCARS customs estimator — 2026/2027 enacted rates, checked 13 Dec 2026.
   Conservative estimates only: see method notes and official source links in the dialog. */
(() => {
  'use strict';
  const dialog = document.getElementById('approvedCalculator');
  const form = document.getElementById('autoImportCalculator');
  if (!dialog || !form) return;

  const $ = (name) => form.elements.namedItem(name);
  const result = dialog.querySelector('[data-calc-result]');
  const resultStatus = dialog.querySelector('[data-calc-status]');
  const resultLines = dialog.querySelector('[data-calc-lines]');
  const totalLabel = dialog.querySelector('[data-calc-total]');
  const warning = dialog.querySelector('[data-calc-warning]');
  const quoteLink = dialog.querySelector('[data-calc-telegram]');
  const fmt = (n, currency) => new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency, maximumFractionDigits: 0
  }).format(Math.round(n || 0));
  const num = (name) => Number(String($(name)?.value || '').replace(',', '.'));
  const text = (name) => String($(name)?.value || '').trim();
  const validNumber = (name) => Number.isFinite(num(name)) && num(name) > 0;
  const targetCurrency = () => 'RUB';
  const personalUrl = 'https://t.me/+79192826666?text=';
  let cbrData = null;
  let cbrLoadState = 'loading';
  const cbrRateFormat = new Intl.NumberFormat('ru-RU', {minimumFractionDigits:2, maximumFractionDigits:5});

  function formatCbrDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    return match ? match[3] + '.' + match[2] + '.' + match[1] : 'последняя опубликованная дата';
  }

  function setRateDefaults() {
    const currency = text('currency') || 'USD';
    const priceRate = currency === 'RUB' ? 1 : Number(cbrData?.rates?.[currency]);
    const eurRate = Number(cbrData?.rates?.EUR);
    const priceField = $('priceRate');
    const euroField = $('eurRate');
    if (priceField) priceField.value = Number.isFinite(priceRate) && priceRate > 0 ? String(priceRate) : '';
    if (euroField) euroField.value = Number.isFinite(eurRate) && eurRate > 0 ? String(eurRate) : '';

    const status = dialog.querySelector('[data-cbr-status]');
    if (!status) return;
    if (cbrLoadState === 'loading') {
      status.textContent = 'Загружаю последний опубликованный курс Банка России…';
    } else if (cbrLoadState !== 'ready') {
      status.textContent = 'Не удалось получить курс Банка России. Обновите страницу и попробуйте снова.';
    } else {
      const priceText = cbrRateFormat.format(priceRate);
      const euroText = cbrRateFormat.format(eurRate);
      status.textContent = 'Курс ЦБ РФ на ' + formatCbrDate(cbrData.date) + ': 1 ' + currency + ' = ' + priceText + ' ₽; 1 EUR = ' + euroText + ' ₽. Значения обновляются автоматически после публикации новых данных.';
    }
  }

  async function loadCbrRates() {
    try {
      const response = await fetch('/data/cbr-rates.json', {cache:'no-store'});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const rates = data?.rates;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data?.date || '')) ||
          !['USD','EUR','CNY','KRW'].every(code => Number.isFinite(Number(rates?.[code])) && Number(rates[code]) > 0)) {
        throw new Error('Некорректные курсы ЦБ РФ');
      }
      cbrData = data;
      cbrLoadState = 'ready';
    } catch (error) {
      cbrLoadState = 'error';
    }
    setRateDefaults();
    calculate(false);
  }

  // Use calendar dates, not elapsed time divided by an average year.
  function todayMoscow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit'
    }).formatToParts(new Date());
    const part = type => parts.find(p => p.type === type).value;
    return part('year') + '-' + part('month') + '-' + part('day');
  }

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
  }

  function anniversary(date, years) {
    const [y,m,d] = date.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y + years, m, 0)).getUTCDate();
    return String(y + years) + '-' + String(m).padStart(2,'0') + '-' + String(Math.min(d,lastDay)).padStart(2,'0');
  }

  function ageCategory(year, manufactureDate, clearanceDate) {
    // EEC Decision No. 74 and PP No. 1291: when only year is known, 1 July.
    const manufactured = manufactureDate || year + '-07-01';
    return clearanceDate <= anniversary(manufactured,3) ? 3 :
      clearanceDate <= anniversary(manufactured,5) ? 5 : 6;
  }

  function unifiedPersonalRate(age, valueEur, cc) {
    if (!(valueEur > 0) || !(cc > 0)) return null;
    if (age <= 3) {
      let percent, minimum;
      if (valueEur <= 8500) { percent = .54; minimum = 2.5; }
      else if (valueEur <= 16700) { percent = .48; minimum = 3.5; }
      else if (valueEur <= 42300) { percent = .48; minimum = 5.5; }
      else if (valueEur <= 84500) { percent = .48; minimum = 7.5; }
      else if (valueEur <= 169000) { percent = .48; minimum = 15; }
      else { percent = .48; minimum = 20; }
      return Math.max(valueEur * percent, cc * minimum);
    }
    const olderThanFive = age > 5;
    const bands = olderThanFive
      ? [[1000,3],[1500,3.2],[1800,3.5],[2300,4.8],[3000,5],[Infinity,5.7]]
      : [[1000,1.5],[1500,1.7],[1800,2.5],[2300,2.7],[3000,3],[Infinity,3.6]];
    const band = bands.find((item) => cc <= item[0]);
    return cc * band[1];
  }

  function customsFeeRu(valueRub) {
    if (valueRub <= 200000) return 1231;
    if (valueRub <= 450000) return 2462;
    if (valueRub <= 1200000) return 4924;
    if (valueRub <= 2700000) return 13541;
    if (valueRub <= 4200000) return 18465;
    if (valueRub <= 5500000) return 21344;
    if (valueRub <= 10000000) return 49240;
    return 73860;
  }

  const powerBands = [
    117.68, 139.75, 161.81, 183.88, 205.94, 228, 250.07,
    272.13, 294.20, 316.26, 338.33, 367.75, Infinity
  ];
  // PP RF No. 1291, section I, point 2 (M1), 2026 and 2027 columns.
  // Rows with identical coefficients below 117.68 kW are grouped.
  const utilTables2026 = {
    upTo1000: [
      [14.88,27.6],[15.36,28.43],[15.84,29.28],[16.2,30.12],
      [17.28,30.12],[17.28,30.12],[17.28,30.12],[17.28,30.12],
      [17.28,30.12],[17.28,30.12],[17.28,30.12],[17.28,30.12],[17.28,30.12]
    ],
    upTo2000: [
      [40.04,70.44],[45,74.64],[47.64,79.2],[50.52,83.88],
      [57.12,91.92],[64.56,100.56],[72.96,110.16],[83.16,120.6],
      [94.8,132],[108,144.6],[123.24,158.4],[140.4,173.4],[160.08,189.84]
    ],
    upTo3000: [
      [112.52,170.36],[115.34,172.8],[118.2,175.08],[120.12,177.6],
      [126,183],[131.04,188.52],[136.32,193.68],[141.72,199.08],
      [147.48,204.72],[153.36,210.48],[159.48,216.36],[165.84,222.36],[172.44,228.6]
    ]
  };
  const utilTables2027 = {
    upTo1000: [
      [16.37,30.36],[16.9,31.27],[17.42,32.21],[17.82,33.13],
      [19.01,33.13],[19.01,33.13],[19.01,33.13],[19.01,33.13],
      [19.01,33.13],[19.01,33.13],[19.01,33.13],[19.01,33.13],[19.01,33.13]
    ],
    upTo2000: [
      [44.04,77.48],[49.5,82.1],[52.4,87.12],[55.57,92.27],
      [62.83,101.11],[71.02,110.62],[80.26,121.18],[91.48,132.66],
      [104.28,145.2],[118.8,159.06],[135.56,174.24],[154.44,190.74],[176.09,208.82]
    ],
    upTo3000: [
      [123.78,187.4],[126.87,190.08],[130.02,192.59],[132.13,195.36],
      [138.6,201.3],[144.14,207.37],[149.95,213.05],[155.89,218.99],
      [162.23,225.19],[168.7,231.53],[175.43,238],[182.42,244.6],[189.68,251.46]
    ]
  };
  const utilTablesByYear = {2026:utilTables2026,2027:utilTables2027};

  function generalUtilFee(cc, hp, age, rateYear) {
    const kw = Math.round(hp * .73549875 * 100) / 100;
    const bandIndex = powerBands.findIndex((limit) => kw <= limit);
    const utilTables = utilTablesByYear[rateYear];
    if (!utilTables || bandIndex < 0 || cc <= 0 || cc > 3000 || hp <= 0) return null;
    let table;
    if (cc <= 1000) table = utilTables.upTo1000;
    else if (cc <= 2000) table = utilTables.upTo2000;
    else table = utilTables.upTo3000;
    const coeff = table[bandIndex];
    if (!coeff) return null;
    return { amount: Math.round(20000 * coeff[age > 3 ? 1 : 0]), coefficient: coeff[age > 3 ? 1 : 0], kw };
  }

  function recyclingFeeRu({purpose, personalEligible, hp, cc, age, rateYear}) {
    if (!utilTablesByYear[rateYear] || cc <= 0 || hp <= 0) return null;
    if (purpose === 'personal' && personalEligible && hp <= 160 && cc <= 3000) {
      const coefficient = age > 3 ? .26 : .17;
      return { amount: Math.round(20000 * coefficient), coefficient, reduced: true };
    }
    const general = generalUtilFee(cc, hp, age, rateYear);
    return general ? { ...general, reduced: false } : null;
  }

  function addLine(label, value, currency) {
    const row = document.createElement('div');
    row.className = 'calc-result__line';
    const name = document.createElement('span');
    name.textContent = label;
    const amount = document.createElement('strong');
    amount.textContent = typeof value === 'number' ? fmt(value, currency) : value;
    row.append(name, amount);
    resultLines.append(row);
  }

  function makeQuoteText(data) {
    const parts = [
      'Здравствуйте! Прошу подготовить точный расчёт автомобиля.',
      'Автомобиль: ' + data.make,
      'Год выпуска: ' + data.year + (data.manufactureDate ? ' (' + formatCbrDate(data.manufactureDate) + ')' : ''),
      'Дата предполагаемой регистрации таможенной декларации: ' + formatCbrDate(data.clearanceDate),
      'Страна покупки: уточняется по заявке',
      'Оформление: Россия',
      'Цель: ' + (data.purpose === 'personal' ? 'личное использование' : 'коммерческий ввоз'),
      'Двигатель: ' + data.engine + (data.cc ? ', ' + data.cc + ' см³' : '') + ', ' + data.hp + ' л.с.',
      'Цена: ' + data.price + ' ' + data.currency,
      'Курс ЦБ РФ на ' + formatCbrDate(data.cbrDate) + ': 1 ' + data.currency + ' = ' + data.priceRate + ' ₽; 1 EUR = ' + data.eurRate + ' ₽',
      'Доставка, страхование и расходы после выпуска: рассчитываются отдельно',
      data.total ? 'Предварительный итог калькулятора: ' + fmt(data.total, data.target) : 'Нужен индивидуальный расчёт по документам.',
      'Прошу проверить код ТН ВЭД, таможенную стоимость, платежи и итоговую стоимость до Белгорода.'
    ];
    return parts.join('\n');
  }

  function calculate(showValidation) {
    const make = text('make');
    const year = num('year');
    const purpose = text('purpose');
    const engine = text('engine');
    const cc = num('cc');
    const hp = num('hp');
    const price = num('price');
    const currency = text('currency');
    const priceRate = num('priceRate');
    const eurRate = num('eurRate');
    const freight = Math.max(0, num('freight') || 0);
    const target = targetCurrency();
    const clearanceDate = text('clearanceDate');
    const manufactureDate = text('manufactureDate');
    const rateYear = Number(clearanceDate.slice(0,4));
    const age = ageCategory(year, manufactureDate, clearanceDate);
    if ($('year')) $('year').max = String(utilTablesByYear[rateYear] ? rateYear : 2027);
    if ($('manufactureDate')) $('manufactureDate').max = clearanceDate || '2027-12-31';
    const personalEligible = Boolean($('personalEligible')?.checked);

    const required = [
      [make, 'Укажите марку автомобиля.'],
      [validDate(clearanceDate) && Boolean(utilTablesByYear[rateYear]), 'Укажите дату оформления в 2026 или 2027 году.'],
      [Number.isInteger(year) && year >= 1980 && year <= rateYear, 'Укажите год выпуска не позднее года оформления (от 1980).'],
      [!manufactureDate || (validDate(manufactureDate) && Number(manufactureDate.slice(0,4)) === year && manufactureDate <= clearanceDate), 'Дата изготовления должна совпадать с годом выпуска и не быть позже даты оформления.'],
      [purpose === 'personal' || purpose === 'commercial', 'Выберите цель ввоза.'],
      [engine === 'petrol' || engine === 'diesel' || engine === 'hybrid' || engine === 'electric', 'Выберите тип двигателя.'],
      [validNumber('hp'), 'Укажите мощность двигателя в л.с.'],
      [validNumber('price'), 'Укажите стоимость автомобиля.'],
      [Boolean(currency), 'Выберите валюту стоимости.'],
      [validNumber('priceRate'), 'Не удалось получить текущий курс выбранной валюты. Обновите страницу и попробуйте снова.']
    ];
    if (engine === 'petrol' || engine === 'diesel' || engine === 'hybrid') {
      required.push([validNumber('cc'), 'Укажите объём двигателя в см³.']);
    }
    if (purpose === 'personal') required.push([validNumber('eurRate'), 'Не удалось получить официальный курс EUR для расчёта. Обновите страницу и попробуйте снова.']);
    const failed = required.find((item) => !item[0]);
    if (failed) {
      if (showValidation) {
        result.hidden = false;
        resultStatus.textContent = 'Заполните данные для расчёта';
        resultLines.replaceChildren();
        totalLabel.textContent = '—';
        warning.className = 'calc-result__warning calc-result__warning--danger';
        warning.textContent = failed[1];
      } else {
        result.hidden = true;
      }
      return null;
    }

    const priceLocal = price * priceRate;
    const customsValue = priceLocal + freight;
    const valueEur = eurRate > 0 ? customsValue / eurRate : 0;
    const yearsText = age <= 3 ? 'до 3 лет' : age <= 5 ? 'более 3, но не более 5 лет' : 'более 5 лет';
    const data = {make,year,manufactureDate,clearanceDate,purpose,engine,cc,hp,price,currency,priceRate,eurRate,freight,target,cbrDate:cbrData?.date};
    resultLines.replaceChildren();
    let total = null;
    let complete = true;
    let status = 'Ориентировочная стоимость';
    let warnings = [
      'Расчёт предварительный. Таможенная стоимость, классификация ТН ВЭД, курс на дату декларации, происхождение и документы могут изменить сумму.',
      'Не включены доставка до конечного адреса, страхование, СВХ, СБКТС, ЭПТС, лаборатория, брокер и регистрационные расходы.'
    ];

    if (clearanceDate > todayMoscow()) warnings.unshift('Расчёт на будущую дату по уже утверждённым коэффициентам утильсбора; курс ЦБ взят текущий, прочие ставки могут измениться.');
    if (clearanceDate < todayMoscow()) warnings.unshift('Для выбранной прошедшей даты используется последний опубликованный курс ЦБ, а не исторический курс.');
    if (!manufactureDate) warnings.push('Возраст рассчитан по 1 июля года выпуска; если известна точная дата или месяц изготовления, уточните их. Это особенно важно около границ 3 и 5 лет.');
    addLine('Дата оформления / таблица утильсбора', formatCbrDate(clearanceDate) + ' / ' + rateYear, target);
    addLine('Стоимость автомобиля', priceLocal, target);
    if (freight > 0) addLine('Доставка и страхование (введено)', freight, target);
    addLine('Расчётная таможенная стоимость', customsValue, target);

    if ((engine === 'petrol' || engine === 'diesel') && cc > 3000) {
      complete = false;
      status = 'Нужен индивидуальный расчёт';
      warnings.unshift('Для двигателя свыше 3 000 см³ калькулятор не рассчитывает утильсбор и итог по таможенным платежам. Уточните расчёт по документам.');
    } else if (engine === 'hybrid' || engine === 'electric') {
      complete = false;
      status = 'Точный расчёт для гибрида или электромобиля требует проверки документов';
      warnings.unshift('Для электромобиля нужна максимальная 30-минутная мощность; для гибрида — корректная сумма мощностей по ПТС/ЭПТС и классификация ТН ВЭД. Калькулятор не применяет к ним упрощённые коэффициенты ДВС: требуется индивидуальная проверка документов и действующих правил.');
    } else if (purpose === 'personal') {
      const singleEur = unifiedPersonalRate(age, valueEur, cc);
      if (singleEur === null) {
        complete = false;
      } else {
        const singleLocal = singleEur * eurRate;
        addLine('Единая ставка ЕАЭС (пошлина и налоги)', singleLocal, target);
        addLine('Возрастная категория', yearsText, target);
        const fee = customsFeeRu(customsValue);
          addLine('Таможенный сбор за операции (действующие с 01.01.2026)', fee, target);
          const recycle = recyclingFeeRu({purpose,personalEligible,hp,cc,age,rateYear});
          if (recycle) {
            addLine('Утилизационный сбор (' + rateYear + ')', recycle.amount, target);
            addLine('Коэффициент утильсбора', String(recycle.coefficient).replace('.',','), target);
            if (recycle.reduced) {
              warnings.unshift('Льготный утильсбор применён по вашему подтверждению: мощность не выше 160 л.с., объём двигателя не выше 3 000 см³, и должны одновременно соблюдаться условия личного ввоза, регистрации на плательщика и ограничения на отчуждение и повторный ввоз в течение 12 месяцев. При нарушении возможна доплата до общего размера.');
            } else {
              warnings.unshift('Льготный коэффициент личного пользования не применён. Использован общий коэффициент для M1 по объёму и мощности двигателя.');
            }
            total = customsValue + singleLocal + fee + recycle.amount;
          } else {
            complete = false;
            warnings.unshift('Для этого объёма/мощности в калькуляторе нет подтверждённого коэффициента утильсбора. Не подставляю условное значение.');
            total = customsValue + singleLocal + fee;
          }
      }
    } else {
      const fee = customsFeeRu(customsValue);
      addLine('Таможенный сбор за операции (действующие с 01.01.2026)', fee, target);
      const recycle = recyclingFeeRu({purpose,personalEligible:false,hp,cc,age,rateYear});
      if (recycle) {
        addLine('Утилизационный сбор (' + rateYear + ', общий)', recycle.amount, target);
        addLine('Коэффициент утильсбора', String(recycle.coefficient).replace('.',','), target);
        total = customsValue + fee + recycle.amount;
      } else {
        complete = false;
        total = customsValue + fee;
        warnings.unshift('Для этого двигателя не найден коэффициент утильсбора в поддерживаемом диапазоне калькулятора.');
      }
      complete = false;
      status = 'Частичный предварительный расчёт — коммерческий ввоз в РФ';
      warnings.unshift('В итог не включены ввозная пошлина, НДС 22% и акциз: для них нужны точный код ТН ВЭД, страна происхождения, таможенная стоимость по правилам ЕАЭС и характеристики двигателя. Не выдаю сумму этих платежей за расчёт.');
    }

    if (total !== null) {
      totalLabel.textContent = (complete ? 'Ориентировочная стоимость до выпуска с таможни' : 'Известная часть расходов') + ': ' + fmt(total, target);
      data.total = total;
    } else {
      totalLabel.textContent = 'Полный расчёт недоступен';
      complete = false;
    }
    resultStatus.textContent = status;
    warning.className = 'calc-result__warning' + (complete ? '' : ' calc-result__warning--danger');
    warning.textContent = warnings.join(' ');
    result.hidden = false;
    const message = makeQuoteText(data);
    quoteLink.href = personalUrl + encodeURIComponent(message);
    quoteLink.title = 'Открыть личные сообщения Telegram по номеру +7 919 282-66-66';
    return {total,complete,data};
  }

  const personalRow = dialog.querySelector('[data-personal-eligibility-row]');
  function updateVisibility() {
    if (personalRow) personalRow.hidden = text('purpose') !== 'personal';
    setRateDefaults();
  }

  document.querySelectorAll('[data-open-calculator]').forEach((button) => {
    button.addEventListener('click', () => {
      updateVisibility();
      if (!dialog.open) dialog.showModal();
    });
  });
  dialog.querySelectorAll('[data-close-calculator]').forEach((button) => {
    button.addEventListener('click', () => dialog.close());
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && typeof dialog.close === 'function') dialog.close();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate(true);
  });
  form.addEventListener('input', () => calculate(false));
  form.addEventListener('change', () => {
    updateVisibility();
    calculate(false);
  });
  $('currency')?.addEventListener('change', setRateDefaults);
  if ($('clearanceDate')) $('clearanceDate').value = todayMoscow();
  updateVisibility();
  loadCbrRates();

})();