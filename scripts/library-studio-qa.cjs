// Run against an isolated, local Library preview. This module can also be used from the existing browser harness.
'use strict';
const assert = require('node:assert/strict');

// Exercise the rendered CSS filter, not just pointer event delivery.
async function checkShadow(page, selector) {
  const frame = page.locator(selector);
  await frame.waitFor();
  await frame.scrollIntoViewIfNeeded();
  const stage = page.frameLocator(selector).locator('main');
  await stage.locator('img').evaluate(img => img.decode());
  const box = await stage.boundingBox();
  const x = t => box.x + box.width * t;
  const y = box.y + box.height / 2;
  const shadow = () => stage.locator('.box1').evaluate(async el => {
    await new Promise(resolve => requestAnimationFrame(resolve));
    await Promise.all(el.getAnimations().map(anim => anim.finished));
    const filter = getComputedStyle(el).filter;
    return filter.startsWith('drop-shadow(') ? parseFloat(filter.match(/-?[\d.]+px/)[0]) : NaN;
  });
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    await page.touchscreen.tap(x(.25), y);
    assert(await shadow() > 0, 'Tap left should cast a shadow to the right');
    await page.touchscreen.tap(x(.75), y);
    assert(await shadow() < 0, 'Tap right should cast a shadow to the left');
  } else {
    await page.mouse.move(x(.25), y);
    assert(await shadow() > 0);
    await page.mouse.move(x(.75), y);
    assert(await shadow() < 0);
    await page.mouse.move(1, 1);
    await page.frameLocator(selector).locator('main:not(.tracking)').waitFor({timeout:3000});
    assert.equal(await shadow(), 0);
    await stage.press('ArrowLeft');
    assert(await shadow() > 0);
    await stage.press('Home');
    assert.equal(await shadow(), 0);
  }
}

async function checkTouchCards(page, origin) {
  for (const id of ['parallax-card','electric-border','border-card','neon-button','card-hover','product-card']) {
    await page.goto(origin+'/exhibits.html?example='+id);
    const frame = page.frameLocator('iframe.ex-ready');
    const target = frame.locator('[aria-pressed]').first();
    const pressed = value => frame.locator('[aria-pressed="'+value+'"]').first().waitFor();
    assert.equal(await target.getAttribute('aria-pressed'), 'false', id);
    await target.tap();
    await pressed('true');
    await target.evaluate(el => Promise.all(el.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished)));
    await target.tap();
    await frame.locator('[aria-pressed="true"]').waitFor({state:'detached'});
    await target.press('Enter');
    await pressed('true');
    await target.press('Escape');
    assert.equal(await target.getAttribute('aria-pressed'), 'false', id);
  }

  await page.goto(origin+'/animations.html#runaway-button');
  const scene = page.frameLocator('.is-ready #demo-frame');
  assert.equal(await page.locator('#demo-frame').getAttribute('sandbox'), 'allow-scripts');
  await scene.locator('#email').fill('test@example.org');
  await scene.locator('#password').fill('demo-only');
  await scene.locator('#submitBtn.locked').tap();
  await scene.getByText('Готово', {exact:true}).and(scene.locator('.btn-text')).waitFor();
  await scene.locator('#password').fill('demo-only-2');
  await scene.locator('#submitBtn:not(.success)').waitFor();
  await scene.locator('#password').press('Enter');
  await scene.locator('#submitBtn.success').waitFor();
}

async function checkStudio(page, url) {
  const {origin, hostname, protocol} = new URL(url);
  assert(protocol === 'http:' && hostname === '127.0.0.1', 'A loopback preview is required');
  const fit = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const wait = selector => page.locator(selector).first().waitFor();
  const click = selector => page.locator(selector).first().click();
  await page.setViewportSize({width:1366,height:850});
  await page.goto(origin + '/');
  await wait('.sky.painted');
  await page.evaluate(() => document.fonts.ready);
  await wait('.sample-stage[data-engine=rust][data-running=true]');
  await click('.sky-next');
  await wait('[data-slide=galaxy-animation] .starfield.rendered');
  const stage = page.locator('.sample-stage');
  assert.equal(await stage.locator('a').getAttribute('href'),'exhibits.html?example=galaxy-animation');
  await page.keyboard.press('ArrowRight');
  await wait('[data-slide=scene-erida-reveal] .portrait-window img[src]');
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.portrait-window img')).every(img=>img.naturalWidth));
  await page.keyboard.press('ArrowRight');
  await wait('[data-slide=black-hole]');
  const search = page.locator('#heroSearch');
  const list = page.locator('#finderList');
  await search.fill('Эрида');
  await wait('#finderList a[href$="scene-erida-reveal"]');
  await wait('.sample-stage[data-running=false]');
  await search.press('ArrowDown');
  assert.equal(await search.getAttribute('aria-activedescendant'),await list.locator('a').first().getAttribute('id'));
  await search.press('Escape');
  assert(await list.isHidden());
  assert.equal(await search.inputValue(),'Эрида');
  await wait('.sample-stage[data-running=true]');
  await search.fill('qwen');
  await wait('#finderList a[href^="#item/"]');
  await search.press('ArrowUp');
  const target = await list.locator('[aria-selected=true]').getAttribute('href');
  await search.press('Enter');
  await wait('#itemView #itemTitle');
  assert.equal(new URL(page.url()).hash,target);
  await click('#itemBack');
  await page.locator('#itemView').waitFor({state:'hidden'});
  await search.fill('qwen');
  await search.press('Enter');
  await wait('#queryClear');
  assert(!(await page.locator('#catalogRefine').evaluate(e=>e.open)));
  await click('#catalogRefine summary');
  await wait('#taskFilters button');
  await click('#queryClear');
  await wait('#typeFilters button');
  await page.goto(origin+'/');
  await wait('.sample-stage[data-engine=rust]');
  await click('.sky-pause');
  await wait('.sky-pause.is-stopped');
  await click('.sky-pause');
  await wait('.sky-pause:not(.is-stopped)');
  const first = page.locator('#reelItems a').first();
  await first.focus();
  await first.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#reelItems a:nth-child(2)')), true);
  for (const width of [1440,1024,841,768,600,390,375,320]) {
    await page.setViewportSize({width,height:844});
    assert(await fit(),'Horizontal overflow at '+width);
    assert(await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const pause = box('.sky-pause');
      const prev = box('.sky-prev'), next = box('.sky-next');
      return prev.left >= 0 && prev.right < box('.sample-caption b').left &&
        box('.sample-caption i').right < next.left && next.right < pause.left && pause.right <= innerWidth;
    }), 'Pause overlaps the launch link at '+width);
  }
  await page.setViewportSize({width:1366,height:850});
  await page.setViewportSize({width:390,height:844});
  await search.fill('qwen');
  await search.press('Enter');
  await click('#advancedFilters summary');
  await wait('.filter-sheet-open #filterSheetClose');
  assert(await page.locator('#filters').evaluate(el=>getComputedStyle(el).zIndex==='auto'),'Filter sheet behind the backdrop');
  assert(await page.locator('#advancedFilters summary').isHidden());
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'filterSheetApply');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'filterSheetClose');
  await page.selectOption('#costFilter','free-start');
  await click('#filterSheetApply');
  await page.locator('body.filter-sheet-open').waitFor({state:'detached'});
  assert.equal(await page.inputValue('#costFilter'),'free-start');
  await wait('#advancedFilterCount[data-active]');
  await click('#advancedFilters summary');
  await wait('.filter-sheet-open #filterSheetClose');
  await page.keyboard.press('Escape');
  await wait('#advancedFilters:not([open]) summary');
  await page.setViewportSize({width:1366,height:850});
  // A stale or corrupted WASM response must leave a navigable, paused cover.
  await page.emulateMedia({reducedMotion:'reduce'});
  const pattern='**/library-stage.wasm*';
  await page.route(pattern,r=>r.fulfill({contentType:'application/wasm',body:'invalid'}));
  await page.goto(origin+'/');
  await wait('.sample-stage[data-engine=fallback][data-running=false]');
  await click('.sky-next');
  await wait('[data-slide=galaxy-animation]');
  assert.equal(await page.locator('.starfield.rendered').count(),0);
  await click('.sample-launch');
  await wait('#ex-player');
  assert.equal(new URL(page.url()).searchParams.get('example'),'galaxy-animation');
  await page.unroute(pattern);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(origin+'/exhibits.html');
  assert.equal(await page.locator('iframe').count(),0);
  if (await page.locator('#ex-hover').isVisible()) {
    await click('#ex-hover');
    for (const id of ['galaxy-animation','scene-erida-reveal']) {
      const card = page.locator('.ex-card[data-id="'+id+'"]');
      await card.hover();
      await wait('.ex-card[data-id="'+id+'"].is-previewing iframe');
      const preview = page.locator('iframe.ex-peek');
      assert.equal(await preview.count(),1);
      assert.equal(await preview.getAttribute('sandbox'),'allow-scripts');
      assert(await preview.evaluate(f=>f.inert));
    }
    await page.mouse.move(1,1);
    await page.locator('.ex-peek').waitFor({state:'detached'});
    await click('#ex-hover');
  }
  await click('.ex-card[data-id="black-hole"]');
  await wait('iframe.ex-ready');
  const scene = () => page.locator('iframe.ex-ready').getAttribute('src');
  const source = await scene();
  await click('#ex-wide');
  await wait('#ex-player.is-wide');
  await click('#ex-version');
  await wait('iframe.ex-ready');
  assert.notEqual(await scene(),source);
  await click('#ex-still');
  assert.equal(await page.locator('iframe').count(),0);
  await click('#ex-close');
  await click('.ex-card[data-id="shadow-comparison"]');
  await checkShadow(page, 'iframe.ex-ready');
  await click('#ex-close');
  await page.goto(origin+'/exhibits.html?example=scene-artefakt');
  await wait('#ex-network');
  assert.equal(await page.locator('iframe').count(),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(origin+'/animations.html');
  await wait('#start-scene');
  assert.equal(await page.locator('#demo-frame').getAttribute('src'),null);
  await click('#start-scene');
  await wait('.is-ready #demo-frame');
  await click('#pause');
  assert.equal(await page.locator('#demo-frame').getAttribute('src'),null);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:360,height:814});
  await page.goto(origin+'/animations.html#active-navbar');
  await wait('[data-id="active-navbar"][aria-current="true"]');
  assert.equal(await page.locator('#demo-frame').getAttribute('src'),null);
  await click('#start-scene');
  await wait('.is-ready #demo-frame');
  const inner = page.frameLocator('#demo-frame');
  await inner.locator('nav button').first().waitFor();
  assert(await inner.locator('nav button').evaluateAll(buttons => buttons.every(button => {
    const {left,right,height} = button.getBoundingClientRect();
    return left >= 0 && right <= innerWidth && height >= 44;
  })), 'Navigation buttons must fit the frame and remain tappable');
  await inner.locator('nav button').last().click();
  await inner.locator('nav li:last-child.active').waitFor();
  assert(await fit());
  for (const [code,n] of [['35mm',75],['backlight',36],['anamorphic',23]]) {
    await page.goto(origin+'/images.html');
    await click('.shot-strip a[href*="'+code+'"]');
    await wait('#code-'+n);
    assert.equal(await page.inputValue('#code-search'),'/'+code);
    assert(await fit());
  }
}
module.exports = checkStudio;
module.exports.checkShadow = checkShadow;
module.exports.checkTouchCards = checkTouchCards;

if (require.main === module) {
  (async () => {
    const origin = new URL(process.argv[2]).origin;
    const {chromium} = require('../.artifacts/visual-qa/tools/node_modules/playwright');
    const browser = await chromium.launch({headless:true});
    try {
      const page = await browser.newPage({locale:'ru-RU',serviceWorkers:'block'});
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror',err=>errors.push(err.message));
      await page.route('**/*',r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
      await checkStudio(page,origin);
      const mobile = await browser.newPage({locale:'ru-RU',serviceWorkers:'block',hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
      mobile.setDefaultTimeout(10000);
      mobile.on('pageerror',err=>errors.push(err.message));
      await mobile.route('**/*',r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
      await checkTouchCards(mobile,origin);
      assert.deepEqual(errors,[]);
      console.log('Library studio passed');
    } finally { await browser.close(); }
  })().catch(err=>{console.error(err.message);process.exitCode=1;});
}
