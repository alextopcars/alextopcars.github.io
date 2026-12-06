/* Keep the high-resolution hero on desktop, a lighter version on mobile, and a still image for reduced motion. */
(()=>{'use strict';
 const video=document.getElementById('atHeroVideo');if(!video)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const narrow=window.matchMedia('(max-width: 760px)');
 let visible=true,loaded=false;
 function sync(){
  if(reduced.matches||navigator.connection?.saveData||document.hidden||!visible){video.pause();return;}
  if(!loaded){video.src=narrow.matches?video.dataset.mobile:video.dataset.desktop;video.muted=true;video.defaultMuted=true;loaded=true;}
  video.play().catch(()=>{});
 }
 if('IntersectionObserver'in window){visible=false;const watch=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();},{threshold:0.05});watch.observe(video);}
 else sync();
 if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener(sync);
 document.addEventListener('visibilitychange',sync);
})();
