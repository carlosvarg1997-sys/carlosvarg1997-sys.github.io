/* ==========================================================================
   Portafolio PM Digital v9 — Interacciones, video ambiental y coreografía
   - Floating glass island nav + overlay móvil con morphing a X.
   - Hero ambient video (<video>) con carga inteligente y fallback WebP.
   - Scroll progress bar (--v9-scroll) + reveal GPU-safe (IntersectionObserver).
   - Flywheel interactivo de 5 etapas (Design Thinking) centrado y accesible.
   - Consola interactiva en páginas de casos (tabs + video lazy play).
   - Tracking window.dataLayer listo para conectar colector (GA4/Clarity).
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection && navigator.connection.saveData;

  const isMotionOff = () => Boolean(reducedMotion && reducedMotion.matches);

  // 1. Attribution + dataLayer events
  const captureUTM = () => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
      const found = {};
      let any = false;
      keys.forEach(k => {
        const v = sp.get(k);
        if (v) { found[k] = v; any = true; }
      });
      if (any) {
        sessionStorage.setItem('cv_portfolio_utm', JSON.stringify(found));
        return found;
      }
      const saved = sessionStorage.getItem('cv_portfolio_utm');
      return saved ? JSON.parse(saved) : {};
    } catch (_) {
      return {};
    }
  };
  const utm = captureUTM();
  const track = (eventName, params = {}) => {
    const payload = { event: eventName, page_path: window.location.pathname, ...utm, ...params };
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    if (typeof window.gtag === 'function') window.gtag('event', eventName, payload);
  };
  track('page_view_portfolio', { page_title: document.title, referrer: document.referrer || 'direct' });

  // 2. Scroll progress bar (single GPU-safe transform via CSS var)
  const initScrollProgress = () => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / max));
      root.style.setProperty('--v9-scroll', pct.toFixed(4));
      const nav = document.querySelector('.v9-nav-shell');
      if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 36);
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    // Avoid forcing the first full-page layout before the browser has painted.
    // Existing scroll events still update the indicator immediately.
    requestAnimationFrame(() => requestAnimationFrame(update));
  };

  // 3. Mobile menu overlay (smooth morphing hamburger)
  const initMobileMenu = () => {
    const btn = document.querySelector('[data-v9-menu-toggle]');
    const overlay = document.querySelector('[data-v9-menu-overlay]');
    if (!btn || !overlay) return;

    const setOpen = open => {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.classList.toggle('is-open', open);
      overlay.classList.toggle('is-open', open);
      overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.classList.toggle('v9-menu-open', open);
    };

    btn.addEventListener('click', () => setOpen(!overlay.classList.contains('is-open')));
    overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) {
        setOpen(false);
        btn.focus();
      }
    });
  };

  // 4. Hero ambient video lifecycle (crisp WebP fallback on reduced-motion/saveData)
  const initHeroVideo = () => {
    const video = document.querySelector('[data-v9-hero-video]');
    if (!video) return;
    if (isMotionOff() || saveData) {
      video.pause();
      return;
    }

    const startPlay = () => {
      video.play().then(() => {
        video.classList.add('is-playing');
      }).catch(() => {});
    };

    if (video.readyState >= 2) startPlay();
    else video.addEventListener('canplay', startPlay, { once: true });

    video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }, { threshold: 0.05 }).observe(video);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    });
  };

  // 4b. Case card mini-video previews (IntersectionObserver smart autoplay, poster on reduced-motion)
  const initCasePreviews = () => {
    const vids = Array.from(document.querySelectorAll('[data-case-preview]'));
    if (!vids.length) return;
    if (isMotionOff() || saveData) {
      vids.forEach(v => v.pause());
      return;
    }
    const playSafe = v => {
      v.play().then(() => v.classList.add('is-playing')).catch(() => {});
    };
    if (!('IntersectionObserver' in window)) {
      vids.forEach(playSafe);
      return;
    }
    const makeObserver = (options, minimum) => new IntersectionObserver(entries => {
      entries.forEach(e => {
        const v = e.target;
        if (e.isIntersecting && e.intersectionRatio >= minimum) {
          if (v.preload === 'none') v.preload = 'metadata';
          playSafe(v);
        } else {
          v.pause();
        }
      });
    }, options);
    // Home previews decode only when half the actual video is visible.
    // Keep the old observer on standalone project pages.
    const homeIO = makeObserver({ rootMargin: '0px', threshold: 0.5 }, 0.5);
    const io = makeObserver({ rootMargin: '80px 0px', threshold: 0.12 }, 0);
    vids.forEach(v => {
      v.addEventListener('playing', () => v.classList.add('is-playing'), { once: true });
      (v.closest('[data-project-track]') ? homeIO : io).observe(v);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) vids.forEach(v => v.pause());
    });
  };

  // 5. Scroll reveals (transform + opacity via IntersectionObserver, directional, never stuck hidden)
  const initReveals = () => {
    const items = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!items.length) return;
    if (isMotionOff() || !('IntersectionObserver' in window)) {
      items.forEach(el => el.classList.add('is-shown'));
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-shown');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    items.forEach(el => io.observe(el));

    // Safety sweep
    setTimeout(() => {
      items.forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight * 1.1) {
          el.classList.add('is-shown');
        }
      });
    }, 1500);
  };

  // 6. Interactive 5-stage Design Thinking Flywheel
  const initFlywheel = () => {
    const ring = document.querySelector('[data-v9-ring]');
    if (!ring) return;
    const nodes = Array.from(ring.querySelectorAll('[data-stage-btn]'));
    const panels = Array.from(document.querySelectorAll('[data-stage-panel]'));
    const coreNum = ring.querySelector('[data-core-num]');
    const coreName = ring.querySelector('[data-core-name]');
    const arc = ring.querySelector('[data-ring-arc]');
    const spoke = ring.querySelector('[data-ring-spoke]');
    const names = nodes.map(n => n.dataset.stageLabel || '');
    const count = nodes.length || 5;
    let active = 0;

    const select = (idx, userTriggered) => {
      active = ((idx % count) + count) % count;
      const deg = Math.round((360 / count) * active);
      const arcPct = Math.round(((active + 1) / count) * 100);
      if (spoke) spoke.style.transform = `rotate(${deg}deg)`;
      if (arc) arc.style.strokeDashoffset = String(100 - arcPct);
      if (coreNum) coreNum.textContent = String(active + 1).padStart(2, '0');
      if (coreName) coreName.textContent = names[active] || '';

      nodes.forEach((n, i) => {
        const isAct = i === active;
        n.classList.toggle('is-active', isAct);
        n.setAttribute('aria-selected', isAct ? 'true' : 'false');
        n.setAttribute('aria-current', isAct ? 'step' : 'false');
      });

      panels.forEach((p, i) => {
        const isAct = i === active;
        p.classList.toggle('is-active', isAct);
        p.hidden = !isAct;
        if (isAct && userTriggered && window.v9Typewriter) {
          const title = p.querySelector('h3');
          const copy = p.querySelector('p:not(.v9-stage-panel__meta)');
          if (title) window.v9Typewriter.resetAndType(title, 0);
          if (copy) window.v9Typewriter.resetAndType(copy, 90);
        }
      });

      if (userTriggered) {
        track('method_step_select', { step: active + 1, stage_name: names[active] });
      }
    };

    nodes.forEach((btn, i) => {
      btn.addEventListener('click', () => select(i, true));
      btn.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (i + 1) % count;
          nodes[next].focus();
          select(next, true);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = (i - 1 + count) % count;
          nodes[prev].focus();
          select(prev, true);
        }
      });
    });

    select(0, false);
  };

  // 7. Interactive case console (tabs + step scroll sync + lazy video)
  const initCaseConsole = () => {
    const journey = document.querySelector('[data-case-journey]');
    if (!journey) return;
    const tabs = Array.from(journey.querySelectorAll('[data-case-tab]'));
    const panes = Array.from(journey.querySelectorAll('[data-case-pane]'));
    const steps = Array.from(journey.querySelectorAll('[data-case-step]'));
    const status = journey.querySelector('[data-case-status]');
    const total = panes.length;

    const activate = (idx, userTriggered) => {
      tabs.forEach((t, i) => {
        const on = i === idx;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      steps.forEach((s, i) => s.classList.toggle('is-active', i === idx));
      panes.forEach((p, i) => {
        const on = i === idx;
        p.classList.toggle('is-active', on);
        p.setAttribute('aria-hidden', on ? 'false' : 'true');
        const vid = p.querySelector('video');
        if (vid) {
          if (on && !isMotionOff()) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      });
      if (status) status.textContent = `PASO ${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      if (userTriggered) track('case_step_select', { step: idx + 1 });
    };

    tabs.forEach((t, i) => t.addEventListener('click', () => activate(i, true)));
    steps.forEach((s, i) => s.addEventListener('click', () => activate(i, true)));

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const idx = Number(entry.target.getAttribute('data-case-step'));
          if (!Number.isNaN(idx)) activate(idx, false);
        });
      }, { rootMargin: '-30% 0px -45% 0px', threshold: 0.1 });
      steps.forEach(s => io.observe(s));
    }

    // Play inline videos only when visible on mobile
    if ('IntersectionObserver' in window && !isMotionOff()) {
      const vio = new IntersectionObserver(entries => {
        entries.forEach(e => {
          const v = e.target;
          if (v.closest('.case-stage__pane') && !v.closest('.case-stage__pane').classList.contains('is-active')) return;
          if (e.isIntersecting) v.play().catch(() => {});
          else v.pause();
        });
      }, { threshold: 0.25 });
      journey.querySelectorAll('video').forEach(v => vio.observe(v));
    }

    activate(0, false);
  };

  // 8. Outbound & CTA telemetry
  const initTracking = () => {
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (href.includes('Carlos_Vargas_CV')) track('click_cv', { href, placement: a.dataset.placement || 'body' });
      else if (href.startsWith('mailto:') || href.startsWith('tel:')) track('click_contact', { href });
      else if (href.includes('linkedin.com')) track('click_linkedin', { href, placement: a.dataset.placement || 'body' });
      else if (href.includes('proyectos/')) track('select_project', { href, placement: a.dataset.placement || 'card' });
      else if (/ensutex\.com|arriendostrajestobas\.cl/.test(href)) track('outbound_demo_click', { href });
    });

    document.querySelectorAll('details').forEach(d => {
      d.addEventListener('toggle', () => {
        if (d.open) track('details_open', { id: d.id || 'details' });
      });
    });
  };

  const boot = () => {
    initScrollProgress();
    initMobileMenu();
    initHeroVideo();
    initCasePreviews();
    initReveals();
    initFlywheel();
    initCaseConsole();
    initTracking();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

// 24-dic · Pausar movimiento y secciones plegadas en celular
(() => {
  const raiz = document.documentElement;
  const CLAVE = 'cv_sin_movimiento';
  const botones = [...document.querySelectorAll('[data-pausa]')];
  let pausado = false;
  try { pausado = localStorage.getItem(CLAVE) === '1'; } catch (e) {}
  const aplicar = () => {
    raiz.classList.toggle('sin-movimiento', pausado);
    raiz.classList.toggle('motion-paused', pausado);
    botones.forEach((b) => {
      b.setAttribute('aria-pressed', String(pausado));
      b.textContent = pausado ? 'Reanudar movimiento' : 'Pausar movimiento';
    });
    if (pausado) document.querySelectorAll('video').forEach((v) => v.pause());
  };
  botones.forEach((b) => b.addEventListener('click', () => {
    pausado = !pausado;
    try { localStorage.setItem(CLAVE, pausado ? '1' : '0'); } catch (e) {}
    aplicar();
    if (!pausado) document.querySelectorAll('video').forEach((v) => {
      const r = v.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < window.innerHeight) v.play().catch(() => {});
    });
  }));
  document.addEventListener('play', (e) => { if (pausado && e.target.tagName === 'VIDEO') e.target.pause(); }, true);
  aplicar();

  const plegables = [...document.querySelectorAll('.v9-plegable')];
  if (!plegables.length) return;
  raiz.classList.add('js-plegar');
  const marcar = (s, abierto) => {
    s.classList.toggle('abierto', abierto);
    const b = s.querySelector('.v9-plegar');
    if (!b) return;
    b.setAttribute('aria-expanded', String(abierto));
    b.querySelector('span').textContent = abierto ? b.dataset.cerrar : b.dataset.abrir;
  };
  plegables.forEach((s) => {
    const b = s.querySelector('.v9-plegar');
    if (b) b.addEventListener('click', () => {
      const abrir = !s.classList.contains('abierto');
      marcar(s, abrir);
      if (!abrir) s.scrollIntoView({ block: 'start' });
    });
  });
  const abrirDestino = (hash) => {
    const destino = hash && hash.length > 1 && document.querySelector(hash);
    const s = destino && destino.closest('.v9-plegable');
    if (s) marcar(s, true);
  };
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', () => abrirDestino(a.getAttribute('href'))));
  window.addEventListener('hashchange', () => abrirDestino(location.hash));
  abrirDestino(location.hash);
})();
