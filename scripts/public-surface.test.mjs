import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('../web/'+file,import.meta.url),'utf8');
const site='https://library.eclipse-forge.ru/';

test('discovery lists only the reviewed public pages, never a private or provisional view',()=>{
  const sitemap=read('sitemap.xml');
  assert.match(sitemap,/^<\?xml .*<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/s);
  const links=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.equal(links.length,sitemap.split('<url>').length-1);
  assert.deepEqual(links,[site,site+'images.html',site+'animations.html']);
  const robots=read('robots.txt');
  assert.ok(robots.startsWith('User-agent: *'));
  assert.ok(robots.includes('Sitemap: '+site+'sitemap.xml'));
  for(const name of ['admin','editor','candidate-review'])assert.ok(robots.includes('Disallow: /'+name+'.html'));
  const titles=new Set();
  for(const link of links){
    const file=link.slice(site.length)||'index.html';
    const html=read(file);
    const title=html.match(/<title>(.+?)<\/title>/i)?.[1];
    assert.ok(title&&!titles.has(title));titles.add(title);
    if(file!=='animations.html'){
      assert.ok(html.includes('rel="canonical" href="'+link+'"'));
      assert.equal(html.split('rel="canonical"').length-1,1);
    }
  }
});
test('instructions ship as real text, not the home page',()=>{
  for(const file of ['mascots/koboyo/README.md','mascots/koboyo/upstream/README.md']){
    const text=read(file);
    assert.ok(!/<html/i.test(text));
    assert.match(text,/^# (Koboyo|page-mascot)/m);
    assert.ok(read('.gitignore').includes('!'+file));
  }
});
