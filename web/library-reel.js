(() => {
  'use strict';
  const reel = document.querySelector('#reel');
  const list = document.querySelector('#reelItems');
  const data = new Map((window.ECLIPSE_EXHIBITS || []).map(x => [x.id, x]));
  const picks = [
    ['scene-erida-reveal', 'Эрида · За маской', 'Портрет', 'experiments/erida-reveal/assets/masked-small.webp'],
    ['galaxy-animation', 'Галактика', 'Частицы'],
    ['scene-coffee-cat', 'Кофейный кот', 'Персонаж', 'experiments/coffee-cat/assets/poster.webp'],
    ['scrolling', 'Горный пейзаж', 'Параллакс'],
    ['lab-kinetic-delete', 'Удаление и отмена', 'Интерфейс'],
    ['lab-destination-card', 'Путешествие', 'Карточка'],
    ['lab-interactive-checkout', 'Оплата заказа', 'Форма'],
    ['lab-orbit-upload', 'Орбита', 'Загрузка'],
    ['lab-panda-lamp-login', 'Ночная лампа', 'Вход'],
    ['lab-order-street', 'Печать чека', 'Заказ']
  ];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!list || !data.size) return;
  for (const [id, title, type, src] of picks) {
    if (!data.has(id)) continue;
    const link = document.createElement('a');
    link.href = 'exhibits.html?example=' + id;
    link.dataset.scene = id;
    const art = document.createElement('span');
    const poster = new Image();
    poster.alt = '';
    poster.decoding = 'async';
    poster.loading = list.childElementCount < 4 ? 'eager' : 'lazy';
    poster.src = src || 'assets/exhibits/' + id + '.jpg';
    const label = document.createElement('strong');
    const kind = document.createElement('small');
    label.textContent = title;
    kind.textContent = type;
    art.append(poster);
    if (id === 'scene-erida-reveal') {
      const face = new Image();
      face.className = 'face';
      face.alt = '';
      face.src = 'experiments/erida-reveal/assets/face-small.webp';
      art.append(face);
    }
    if (id === 'scene-coffee-cat') attachSprite(link,art);
    link.append(art,label,kind);
    list.append(link);
  }
  function attachSprite(link,art) {
    // The approved mobile atlas has 96 frames at 24 fps. Play one pass on intent.
    const sheet = new Image();
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 180; canvas.setAttribute('aria-hidden','true');
    const ink = canvas.getContext('2d');
    if (!ink) return;
    let task, playing = false;
    function stop() {
      playing = false;
      cancelAnimationFrame(task);
      canvas.remove();
    }
    function play() {
      if (reduce.matches || playing || document.hidden) return;
      playing = true;
      if (!sheet.src) sheet.src = 'experiments/coffee-cat/assets/atlas-mobile.webp';
      sheet.decode().then(() => {
        if (!playing || canvas.isConnected) return;
        const w=sheet.naturalWidth/12, h=sheet.naturalHeight/8;
        const start=performance.now();
        let previous = -1;
        function paint(now) {
          const i=Math.max(0,Math.floor((now-start)*.024));
          if(i>=96) return stop();
          if (previous!==i) {
            ink.drawImage(sheet,i%12*w,Math.floor(i/12)*h,w,h,0,0,320,180);
            previous=i;
          }
          task=requestAnimationFrame(paint);
        }
        paint(start);
        art.append(canvas);
      }).catch(stop);
    }
    link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')play()});
    link.addEventListener('focus',()=>{if(link.matches(':focus-visible'))play()});
    link.addEventListener('blur',stop);
    link.addEventListener('pointerleave',stop);
    reduce.addEventListener('change',stop);
    document.addEventListener('visibilitychange',stop);
    new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop()}).observe(art);
  }
  if (!list.firstChild) return;
  reel.hidden = false;
  const [prev,next] = reel.querySelectorAll('button');
  function edges() {
    prev.disabled = list.scrollLeft <= 1;
    next.disabled = list.scrollWidth-list.scrollLeft-list.clientWidth <= 2;
  }
  function move(dir) {
    const stride = list.children[1].offsetLeft - list.firstChild.offsetLeft;
    list.scrollBy({left:dir*stride*Math.max(1,Math.floor((list.clientWidth+20)/stride)-1),behavior:reduce.matches?'instant':'smooth'});
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  list.addEventListener('scroll',edges,{passive:true});
  list.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    const target=e.key==='ArrowRight'?e.target.nextElementSibling:e.target.previousElementSibling;
    if(target){e.preventDefault();target.focus();}
  };
  new ResizeObserver(edges).observe(list);
  edges();
})();