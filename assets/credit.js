/* ALEX.TOPCARS credit pre-application: never submit identity documents or banking data.
 * Bank credit applications occur independently on official bank websites.
 */
(() => {
  'use strict';
  const form=document.getElementById('creditApplication');
  if(!form)return;
  const priceInput=document.getElementById('carPrice');
  const downInput=document.getElementById('downPayment');
  const monthsInput=document.getElementById('termMonths');
  const rateInput=document.getElementById('annualRate');
  const amountOutput=document.getElementById('loanAmount');
  const monthOutput=document.getElementById('monthlyPayment');
  const calcError=document.getElementById('calcError');
  const status=document.getElementById('creditStatus');
  const submit=document.getElementById('creditSubmit');
  const consent=document.getElementById('creditConsent');
  const formatter=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0});
  const LEAD_API_URL='https://alex-topcars-lead-bot-mg47.onrender.com/website/lead';
  const consentVersion='credit-2026-11-28';

  const params=new URLSearchParams(location.search);
  const car=params.get('car');
  const urlPrice=Number(params.get('price'));
  if(car && car.length<=120)document.getElementById('carName').value=car.replace(/[\x00-\x1f]/g,'').trim();
  if(Number.isFinite(urlPrice) && urlPrice>=100000 && urlPrice<=100000000)priceInput.value=String(Math.round(urlPrice));

  function getNumbers(){
    const price=Number(priceInput.value);
    const down=Number(downInput.value);
    const months=Number(monthsInput.value);
    const rateText=rateInput.value.trim();
    const rate=rateText===''?null:Number(rateText);
    const valid=Number.isFinite(price)&&price>=100000&&price<=100000000&&
      Number.isFinite(down)&&down>=0&&down<price&&
      Number.isInteger(months)&&months>=12&&months<=84&&
      (rate===null||(Number.isFinite(rate)&&rate>=0&&rate<=100));
    return {price,down,months,rate,valid,amount:price-down};
  }
  function update(){
    const n=getNumbers();
    downInput.setCustomValidity(!Number.isFinite(n.down) || n.down<0 || n.down>=n.price ? 'Первоначальный взнос должен быть меньше цены автомобиля.' : '');
    if(calcError)calcError.hidden=n.down>=0 && n.down<n.price;
    amountOutput.textContent=n.valid?formatter.format(n.amount):'Проверьте значения';
    if(n.valid && n.rate!==null){
      const monthlyRate=n.rate/1200;
      const payment=monthlyRate===0 ? n.amount/n.months :
        n.amount*monthlyRate/(1-Math.pow(1+monthlyRate,-n.months));
      monthOutput.textContent=Number.isFinite(payment)?formatter.format(Math.round(payment)):'—';
    }else{
      monthOutput.textContent=n.rate===null?'Укажите ставку банка':'Проверьте значения';
    }
    return n;
  }
  [priceInput,downInput,monthsInput,rateInput].forEach(input=>input.addEventListener('input',update));
  update();
  function getBudget(n){
    return n<=2000000?'До 2 млн ₽':n<=3000000?'2–3 млн ₽':n<=5000000?'3–5 млн ₽':'5 млн ₽ и выше';
  }
  function setStatus(message,error=false){
    status.replaceChildren();
    status.className=error?'status error':'status';
    status.textContent=message;
    status.hidden=false;
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!form.reportValidity())return;
    if(!consent.checked){consent.reportValidity();return;}
    const n=update();
    if(!n.valid){downInput.reportValidity();return;}
    const values=new FormData(form);
    const trap=String(values.get('website')||'').trim();
    if(trap)return;
    const name=String(values.get('creditName')||'').trim();
    const contact=String(values.get('creditContact')||'').trim();
    const carName=String(values.get('carName')||'').trim();
    if(!name||!contact){setStatus('Укажите имя и контакт.',true);return;}
    const date=new Date().toISOString();
    const details=[
      'ПРЕДВАРИТЕЛЬНАЯ ЗАЯВКА НА АВТОКРЕДИТ (не заявка в банк)',
      'Автомобиль: '+(carName||'Не выбран'),
      'Цена автомобиля: '+formatter.format(n.price),
      'Первоначальный взнос: '+formatter.format(n.down),
      'Желаемая сумма кредита: '+formatter.format(n.amount),
      'Срок: '+n.months+' мес.',
      n.rate===null?'Ставка: не указана':'Ставка для примера: '+n.rate+'% годовых (не предложение банка)',
      'Отдельное согласие на обработку данных для консультации: да',
      'Версия согласия: '+consentVersion,
      'Дата согласия (браузер): '+date,
      'Передача заявления в банк не запрашивалась'
    ].join('\n');
    const payload={
      name,contact,
      budget:getBudget(n.price),
      direction:'Подбор автомобиля',
      details,
      website:'',
      personalDataConsent:true,
      consentVersion,
      consentGivenAt:date
    };
    status.hidden=true;
    submit.disabled=true;
    const previous=submit.textContent;
    submit.textContent='Отправляю заявку…';
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),18000);
    try{
      const response=await fetch(LEAD_API_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),
        signal:controller.signal
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||result.ok!==true)throw new Error('Сервис заявок не подтвердил получение.');
      document.getElementById('creditName').value='';
      document.getElementById('creditContact').value='';
      consent.checked=false;
      setStatus('Предварительная заявка принята сервисом сайта. Я свяжусь с вами по указанному контакту. Для подачи заявления непосредственно в банк воспользуйтесь ссылками ниже.');
    }catch(error){
      setStatus('Не удалось подтвердить отправку заявки. Попробуйте ещё раз или свяжитесь со мной по телефону +7 919 282 66 66.',true);
      console.warn('Предварительная кредитная заявка не отправлена:',error?.message);
    }finally{
      clearTimeout(timeout);
      submit.disabled=false;
      submit.textContent=previous;
    }
  });
})();