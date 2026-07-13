const revealItems = document.querySelectorAll('.reveal');
const progressBar = document.querySelector('.progress span');
const mobileCta = document.querySelector('#mobileCta');
const mobileCtaLink = mobileCta ? mobileCta.querySelector('a') : null;
const compareSection = document.querySelector('#refem-operador');
const offerSection = document.querySelector('#oferta');
const topbar = document.querySelector('#topbar');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

const staggerParents = new Set(['chapter-track', 'demo-grid', 'compare-grid', 'faq-list', 'mente-inline', 'method-example-grid']);
revealItems.forEach((el) => {
  if (el.classList.contains('delay-1') || el.classList.contains('delay-2')) return;
  const parent = el.parentElement;
  if (!parent) return;
  const shouldStagger = [...staggerParents].some((cls) => parent.classList.contains(cls));
  if (shouldStagger) {
    const siblings = [...parent.querySelectorAll('.reveal')];
    const index = Math.max(0, siblings.indexOf(el));
    el.style.transitionDelay = `${Math.min(index, 6) * 0.06}s`;
  }
});

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
revealItems.forEach((item) => revealObserver.observe(item));

function topOf(el) {
  if (!el) return Infinity;
  return el.getBoundingClientRect().top + window.scrollY;
}

const parallaxTargets = [
  { el: document.querySelector('.parallax-card'), depth: 18, rotate: -4 },
  { el: document.querySelector('.signal-card'), depth: 8, rotate: 0 },
  { el: document.querySelector('.price-card'), depth: 10, rotate: 0 },
  { el: document.querySelector('.final-visual'), depth: 10, rotate: 0 }
].filter(item => item.el);

let ticking = false;
function render() {
  const doc = document.documentElement;
  const y = window.scrollY || doc.scrollTop;
  const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
  const ratio = Math.max(0, Math.min(1, y / max));
  if (progressBar) progressBar.style.width = `${ratio * 100}%`;

  const vh = window.innerHeight || 1;
  parallaxTargets.forEach(({ el, depth, rotate }) => {
    if (window.innerWidth < 768 || reducedMotion) {
      el.style.transform = rotate ? `rotate(${rotate}deg)` : 'translate3d(0,0,0)';
      return;
    }
    const rect = el.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    const normalized = (center - vh / 2) / vh;
    const moveY = Math.max(-depth, Math.min(depth, normalized * -depth));
    el.style.transform = `${rotate ? `rotate(${rotate}deg) ` : ''}translate3d(0, ${moveY.toFixed(2)}px, 0)`;
  });

  if (topbar) {
    topbar.style.boxShadow = y > 24
      ? '0 18px 48px rgba(69, 50, 20, 0.12)'
      : '0 12px 40px rgba(69, 50, 20, 0.08)';
  }

  if (mobileCta && window.innerWidth < 1024) {
    const showAfter = topOf(compareSection) - window.innerHeight * 0.35;
    const offerTop = topOf(offerSection) - window.innerHeight * 0.55;
    const shouldShow = y > showAfter;
    mobileCta.classList.toggle('show', shouldShow);
    mobileCta.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
    if (mobileCtaLink) {
      mobileCtaLink.textContent = y > offerTop ? 'Acessar agora por R$ 27,90' : 'Quero me tornar operador';
    }
  }
  ticking = false;
}

function requestRender() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(render);
  }
}

window.addEventListener('scroll', requestRender, { passive: true });
window.addEventListener('resize', requestRender);
window.addEventListener('load', requestRender);

/* internal anchor scrolling with header offset */
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (event) => {
    const href = anchor.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.querySelector(href);
    if (!target) return;
    event.preventDefault();
    const headerOffset = topbar ? topbar.offsetHeight + 22 : 96;
    const targetY = Math.max(0, topOf(target) - headerOffset);
    window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
  });
});

/* weighted desktop wheel scroll - lighter and more stable */
if (!reducedMotion && finePointer) {
  let targetY = window.scrollY;
  let currentY = window.scrollY;
  let rafId = 0;
  let manualSync = false;

  const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  const step = () => {
    const diff = targetY - currentY;
    currentY += diff * 0.1;
    if (Math.abs(diff) < 0.4) {
      currentY = targetY;
      rafId = 0;
    } else {
      rafId = requestAnimationFrame(step);
    }
    manualSync = true;
    window.scrollTo(0, currentY);
    requestAnimationFrame(() => { manualSync = false; });
  };

  const kick = () => {
    if (!rafId) rafId = requestAnimationFrame(step);
  };

  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 18 : 1;
    targetY = Math.max(0, Math.min(maxScroll(), targetY + (event.deltaY * unit * 0.82)));
    kick();
  }, { passive: false });

  window.addEventListener('scroll', () => {
    if (!manualSync && !rafId) {
      targetY = window.scrollY;
      currentY = window.scrollY;
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    targetY = Math.max(0, Math.min(maxScroll(), targetY));
    currentY = window.scrollY;
  });
}

/* subtle micro-triangle trail for mouse and finger movement */
if (!reducedMotion) {
  let lastX = null;
  let lastY = null;
  let lastTime = 0;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createTrail(x, y, dx, dy) {
    const now = performance.now();
    if (now - lastTime < 24) return;
    lastTime = now;
    const angle = Math.atan2(dy || 1, dx || 0) * 180 / Math.PI + 90;
    const distance = Math.hypot(dx || 0, dy || 0);
    const scale = clamp(0.52 + distance / 60, 0.52, 1.02);
    const driftX = clamp((dx || 0) * -0.22, -18, 18);
    const driftY = clamp((dy || 0) * -0.22, -18, 18);

    const trail = document.createElement('span');
    trail.className = 'pointer-trail';
    trail.style.setProperty('--x', `${x}px`);
    trail.style.setProperty('--y', `${y}px`);
    trail.style.setProperty('--rot', `${angle.toFixed(1)}deg`);
    trail.style.setProperty('--scale', scale.toFixed(2));
    trail.style.setProperty('--drift-x', `${driftX.toFixed(1)}px`);
    trail.style.setProperty('--drift-y', `${driftY.toFixed(1)}px`);
    document.body.appendChild(trail);
    setTimeout(() => trail.remove(), 1000);
  }

  window.addEventListener('pointermove', (event) => {
    const x = event.clientX;
    const y = event.clientY;
    if (lastX === null || lastY === null) {
      lastX = x; lastY = y; return;
    }
    const dx = x - lastX;
    const dy = y - lastY;
    if (Math.hypot(dx, dy) > 2) createTrail(x, y, dx, dy);
    lastX = x; lastY = y;
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    lastX = null; lastY = null;
  }, { passive: true });
}

render();
