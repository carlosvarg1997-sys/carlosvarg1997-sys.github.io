/* PM Digital v7 — Movimiento sutil de la fotografía editorial del hero B2-1.
   Respeta prefers-reduced-motion y .motion-paused; no toca ninguno de los hooks existentes
   (tw-word, data-card-reveal, method-ring, case-journey, v4-progress). */
(() => {
  'use strict';
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isMotionOff = () =>
    reducedMotion.matches ||
    root.classList.contains('motion-paused') ||
    document.body.classList.contains('motion-paused');

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  const media = document.querySelector('[data-hero-media]');
  const img = media?.querySelector('img');
  if (media && img && !isMotionOff()) {
    media.classList.add('is-entering');
    img.addEventListener('animationend', () => media.classList.remove('is-entering'), { once: true });

    let raf = 0;
    const paint = () => {
      raf = 0;
      if (isMotionOff() || window.innerWidth < 768) {
        img.style.removeProperty('--hero-py');
        return;
      }
      const hero = media.closest('.hero');
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      const progress = clamp(-rect.top / Math.max(1, rect.height), 0, 1);
      img.style.setProperty('--hero-py', `${(progress * 14).toFixed(2)}px`);
    };

    const queue = () => {
      if (!raf) raf = window.requestAnimationFrame(paint);
    };

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    reducedMotion.addEventListener?.('change', paint);
    paint();
  }

  // Evento complementario de reproducción de video (sin romper tracking existente)
  document.querySelectorAll('video').forEach(video => {
    let logged = false;
    video.addEventListener('play', () => {
      if (logged) return;
      logged = true;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'video_play_start',
        page_path: window.location.pathname,
        media_src: video.currentSrc || video.getAttribute('src') || ''
      });
    }, { passive: true });
  });
})();
