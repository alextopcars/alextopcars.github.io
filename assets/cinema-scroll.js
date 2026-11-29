/* ALEX.TOPCARS — four-scene video sequence controlled by page scroll. */
(() => {
  'use strict';
  const root = document.querySelector('.opening-cinema');
  const stack = document.getElementById('cinemaVideoStack');
  const toggle = document.getElementById('heroVideoToggle');
  if (!root || !stack) return;

  const videos = Array.from(stack.querySelectorAll('.cinema-scene-video[data-cinema-scene]'));
  if (videos.length !== 4) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 760px), (orientation: portrait)');
  const boundaries = [0.25, 0.5, 0.75];
  const fadeWidth = 0.115;
  let userPaused = reducedMotionQuery.matches;
  let pageHidden = document.hidden;
  let frame = 0;
  let rootStart = root.getBoundingClientRect().top + window.scrollY;
  let lastWeights = [0, 0, 0, 0];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (value) => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const timeFor = (video, key) => {
    const mobileValue = video.dataset[key + 'Mobile'];
    const desktopValue = video.dataset[key + 'Desktop'];
    const value = mobileQuery.matches && mobileValue != null ? mobileValue : desktopValue;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const sourceFor = (video) => mobileQuery.matches ? video.dataset.srcMobile : video.dataset.srcDesktop;

  function setToggle() {
    if (!toggle) return;
    toggle.textContent = userPaused ? 'Включить видео ▶' : 'Пауза ⏸';
    toggle.setAttribute('aria-pressed', String(userPaused));
    toggle.setAttribute('aria-label', userPaused ? 'Включить видеопоследовательность' : 'Приостановить видеопоследовательность');
  }

  function seekToStart(video) {
    if (video.readyState < 1) return;
    const start = timeFor(video, 'start');
    if (Math.abs(video.currentTime - start) > 0.18) {
      try { video.currentTime = start; } catch (_) {}
    }
  }

  function syncPlayback() {
    videos.forEach((video) => {
      const active = Number(video.dataset.weight || 0) > 0.015;
      const shouldPlay = active && !userPaused && !pageHidden && video.dataset.loadedSrc;
      if (shouldPlay) {
        if (video.paused && video.readyState >= 2) {
          video.play().catch(() => {});
        }
      } else if (!video.paused) {
        video.pause();
      }
    });
    setToggle();
  }

  function attachVideoEvents(video) {
    if (video.dataset.cinemaEvents === 'ready') return;
    video.dataset.cinemaEvents = 'ready';
    video.addEventListener('loadedmetadata', () => {
      seekToStart(video);
      syncPlayback();
    });
    video.addEventListener('canplay', syncPlayback);
    video.addEventListener('play', setToggle);
    video.addEventListener('pause', setToggle);
    video.addEventListener('timeupdate', () => {
      if (Number(video.dataset.weight || 0) <= 0.015) return;
      const end = timeFor(video, 'end');
      if (end > 0 && video.currentTime >= end - 0.12) {
        try { video.currentTime = timeFor(video, 'start'); } catch (_) {}
      }
    });
    video.addEventListener('error', () => {
      video.dataset.failed = 'true';
      syncPlayback();
    });
  }

  function ensureSource(video) {
    const source = sourceFor(video);
    if (!source || video.dataset.loadedSrc === source) return;
    attachVideoEvents(video);
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.dataset.loadedSrc = source;
    video.dataset.failed = 'false';
    video.preload = 'auto';
    video.src = source;
    video.load();
  }

  function weightsFor(progress) {
    const weights = [0, 0, 0, 0];
    let active = progress < boundaries[0] ? 0 : progress < boundaries[1] ? 1 : progress < boundaries[2] ? 2 : 3;
    weights[active] = 1;
    for (let index = 0; index < boundaries.length; index += 1) {
      const boundary = boundaries[index];
      const start = boundary - fadeWidth / 2;
      const end = boundary + fadeWidth / 2;
      if (progress >= start && progress <= end) {
        const blend = smoothstep((progress - start) / fadeWidth);
        weights.fill(0);
        weights[index] = 1 - blend;
        weights[index + 1] = blend;
        break;
      }
    }
    return weights;
  }

  function update() {
    frame = 0;
    const height = Math.max(1, root.offsetHeight);
    const progress = clamp((window.scrollY - rootStart) / height, 0, 1);
    const weights = weightsFor(progress);

    videos.forEach((video, index) => {
      const weight = weights[index];
      const wasVisible = lastWeights[index] > 0.015;
      const isVisible = weight > 0.015;
      video.style.opacity = String(weight);
      video.dataset.weight = String(weight);
      video.classList.toggle('is-active', weight > 0.5);

      if (isVisible) {
        ensureSource(video);
        if (!wasVisible) seekToStart(video);
      }
    });

    const activeIndex = weights.indexOf(Math.max(...weights));
    const nextBoundary = boundaries[activeIndex];
    if (activeIndex < 3 && progress >= nextBoundary - 0.17) {
      ensureSource(videos[activeIndex + 1]);
    }
    if (activeIndex > 0 && progress <= boundaries[activeIndex - 1] + 0.17) {
      ensureSource(videos[activeIndex - 1]);
    }

    lastWeights = weights;
    syncPlayback();
  }

  function scheduleUpdate() {
    if (!frame) frame = window.requestAnimationFrame(update);
  }

  videos.forEach(attachVideoEvents);
  videos[0].dataset.weight = '1';
  ensureSource(videos[0]);
  if (videos[0].readyState >= 1) seekToStart(videos[0]);
  scheduleUpdate();

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', () => {
    rootStart = root.getBoundingClientRect().top + window.scrollY;
    scheduleUpdate();
  }, { passive: true });
  window.addEventListener('pageshow', scheduleUpdate);
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
    if (pageHidden) videos.forEach((video) => video.pause());
    else scheduleUpdate();
    syncPlayback();
  });

  const onViewportChange = () => {
    videos.forEach((video) => {
      const nextSource = sourceFor(video);
      if (video.dataset.loadedSrc && video.dataset.loadedSrc !== nextSource) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        delete video.dataset.loadedSrc;
      }
    });
    scheduleUpdate();
  };
  mobileQuery.addEventListener?.('change', onViewportChange);

  toggle?.addEventListener('click', () => {
    userPaused = !userPaused;
    if (userPaused) videos.forEach((video) => video.pause());
    else scheduleUpdate();
    syncPlayback();
  });

  if (toggle && toggle.parentNode && !toggle.parentNode.classList.contains('approved-video-controls')) {
    const controls = document.createElement('div');
    controls.className = 'approved-video-controls';
    toggle.parentNode.insertBefore(controls, toggle);
    controls.appendChild(toggle);

    const fullscreenButton = document.createElement('button');
    fullscreenButton.type = 'button';
    fullscreenButton.className = 'approved-video-fullscreen';
    fullscreenButton.setAttribute('aria-controls', 'cinemaVideoStack');
    fullscreenButton.textContent = 'На весь экран ⛶';
    fullscreenButton.hidden = !stack.requestFullscreen && !videos.some((video) => video.webkitEnterFullscreen);
    controls.appendChild(fullscreenButton);

    const syncFullscreen = () => {
      const active = document.fullscreenElement === stack || videos.some((video) => Boolean(video.webkitDisplayingFullscreen));
      fullscreenButton.textContent = active ? 'Свернуть ↙' : 'На весь экран ⛶';
      fullscreenButton.setAttribute('aria-label', active ? 'Выйти из полноэкранного режима' : 'Открыть видеопоследовательность на весь экран');
      fullscreenButton.setAttribute('aria-pressed', String(active));
    };
    fullscreenButton.addEventListener('click', () => {
      if (document.fullscreenElement === stack) {
        document.exitFullscreen?.().catch(() => {});
      } else if (stack.requestFullscreen) {
        stack.requestFullscreen().then(syncFullscreen).catch(() => {});
      } else {
        const activeVideo = videos.find((video) => Number(video.dataset.weight || 0) > 0.5);
        activeVideo?.webkitEnterFullscreen?.();
      }
    });
    document.addEventListener('fullscreenchange', syncFullscreen);
    videos.forEach((video) => {
      video.addEventListener('webkitbeginfullscreen', syncFullscreen);
      video.addEventListener('webkitendfullscreen', syncFullscreen);
    });
    syncFullscreen();
  }

  reducedMotionQuery.addEventListener?.('change', (event) => {
    if (event.matches) {
      userPaused = true;
      videos.forEach((video) => video.pause());
    }
    setToggle();
  });
  setToggle();
})();