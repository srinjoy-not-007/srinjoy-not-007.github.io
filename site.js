(() => {
  const file = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.masthead a').forEach(link => {
    if (link.getAttribute('href') === `./${file}`) link.setAttribute('aria-current', 'page');
  });
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = preference.matches;
  const button = document.querySelector('#motion-toggle');
  const applyMotion = () => {
    document.documentElement.classList.toggle('motion-paused', paused);
    document.body.classList.toggle('motion-paused', paused);
    if (button) {
      button.textContent = paused ? 'Resume motion' : 'Pause motion';
      button.setAttribute('aria-pressed', String(paused));
    }
    window.dispatchEvent(new CustomEvent('aisle-motion', { detail: { paused } }));
  };
  applyMotion();
  button?.addEventListener('click', () => { paused = !paused; applyMotion(); });
  preference.addEventListener('change', () => { paused = preference.matches; applyMotion(); });
  const chapters = [...document.querySelectorAll('.tour-chapter')];
  const names = ['GUIDE / STANDING BY', 'GUIDE / FOLLOWING RECORDS', 'GUIDE / YOUR NEXT STEP'];
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const p = Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight - 110)));
    const index = Math.min(2, Math.round(p * 2));
    document.querySelectorAll('.chapter-nav a').forEach((link, i) => {
      link.classList.toggle('current', i === index);
      if (i === index) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
    });
    const status = document.querySelector('#guide-state');
    if (status) status.textContent = names[index];
  };
  if (chapters.length) {
    addEventListener('scroll', () => { if (!scheduled) { scheduled = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
  // Route transitions do not intercept external links, downloads or modified clicks.
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || target.pathname === location.pathname || paused) return;
    event.preventDefault(); document.body.classList.add('route-leaving');
    setTimeout(() => location.assign(target.href), 180);
  });
  addEventListener('pageshow', () => document.body.classList.remove('route-leaving'));
})();
