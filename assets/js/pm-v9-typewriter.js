/* ==========================================================================
   Portafolio PM Digital v9 — Motor de escritura en vivo rápida
   Inspirado directamente en typewriter.js de Ensutex (G-af44b4):
   - Escritura real carácter por carácter con requestAnimationFrame.
   - Ritmo rápido y notorio (títulos ~380–620 ms, copys ~420–620 ms).
   - Caret sutil en #FF5A1F mientras escribe; desaparece limpio al terminar.
   - Preserva HTML interno (<em>, <strong>, <span>, <a>) sin saltos de altura.
   - Respeta prefers-reduced-motion y motion-paused (siempre legible).
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = () => (window.performance && performance.now ? performance.now() : Date.now());

  const isMotionOff = () =>
    reducedMotion ||
    root.classList.contains('motion-paused') ||
    (document.body && document.body.classList.contains('motion-paused'));

  const getTextLen = el => (el.textContent || '').replace(/\s+/g, ' ').trim().length;

  function wrapChars(el) {
    const chars = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach(node => {
      const txt = node.nodeValue || '';
      if (!txt) return;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < txt.length; i++) {
        const ch = txt[i];
        const span = document.createElement('span');
        span.className = 'ty-ch';
        span.textContent = ch;
        frag.appendChild(span);
        if (!/\s/.test(ch) || i > 0) chars.push(span);
      }
      // Preserve the anonymous flex item of the home H1 while typing.
      // Character spans must NOT become direct children of the column.
      if (el.classList.contains('hero__perfil') && node.parentElement === el) {
        const line = document.createElement('span');
        line.className = 'ty-flex-line';
        line.appendChild(frag);
        node.replaceWith(line);
      } else {
        node.replaceWith(frag);
      }
    });
    return chars;
  }

  function calcDuration(el, charCount) {
    const custom = parseInt(el.getAttribute('data-ty-ms') || '', 10);
    if (custom > 0) return custom;
    const role = el.getAttribute('data-ty') || 'copy';
    if (role === 'hero-h1') return Math.min(540, Math.max(300, charCount * 18));
    if (role === 'hero-lead') return Math.min(720, Math.max(420, charCount * 10));
    if (role === 'title') return Math.min(520, Math.max(260, charCount * 16));
    return Math.min(620, Math.max(320, charCount * 7.5));
  }

  function runLiveType(el, delayMs) {
    if (!el) return;
    if (el.dataset.tyActive === '1' || el.dataset.tyDone === '1') return;

    const origHTML = el.__tyOrigHTML || el.innerHTML;
    el.__tyOrigHTML = origHTML;

    if (isMotionOff()) {
      el.innerHTML = origHTML;
      el.classList.add('is-ty-done');
      el.classList.remove('is-ty-pending', 'is-ty-typing');
      el.dataset.tyDone = '1';
      return;
    }

    const len = getTextLen(el);
    if (!len) {
      el.classList.add('is-ty-done');
      el.classList.remove('is-ty-pending');
      el.dataset.tyDone = '1';
      return;
    }

    el.dataset.tyActive = '1';
    if (/^H[1-6]$/.test(el.tagName) && !el.hasAttribute('aria-label')) {
      el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    }

    // Lock min-height briefly so lines never jump while typing
    const lockedH = el.getBoundingClientRect().height;
    if (lockedH > 0) el.style.minHeight = Math.ceil(lockedH) + 'px';

    el.innerHTML = origHTML;
    const spans = wrapChars(el);
    if (!spans.length) {
      el.innerHTML = origHTML;
      el.style.minHeight = '';
      el.classList.add('is-ty-done');
      el.classList.remove('is-ty-pending');
      el.dataset.tyDone = '1';
      delete el.dataset.tyActive;
      return;
    }

    const total = spans.length;
    const duration = calcDuration(el, total);
    el.classList.remove('is-ty-pending');
    el.classList.add('is-ty-typing');

    const startAt = () => {
      const t0 = now();
      let shown = 0;

      // Safety fallback: never leave text partially hidden
      const safety = setTimeout(() => {
        finish();
      }, duration + 600);

      let finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        clearTimeout(safety);
        el.innerHTML = origHTML;
        el.style.minHeight = '';
        el.classList.remove('is-ty-typing', 'is-ty-pending');
        el.classList.add('is-ty-done');
        el.dataset.tyDone = '1';
        delete el.dataset.tyActive;
      }

      function tick() {
        if (finished) return;
        if (isMotionOff()) {
          finish();
          return;
        }
        const progress = Math.min(1, (now() - t0) / duration);
        // Slight ease-out so first characters feel snappy and readable
        const eased = 1 - Math.pow(1 - progress, 1.45);
        const target = Math.floor(eased * total);
        while (shown < target) {
          spans[shown].classList.add('is-on');
          shown++;
        }
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          finish();
        }
      }

      requestAnimationFrame(tick);
    };

    if (delayMs > 0) {
      setTimeout(startAt, delayMs);
    } else {
      startAt();
    }
  }

  function resetAndType(el, delayMs) {
    if (!el) return;
    if (el.__tyOrigHTML) {
      el.innerHTML = el.__tyOrigHTML;
    }
    delete el.dataset.tyDone;
    delete el.dataset.tyActive;
    el.classList.remove('is-ty-done', 'is-ty-typing');
    runLiveType(el, delayMs || 0);
  }

  function init() {
    const targets = Array.from(document.querySelectorAll('[data-ty]'));
    if (!targets.length) return;

    if (isMotionOff() || !('IntersectionObserver' in window)) {
      targets.forEach(el => {
        el.classList.add('is-ty-done');
        el.dataset.tyDone = '1';
      });
      return;
    }

    // Immediate hero targets run cleanly right after first paint
    const heroTargets = targets.filter(el => el.closest('.hero, .case-hero'));
    heroTargets.forEach((el, idx) => {
      el.classList.add('is-ty-pending');
      const customDelay = parseInt(el.getAttribute('data-ty-delay') || '', 10);
      const delay = isNaN(customDelay) ? idx * 140 : customDelay;
      requestAnimationFrame(() => runLiveType(el, delay));
    });

    // Scroll targets trigger live writing as each enters the viewport
    const scrollTargets = targets.filter(el => !el.closest('.hero, .case-hero'));
    scrollTargets.forEach(el => el.classList.add('is-ty-pending'));

    const seen = new WeakSet();
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting || seen.has(entry.target)) return;
          seen.add(entry.target);
          io.unobserve(entry.target);
          const customDelay = parseInt(entry.target.getAttribute('data-ty-delay') || '', 10);
          const baseDelay = entry.target.getAttribute('data-ty') === 'copy' ? 110 : 0;
          runLiveType(entry.target, isNaN(customDelay) ? baseDelay : customDelay);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    scrollTargets.forEach(el => io.observe(el));

    // Final safety sweep on idle so nothing stays invisible if IO skips an element
    setTimeout(() => {
      document.querySelectorAll('[data-ty].is-ty-pending').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) {
          seen.add(el);
          io.unobserve(el);
          runLiveType(el, 0);
        }
      });
    }, 1800);
  }

  window.v9Typewriter = { run: runLiveType, resetAndType };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
