// An eclipse drawn in three layers. Only the small particle layer runs between frames.
(() => {
  'use strict';
  const canvas = document.getElementById('umbra');
  if (!canvas) return;
  const sky = canvas.parentElement;
  const scene = sky.closest('.sample-stage');
  const pause = scene.querySelector('.sky-pause');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const live = document.createElement('canvas');
  live.setAttribute('aria-hidden', 'true');
  live.width = 920;
  live.height = 598;
  sky.append(live);
  const c = canvas.getContext('2d');
  const v = live.getContext('2d');
  if (!c || !v) return;
  let seed = 20261227;
  function rand() {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  function glow(ctx, x, y, radius, color, strength, ratio = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ratio);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    for (const [stop, a] of [[0, 1], [.075, .82], [.26, .38], [.64, .09], [1, 0]]) {
      g.addColorStop(stop, 'rgba(' + color + ',' + a * strength + ')');
    }
    ctx.fillStyle = g;
    ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    ctx.restore();
  }
  const tilt = -.31;
  const amber = '255,131,36';
  const cream = '255,229,169';
  function arc(ctx, x, y, a, end, size, flatness, width, tint) {
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * flatness, 0, a, end);
    ctx.lineWidth = width;
    ctx.strokeStyle = tint;
    ctx.stroke();
  }
  function star(ctx, x, y, size) {
    glow(ctx, x, y, size * 10, cream, .3);
    glow(ctx, x, y, size * 22, cream, .75, .04);
    glow(ctx, x, y, size * 14, cream, .68, .067);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, tau);
    ctx.fillStyle = '#fff6db';
    ctx.fill();
  }
  function render() {
    const scale = canvas.width / 800;
    c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    c.rotate(tilt);
    c.globalCompositeOperation = 'lighter';
    glow(c, -64, 18, 455, '130,77,47', .69, .66);
    glow(c, 86, 0, 400, '122,72,48', .55, .44);
    // Faint interstellar dust, with sparser bright foreground stars.
    for (let i = 0; i < 4200; i++) {
      const x = (rand() - .5) * 950;
      const y = (rand() - .5) * (i < 2400 ? 740 : 145 * rand() + 14);
      const size = .2 + rand() ** 7 * 1.3;
      c.fillStyle = 'rgba(255,230,202,' + (.08 + rand() ** 3 * .72) + ')';
      c.fillRect(x, y, size, size);
    }
    for (const [x, y, r] of [[-250,-134,1.4],[204,-88,1],[267,115,1.5],[-301,72,.72],[-124,178,.95]]) star(c,x,y,r);
    for (const r of [233,309,357,389]) arc(c,0,0,0,tau,r,.27,.68,'#ffdea13d');
    for (const r of [138,141,157,187]) arc(c,0,0,0,tau,r,1,.65,'#ffe7c226');
    for (let i = 0; i < 470; i++) {
      const a = i / 470 * tau;
      const len = i % 10 ? 1.35 : 5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 188, Math.sin(a) * 188);
      c.lineTo(Math.cos(a) * (188 + len), Math.sin(a) * (188 + len));
      c.strokeStyle = '#ffe4b76b';
      c.stroke();
    }
    // Corona filaments bend in the same direction as the luminous disk.
    glow(c,-35,-42,268,amber,.67);
    for (let i = 0; i < 7500; i++) {
      const a = rand() * tau;
      const extent = 3 + 92 * rand() ** 5 * (.6 + .4 * Math.sin(19*a+.86*Math.sin(a*41)));
      c.beginPath();
      c.moveTo(111*Math.cos(a),111*Math.sin(a));
      const b = a + extent / 510;
      c.quadraticCurveTo(121*Math.cos(a),121*Math.sin(a), (116+extent)*Math.cos(b),(116+extent)*Math.sin(b));
      c.strokeStyle = 'rgba(239,126,52,' + .086*rand() + ')';
      c.lineWidth = .55;
      c.stroke();
    }
    for (const [w, a] of [[88,.016],[62,.026],[36,.06],[21,.12],[10,.32],[5,.9],[1.6,1]]) {
      arc(c,0,0,0,tau,115,1,w,'rgba(255,152,59,'+a+')');
    }
    for (let i=0;i<870;i++) {
      const a = rand()*tau;
      arc(c,0,0,a,a+.18*rand(),113+rand()**3*16,1,.2+rand()*.63,'#ffb6662a');
    }
    function disk(front) {
      const start = front ? 0 : Math.PI;
      for(let i=0;i<4400;i++){
        const a = rand()*2.75 + start;
        const r = 126 + rand()**1.65 * 217;
        const intensity = Math.min(1, (353-r)/186);
        const spread = .143 + .066*(rand()-.5) + Math.sin(r*.31)*.009;
        const z = (rand()-.5)*8 + 5.2*Math.sin(.049*r);
        arc(c,0,z,a,Math.min(start+Math.PI,a+.01+rand()**3*1.6),r,spread,rand()*.9+.2,
          'rgba(244,132,51,' + intensity**2 * (.05+rand()*.31) + ')');
      }
      for(let i=0;i<12600;i++){
        const a=rand()*Math.PI+start, r=127+rand()*225;
        const x=r*Math.cos(a), y=.152*r*Math.sin(a)+(rand()-.5)*(rand()**2*37+3);
        const d=rand()**6+.25;
        c.fillStyle='rgba(255,211,142,'+ ((363-r)/265)*rand()**1.3 +')';
        c.fillRect(x,y,d,d);
      }
    }
    disk(false);
    c.globalCompositeOperation = 'source-over';
    const dark = c.createRadialGradient(40,40,0,0,0,115);
    dark.addColorStop(0,'#06070a');
    dark.addColorStop(.83,'#08080b');
    dark.addColorStop(.96,'#130d0a');
    dark.addColorStop(1,'#482212');
    c.beginPath();c.arc(0,0,114.3,0,tau);c.fillStyle=dark;c.fill();
    c.globalCompositeOperation = 'lighter';
    arc(c,0,0,0,tau,114,1,1.7,'#ffdc87');
    arc(c,0,0,0,tau,110,1,.45,'#fdb67380');
    glow(c,-79,-83,111,amber,.92);
    glow(c,-79,-83,50,cream,.86);
    star(c,-79,-83,3.8);
    glow(c,3,25,258,amber,.66,.135);
    disk(true);
    for (const [w,a] of [[10,.09],[5,.16],[2,.45],[.8,.85]]) {
      arc(c,0,-1,.19,Math.PI-.22,209,.134,w,'rgba(255,188,109,'+a+')');
    }
    star(c,207,5,1.5);
    star(c,-224,13,1.15);
    sky.classList.add('painted');
  }
  // Match the catalogue's local-only, pinned WASM policy. A failed or old
  // binary must never prevent navigation or the existing eclipse from running.
  const hash = 'd8260a09e896d57aaada8039d3e4b25f0593fe3a07f26243701c3508de2af3cb';
  const moduleUrl = new URL('library-stage.wasm?v=' + hash.slice(0,16), document.currentScript.src);
  let core = null, field = null, raster = null, previousPaint = -1;
  async function connect() {
    if (location.origin !== moduleUrl.origin || !/^https?:$/.test(location.protocol)
      || !window.WebAssembly || !window.crypto?.subtle || !window.fetch) return;
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),4500);
    try {
      const response = await fetch(moduleUrl,{signal:controller.signal, mode:'same-origin',
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      if (!response.ok || +response.headers.get('content-length') > 160000) return;
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 160000) return;
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      if (Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('') !== hash) return;
      const {instance} = await WebAssembly.instantiate(bytes);
      const api=instance.exports;
      if (api.stage_abi()!==1 || api.count()!==216 || !api.frame(0,0,0,0)) return;
      core=api;
      scene.dataset.engine='rust';
      update();
    } catch { /* The same-origin poster and controls stay available offline. */ }
    finally { clearTimeout(timeout); }
  }
  const link=scene.querySelector('.sample-launch');
  const label=scene.querySelector('.sample-caption b');
  const skyIndex=scene.querySelector('.sky-number');
  const prev=scene.querySelector('.sky-prev');
  const next=scene.querySelector('.sky-next');
  const galaxy=scene.querySelector('.starfield');
  const portrait=scene.querySelector('.portrait-window');
  const layers=['black-hole','galaxy-animation','scene-erida-reveal'];
  const titles=['Чёрная дыра','Галактика','За маской'];
  let choice=0, visible=false, stopped=reduce.matches, elapsed=0, last=0, raf=0;
  let x=0,y=0,tx=0,ty=0;
  const orbits = Array.from({length:156}, (_,i)=>({
    r:i<4?[233,309,357,389][i]:132+rand()**1.4*197,
    a:rand()*tau, h:i<4?.27:.13+.06*rand(), s:i<4?2:rand()*.89+.12
  }));
  function renderDisk() {
    v.setTransform(1,0,0,1,0,0);v.clearRect(0,0,920,598);
    v.setTransform(1.15,0,0,1.15,460,299);v.rotate(tilt);
    if (core) {
      const ptr=core.frame(0,elapsed,x,y);
      const path=new Float32Array(core.memory.buffer,ptr,core.count()*4);
      v.strokeStyle='#ffefc7c0';
      for (let i=0;i<path.length;i+=4) {
        const u=path[i],w=path[i+1],size=path[i+2];
        if (!size) continue;
        const a=path[i+3];
        v.beginPath();v.moveTo(u+8*Math.sin(a),w-1.6*Math.cos(a));v.lineTo(u,w);
        v.lineWidth=size*.8;v.stroke();
        if (size===2) star(v,u,w,2);
      }
    } else {
      for (const o of orbits) {
        const a = o.a + elapsed*.65*(170/o.r)**1.5;
        const u = o.r*Math.cos(a), w = o.r*o.h*Math.sin(a);
        if (w<0 && u*u+w*w<13225) continue;
        arc(v,0,0,a-.05,a,o.r,o.h,o.s*.75,'#fff6dba0');
        if (o.s===2) star(v,u,w,2);
      }
    }
    glow(v,-79,-83,50+Math.sin(elapsed*1.3)*8,cream,.55,.42);
  }
  function paint() {
    if (choice===2) {
      const beam = stopped ? 23 : 50+21*Math.sin(elapsed*1.1)+x*15;
      portrait.style.setProperty('--beam', beam.toFixed(2)+'%');
      return;
    }
    if (choice===0) return renderDisk();
    if (!core) return;
    if (!field) field=galaxy.getContext('2d',{alpha:true});
    const ptr=core.frame(1,elapsed,x,y);
    if (!field || !ptr) throw Error('Stage canvas unavailable');
    if (!raster || raster.data.buffer!==core.memory.buffer) {
      raster=new ImageData(new Uint8ClampedArray(core.memory.buffer,ptr,960*624*4),960,624);
    }
    field.putImageData(raster,0,0);
    galaxy.classList.add('rendered');
  }
  function draw() {
    try { paint(); } catch {
      core=null; raster=null; scene.dataset.engine='fallback';
      galaxy.classList.remove('rendered');
      if(choice===0) renderDisk();
    }
  }
  function tick(now) {
    const dt=last ? Math.min((now-last)/1000,.065) : 0;
    last=now;elapsed+=dt;
    x += (tx-x)*(1-Math.exp(-7*dt));
    y += (ty-y)*(1-Math.exp(-7*dt));
    sky.style.transform='translate3d('+x*12.5+'px,'+y*10+'px,0) rotate('+(y*2.5+Math.sin(elapsed*.52)*1.6)+'deg)';
    if (previousPaint<0 || now-previousPaint>=(choice===1?32:15)) {
      previousPaint=now;
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  const layersAbove=document.querySelectorAll('#guideView,#itemView,#compareView,#libraryGuideDialog,#finderList');
  const covered=()=>[...layersAbove].some(layer=>layer.matches('dialog[open],section:not([hidden]),#finderList:not([hidden])'));
  const overlay=new MutationObserver(update);
  for(const layer of layersAbove) overlay.observe(layer,{attributes:true,attributeFilter:['hidden','open']});
  function update() {
    cancelAnimationFrame(raf);
    last=0;previousPaint=-1;
    const awake=visible && !document.hidden && !covered();
    if (awake && !stopped) raf=requestAnimationFrame(tick);
    if (awake && stopped) draw();
    pause.classList.toggle('is-stopped',stopped);
    pause.title = stopped ? 'Включить движение' : 'Остановить движение';
    pause.setAttribute('aria-label',pause.title);
    scene.dataset.running=String(awake&&!stopped);
  }
  function select(step) {
    choice=(choice+step+layers.length)%layers.length;
    link.href='exhibits.html?example='+layers[choice];
    link.setAttribute('aria-label',titles[choice]+'. Запустить интерактивную сцену');
    label.textContent=titles[choice];
    skyIndex.textContent='0'+(choice+1)+' / 03';
    scene.dataset.slide=layers[choice];
    if (choice===2) for(const img of portrait.querySelectorAll('img[data-src]')) {
      img.src=img.dataset.src;img.removeAttribute('data-src');
    }
    if (stopped) { x=y=tx=ty=0; sky.style.transform='none'; }
    update();
  }
  next.onclick=()=>select(1);prev.onclick=()=>select(-1);
  scene.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft') {e.preventDefault();select(e.key==='ArrowRight'?1:-1)}
  });
  let firstTouch;
  link.addEventListener('touchstart',e=>{
    firstTouch=e.touches.length===1 ? e.touches[0] : null;
  },{passive:true});
  link.addEventListener('touchcancel',()=>{firstTouch=null});
  link.addEventListener('touchend',e=>{
    if (!firstTouch || !e.changedTouches.length) return;
    const end=e.changedTouches[0], dx=end.clientX-firstTouch.clientX;
    const dy=end.clientY-firstTouch.clientY; firstTouch=null;
    if (Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.6) return;
    if(e.cancelable)e.preventDefault();
    select(dx<0?1:-1);
  },{passive:false});
  scene.addEventListener('pointermove',e=>{
    if(stopped||e.pointerType==='touch')return;
    const r=scene.getBoundingClientRect();
    tx=(e.clientX-r.left)/r.width*2-1;
    ty=(e.clientY-r.top)/r.height*2-1;
  });
  scene.addEventListener('pointerleave',()=>{tx=ty=0});
  pause.onclick=()=>{stopped=!stopped;update()};
  reduce.addEventListener('change',()=>{stopped=reduce.matches;update()});
  document.addEventListener('visibilitychange',update);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(scene);
  render();pause.hidden=prev.hidden=next.hidden=false;
  scene.dataset.engine='fallback';
  update();connect();
})();
