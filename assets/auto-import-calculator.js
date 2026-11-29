/* ALEX.TOPCARS customs estimator — reference date 29 Nov 2026.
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
  const targetCurrency = () => text('destination') === 'kg' ? 'KGS' : 'RUB';
  const localCurrencyName = () => targetCurrency() === 'KGS' ? 'сомах' : 'рублях';
  const botUrl = 'https://t.me/AlexTopCarsLeadBot?start=lead';
  const personalUrl = 'https://t.me/+79192826666?text=';

  function setRateDefaults() {
    const local = targetCurrency();
    const currency = text('currency');
    const rate = $('priceRate');
    if (!rate) return;
    if (currency === local) {
      rate.value = '1';
      rate.readOnly = true;
      rate.dataset.auto = 'true';
    } else {
      rate.readOnly = false;
      if (rate.dataset.auto === 'true') rate.value = '';
      rate.dataset.auto = 'false';
      if (currency === 'EUR' && num('eurRate') > 0) rate.value = String(num('eurRate'));
    }
    const label = dialog.querySelector('[data-local-currency]');
    if (label) label.textContent = local;
    const rateLabel = dialog.querySelector('[data-price-rate-label]');
    if (rateLabel) rateLabel.textContent = 'Курс ' + currency + ' → ' + local;
    const eurLabel = dialog.querySelector('[data-eur-rate-label]');
    if (eurLabel) eurLabel.textContent = 'Курс EUR → ' + local;
  }

  function ageAtReferenceYear(year) {
    // When exact manufacture date is unknown, the EAEU/vehicle rules use 1 July of the manufacture year.
    const manufactured = new Date(Number(year), 6, 1);
    const now = new Date(2026, 10, 29);
    return (now - manufactured) / (365.2425 * 24 * 60 * 60 * 1000);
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

  function customsFeeKg(valueKgs) {
    return Math.min(250000, Math.max(500, valueKgs * .004));
  }

  const powerBands = [
    117.68, 139.75, 161.81, 183.88, 205.94, 228, 250.07,
    272.13, 294.20, 316.26, 338.33, 367.75, Infinity
  ];
  const utilTables = {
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
      [147.48,204.72],[153.36,210.48],[159.48,216.36]
    ]
  };

  function generalUtilFee(cc, hp, age) {
    const kw = hp * .73549875;
    const bandIndex = powerBands.findIndex((limit) => kw <= limit);
    if (bandIndex < 0 || cc > 3000) return null;
    let table;
    if (cc <= 1000) table = utilTables.upTo1000;
    else if (cc <= 2000) table = utilTables.upTo2000;
    else table = utilTables.upTo3000;
    const coeff = table[bandIndex];
    if (!coeff) return null;
    return { amount: 20000 * coeff[age > 3 ? 1 : 0], coefficient: coeff[age > 3 ? 1 : 0], kw };
  }

  function recyclingFeeRu({purpose, personalEligible, hp, cc, age}) {
    if (purpose === 'personal' && personalEligible && hp <= 160) {
      const coefficient = age > 3 ? .26 : .17;
      return { amount: 20000 * coefficient, coefficient, reduced: true };
    }
    const general = generalUtilFee(cc, hp, age);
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
      'Автомобиль: ' + data.make + (data.model ? ' ' + data.model : ''),
      'Год выпуска: ' + data.year,
      'Страна покупки: ' + data.origin,
      'Оформление: ' + (data.destination === 'kg' ? 'Кыргызстан' : 'Россия'),
      'Цель: ' + (data.purpose === 'personal' ? 'личное использование' : 'коммерческий ввоз'),
      'Двигатель: ' + data.engine + (data.cc ? ', ' + data.cc + ' см³' : '') + ', ' + data.hp + ' л.с.',
      'Цена: ' + data.price + ' ' + data.currency,
      'Курс валюты: ' + data.priceRate + '; курс EUR: ' + (data.eurRate || 'не указан'),
      'Доставка/страховка: ' + data.freight + ' ' + data.target,
      data.total ? 'Предварительный итог калькулятора: ' + fmt(data.total, data.target) : 'Нужен индивидуальный расчёт по документам.',
      'Прошу проверить код ТН ВЭД, таможенную стоимость, платежи и итоговую стоимость до Белгорода.'
    ];
    return parts.join('\n');
  }

  function calculate(showValidation) {
    const make = text('make');
    const model = text('model');
    const year = num('year');
    const destination = text('destination');
    const purpose = text('purpose');
    const engine = text('engine');
    const cc = num('cc');
    const hp = num('hp');
    const price = num('price');
    const currency = text('currency');
    const priceRate = num('priceRate');
    const eurRate = num('eurRate');
    const freight = Math.max(0, num('freight') || 0);
    const origin = text('origin') || 'Не указана';
    const target = targetCurrency();
    const age = ageAtReferenceYear(year);
    const personalEligible = Boolean($('personalEligible')?.checked);

    const required = [
      [make, 'Укажите марку автомобиля.'],
      [Number.isInteger(year) && year >= 1980 && year <= 2026, 'Укажите год выпуска от 1980 до 2026.'],
      [destination === 'ru' || destination === 'kg', 'Выберите страну оформления.'],
      [purpose === 'personal' || purpose === 'commercial', 'Выберите цель ввоза.'],
      [engine === 'petrol' || engine === 'diesel' || engine === 'hybrid' || engine === 'electric', 'Выберите тип двигателя.'],
      [validNumber('hp'), 'Укажите мощность двигателя в л.с.'],
      [validNumber('price'), 'Укажите стоимость автомобиля.'],
      [Boolean(currency), 'Выберите валюту стоимости.'],
      [validNumber('priceRate'), 'Укажите курс валюты к валюте оформления.']
    ];
    if (engine === 'petrol' || engine === 'diesel' || engine === 'hybrid') {
      required.push([validNumber('cc'), 'Укажите объём двигателя в см³.']);
    }
    if (purpose === 'personal') required.push([validNumber('eurRate'), 'Для расчёта единой ставки укажите курс EUR к валюте оформления.']);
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
    const data = {make,model,year,destination,purpose,engine,cc,hp,price,currency,priceRate,eurRate,freight,target,origin};
    resultLines.replaceChildren();
    let total = null;
    let complete = true;
    let status = 'Ориентировочная стоимость';
    let warnings = [
      'Расчёт предварительный. Таможенная стоимость, классификация ТН ВЭД, курс на дату декларации, происхождение и документы могут изменить сумму.',
      'Не включены доставка до конечного адреса, СВХ, СБКТС, ЭПТС, лаборатория, брокер, страхование сверх введённого значения и регистрационные расходы.'
    ];

    addLine('Стоимость автомобиля', priceLocal, target);
    if (freight > 0) addLine('Доставка и страхование (введено)', freight, target);
    addLine('Расчётная таможенная стоимость', customsValue, target);

    if (engine === 'hybrid' || engine === 'electric') {
      complete = false;
      status = 'Точный расчёт для гибрида или электромобиля требует проверки документов';
      warnings.unshift('Для электромобиля нужна максимальная 30-минутная мощность; для гибрида — корректная сумма мощностей по ПТС/ЭПТС и классификация ТН ВЭД. Этот калькулятор не применяет к ним упрощённые коэффициенты ДВС. Для электромобилей в Кыргызстане в 2026 году действует отдельная квота по кодам 8703 80 000 3 и 8703 80 000 5; её остаток и применимость льготы проверяйте на сайте ГТС КР.');
    } else if (purpose === 'personal') {
      const singleEur = unifiedPersonalRate(age, valueEur, cc);
      if (singleEur === null) {
        complete = false;
      } else {
        const singleLocal = singleEur * eurRate;
        addLine('Единая ставка ЕАЭС (пошлина и налоги)', singleLocal, target);
        addLine('Возрастная категория', yearsText, target);
        if (destination === 'ru') {
          const fee = customsFeeRu(customsValue);
          addLine('Таможенный сбор за операции (ставки 2026)', fee, target);
          const recycle = recyclingFeeRu({purpose,personalEligible,hp,cc,age});
          if (recycle) {
            addLine('Утилизационный сбор', recycle.amount, target);
            if (recycle.reduced) {
              warnings.unshift('Льготный утильсбор применён по вашему подтверждению: мощность не выше 160 л.с. и должны одновременно соблюдаться условия личного ввоза, регистрации на плательщика и ограничения на отчуждение в течение 12 месяцев. При нарушении возможна доплата до общего размера.');
            } else {
              warnings.unshift('Льготный коэффициент личного пользования не применён. Использован общий коэффициент для M1 по объёму и мощности двигателя.');
            }
            total = customsValue + singleLocal + fee + recycle.amount;
          } else {
            complete = false;
            warnings.unshift('Для этого объёма/мощности в калькуляторе нет подтверждённого коэффициента утильсбора. Не подставляю условное значение.');
            total = customsValue + singleLocal + fee;
          }
        } else {
          const fee = customsFeeKg(customsValue);
          addLine('Таможенный сбор КР (0,4%, минимум 500, максимум 250 000 сом)', fee, target);
          total = customsValue + singleLocal + fee;
          warnings.unshift('Для личного ввоза применена единая ставка ЕАЭС; отдельный НДС повторно не добавляется. Проверьте применимость режима личного пользования в ГТС КР.');
        }
      }
    } else if (destination === 'kg') {
      const dutyRate = age <= 3 ? .15 : .20;
      const duty = customsValue * dutyRate;
      const vat = (customsValue + duty) * .12;
      const fee = customsFeeKg(customsValue);
      addLine('Ориентир ввозной пошлины (' + (dutyRate * 100) + '%)', duty, target);
      addLine('НДС КР (12% от стоимости и пошлины)', vat, target);
      addLine('Таможенный сбор КР (0,4%, минимум 500, максимум 250 000 сом)', fee, target);
      total = customsValue + duty + vat + fee;
      complete = false;
      status = 'Частичный предварительный расчёт — коммерческий ввоз в Кыргызстан';
      warnings.unshift('Для коммерческого ввоза в КР использован базовый ориентир ГТС: 15% для нового и 20% для бывшего в эксплуатации легкового автомобиля. Фактическая ставка определяется кодом ТН ВЭД, типом двигателя, объёмом и датой выпуска; возможные акцизы/специальные меры требуют отдельной проверки.');
    } else {
      const fee = customsFeeRu(customsValue);
      addLine('Таможенный сбор за операции (ставки 2026)', fee, target);
      const recycle = recyclingFeeRu({purpose,personalEligible:false,hp,cc,age});
      if (recycle) {
        addLine('Утилизационный сбор (общий коэффициент)', recycle.amount, target);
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
    quoteLink.dataset.fallback = botUrl;
    quoteLink.title = 'Открыть личные сообщения Telegram по номеру +7 919 282-66-66';
    return {total,complete,data};
  }

  const personalRow = dialog.querySelector('[data-personal-eligibility-row]');
  function updateVisibility() {
    if (personalRow) personalRow.hidden = !(text('destination') === 'ru' && text('purpose') === 'personal');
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
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate(true);
  });
  form.addEventListener('input', () => {
    if (text('currency') === 'EUR' && num('eurRate') > 0) {
      $('priceRate').value = String(num('eurRate'));
      $('priceRate').dataset.auto = 'true';
    }
    calculate(false);
  });
  form.addEventListener('change', () => {
    updateVisibility();
    calculate(false);
  });
  $('destination')?.addEventListener('change', () => {
    $('currency').value = text('destination') === 'kg' ? 'USD' : 'USD';
    $('priceRate').value = '';
    $('priceRate').dataset.auto = 'false';
    setRateDefaults();
  });
  $('currency')?.addEventListener('change', setRateDefaults);
  updateVisibility();

  quoteLink.addEventListener('click', (event) => {
    // Phone deep links depend on the recipient's Telegram privacy settings; preserve a bot fallback.
    if (!quoteLink.href || quoteLink.href === personalUrl) {
      event.preventDefault();
      window.open(botUrl, '_blank', 'noopener');
    }
  });
})();