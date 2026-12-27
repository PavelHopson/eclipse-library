(() => {
  'use strict';
  // A few of the archived CSS demos use fixed pixel artboards. Scale the
  // viewport, never reach through the sandbox or rewrite a scene's CSS.
  const box = document.querySelector('.browser-frame, .ex-frame');
  const solo = document.querySelector('#original');
  if (!box && !solo) return;
  const minimum = new Map(Object.entries({
    'animated-404': 620, 'caveman-404': 760, 'card-opening': 1390, avatar: 800
  }));
  function fit() {
    const frame = solo || box.querySelector('iframe');
    if (!frame) return;
    const id = /^original-motion\/([\w-]+)\//.exec(frame.getAttribute('src'))?.[1];
    const width = minimum.get(id);
    const bar = solo ? document.querySelector('header') : box.querySelector('.browser-bar');
    const height = (solo ? innerHeight : box.clientHeight) - (bar?.offsetHeight || 0);
    const available = solo ? innerWidth : box.clientWidth;
    const fitWidth = width && available ? Math.min(1, available / width) : 1;
    const scale = id === 'card-opening' && height > 0 ? Math.min(fitWidth,height / 800) : fitWidth;
    frame.style.zoom = scale < 1 ? String(scale) : '';
    // The title bar has an unscaled height.
    if (bar) frame.style.height = scale < 1 && height > 0 ? (height/scale)+'px' : '';
  }
  new ResizeObserver(fit).observe(box || document.documentElement);
  new MutationObserver(fit).observe(box || solo, {childList:true,subtree:true,attributes:true,attributeFilter:['src']});
})();
