/* ALEX.TOPCARS — one continuous forest video, responsive source selection. */
(() => {
  'use strict';
  const video = document.getElementById('heroBackgroundVideo');
  const toggle = document.getElementById('heroVideoToggle');
  const fullscreen = document.getElementById('heroVideoFullscreen');
  const stack = document.getElementById('cinemaVideoStack');
  if (!video || !toggle || !fullscreen || !stack) return;

  const mobileQuery = window.matchMedia('(max-width: 760px), (orientation: portrait)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = reducedMotion.matches;
  let loadedSource = '';

  function syncToggle() {
    toggle.textContent = userPaused ? 'Включить видео ▶' : 'Пауза ⏸';
    toggle.setAttribute('aria-pressed', String(userPaused));
    toggle.setAttribute('aria-label', userPaused ? 'Включить видео' : 'Приостановить видео');
  }

  function loadSource() {
    const source = mobileQuery.matches ? video.dataset.mobileSrc : video.dataset.desktopSrc;
    if (!source || source === loadedSource) return;
    const wasPlaying = !video.paused && !userPaused;
    video.pause();
    video.src = source;
    video.load();
    loadedSource = source;
    if (!userPaused && !document.hidden && (wasPlaying || video.autoplay)) {
      video.play().catch(() => {});
    }
  }

  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    if (userPaused) video.pause();
    else video.play().catch(() => {});
    syncToggle();
  });

  function syncFullscreen() {
    const active = document.fullscreenElement === video || video.webkitDisplayingFullscreen;
    fullscreen.textContent = active ? 'Свернуть ↙' : 'На весь экран ⛶';
    fullscreen.setAttribute('aria-pressed', String(Boolean(active)));
  }

  fullscreen.addEventListener('click', () => {
    if (document.fullscreenElement === video) {
      document.exitFullscreen?.().catch(() => {});
    } else if (video.requestFullscreen) {
      video.requestFullscreen().then(syncFullscreen).catch(() => {});
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  });

  document.addEventListener('fullscreenchange', syncFullscreen);
  video.addEventListener('webkitbeginfullscreen', syncFullscreen);
  video.addEventListener('webkitendfullscreen', syncFullscreen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
    else if (!userPaused) video.play().catch(() => {});
  });
  mobileQuery.addEventListener?.('change', loadSource);
  reducedMotion.addEventListener?.('change', (event) => {
    if (event.matches) {
      userPaused = true;
      video.pause();
      syncToggle();
    }
  });

  loadSource();
  syncToggle();
  syncFullscreen();
  if (!userPaused) video.play().catch(() => {});
})();
