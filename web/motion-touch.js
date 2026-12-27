// Browser-only input for the archived hover effects. Never access the host page.
(() => {
  const selector = document.currentScript.dataset.reveal;
  const targets = Array.from(document.querySelectorAll(selector));
  const root = document.documentElement;
  let active;
  function show(next) {
    if (active) {
      active.removeAttribute('data-lit');
      active.setAttribute('aria-pressed', 'false');
    }
    active = next;
    if (active) {
      active.setAttribute('data-lit', '');
      active.setAttribute('aria-pressed', 'true');
    }
  }

  for (const target of targets) {
    target.tabIndex = 0;
    target.setAttribute('role', 'button');
    target.setAttribute('aria-pressed', 'false');
    target.addEventListener('keydown', event => {
      if (event.target !== target || event.repeat) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        root.classList.add('tap-mode');
        show(active === target ? null : target);
      }
    });
    target.addEventListener('focusout', event => {
      if (active === target && !target.contains(event.relatedTarget)) show(null);
    });
  }

  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    root.classList.toggle('tap-mode', event.pointerType !== 'mouse');
    if (!event.target.closest(selector)) show(null);
  });
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && root.classList.contains('tap-mode')) {
      root.classList.remove('tap-mode');
      show(null);
    }
  });
  // A native click follows a tap but not a cancelled gesture or a page scroll.
  document.addEventListener('click', event => {
    const target = event.target.closest(selector);
    if (!target) return;
    event.preventDefault();
    if (root.classList.contains('tap-mode') || event.detail === 0) {
      show(active === target ? null : target);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') show(null);
  });
})();
