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
  if (hero && !hero.hasAttribute('data-scroll-managed')) {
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
    // Optional native fullscreen playback: preserve the original source instead
    // of enlarging a low-resolution canvas or applying a blur/sharpen filter.
    if (videoToggle && (hero.requestFullscreen || hero.webkitEnterFullscreen)) {
      const controls = document.createElement('div');
      controls.className = 'approved-video-controls';
      videoToggle.parentNode.insertBefore(controls, videoToggle);
      controls.appendChild(videoToggle);

      const fullscreenButton = document.createElement('button');
      fullscreenButton.type = 'button';
      fullscreenButton.className = 'approved-video-fullscreen';
      fullscreenButton.setAttribute('aria-controls', hero.id);
      fullscreenButton.textContent = 'На весь экран ⛶';
      controls.appendChild(fullscreenButton);

      const syncFullscreen = () => {
        const active = document.fullscreenElement === hero || Boolean(hero.webkitDisplayingFullscreen);
        fullscreenButton.textContent = active ? 'Свернуть ↙' : 'На весь экран ⛶';
        fullscreenButton.setAttribute('aria-label', active ? 'Выйти из полноэкранного режима' : 'Открыть видео на весь экран');
        fullscreenButton.setAttribute('aria-pressed', String(active));
        hero.controls = active;
      };
      fullscreenButton.addEventListener('click', () => {
        if (document.fullscreenElement === hero) {
          document.exitFullscreen?.().catch(() => {});
        } else if (hero.requestFullscreen) {
          hero.requestFullscreen().then(() => {
            if (hero.paused && !userPaused) hero.play().catch(() => {});
          }).catch(() => {});
        } else if (hero.webkitEnterFullscreen) {
          hero.webkitEnterFullscreen();
        }
      });
      document.addEventListener('fullscreenchange', syncFullscreen);
      hero.addEventListener('webkitbeginfullscreen', syncFullscreen);
      hero.addEventListener('webkitendfullscreen', syncFullscreen);
      hero.addEventListener('error', () => { fullscreenButton.hidden = true; });
      syncFullscreen();
    }
    setToggle();
  }

})();
