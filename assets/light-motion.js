// Progressive motion: content stays available without JavaScript.
(() => {
  const header = document.querySelector('.header');
  const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 24);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const elements = [
    ...document.querySelectorAll(
      '.trust-item, .section-head, .import-ad-card, .stock-car-card, .service-card, .contact-form'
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

  const hero = document.getElementById('heroBackgroundVideo');
  const videoToggle = document.getElementById('heroVideoToggle');
  if (hero) {
    hero.muted = true;
    let userPaused = reducedMotion;
    const setToggle = () => {
      if (!videoToggle) return;
      const isPaused = hero.paused;
      videoToggle.textContent = isPaused ? 'Включить видео ▶' : 'Пауза ⏸';
      videoToggle.setAttribute('aria-pressed', String(isPaused));
      videoToggle.setAttribute('aria-label', isPaused ? 'Воспроизвести видео' : 'Приостановить видео');
    };
    hero.addEventListener('play', setToggle);
    hero.addEventListener('pause', setToggle);
    hero.addEventListener('error', () => {
      if (videoToggle) videoToggle.hidden = true;
    });
    if (reducedMotion) {
      hero.removeAttribute('autoplay');
      hero.pause();
    } else {
      hero.play().catch(setToggle);
    }
    videoToggle?.addEventListener('click', () => {
      if (hero.paused) {
        userPaused = false;
        hero.play().catch(setToggle);
      } else {
        userPaused = true;
        hero.pause();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hero.pause();
      else if (!userPaused && !reducedMotion) hero.play().catch(setToggle);
    });
    setToggle();
  }

})();
