(()=>{"use strict";
const selection=document.getElementById("atSelectionForm");
if(selection){
 const model=selection.elements.namedItem("model");
 selection.querySelector("button[type=submit]").disabled=false;
 const field=name=>String(selection.elements.namedItem(name).value||"").trim();
 model.addEventListener("input",()=>{model.setCustomValidity("");});
 selection.addEventListener("submit",event=>{
   event.preventDefault();
   const name=field("model"),budget=field("budget"),notes=field("notes");
   if(!name){model.setCustomValidity("Укажите марку, модель или напишите, что нужна рекомендация.");model.reportValidity();return;}
   model.setCustomValidity("");
   if(!selection.reportValidity())return;
   const message=["Здравствуйте! Хочу заказать автомобиль.","Марка и модель: "+name,"Страна покупки: "+field("country"),budget?"Бюджет: "+new Intl.NumberFormat("ru-RU").format(Number(budget))+" ₽":"Бюджет: обсуждается","Кузов: "+field("body"),notes?"Требования: "+notes:""].filter(Boolean).join("\n");
   const href="https://t.me/+79192826666?text="+encodeURIComponent(message);
   // Navigation is a user-initiated draft, not an automatic message.
   window.location.assign(href);
 });
}
const calc=document.getElementById("importCalculator");
if(!calc)return;
const calcValue=function(name){return calc.querySelector('[name="'+name+'"]');}, currency=calcValue("currency"), rate=calcValue("rate"), rateLabel=document.getElementById("rateLabel"), calcError=document.getElementById("calcError");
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
 if(!target)return;
 if(opener)opener.click();
 const price=calcValue("price").valueAsNumber;if(Number.isFinite(price)&&price>0&&price<=1e12)target.elements.namedItem("price").value=String(price);
 if(currency.value)target.elements.namedItem("currency").value=currency.value;
 target.dispatchEvent(new Event("change",{bubbles:true}));
 if(!opener){
   const firstField=target.elements.namedItem("make");
   target.closest("section")?.scrollIntoView({block:"start"});
   firstField?.focus({preventScroll:true});
 }
});
// Use the same published CBR feed as the existing calculator; manual override is allowed.
let listingRates=null;let rateEdited=false;
const rateSource=document.getElementById("atRateSource");
rate.addEventListener("input",()=>{rateEdited=true;rateSource.textContent="Курс указан вручную.";});
function applyListingRate(){const code=currency.value;const n=Number(listingRates?.rates?.[code]);if(code==="RUB"){rateSource.textContent="Цена в рублях — курс не нужен.";return;}if(!code){rateSource.textContent="Выберите валюту.";return;}if(rateEdited)return;if(Number.isFinite(n)&&n>0){rate.value=String(n);resetResult();rateSource.textContent="Курс ЦБ РФ на "+listingRates.date+"; можно изменить вручную.";}else{rateSource.textContent="Введите курс вручную, если он ещё не загружен.";}}
currency.addEventListener("change",()=>{rateEdited=false;rate.value="";applyListingRate();});
fetch("/data/cbr-rates.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw Error();listingRates=d;applyListingRate();}).catch(()=>{applyListingRate();});

})();