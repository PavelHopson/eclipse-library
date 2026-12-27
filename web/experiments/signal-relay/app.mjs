import { createGame, startGame, choose, TARGETS, LABELS } from './game.mjs';
const $ = s => document.querySelector(s);
const canvas = $('#stage'), start = $('#start'), message = $('#message'), error = $('#error');
const targetButtons = [...document.querySelectorAll('[data-target]')];
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const forcedReduce = new URLSearchParams(location.search).get('reduce') === '1';
$('#static').checked = preference.matches || forcedReduce;
let game = createGame(), sceneApi, available = false, flat = false, loading = false, attempt = 0;
let animation = 0, animatingMesh, animationStart = 0;
const reduced = () => forcedReduce || preference.matches || $('#static').checked;
function say(text, kind = '') { message.textContent = text; message.dataset.kind = kind; }
function stopMotion() { cancelAnimationFrame(animation); animation = 0; if (animatingMesh) animatingMesh.scale.setScalar(1); animatingMesh = null; }
function render() { if (sceneApi && available && !document.hidden) { sceneApi.renderer.render(sceneApi.scene, sceneApi.camera); canvas.dataset.renderCount = String(Number(canvas.dataset.renderCount || 0) + 1); } }
function sync() {
  $('#sequence').replaceChildren(...game.order.map((id, i) => {
    const li = document.createElement('li'); li.textContent = LABELS[id];
    li.dataset.state = i < game.progress ? 'done' : i === game.progress && game.phase === 'playing' ? 'current' : 'waiting';
    if (li.dataset.state === 'current') li.setAttribute('aria-current', 'step'); return li;
  }));
  start.disabled = !available;
  start.textContent = !available ? (loading ? 'Загрузка сцены…' : 'Сцена недоступна') : game.phase === 'won' ? 'Сыграть ещё раз' : game.phase === 'playing' ? 'Начать заново' : 'Начать игру';
  targetButtons.forEach(b => { b.disabled = !available || game.phase !== 'playing'; b.setAttribute('aria-pressed', String(game.order.slice(0, game.progress).includes(b.dataset.target))); });
  $('#readout').textContent = `${flat ? 'Режим без 3D' : 'WebGL 2'} · Сигналы ${game.progress} / 3`;
  document.body.dataset.phase = game.phase; document.body.dataset.progress = game.progress;
  if (sceneApi) for (const mesh of sceneApi.targets) { const active = game.order.slice(0, game.progress).includes(mesh.userData.id); mesh.material.emissive.set(active ? 0x85d5b5 : 0x000000); mesh.material.emissiveIntensity = active ? .5 : 0; }
  render();
}
function pulse(id) {
  stopMotion(); if (reduced() || !sceneApi || flat) return;
  animatingMesh = sceneApi.targets.find(m => m.userData.id === id); animationStart = performance.now();
  function tick(now) {
    if (!available || document.hidden || reduced()) { stopMotion(); render(); return; }
    const t = Math.min(1, (now - animationStart) / 180); animatingMesh.scale.setScalar(1 + Math.sin(t * Math.PI) * .09); render();
    if (t < 1) animation = requestAnimationFrame(tick); else { stopMotion(); render(); }
  }
  animation = requestAnimationFrame(tick);
}
function activate(id) {
  if (!available) return; const transition = choose(game, id); game = transition.game;
  if (transition.result === 'ignored') return; sync();
  if (transition.result === 'wrong') say(`Сейчас нужен ${LABELS[game.order[game.progress]].toLowerCase()}. Уже зажжённые маяки сохранены.`, 'error');
  else { pulse(id); say(game.phase === 'won' ? `Сигнал передан: 3 из 3. Ошибок: ${game.mistakes}. Можно сыграть ещё раз.` : `${LABELS[id]} включён. Теперь — ${LABELS[game.order[game.progress]].toLowerCase()}.`, game.phase === 'won' ? 'success' : ''); }
}
start.addEventListener('click', () => { if (!available) return; stopMotion(); game = startGame(createGame(game.phase === 'won' ? game.round + 1 : game.round)); sync(); say(`Начните со следующего маяка: ${LABELS[game.order[0]].toLowerCase()}.`); targetButtons.find(b => b.dataset.target === game.order[0]).focus({ preventScroll: true }); });
targetButtons.forEach(b => b.addEventListener('click', () => activate(b.dataset.target)));
$('#static').addEventListener('change', () => { if (reduced()) stopMotion(); render(); });
preference.addEventListener('change', () => { $('#static').checked = preference.matches || forcedReduce; stopMotion(); render(); });
document.addEventListener('visibilitychange', () => { stopMotion(); if (!document.hidden) render(); });
function dispose() { stopMotion(); if (!sceneApi) return; sceneApi.observer.disconnect(); sceneApi.scene.traverse(o => { o.geometry?.dispose(); if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose(); }); sceneApi.renderer.dispose(); sceneApi = null; }
function showError(text) { available = false; loading = false; stopMotion(); error.hidden = false; $('#errorText').textContent = text; sync(); say('Игра приостановлена. Повторите загрузку или выберите режим без 3D.', 'error'); }
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); showError('Графический контекст потерян. Ваш прогресс сохранён.'); });
canvas.addEventListener('webglcontextrestored', () => { setTimeout(() => { if (!flat && sceneApi) { available = true; error.hidden = true; sync(); say('3D восстановлено. Продолжайте с сохранённого шага.'); } }, 0); });
canvas.addEventListener('pointerup', event => {
  if (!sceneApi || !available || flat || game.phase !== 'playing') return;
  const box = canvas.getBoundingClientRect(); sceneApi.pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
  sceneApi.raycaster.setFromCamera(sceneApi.pointer, sceneApi.camera);
  const hit = sceneApi.raycaster.intersectObjects(sceneApi.targets)[0]; if (hit) activate(hit.object.userData.id);
});
async function boot() {
  const currentAttempt = ++attempt; available = false; flat = false; loading = true; error.hidden = true; canvas.hidden = false; dispose(); sync();
  try {
    let timer;
    const THREE = await Promise.race([import(`./vendor/three.module.min.js?attempt=${currentAttempt}`), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('module timeout')), 12000); })]).finally(() => clearTimeout(timer));
    if (currentAttempt !== attempt) return;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setClearColor(0x0c121b);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 60); camera.position.set(5.3, 6.6, 10.4); camera.lookAt(0, .35, 0);
    scene.add(new THREE.HemisphereLight(0xdbe9ff, 0x283341, 3)); const light = new THREE.DirectionalLight(0xffffff, 4); light.position.set(-3, 7, 5); scene.add(light);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, .16, 64), new THREE.MeshStandardMaterial({ color: 0x162432, roughness: .85 })); floor.position.y = -.6; scene.add(floor);
    const positions = [[-2.35, 0], [0, -.6], [2.35, 0]], colours = [0xe6bf83, 0x9dc4ef, 0xc6b9eb], targets = [];
    TARGETS.forEach((id, i) => {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.82, .92, .45, 40), new THREE.MeshStandardMaterial({ color: 0x344658, metalness: .35, roughness: .6 })); pedestal.position.set(positions[i][0], -.3, positions[i][1]); scene.add(pedestal);
      const geometry = id === 'cube' ? new THREE.BoxGeometry(.88, .88, .88) : id === 'sphere' ? new THREE.SphereGeometry(.56, 32, 20) : new THREE.OctahedronGeometry(.72);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: colours[i], roughness: .25, metalness: .35 })); mesh.position.set(positions[i][0], .68, positions[i][1]); if (id === 'cube') mesh.rotation.y = .35; mesh.userData.id = id; targets.push(mesh); scene.add(mesh);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.94, .018, 8, 48), new THREE.MeshBasicMaterial({ color: colours[i] })); ring.rotation.x = -Math.PI / 2; ring.position.set(positions[i][0], -.055, positions[i][1]); scene.add(ring);
    });
    const points = positions.map(p => new THREE.Vector3(p[0], -.5, p[1])); scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x8fa6bd })));
    const resize = () => { const bounds = canvas.getBoundingClientRect(); if (!bounds.width || !bounds.height) return; renderer.setSize(bounds.width, bounds.height, false); camera.aspect = bounds.width / bounds.height; camera.position.set(5.3, 6.6, camera.aspect < 1.2 ? 15.5 : 10.4); camera.lookAt(0, .35, 0); camera.updateProjectionMatrix(); render(); };
    sceneApi = { renderer, scene, camera, targets, raycaster: new THREE.Raycaster(), pointer: new THREE.Vector2(), observer: new ResizeObserver(resize) }; sceneApi.observer.observe(canvas); available = true; loading = false; resize(); sync(); say(game.phase === 'ready' ? 'Сцена готова. Нажмите «Начать игру».' : 'Сцена восстановлена. Прогресс сохранён.');
  } catch { if (currentAttempt === attempt) { dispose(); showError('Не удалось запустить 3D. Нужен WebGL 2 и доступ к локальным файлам Three.js.'); } }
}
$('#retry').addEventListener('click', boot);
$('#flat').addEventListener('click', () => { attempt++; dispose(); flat = true; available = true; loading = false; error.hidden = true; canvas.hidden = true; canvas.parentElement.style.minHeight = '110px'; sync(); say('Режим без 3D: используйте три кнопки под сценой. Правила те же.'); start.focus(); });
window.addEventListener('pagehide', dispose, { once: true }); boot();
