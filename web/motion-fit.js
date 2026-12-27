(() => {
  'use strict';
  // A few of the archived CSS demos use fixed pixel artboards. Scale the
  // viewport, never reach through the sandbox or rewrite a scene's CSS.
  const box = document.querySelector('.browser-frame, .ex-frame');
  if (!box) return;
  const minimum = new Map(Object.entries({
    'active-navbar': 560, 'add-to-cart': 360, 'animated-404': 620,
    'parallax-card': 438, 'caveman-404': 760, 'submit-button': 490,
    'electric-border': 884, 'border-card': 376, 'card-opening': 1390,
    'cart-button': 368, 'panda-login': 400, 'neon-button': 660,
    avatar: 800, 'card-hover': 644, 'image-slider': 368, 'product-card': 760
  }));
  function fit() {
    const frame = box.querySelector('iframe');
    if (!frame) return;
    const id = /^original-motion\/([\w-]+)\//.exec(frame.getAttribute('src'))?.[1];
    const width = minimum.get(id);
    const bar = box.querySelector('.browser-bar');
    const height = box.clientHeight - (bar?.offsetHeight || 0);
    const fitWidth = width && box.clientWidth ? Math.min(1,box.clientWidth / width) : 1;
    const scale = id === 'card-opening' && height ? Math.min(fitWidth,height / 800) : fitWidth;
    frame.style.zoom = scale < 1 ? String(scale) : '';
    // The title bar has an unscaled height.
    if (bar) frame.style.height = scale < 1 ? (height/scale)+'px' : '';
  }
  new ResizeObserver(fit).observe(box);
  new MutationObserver(fit).observe(box, {childList:true,subtree:true,attributes:true,attributeFilter:['src']});
})();
