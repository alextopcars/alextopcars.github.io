// Progressive motion: content stays available without JavaScript.
(() => {
  const header = document.querySelector('.header');
  const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 24);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const elements = [
    ...document.querySelectorAll(
      '.trust-item, .section-head, .import-ad-card, .stock-car-card, .service-card, .motion-feature__copy, .motion-feature__video-wrap, .contact-form'
    )
  ];
  if (!reducedMotion && 'IntersectionObserver' in window) {
    elements.forEach(el => el.setAttribute('data-reveal', ''));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -35px 0px', threshold: .08 });
    elements.forEach(el => observer.observe(el));
  }

  const clip = document.querySelector('.motion-feature__video');
  if (clip) {
    clip.muted = true;
    if (reducedMotion) {
      clip.pause();
      clip.removeAttribute('autoplay');
    } else if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && document.visibilityState === 'visible') {
            clip.play().catch(() => {});
          } else {
            clip.pause();
          }
        }
      }, { threshold: .28 });
      observer.observe(clip);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clip.pause();
    });
  }
})();
