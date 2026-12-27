import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createGame, startGame, choose, TARGETS } from './game.mjs';
test('start, three correct signals, result and immutable transitions', () => {
  const ready = createGame(); let game = startGame(ready);
  assert.equal(ready.phase, 'ready');
  for (const target of game.order) game = choose(game, target).game;
  assert.equal(game.phase, 'won'); assert.equal(game.progress, 3); assert.equal(game.mistakes, 0);
  assert.equal(choose(game, 'cube').result, 'ignored');
});
test('wrong target retains progress; reset clears errors; unknown input ignored', () => {
  let game = startGame(createGame()); game = choose(game, 'cube').game;
  assert.equal(game.progress, 0); assert.equal(game.mistakes, 1);
  game = choose(game, 'sphere').game; game = choose(game, 'crystal').game;
  assert.equal(game.progress, 1); assert.equal(game.mistakes, 2);
  assert.equal(choose(game, 'not-a-target').game, game);
  assert.equal(startGame(game).mistakes, 0); assert.equal(startGame(game).progress, 0);
});
test('three rounds are distinct, complete and no actions before start', () => {
  const orders = new Set();
  for (let i = 0; i < 3; i++) { const game = createGame(i); assert.deepEqual([...game.order].sort(), [...TARGETS].sort()); orders.add(game.order.join()); assert.equal(choose(game, game.order[0]).result, 'ignored'); }
  assert.equal(orders.size, 3); assert.deepEqual(createGame(3).order, createGame(0).order);
});
test('pinned local Three.js bytes match recorded SHA and license exists', () => {
  const source = JSON.parse(readFileSync(new URL('vendor/SOURCE.json', import.meta.url)));
  assert.equal(source.version, '0.180.0');
  for (const file of source.files) {
    const bytes = readFileSync(new URL('vendor/' + file.file, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
  }
  assert.match(readFileSync(new URL('vendor/THREE-LICENSE.txt', import.meta.url), 'utf8'), /Permission is hereby granted/);
});
test('local-only runtime, accessible control and bounded animation contract', () => {
  const app = readFileSync(new URL('app.mjs', import.meta.url), 'utf8');
  const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /https?:\/\/|innerHTML|eval\(|localStorage|setInterval/);
  for (const token of ['webglcontextlost', 'webglcontextrestored', 'visibilitychange', 'prefers-reduced-motion', 'ResizeObserver', '12000', '/ 180']) assert.ok(app.includes(token), token);
  assert.match(html, /aria-live="polite"/); assert.equal((html.match(/data-target=/g) || []).length, 3);
});
