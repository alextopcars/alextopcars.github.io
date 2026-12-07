/* Small UI bridge; the customs calculator still computes actual vehicle cost independently. */
(() => {
  const origin=document.getElementById('quickOrigin');
  const form=document.getElementById('autoImportCalculator');
  if(!origin||!form)return;
  document.querySelectorAll('.quick-estimate [data-open-calculator]').forEach(button=>{
    button.addEventListener('click',()=>{
      const currency=form.elements.namedItem('currency');
      const value={'Корея':'KRW','Китай':'CNY','Европа':'EUR'}[origin.value];
      if(currency&&value){currency.value=value;currency.dispatchEvent(new Event('change',{bubbles:true}));}
    },true);
  });
  const nav=document.getElementById('mainNav');
  nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.querySelector('.nav-more')?.removeAttribute('open')));
})();
