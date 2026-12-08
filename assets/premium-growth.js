/* Original photo viewer, mobile filters, privacy-safe conversion events. */
(() => {
 'use strict';
 const goal=(name)=>{if(typeof window.ym==='function')window.ym(114014724,'reachGoal',name);};
 const dlg=document.getElementById('at-gallery-dialog');
 if(dlg){
  const img=document.getElementById('at-gallery-image'), title=document.getElementById('at-gallery-title'), count=document.getElementById('at-gallery-counter'), prev=document.getElementById('at-gallery-prev'), next=document.getElementById('at-gallery-next'), close=document.getElementById('at-gallery-close');
  let photos=[],index=0,vehicle='',trigger=null;
  function render(){if(!photos.length)return;index=(index+photos.length)%photos.length;img.src=photos[index];img.alt=vehicle+' — фото '+(index+1);count.textContent=(index+1)+' / '+photos.length;prev.disabled=next.disabled=photos.length<2;}
  window.TopcarsGallery={open(list,i,name,button){if(!Array.isArray(list)||!list.length)return;photos=list.slice();index=i;vehicle=name||'Автомобиль';trigger=button;title.textContent=vehicle;render();if(typeof dlg.showModal==='function'){if(!dlg.open)dlg.showModal();close.focus();goal('catalog_photo_view');}else window.open(photos[index],'_blank','noopener');}};
  close.addEventListener('click',()=>dlg.close());prev.addEventListener('click',()=>{index--;render();});next.addEventListener('click',()=>{index++;render();});
  dlg.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();index--;render();}if(e.key==='ArrowRight'){e.preventDefault();index++;render();}});
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});dlg.addEventListener('close',()=>trigger?.focus());
  let start=null;img.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0].clientX:null;},{passive:true});img.addEventListener('touchend',e=>{if(start!==null){let delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>45){index+=delta<0?1:-1;render();}start=null;}},{passive:true});
 }
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;const href=a.getAttribute('href')||'';if(href.startsWith('tel:'))goal('phone_click');else if(href.startsWith('https://t.me/+79192826666'))goal('telegram_click');else if(href.startsWith('/auto-iz-'))goal('country_page_click');else if(href.startsWith('https://t.me/alex_topcars'))goal('telegram_channel_click');});
 document.getElementById('atSelectionForm')?.addEventListener('submit',()=>goal('selection_submit'));
 if(matchMedia('(max-width:760px)').matches){
  const panel=document.getElementById('catalogFilterPanel');if(panel){panel.open=false;window.addEventListener('topcars:catalog-ready',()=>{panel.open=false;},{once:true});}
 }
})();
