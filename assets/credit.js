/* ALEX.TOPCARS local credit estimator: no contact fields, network requests or submission.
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
  const formatter=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0});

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
})();
