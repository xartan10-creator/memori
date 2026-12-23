/* Synchronous, minimal homepage boot. Preserve all existing event & demo links. */
(() => {
  const url = new URL(location.href);
  if (['event', 'demo', 'cinemaEvent'].some(key => url.searchParams.has(key))) {
    const target = new URL('experience.html', url);
    target.search = url.search;
    target.hash = url.hash;
    location.replace(target.href);
    return;
  }
  // Never flash on guest/manager pages, on reloads, or without a way to remember.
  const seen = 'memori-landing-intro-v1';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  let remembered = false, canRemember = false;
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[name];
      if (storage.getItem(seen)) remembered = true;
      storage.setItem(seen, '1');
      canRemember = true;
    } catch { /* Private browsing and blocked storage must not block navigation. */ }
  }
  if (remembered || !canRemember) return;
  const root = document.documentElement;
  const stop = () => root.classList.remove('opening');
  root.classList.add('opening');
  // Hard fallback independent of animation events or the main site script.
  setTimeout(stop, 1750);
  window.addEventListener('keydown', stop, { once: true });
  window.addEventListener('pointerdown', stop, { once: true });
  window.addEventListener('pagehide', stop, { once: true });
})();
