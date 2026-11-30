/* Small UI bridge; the customs calculator still computes actual vehicle cost independently. */
(() => {
  const origin=document.getElementById('quickOrigin');
  const budget=document.getElementById('quickBudget');
  const context=document.getElementById('quickBudgetContext');
  const form=document.getElementById('autoImportCalculator');
  if(!origin||!budget||!context||!form)return;
  document.querySelectorAll('.quick-estimate [data-open-calculator]').forEach(button=>{
    button.addEventListener('click',()=>{
      form.elements.origin.value=origin.value;
      form.elements.origin.dispatchEvent(new Event('change',{bubbles:true}));
      context.textContent=budget.value ? 'Бюджет до Белгорода: '+budget.value+'. Не используется как цена покупки.' : '';
      context.hidden=!budget.value;
    },true);
  });
  const quote=form.querySelector('[data-calc-telegram]');
  quote?.addEventListener('click',()=>{
    if(!budget.value)return;
    const url=new URL(quote.href);
    const message=url.searchParams.get('text');
    if(message&&!message.includes('Бюджет до Белгорода:')){
      url.searchParams.set('text',message+'\nБюджет до Белгорода: '+budget.value);
      quote.href=url.toString();
    }
  });
  const nav=document.getElementById('mainNav');
  nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.querySelector('.nav-more')?.removeAttribute('open')));
})();