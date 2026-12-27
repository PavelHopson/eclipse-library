import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const R = require('../web/learning-runtime.js');
const routes = require('../web/learning-content.js').courses.filter(c=>c.practice);
const [course] = routes;
const lesson = course.lessons[2];

test('six exercises have a real scene, inputs, a change and checks', () => {
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../web/exhibit-list.js',import.meta.url),'utf8'),{window});
  assert.equal(routes.length,2);
  assert.equal(new Set(routes.flatMap(c=>c.lessons.map(l=>l.id))).size,6);
  for(const c of routes) for(const l of c.lessons) {
    for(const k of ['body','task','example','change','hint','debrief','transfer']) assert.ok(l[k].length>25,k);
    assert.ok(window.ECLIPSE_EXHIBITS.some(x=>x.id===l.exampleId));
    assert.deepEqual(l.fields.map(f=>f.id),['before','after','check']);
    assert.ok(l.criteria.length>=3);
  }
});
function enter(s,n) {
  for (const f of lesson.fields) s=R.editAnswer(course,s,lesson.id,f.id,'Условие и результат '+n);
  return R.addAttempt(course,s,lesson.id);
}
test('retries preserve all previous observations, including fifth, and resume position',()=>{
  let s=R.emptyProgress(course);
  s.current=lesson.id;
  assert.throws(()=>R.addAttempt(course,s,lesson.id));
  for(let n=1;n<=12;n++)s=enter(s,n);
  assert.deepEqual(R.addAttempt(course,s,lesson.id),s);
  assert.throws(()=>enter(s,13),/12 попыток/);
  const x=R.importProgress(course,R.exportProgress(course,s));
  assert.deepEqual(x,s);
  assert.equal(x.lessons[lesson.id].attempts[4].before,'Условие и результат 5');
  assert.match(R.practicumReport(course,s),/Попытка 6/);
  assert.throws(()=>R.importProgress(course,JSON.stringify({...s,current:'other'})));
  s.lessons[lesson.id].attempts[4].check='';
  assert.throws(()=>R.importProgress(course,JSON.stringify(s)));
});
test('two tabs or failed storage do not overwrite a newer copy',()=>{
  let raw=null;
  const store={getItem:()=>raw,setItem:(_,s)=>{raw=s}};
  const a=R.loadProgress(course,store),b=R.loadProgress(course,store);
  assert.ok(R.saveProgress(course,enter(a.state,1),store,a.baseline).ok);
  const first=raw;
  assert.equal(R.saveProgress(course,enter(b.state,2),store,b.baseline).ok,false);
  assert.equal(raw,first);
  store.setItem=()=>{throw Error('quota')};
  assert.equal(R.saveProgress(course,enter(b.state,2),store,first).ok,false);
  assert.equal(raw,first);
});
