import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {readFileSync} from 'node:fs';
const R = createRequire(import.meta.url)('../web/learning-course-runtime.js');
const old = JSON.parse(readFileSync(new URL('../web/learning-examples/course.json',import.meta.url),'utf8'));
const course = () => ({title:'Рабочая тетрадь',level:'Начальный',summary:'Задача на проверку',modules:[
  {title:'Введение',lessons:[{heading:'Один',content:'Первый шаг'},{heading:'Два',content:'Второй шаг'}],
   quiz:[{question:'Открыть?',answer:'Проверить',lesson:2,page:7},{question:'Когда?',answer:'До работы'}]}
]});
test('old courses and bundles retain identity and minimal progress',async()=>{
  const base=await R.parseCourse(old), next=await R.importBundle(R.exportBundle(base,R.initialProgress(base)));
  assert.equal(base.id,next.id);
  assert.deepEqual(next.progress,{current:'0:0',completed:[]});
});
test('ratings are distinct from reading, portable, reversible and tied to the source',async()=>{
  const entry=await R.parseCourse(course());
  let state=R.assess(entry,R.initialProgress(entry),'0:0','review');
  assert.deepEqual(state.review,['0:0']);
  state=R.assess(entry,state,'0:0','mastered');
  state=R.assess(entry,state,'0:1','review');
  state=R.setCurrent(entry,state,'0:1');
  const copy=await R.importBundle(R.exportBundle(entry,state));
  assert.deepEqual(copy.progress,{current:'0:1',completed:[],review:['0:1'],mastered:['0:0']});
  assert.deepEqual(R.assess(copy,copy.progress,'0:1','clear').review,[]);
  assert.deepEqual(R.completeLesson(copy,copy.progress,'0:0').review,['0:1']);
  assert.match(R.courseToMarkdown(copy),/Урок 2 · Два · стр. 7/);
});
test('conflicting or forged review marks, arbitrary links and unavailable source positions fail closed',async()=>{
  const e=await R.parseCourse(course()),p=R.initialProgress(e);
  for(const bad of [{review:['0:8']},{mastered:['0:1','0:1']},{review:['0:1'],mastered:['0:1']},{mastered:[{}]}]){
    await assert.rejects(R.importBundle({schemaVersion:1,id:e.id,course:e.course,progress:{...p,...bad}}));
  }
  for(const bad of [{lesson:0},{lesson:3},{lesson:NaN},{page:0},{page:1.5},{url:'https://example.org'}]){
    const item=course();Object.assign(item.modules[0].quiz[0],bad);
    await assert.rejects(R.parseCourse(item));
  }
  assert.throws(()=>R.assess(e,p,'0:0','publish'));
});
