export const TARGETS = Object.freeze(['cube', 'sphere', 'crystal']);
export const LABELS = Object.freeze({ cube: 'Куб', sphere: 'Сфера', crystal: 'Кристалл' });
const ORDERS = [['sphere', 'cube', 'crystal'], ['crystal', 'sphere', 'cube'], ['cube', 'crystal', 'sphere']];
export function createGame(round = 0) {
  return { round, order: [...ORDERS[Math.abs(Math.trunc(round)) % ORDERS.length]], progress: 0, mistakes: 0, phase: 'ready' };
}
export function startGame(game) { return { ...game, order: [...game.order], phase: 'playing', progress: 0, mistakes: 0 }; }
export function choose(game, target) {
  if (game.phase !== 'playing' || !TARGETS.includes(target)) return { game, result: 'ignored' };
  if (game.order[game.progress] !== target) return { game: { ...game, mistakes: game.mistakes + 1 }, result: 'wrong' };
  const progress = game.progress + 1;
  return { game: { ...game, progress, phase: progress === 3 ? 'won' : 'playing' }, result: progress === 3 ? 'won' : 'correct' };
}
