(()=>{"use strict";
const zones={
  body:["Кузов и лакокрасочное покрытие","Состояние панелей, равномерность зазоров, следы ремонта и коррозии. Толщину покрытия оценивают подходящим прибором."],
  glass:["Стёкла и оптика","Сколы, трещины, запотевание, маркировка и совпадение дат выпуска деталей с историей автомобиля."],
  interior:["Салон и системы безопасности","Износ салона, работа органов управления, индикаторы ошибок и доступные сведения о подушках безопасности."],
  engine:["Двигатель и трансмиссия","Внешние утечки, посторонние шумы, запуск и доступная диагностика. Возможности зависят от доступа к автомобилю."],
  chassis:["Ходовая часть","Состояние шин, тормозов, подвески и следы повреждений. Для полноценной оценки может потребоваться подъёмник."],
  documents:["VIN и документы","Сверка идентификаторов с документами, доступные сведения об истории, ограничениях и статусе ввоза."]
};
function selectZone(key){
  if(!zones[key])return;
  document.getElementById("zoneTitle").textContent=zones[key][0];document.getElementById("zoneDescription").textContent=zones[key][1];
  document.querySelectorAll(".at-diagram-zone").forEach(function(z){const on=z.dataset.zone===key;z.classList.toggle("at-is-selected",on);z.setAttribute("aria-pressed",String(on));});
  document.querySelectorAll("[data-zone-button]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.zoneButton===key));});
}
document.querySelectorAll(".at-diagram-zone").forEach(function(z){z.addEventListener("click",function(){selectZone(z.dataset.zone);});z.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();selectZone(z.dataset.zone);}});});
document.querySelectorAll("[data-zone-button]").forEach(function(b){b.addEventListener("click",function(){selectZone(b.dataset.zoneButton);});});
const calc=document.getElementById("importCalculator"), calcValue=function(name){return calc.querySelector('[name="'+name+'"]');}, currency=calcValue("currency"), rate=calcValue("rate"), rateLabel=document.getElementById("rateLabel"), calcError=document.getElementById("calcError");
const resetResult=()=>{document.getElementById("calcResult").hidden=true;calcError.hidden=true;};calc.addEventListener("input",resetResult);calc.addEventListener("change",resetResult);
currency.addEventListener("change",function(){const rub=currency.value==="RUB";rate.required=!rub;rate.disabled=rub;rate.placeholder=rub?"Для RUB курс не нужен":"Введите курс вручную";rateLabel.firstChild.textContent=rub?"Курс не требуется":"Курс, ₽ за 1 единицу валюты";});
function formatRub(v){return new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",maximumFractionDigits:0}).format(v);}
document.getElementById("calculate").addEventListener("click",function(){
  resetResult();const input=calcValue("listingUrl");let url;
  try{url=new URL(input.value.trim());if((url.protocol!=="https:"&&url.protocol!=="http:")||!url.hostname.includes(".")||url.username||url.password||url.href.length>2000)throw Error("scheme");}
  catch(err){calcError.textContent="Введите ссылку объявления, начинающуюся с http:// или https://.";calcError.hidden=false;input.focus();return;}
  const price=calcValue("price").valueAsNumber, fx=currency.value==="RUB"?1:rate.valueAsNumber;
  if(!Number.isFinite(price)||price<=0||price>1e12||!["KRW","CNY","EUR","USD","RUB"].includes(currency.value)||!Number.isFinite(fx)||fx<=0){calcError.textContent="Укажите цену, валюту и курс вручную. Для цены в рублях курс не нужен.";calcError.hidden=false;return;}
  const invalidCost=["delivery","duties","other"].some(function(name){const el=calcValue(name);return el.value!==""&&(!Number.isFinite(el.valueAsNumber)||el.valueAsNumber<0||el.valueAsNumber>1e12);});
  if(invalidCost){calcError.textContent="Дополнительные расходы должны быть неотрицательными числами.";calcError.hidden=false;return;}
  calcError.hidden=true;
  const lines=document.getElementById("calcLines");lines.replaceChildren();const base=price*fx;let total=base;
  const first=document.createElement("span");
  const amount=new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2}).format(price);
  const fxText=currency.value==="RUB"?"":(" × "+new Intl.NumberFormat("ru-RU",{maximumFractionDigits:4}).format(fx)+" ₽");
  first.textContent="Автомобиль: "+amount+" "+currency.value+fxText+" = "+formatRub(base);lines.append(first);
  [["Доставка",calcValue("delivery").value],["Таможня и сборы",calcValue("duties").value],["Другие расходы",calcValue("other").value]].forEach(function(x){if(x[1]!==""){const n=Number(x[1]);total+=n;const row=document.createElement("span");row.textContent=x[0]+": "+formatRub(n);lines.append(row);}});
  if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER){calcError.textContent="Сумма слишком велика. Проверьте значения.";calcError.hidden=false;return;}
  const note=["delivery","duties","other"].some(n=>calcValue(n).value==="")?"Не все расходы указаны: это не стоимость под ключ.":"Итог включает только введённые расходы.";
  document.getElementById("atCostNote").textContent=note;
  document.getElementById("atQuote").href="https://t.me/+79192826666?text="+encodeURIComponent(["Здравствуйте! Прошу точный расчёт автомобиля.",url.href,first.textContent,...Array.from(lines.children).slice(1).map(n=>n.textContent),"Сумма известных расходов: "+formatRub(total),note].join("\n"));
  document.getElementById("calcTotal").textContent=formatRub(total);const link=document.getElementById("openListing");link.href=url.href;link.hidden=false;document.getElementById("calcResult").hidden=false;
});

// Open the existing customs calculator without altering its algorithms.
const full=document.getElementById("atFullCalc");if(full)full.addEventListener("click",()=>{
 const target=document.getElementById("autoImportCalculator"), opener=document.querySelector("[data-open-calculator]");
 if(!target||!opener)return;
 const price=calcValue("price").valueAsNumber;if(Number.isFinite(price)&&price>0&&price<=1e12)target.elements.namedItem("price").value=String(price);
 if(currency.value)target.elements.namedItem("currency").value=currency.value;
 target.dispatchEvent(new Event("change",{bubbles:true}));opener.click();
});
// Use the same published CBR feed as the existing calculator; manual override is allowed.
let listingRates=null;let rateEdited=false;
const rateSource=document.getElementById("atRateSource");
rate.addEventListener("input",()=>{rateEdited=true;rateSource.textContent="Курс указан вручную.";});
function applyListingRate(){const code=currency.value;const n=Number(listingRates?.rates?.[code]);if(code==="RUB"){rateSource.textContent="Цена в рублях — курс не нужен.";return;}if(!code){rateSource.textContent="Выберите валюту.";return;}if(rateEdited)return;if(Number.isFinite(n)&&n>0){rate.value=String(n);resetResult();rateSource.textContent="Курс ЦБ РФ на "+listingRates.date+"; можно изменить вручную.";}else{rateSource.textContent="Введите курс вручную, если он ещё не загружен.";}}
currency.addEventListener("change",()=>{rateEdited=false;rate.value="";applyListingRate();});
fetch("data/cbr-rates.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw Error();listingRates=d;applyListingRate();}).catch(()=>{applyListingRate();});

})();