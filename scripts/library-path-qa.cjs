// Local integration run. Requires the Rust preview built in the same checkout
// and Playwright supplied by the caller. Never attach to a user's profile.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {createInterface}=require('node:readline');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root=path.resolve(__dirname,'..');
const exe=process.env.LIBRARY_PREVIEW || path.join(root,'tools/library-preview/target/release',process.platform==='win32'?'library-preview.exe':'library-preview');
const folder=process.env.LIBRARY_QA_DIR;
const results={steps:[],errors:[],externalRequests:0,ok:false};
const mark=key=>{results.steps.push(key);console.log('ok',key)};
const sample={
  title:'Учебный пример',level:'Проверка',summary:'Проверка открытия и возврата.',
  modules:[{title:'Одна тема',lessons:[{heading:'Один шаг',content:'Пример без внешних ссылок.'}],
    quiz:[{question:'Что проверяем?',answer:'Возврат к одному шагу.',lesson:1}]}]
};
async function run(){
 if(folder)fs.mkdirSync(folder,{recursive:true});
 const child=spawn(exe,['--isolated'],{cwd:root,windowsHide:true,stdio:['pipe','pipe','inherit']});
 const stopped=once(child,'close');
 const lines=createInterface({input:child.stdout});
 let browser,signal,profile;
 function interrupt(){signal=true;child.stdin.end('\n');browser?.close().catch(()=>{})}
 process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
 try{
  const [first]=await Promise.race([once(lines,'line'),stopped.then(()=>{throw Error('preview exited before startup')})]);
  const {origin,hostname,port}=new URL(first);
  assert.equal(hostname,'127.0.0.1');assert(port);assert.equal(new URL(first).protocol,'http:');
  console.log('preview',child.pid,origin,root);
  if(signal)throw Error('cancelled');
  const launchOptions={headless:true,...(process.env.EDGE_PATH?{executablePath:process.env.EDGE_PATH}:{})};
  const options={locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce',acceptDownloads:true};
  if(process.argv.includes('--restart')){
    const temp=fs.realpathSync.native(require('node:os').tmpdir());
    profile=fs.mkdtempSync(path.join(temp,'library-path-qa-'));
    console.log('isolated Edge profile',profile);
  }
  async function openContext(){
    if(signal)throw Error('cancelled');
    let ctx;
    if(profile){
      ctx=await chromium.launchPersistentContext(profile,{...launchOptions,...options});
      browser=ctx;
    }else{
      browser=await chromium.launch(launchOptions);
      ctx=await browser.newContext(options);
    }
    if(signal)throw Error('cancelled');
    await ctx.route('**/*',r=>{
     if(new URL(r.request().url()).origin!==origin||!['GET','HEAD'].includes(r.request().method())){
      results.externalRequests++;return r.abort()
     }
     return r.continue();
    });
    ctx.on('page',p=>{
      p.on('pageerror',err=>results.errors.push(err.name));
      p.on('dialog',d=>d.type()==='confirm'&&d.message().startsWith('Добавить этот курс')?d.accept():d.dismiss());
      p.setDefaultTimeout(13000);
    });
    return ctx;
  }
  let ctx=await openContext();
  let p=await ctx.newPage();
  const fit=async(label)=>{
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+label);
    if(folder)await p.screenshot({path:path.join(folder,label+'.png'),animations:'disabled'});
  };
  const button=(name)=>p.getByRole('button',{name,exact:true});
  const check=async (url,ctype)=>{
    const res=await ctx.request.get(origin+url,{maxRedirects:0});
    assert.equal(res.status(),200,url);assert(res.headers()['content-type'].startsWith(ctype),url);
    return res;
  };
  const home=await check('/','text/html');
  assert.equal(home.headers()['x-frame-options'],'DENY');
  assert.equal(await home.text(),fs.readFileSync(path.join(root,'web/index.html'),'utf8'));
  await check('/sitemap.xml','application/xml');
  for(const name of ['/robots.txt','/mascots/koboyo/README.md','/mascots/koboyo/upstream/README.md'])await check(name,'text/plain');
  for(const name of ['/README.md','/guides/AGENTS.md','/templates/README.md','/downloads/other.zip'])assert.equal((await ctx.request.get(origin+name)).status(),404);
  mark('serving');
  await p.goto(origin+'/');await p.locator('#quickRoutes > *').first().waitFor();
  for(const width of [1440,768,390,320]){
    await p.setViewportSize({width,height:860});
    await p.evaluate(()=>document.fonts.ready);await fit('home-'+width);
    assert.equal(await p.locator('.sample-sections a:visible').count(),3)
  }
  await p.fill('#heroSearch','первый экран');await p.press('#heroSearch','Enter');
  const matches=p.locator('#learningMatches');
  await matches.locator('a[href^="#guide"]').press('Enter');
  await p.waitForSelector('#guideBody h1');await p.locator('#guideBody .guide-practice a').press('Enter');
  await p.waitForSelector('.practical-course textarea');await fit('practice');
  await p.press('#lessonReturn','Enter');await p.waitForSelector('#guideBody h1');await p.click('#guideBack');
  await matches.waitFor();assert.equal(await p.inputValue('#search'),'первый экран');
  mark('reader-return');
  await p.fill('#search','походка');await p.press('#search','Enter');
  const scene=matches.locator('[href="lab.html#scene"]');await scene.waitFor();
  assert(!/^0 материалов/.test(await p.innerText('#resultcount')));
  const [childPage]=await Promise.all([ctx.waitForEvent('page'),scene.press('Enter')]);
  await childPage.waitForSelector('#lab canvas');await childPage.close();
  assert.equal(await p.inputValue('#search'),'походка');
  await p.fill('#search','xnomaterial734950');await p.press('#search','Enter');
  await p.waitForSelector('#empty');await p.click('#emptyClearSearch');assert.equal(await p.inputValue('#search'),'');
  mark('empty-and-examples');
  await p.goto(origin+'/exhibits.html?example=lab-kinetic-delete');
  await p.waitForSelector('#ex-still:visible');assert.equal(await p.locator('iframe').count(),0);
  await p.press('#ex-still','Enter');
  const frame=p.frameLocator('iframe'),del=frame.locator('[data-delete]:visible'),undo=frame.locator('[data-undo]:visible:enabled');
  await del.nth(1).press('Enter');await undo.waitFor();assert.equal(await del.count(),2);
  await undo.press('Enter');assert.equal(await del.count(),3);
  assert(await del.nth(1).evaluate(n=>n.ownerDocument.activeElement===n));
  await p.click('#ex-explain');await p.waitForSelector('#ex-lesson[open]');await fit('explain');
  await p.keyboard.press('Escape');await p.waitForSelector('#ex-lesson',{state:'hidden'});
  await p.click('#ex-close');mark('reduced-motion-and-undo');
  await p.goto(origin+'/workshop.html#house');await p.waitForSelector('#board canvas');
  await p.locator('.toolbar [type=range]').press('End');
  await p.click('#journal .experiments>summary');
  await p.waitForSelector('.experiments form>button:not(:disabled)');
  await p.fill('[name=minutes]','0.5');await p.fill('[name=observed]','Готовая крыша');
  await p.click('.experiments form>button');await p.waitForSelector('.entries details');
  await p.reload();await p.click('#journal .experiments>summary');await p.waitForSelector('.entries details');
  mark('journal');
  await p.goto(origin+'/index.html#learn/courses');
  const input=p.locator('#learningView input[type=file]');
  await input.setInputFiles({name:'one.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
  await button('Добавить курс').click();await p.locator('.course-reader h2').waitFor();
  await button('Отметить как прочитанное').click();await button('Снять отметку «прочитано»').waitFor();
  await p.locator('.learning-export summary').click();
  const [dl]=await Promise.all([p.waitForEvent('download'),button('Скачать курс и прогресс').click()]);
  const copy=JSON.parse(fs.readFileSync(await dl.path()));
  assert.equal(copy.course.title,sample.title);
  await p.reload();await button('Снять отметку «прочитано»').waitFor();await fit('resumed');
  mark('course-import-export');
  if(profile){
    const reader=p.url();
    await ctx.close();
    browser=null;
    ctx=await openContext();
    p=await ctx.newPage();
    await p.setViewportSize({width:390,height:844});
    await p.goto(reader);
    await button('Снять отметку «прочитано»').waitFor();
    await fit('after-restart');
    await p.goto(origin+'/workshop.html#house');
    await p.click('#journal .experiments>summary');
    await p.waitForSelector('.entries details');
    const [journal]=await Promise.all([p.waitForEvent('download'),p.getByText('Скачать записи',{exact:true}).click()]);
    const {attempts}=JSON.parse(fs.readFileSync(await journal.path(),'utf8'));
    assert.equal(attempts.length,1);
    assert.equal(attempts[0].observed,'Готовая крыша');
    assert.equal(attempts[0].data.t,1);
    mark('browser-restart');
  }
  if(process.argv.includes('--gallery')){
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.setViewportSize({width:1366,height:840});
    await p.goto(origin+'/exhibits.html');
    const items=await p.evaluate(()=>window.ECLIPSE_EXHIBITS);
    const checked=new Set();results.gallery=[];
    for(const {id,file} of items){
      assert(!checked.has(id) && /^[a-z0-9-]+$/.test(id));checked.add(id);
      const failures=[];
      const failed=res=>{if(res.status()>=400)failures.push(res.status())};
      p.on('response',failed);
      try{
        await p.goto(origin+'/exhibits.html?example='+id,{waitUntil:'domcontentloaded'});
        if(id==='scene-artefakt'){
          await p.waitForSelector('#ex-network');
          assert.equal(await p.locator('iframe').count(),0);
          results.gallery.push({id,consent:true});continue;
        }
        await p.waitForSelector('#ex-veil[hidden]',{state:'attached'});
        const frame=p.frameLocator('.ex-frame iframe');
        await frame.locator('body').first().waitFor({state:'attached'});
        assert.equal(await p.getAttribute('iframe','src'),file);
        assert.equal(await p.getAttribute('iframe','sandbox'),'allow-scripts');
        const metrics=await frame.locator('body').evaluate(async body=>{
          await document.fonts.ready;
          const ready=()=>Array.from(body.querySelectorAll('button,a,canvas,svg,div,img,input,section,p,video,article,main,h1,[role]')).some(n=>{
            const r=n.getBoundingClientRect();return r.width>0&&r.height>0
          });
          for(let t=0;t<40&&!ready();t++)await new Promise(r=>setTimeout(r,100));
          await new Promise(r=>setTimeout(r,350));
          const missing=Array.from(body.querySelectorAll('img')).filter(x=>x.complete&&x.getAttribute('src')&&!x.naturalWidth);
          return {rendered:ready(),missing:missing.length,running:document.getAnimations().filter(a=>a.playState==='running').length};
        });
        assert(metrics.rendered && metrics.missing===0,id+' missing content');
        assert.deepEqual(failures,[],id);
        await p.click('#ex-still');
        assert.equal(await p.locator('iframe').count(),0);
        await p.locator('.ex-still-image').evaluate(img=>img.decode());
        results.gallery.push({id,...metrics});
      }catch(e){throw Error(id+' '+e.message)}finally{p.off('response',failed)}
      if(checked.size%25===0)console.log('gallery',checked.size);
    }
    assert.equal(checked.size,147);assert.equal(results.gallery.length,items.length);
    mark('gallery');
  }
  assert.deepEqual(results.errors,[]);assert.equal(results.externalRequests,0);assert(!signal);
  results.ok=true;
 } finally {
  try{await browser?.close()}finally{
    lines.close();if(!child.stdin.writableEnded)child.stdin.end('\n');
    const [exit]=await stopped;
    console.log('preview stopped',child.pid,exit);
    assert.equal(exit,0);
    if(profile){
      const temp=fs.realpathSync.native(require('node:os').tmpdir());
      assert.equal(path.dirname(profile),temp);
      assert.match(path.basename(profile),/^library-path-qa-[a-zA-Z0-9_-]{6}$/);
      assert(!fs.lstatSync(profile).isSymbolicLink());
      assert.equal(fs.realpathSync.native(profile),profile);
      fs.rmSync(profile,{recursive:true,maxRetries:5,retryDelay:200});
    }
    if(folder)fs.writeFileSync(path.join(folder,'result.json'),JSON.stringify(results,null,2));
    process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt);
  }
 }
}
run().catch(e=>{console.error(e.message.slice(0,600),e.stack?.split('\n').find(l=>l.includes(__filename)));process.exitCode=1});
