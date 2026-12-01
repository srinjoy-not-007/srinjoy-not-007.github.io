// Bounded visual effects; the evidence workspace does not depend on this file.
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = document.querySelector('#evidence-scene');
  const circle = document.querySelector('#inspection-circle');
  const inspect = document.querySelector('#inspect-layer');
  const motion = document.querySelector('#motion-toggle');
  let paused = reduced.matches;
  const syncMotion = () => {
    document.body.classList.toggle('motion-paused', paused);
    document.documentElement.style.scrollBehavior = paused ? 'auto' : '';
    motion.textContent = paused ? 'Resume motion' : 'Pause motion';
    motion.setAttribute('aria-pressed', String(paused));
  };
  syncMotion();
  motion.addEventListener('click', () => { paused = !paused; syncMotion(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
  inspect.addEventListener('click', () => {
    const active = inspect.getAttribute('aria-pressed') !== 'true';
    inspect.setAttribute('aria-pressed', String(active));
    inspect.textContent = active ? 'Hide source layer' : 'Reveal source layer';
    scene.classList.toggle('inspection-on', active);
  });
  scene.addEventListener('pointermove', event => {
    if (paused || reduced.matches || event.pointerType !== 'mouse') return;
    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    scene.style.setProperty('--rx', `${(0.5 - y) * 5}deg`);
    scene.style.setProperty('--ry', `${(x - 0.5) * 7}deg`);
    circle.setAttribute('cx', String(x * 760)); circle.setAttribute('cy', String(y * 610));
  }, { passive: true });
  scene.addEventListener('pointerleave', () => { scene.style.setProperty('--rx', '0deg'); scene.style.setProperty('--ry', '0deg'); });
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
    document.body.classList.add('motion-ready');
  }
})();
