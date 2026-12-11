(() => {
 'use strict';
 const byId=id=>document.getElementById(id);
 const form=byId('request'), vin=byId('vin'), feedback=byId('feedback'), ready=byId('ready');
 const vinout=byId('vinout'), copy=byId('copy-vin'), copyStatus=byId('copy-status');
 const police=byId('police-vin'), telegram=byId('telegram');
 const base='https://госавтоинспекция.рф/check/auto';
 const clean=value=>value.trim().replace(/[\s\u2010-\u2015-]+/g,'').toUpperCase();
 function clear(){
   ready.hidden=true; feedback.hidden=true; copyStatus.textContent='';
   vin.removeAttribute('aria-invalid'); vinout.textContent='';
   police.href=base; telegram.removeAttribute('href');
 }
 vin.addEventListener('input',clear);
 form.addEventListener('submit',e=>{
   e.preventDefault(); clear();
   const value=clean(vin.value);
   if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(value)){
     feedback.textContent='Проверьте VIN: нужны 17 латинских букв и цифр без I, O и Q.';
     feedback.hidden=false; vin.setAttribute('aria-invalid','true'); vin.focus();
     return;
   }
   vin.value=value; vinout.textContent=value;
   police.href=base+'#'+encodeURIComponent(value);
   telegram.href='https://t.me/+79192826666?text='+encodeURIComponent('Здравствуйте! Хочу проверить историю автомобиля в России через TOPCAR CHECK. VIN: '+value+'.');
   ready.hidden=false; ready.focus();
 });
 copy.addEventListener('click',async()=>{
   try{await navigator.clipboard.writeText(vinout.textContent);copyStatus.textContent='VIN скопирован.';}
   catch{vin.focus();vin.select();copyStatus.textContent='Выделил VIN. Скопируйте его с помощью Ctrl+C или меню телефона.';}
 });
})();
