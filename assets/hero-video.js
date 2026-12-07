/* Load only the appropriate background video when the opening is visible. */
(()=>{'use strict';
 const video=document.getElementById('atHeroVideo'),toggle=document.getElementById('atVideoToggle');if(!video)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),narrow=window.matchMedia('(max-width: 760px)');
 let visible=false,loaded=false,manual=false,ready=document.readyState==='complete';
 const blocked=()=>reduced.matches||navigator.connection?.saveData;
 function update(){if(!toggle)return;toggle.hidden=!!blocked()||!loaded;toggle.textContent=manual?'Включить фон':'Приостановить фон';toggle.setAttribute('aria-pressed',String(manual));}
 function sync(){if(!ready||blocked()||document.hidden||!visible||manual){video.pause();update();return;}
 if(!loaded){video.src=narrow.matches?video.dataset.mobile:video.dataset.desktop;video.muted=true;video.defaultMuted=true;loaded=true;}
 update();video.play().catch(()=>{manual=true;update();});}
 toggle?.addEventListener('click',()=>{manual=!manual;sync();});
 if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();},{threshold:.05});observer.observe(video);}else{visible=true;}
 if(!ready)window.addEventListener('load',()=>{ready=true;sync();},{once:true});else sync();
 if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener(sync);
 navigator.connection?.addEventListener?.('change',sync);document.addEventListener('visibilitychange',sync);
})();
