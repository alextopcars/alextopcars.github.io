(() => {
  const root = document.querySelector('#atCinema');
  if (!root) return;
  const track = root.querySelector('.ac-track'), stage = root.querySelector('.ac-show');
  const frames = Array.from(root.querySelectorAll('.ac-frame'));
  const panels = Array.from(root.querySelectorAll('.ac-panel'));
  const steps = Array.from(root.querySelectorAll('.ac-step'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = -1, raf = 0, span = 0, enabled = false, offset = 0;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const ease = x => x * x * (3 - 2 * x);
  function stageOffset() {
    const header = document.querySelector('header');
    return header && ['fixed','sticky'].includes(getComputedStyle(header).position)
      ? Math.round(header.getBoundingClientRect().height) : 0;
  }
  function showPanel(index) {
    if (index === last) return;
    panels.forEach((panel, i) => {
      panel.classList.toggle('is-current', i === index);
      panel.hidden = i !== index;
    });
    steps.forEach((step, i) => {
      step.classList.toggle('is-past', i < index);
      if (i === index) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
    });
    last = index;
  }
  function update() {
    raf = 0;
    if (!enabled) return;
    const pos = clamp((offset - track.getBoundingClientRect().top) / span, 0, frames.length - 1);
    const from = Math.floor(pos), to = Math.min(from + 1, frames.length - 1);
    // Keep an interval of stillness within each chapter; crossfade in between.
    const blend = ease(clamp((pos - from - .2) / .6, 0, 1));
    frames.forEach((frame, i) => {
      let opacity = i === from ? 1 - blend : 0;
      if (i === to && to !== from) opacity = blend;
      frame.style.opacity = String(opacity);
      frame.style.transform = 'scale(' + (1.005 + Math.abs(pos-i)*.012).toFixed(4) + ')';
    });
    showPanel(Math.round(pos));
  }
  function requestUpdate() { if (!raf && enabled) raf = requestAnimationFrame(update); }
  function manual(index=0) {
    enabled=false; root.classList.remove("ac-ready");root.classList.add("ac-manual");
    frames.forEach((frame,i) => {frame.style.opacity=i===index?"1":"0";frame.style.transform="none";});
    last=-1; showPanel(index);
  }
  function measure() {
    const viewport = window.innerHeight;
    offset = stageOffset();
    root.style.setProperty('--ac-header', offset + 'px');
    const quickBar=document.querySelector('.at-mobile-contact');
    const bottom=quickBar && getComputedStyle(quickBar).position==='fixed' && getComputedStyle(quickBar).display!=='none' ? Math.round(quickBar.getBoundingClientRect().height):0;
    const usable=viewport-offset-bottom;
    root.style.setProperty('--ac-bottom',bottom+'px');
    // Full-height pin is not suitable for short emulators or reduced motion.
    enabled = !reduced.matches && usable >= (innerWidth <= 700 ? 590 : 430);
    root.classList.toggle('ac-ready', enabled);
    root.classList.toggle('ac-manual', !enabled);
    if (!enabled) { manual(Math.max(last,0)); return; }
    const height = Math.round(usable);
    span = Math.max(270, Math.round(height * .66));
    root.style.setProperty('--ac-stage', height+'px');
    root.style.setProperty('--ac-span', span+'px');
    last = -1;
    update();
    // Text zoom and short viewports: normal, scrollable content beats a clipped pin.
    if (stage.scrollHeight > stage.clientHeight + 4) {
      manual(Math.max(last,0));
    }
  }
  steps.forEach((button, index) => {
    button.addEventListener('click', () => {
      if (!enabled) {manual(index);return;}
      const top = window.scrollY + track.getBoundingClientRect().top - offset + index * span;
      window.scrollTo({top, behavior: reduced.matches ? 'instant' : 'smooth'});
    });
    button.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const next = e.key==='Home'?0:e.key==='End'?steps.length-1:clamp(index+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1),0,steps.length-1);
      steps[next].focus(); steps[next].click();
    });
  });
  window.addEventListener('scroll', requestUpdate, {passive:true});
  // Resize only on material changes; avoid rebuilding on mobile address-bar motion.
  let previousWidth = innerWidth, previousHeight = innerHeight, resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(innerWidth-previousWidth)>1 || Math.abs(innerHeight-previousHeight)>80) {
        previousWidth=innerWidth; previousHeight=innerHeight; measure();
      }
    }, 140);
  }, {passive:true});
  if (reduced.addEventListener) reduced.addEventListener('change', measure);
  measure();
})();
