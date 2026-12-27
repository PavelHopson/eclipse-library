(() => {
  'use strict';
  const $=s=>document.querySelector(s), root=$('#lab'), log=$('#journal');
  function e(tag,text,cls){
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function box(cls,...children){const d=e('div',null,cls);d.append(...children);return d}
  const p=(s,cls)=>e('p',s,cls);
  const a=(href,text)=>{const link=e('a',text);link.href=href;return link};
  const item=(id,text)=>a('index.html#item/'+id,text);
  const button=(name,fn,cls)=>{const n=e('button',name,cls);n.type='button';n.onclick=fn;return n};
  const help=text=>p(text,'help');
  const status=()=>{const n=e('p','','hot');n.setAttribute('role','status');return n};
  const notes=(title,...nodes)=>{const d=e('details');d.append(e('summary',title),...nodes);return d};
  function field(text,name,type='text',value=''){
    const label=e('label',text,type==='checkbox'?'check':'');
    const n=e(type==='memo'?'textarea':type==='select'?'select':'input');n.name=name;
    if(n.localName==='input')n.type=type;
    if(type==='memo'){n.maxLength=660;n.rows=2}
    if(type==='text')n.maxLength=175;
    if(type==='select')value.forEach((v,i)=>n.add(new Option(v,String(i))));else n.value=value;
    if(type==='checkbox')label.prepend(n);else label.append(n);
    return {label,n};
  }
  function data(fields) {
    return Object.fromEntries(fields.map(({n})=>[n.name,n.type==='checkbox'?n.checked:n.value]));
  }
  function fill(fields,values){
    for(const {n}of fields){
      const v=values[n.name];if(v==null)continue;
      if(n.type==='checkbox')n.checked=v===true;
      else n.value=String(v).slice(0,660);
    }
  }
  function download(name,values) {
    const link=a(URL.createObjectURL(new Blob([JSON.stringify(values,null,2)],{type:'application/json'})),'');
    link.download=name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  const route={
    scan:['Что не так со счётом?',scan],
    blind:['Сравните два кадра',blind],
    scene:['Найдите момент опоры',scene],
    model:['Хватит ли памяти?',model],
    review:['Проверьте правку',review]
  };
  let close=()=>{};
  function render(){
    close();close=()=>{};
    const key=location.hash.slice(1);
    const id=Object.hasOwn(route,key)?key:'scan';
    const [title,fn]=route[id];
    document.title=title+' · Практикум';
    root.replaceChildren(e('h2',title));log.replaceChildren();
    const nav=Array.from(document.querySelectorAll('.shelf a'));
    for(const n of nav){
      if(n.hash==='#'+id)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
    }
    const next=nav[(nav.findIndex(n=>n.hash==='#'+id)+1)%nav.length];
    $('#nextLab').href=next.hash;$('#nextLab').textContent=next.textContent+' →';
    if(key!==id&&key)root.prepend(help('Задание не найдено. Открыли первый пример.'));
    let actions;
    try{actions=fn()}catch{
      root.append(p('Не удалось запустить упражнение. Обновите страницу или выберите другое задание.'),button('Повторить',render));return;
    }
    close=actions.dispose||(()=>{});
    if(window.LibraryJournal)close=window.LibraryJournal([id,title],log,close,actions);
    else log.append(p('Записи не загрузились.'),button('Обновить',()=>location.reload()));
  }
  window.addEventListener('hashchange',()=>{render();$('#work').focus({preventScroll:true});scrollTo(0,0)});
  window.addEventListener('pagehide',event=>{if(!event.persisted)close()});
  function scan(){
    const base='assets/ceramics/';
    const sheet=box('sheet'), svg='http://www.w3.org/2000/svg';
    const image=e('img');image.width=1200;image.height=1624;
    const marks=document.createElementNS(svg,'svg');
    marks.setAttribute('viewBox','0 0 1200 1624');marks.setAttribute('aria-hidden','true');
    sheet.append(image,marks);
    const view=box('scan-tools'), text=p('Читаем координаты…','readout'), answer=status();
    const controls=box('tools'), found=status();
    const q=field('Поиск по распознанному тексту','needle','search');
    q.n.placeholder='Например, пиала';
    const issue=field('Проверенный итог, ₽','total','number');
    issue.n.min=0;issue.n.max=9999;issue.n.step=1;
    const next=button('Найти',search);
    const src=a(base+'firing.pdf','Скачать исходный PDF');src.download='firing.pdf';
    const open=button('Показать спорные места',()=>{show(2,'alert');found.textContent='';if(innerWidth<890)see()});
    const left=box('',view,sheet);
    const right=box('',e('h3','Заказ мастерской'),p('Вторая страница PDF состоит из картинки. В строке «Пиала» Windows прочитала 3 как букву з, а 240 как «24 О». Сверьте количество и цену с изображением.'),
      open,box('tools',q.label,next),found,text,controls,answer,notes('Как получен текст',p('27.12.2026 · Встроенное распознавание Windows, русский язык. Для всех страниц сохранены координаты слов. Таблица собрана по высоте строк, затем слева направо. Подсветка взята из распознанных координат.'),
      p('Первый лист содержит инструкцию, второй требует сверки. Третий оставлен для просмотра, реклама исключена из учебного поиска.'),src));
    controls.append(issue.label,button('Проверить итог',check,'primary'));
    root.append(p('Отделите ошибку распознавания от ошибки в самом документе. Все суммы вымышлены.','brief'),box('split',left,right));
    const docs=['Порядок расчёта','Страница со счётом','Рекламный лист'];
    let pages, pos=2, marker='alert', matches=[], last='', turn=0, controller;
    const see=()=>sheet.scrollIntoView({block:'nearest'});
    function draw(bound,cls){
      const r=document.createElementNS(svg,'rect');
      const [x,y,w,h]=bound;
      for(const [k,v]of Object.entries({x,y,width:w,height:h,rx:5,'class':cls}))r.setAttribute(k,v);
      marks.append(r);
    }
    function rows(words){
      const lines=[];
      for(const w of words.slice().sort((a,b)=>a.top-b.top)){
        const line=lines.at(-1);
        if(!line||w.top-line[0].top>21)lines.push([w]);
        else line.push(w);
      }
      return lines.map(line=>line.sort((a,b)=>a.left-b.left));
    }
    function show(n,mark=''){
      if(!pages)return;
      pos=n;marker=mark;
      const section=pages[n-1];
      image.hidden=false;
      image.alt=docs[n-1]+'. Распознанный текст рядом.';
      image.src=base+'sheet-'+n+'.png';
      for(const [i,b]of Array.from(view.children).entries())b.setAttribute('aria-pressed',i===n-1);
      const lines=rows(section.words);
      text.textContent=(n===3?'Реклама. Исключена из поиска.':'Распознано на листе '+n)+
        '\n'+lines.map(line=>line.map(w=>w.text).join(' ')).join('\n');
      marks.replaceChildren();
      for(const [idx,w]of section.words.entries()){
        const alert=n===2&&mark==='alert'&&((w.top>620&&w.top<710&&w.left>440&&w.left<846)||(w.top>900&&w.top<990&&w.left>860));
        if(alert||idx===mark)draw([w.left-8,w.top-6,w.width+16,w.height+12],'mark');
      }
      if(n===2&&mark==='alert')draw([100,619,990,107],'context');
      if(!mark&&mark!==0)found.textContent='';
    }
    function search(){
      const term=q.n.value.toLowerCase().trim();
      if(term!==last){
        matches=[];
        for(const section of pages.slice(0,2))for(const [idx,w] of section.words.entries()){
          if(w.text.toLowerCase().includes(term))matches.push([section.page,idx]);
        }
        last=term;turn=0;
      }
      if(!term||!matches.length){
        show(pos);found.textContent=term?'Совпадений в уроке нет. Попробуйте часть слова.':'Введите слово или число.';return;
      }
      const [page,idx]=matches[turn];
      show(page,idx);found.textContent='Лист '+page+' · '+(turn+1)+' из '+matches.length+' · '+pages[page-1].words[idx].text;
      turn=(turn+1)%matches.length;
      next.textContent=matches.length>1?'Дальше':'Найти';
      if(innerWidth<890)see();
    }
    function check(){
      const n=issue.n.valueAsNumber;
      answer.textContent= !Number.isInteger(n)?'Введите сумму в целых рублях.':
        n===window.LibraryExercises.invoice.computed?'Верно. 3 × 240 + 2 × 180 = 1 080 ₽. В самом документе итог завышен на 100 ₽.':
        n===window.LibraryExercises.invoice.given?'Это сумма из документа. Сложите 720 и 360 и сравните с ней.':'Умножьте количество на цену в каждой строке. Затем сложите результаты.';
    }
    docs.forEach((s,i)=>view.append(button('0'+(i+1)+' · '+['Урок','Таблица','Реклама'][i],()=>show(i+1))));
    q.n.onkeydown=ev=>{if(ev.key==='Enter'&&!next.disabled)search()};
    q.n.oninput=()=>{next.textContent='Найти';found.textContent=''};
    issue.n.oninput=()=>answer.textContent='';
    image.onerror=()=>{
      image.hidden=true;
      marks.replaceChildren();
      found.textContent='Снимок недоступен. Выберите страницу ещё раз или скачайте PDF.';
    };
    function toggle(value){for(const b of [next,open,...view.children])b.disabled=value}
    async function fetchPages(){
      controller=new AbortController();let disposed=false;
      const own=controller;
      toggle(true);text.textContent='Загружаем страницы…';
      const timer=setTimeout(()=>own.abort(),9000);
      try{
        const res=await fetch(base+'words.json',{signal:own.signal});
        if(!res.ok)throw Error();
        const result=await res.json();
        if(result.length!==3||result.some((p,i)=>p.page!==i+1||!p.words.length||p.width!==1200||p.height!==1624))throw Error();
        if(controller!==own)return;
        pages=result;toggle(false);show(2,'alert');
      }catch{
        disposed=controller!==own;
        if(!disposed){text.textContent='Не удалось загрузить распознанные строки. ';text.append(button('Повторить загрузку',fetchPages))}
      }finally{clearTimeout(timer)}
    }
    fetchPages();
    return {
      dispose(){controller?.abort();controller=null},
      capture:()=>({summary:'Лист '+pos+' · '+(issue.n.value||'без ответа')+' · '+(answer.textContent||'без проверки'),data:{pos,marker,total:issue.n.value}}),
      restore(s){if(!pages||![1,2,3].includes(s.pos))throw Error();show(s.pos,s.marker);issue.n.value=s.total;answer.textContent=''}
    };
  }
  function blind(){
    const sample=field('Материал','subject','select',['Тёплый фарфор','Графит']);
    const outputs=box('pair visual-pair'), reveal=status(), reason=field('Какой недочёт вы заметили?','defect','memo');
    const marks=field('Признак','criterion','select',['Контур и количество деталей','Свет и тень','Цвет и фактура','Графика на предмете']);
    const verdict=field('Выбор','choice','select',['Сравнить ещё раз','Кадр А','Кадр Б','Одинаково','Оба не подходят']);
    const fields=[sample,marks,verdict,reason];
    let order=crypto.getRandomValues(new Uint8Array(1))[0]%2, revealed=false;
    const A=['А','Б'];
    const names=['Одинарная ручка','Дублированная ручка'];
    const figures=A.map(letter=>{
      const fig=e('figure'),canvas=e('canvas');
      canvas.width=1024;canvas.height=860;
      canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Предметный кадр '+letter);
      const caption=e('figcaption','Кадр '+letter,'choice');
      fig.append(canvas,caption);outputs.append(fig);
      return {canvas,caption};
    });
    function paint(canvas,variant,dark){
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)throw Error();
      const colors=(x,y,x2,y2,shades)=>{
        const grad=ctx.createLinearGradient(x,y,x2,y2);shades.forEach((v,i)=>grad.addColorStop(i/(shades.length-1),v));return grad;
      };
      const path=(s,fill,width=0)=>{
        const shape=new Path2D(s);
        if(width){ctx.lineWidth=width;ctx.strokeStyle=fill;ctx.stroke(shape)}else{ctx.fillStyle=fill;ctx.fill(shape)}
      };
      const oval=(x,y,w,h,fill)=>{ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()};
      const light=dark?['#252925','#484a45','#252422','#161610']:['#d7c6ac','#fff4d9','#e9d8bd','#ac917a'];
      ctx.fillStyle=colors(170,0,825,850,['#c1c9b8','#7d9a8d','#496057']);ctx.fillRect(0,0,1024,860);
      ctx.fillStyle=colors(0,510,800,805,['#f5e1be','#d5bf98','#b39e80']);ctx.fillRect(0,507,1024,353);
      ctx.save();ctx.filter='blur(19px)';
      path('M-80 120 L150 -80 L250 -70 L-60 270 M390 -60 L465 -50 L-20 502 L-70 440 M950 -70 L1210 -70 L65 940 L-40 940 L-50 840 Z','#26332545');
      oval(666,658,355,52,'#261e1888');ctx.restore();
      oval(490,661,232,42,'#26181260');
      const handle='M620 335 C865 244 895 530 639 565';
      const loop=()=>{path(handle,'#32291e50',76);path(handle,colors(700,300,800,527,light),66);path('M673 333 Q800 300 802 403','#ffffff59',7)};
      loop();if(variant){ctx.save();ctx.translate(936,0);ctx.scale(-1,1);loop();ctx.restore()}
      const form='M245 257 C248 405 255 552 287 617 C333 697 613 697 653 616 C679 540 687 364 690 257 Z';
      path(form,colors(235,512,680,494,light));oval(467,257,223,56,dark?'#63625a':'#fff2d6');
      oval(467,258,209,46,colors(430,206,439,304,dark?['#141612','#393933']:['#978473','#e3c9ac']));
      ctx.save();ctx.clip(new Path2D(form));
      path('M258 586 Q461 671 678 580',dark?'#8f856e':'#c3a887',14);
      ctx.translate(445,450);
      ctx.fillStyle=dark?'#dfb97d':'#3e5a56';
      for(let i=0;i<20;i++){ctx.rotate(Math.PI/10);ctx.fillRect(0,30,4,i%2?34:22)}
      oval(0,0,15,15,dark?'#dfb97d':'#3e5a56');
      ctx.restore();
      let seed=812;
      for(let i=0;i<14000;i++){
        seed=seed*16807%2147483647;
        ctx.fillStyle=i%2?'#ffffff10':'#39240810';ctx.fillRect(seed%1024,Math.floor(seed/1024)%860,1.8,1.8);
      }
    }
    function renderImages(){
      figures.forEach(({canvas,caption},i)=>{
        paint(canvas,i^order,sample.n.value==='1');
        caption.textContent='Кадр '+A[i]+(revealed?' · '+names[i^order]:'');
        canvas.setAttribute('aria-label',caption.textContent);
      });
      reveal.textContent=revealed?'Кадр '+A[order]+' сохраняет одну ручку. У второй чашки ручка появилась с обеих сторон. Эти различия заданы в рисунке.':'';
    }
    const compare=button('Показать условия',()=>{
      if(verdict.n.value==='0'||!reason.n.value.trim()){reveal.textContent='Выберите результат и запишите одно наблюдение.';return}
      revealed=true;renderImages();
    },'primary');
    function reset(){
      order^=1;
      revealed=false;reason.n.value='';verdict.n.value='0';renderImages();
    }
    sample.n.onchange=reset;
    const blindAgain=button('Поменять местами',reset);
    root.append(p('В задании нужна чашка с одной ручкой, знаком солнца и тенью справа. Сначала выберите кадр. Затем откройте условия.','brief'),
      outputs,box('tools',sample.label,blindAgain),
      box('pair',box('stacked',marks.label,verdict.label),reason.label),
      box('tools',compare),reveal,
      notes('Источник и ограничения',p('Оба рисунка построены в браузере из одной авторской формы. Одна переменная меняет ручку. Имена режимов скрыты до выбора. Для проверки модели нужен отдельный опыт на одном входе, без подмены света или задания. Эти рисунки ничего не говорят о качестве модели.'),
      box('tools',a('images.html','Справочник ракурсов'),item('qwen-image-2-1-research-only','Условия Qwen Image'))));
    renderImages();
    return {
      capture(){
        if(!revealed||verdict.n.value==='0'||!reason.n.value.trim())throw Error('Сначала завершите сравнение двух кадров.');
        const modes=A.map((letter,i)=>letter+' · '+names[i^order]);
        return {summary:[sample.n.selectedOptions[0].text,...modes,marks.n.selectedOptions[0].text,verdict.n.selectedOptions[0].text,reason.n.value].join('\n'),
          data:{...data(fields),order,modes,source:'lab.html#blind',guide:'images.html'}};
      },
      restore(s){if(![0,1].includes(s.order))throw Error();fill(fields,s);order=s.order;revealed=true;renderImages()}
    };
  }
  function scene(){
    const visual=e('canvas');
    visual.width=1440;visual.height=864;
    visual.setAttribute('role','img');visual.setAttribute('aria-label','Схема шага сбоку. Зелёная линия отмечает опору стопы относительно движущейся земли.');
    const ctx=visual.getContext('2d',{alpha:false});
    if(!ctx||!window.LibraryStep)throw Error();
    const range=field('Кадр из 48','frame','range','0');
    range.n.min='0';range.n.max='47';range.n.step='1';range.n.value=0;
    const note=p('','hot'), motion=matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,handle=0,playing=false,slow=false;
    const out=status();
    function draw(n){
      frame=(n+48)%48;
      const legs=window.LibraryStep.draw(ctx,frame/48);
      const touch=legs.every(l=>l.contact)?'двойная опора':legs[0].contact?'дальняя стопа':'ближняя стопа';
      range.n.value=frame;
      note.textContent='Кадр '+(frame+1)+' · '+(frame/24).toFixed(2).replace('.',',')+' с · '+touch;
      range.n.setAttribute('aria-valuetext',note.textContent);
    }
    function pause(){playing=false;cancelAnimationFrame(handle);play.textContent='Запустить'}
    function seek(to){pause();draw(to)}
    const play=button('Запустить',()=>{
      if(playing){pause();return}
      playing=true;play.textContent='Пауза';
      let before=performance.now(),pending=0;
      function tick(now){
        if(!playing)return;
        pending+=Math.max(0,Math.min(100,now-before))*(slow?12:24)/1000;before=now;
        if(pending>=1){draw(frame+Math.floor(pending));pending%=1}
        handle=requestAnimationFrame(tick);
      }
      handle=requestAnimationFrame(tick);
    },'primary');
    const speed=button('× 0,5',()=>{slow=!slow;speed.setAttribute('aria-pressed',slow)});
    speed.setAttribute('aria-pressed','false');
    const freeze=()=>{pause();speed.hidden=play.hidden=motion.matches};
    const hide=()=>{if(document.hidden)pause()};
    const escape=ev=>{if(ev.key==='Escape')pause()};
    motion.addEventListener('change',freeze);document.addEventListener('visibilitychange',hide);window.addEventListener('keydown',escape);
    range.n.oninput=()=>seek(range.n.valueAsNumber);
    const fields=[
      field('Что зритель заметит?','intent','memo','Показать перенос веса при спокойном шаге.'),
      field('Опорные кадры','keyframes','text','1, 13, 25, 37, 48'),
      field('Стык','join','memo','Сравнить кадры 48 и 1. Пол движется равномерно, опора не проскальзывает.'),
      field('Звук, шрифты и исходники','rights','memo','Без звука. Системный шрифт, авторская схема. Для других исходников права проверяются отдельно.'),
      field('Проверил стопы относительно насечек','feet','checkbox'),
      field('Сверил первый и последний кадры','ends','checkbox'),
      field('Подтвердил права для своей задачи','cleared','checkbox')
    ];
    function plan(){
      const sheet=data(fields);
      if(!['intent','keyframes','join','rights'].every(k=>sheet[k].trim()))throw Error('Для листа сцены заполните все текстовые поля.');
      const ticks=sheet.keyframes.split(',').map(s=>Number(s.trim()));
      if(ticks.length<2||ticks.some((x,i)=>!Number.isInteger(x)||x<1||x>48||i&&ticks[i-1]>=x))throw Error('Укажите по порядку номера кадров от 1 до 48 через запятую.');
      return {...sheet,frame,frames:48,fps:24,slow,checkpoints:ticks.map(k=>({frame:k,contacts:window.LibraryStep.geometry((k-1)/48).legs.map(leg=>leg.contact)}))};
    }
    const save=button('Скачать лист сцены',()=>{
      try{
        const sheet=plan();
        download('scene',{format:'library.scene.v1',source:'lab.html#scene',...sheet});
        out.textContent='Лист передан браузеру.'+(sheet.feet&&sheet.ends&&sheet.cleared?'':' В нём остались пункты для проверки.');
      }catch(err){out.textContent=err.message}
    });
    const left=box('',visual,box('tools',play,speed,button('−1 кадр',()=>seek(frame-1)),button('+1 кадр',()=>seek(frame+1))),
      range.label,note,box('tools',...[1,13,25,37,48].map(n=>button('Кадр '+n,()=>seek(n-1)))),
      notes('Как проверить стык',p('Камера следует за фигурой. Смотрите на зелёную линию относительно делений пола. В момент опоры они движутся вместе. С кадра 48 перейдите на один кадр вперёд. Поза продолжится, шкала начнётся заново.'),
        p('Для продления сцены сохраните направление шага, фазу переноса и освещение. Сведите новый отрезок с исходным по положению сустава. Проверьте два кадра по обе стороны от стыка.')),
      notes('Что понадобится для рендера',p('План → исходники с подтверждёнными правами → движение → кадры → монтаж → проверка видео и звука. В Blender сначала сверяют частоту кадров и точки контакта. Перед внешним управлением нужно ограничить доступ к файлам.'),
        p('Для варианта с LTX отдельно проверяют совместимость весов с узлами, декодер, память, версию движка и стоимость внешнего запуска. В этом упражнении сторонние узлы и архивы не запускаются.'),
        box('tools',item('blender-mcp-ahujasid','Blender MCP'),item('comfyui-local-workflows','ComfyUI'),item('comfyui-ltxvideo-nodes','LTXVideo'))));
    root.append(p('Два шага за две секунды. Передвигайтесь по одному кадру, сравните опору возле стыка и составьте свой лист сцены.','brief'),
      box('split',left,box('stacked',e('h3','Лист сцены'),...fields.map(f=>f.label),save,out)));
    freeze();draw(0);
    return {
      dispose(){pause();motion.removeEventListener('change',freeze);document.removeEventListener('visibilitychange',hide);window.removeEventListener('keydown',escape)},
      capture(){pause();const sheet=plan();return {summary:note.textContent+' · '+sheet.intent+'\n'+sheet.join,data:sheet}},
      restore(s){if(!Number.isInteger(s.frame)||s.frame<0||s.frame>47)throw Error();fill(fields,s);slow=s.slow===true;speed.setAttribute('aria-pressed',slow);seek(s.frame)}
    };
  }
  function model(){
    const guides=window.LibraryExercises;
    const goal=field('Задача','task','select',['Короткий текст','Изображение и вопрос','Ответ в чате']);
    const ram=field('Доступно для весов','ram','select',guides.ram.map(v=>v+' ГиБ'));
    ram.n.value='2';
    const bits=field('Условная точность','precision','select',guides.profiles.map(v=>v.bits+' бит'));
    const kind=field('Устройство','kind','select',['Отдельная видеокарта','Общая память Mac','Только процессор']);
    const result=status(), meter=e('meter'), report=box('measure',result,meter), table=e('table','','model-table');
    const head=e('thead'),row=e('tr'),body=e('tbody');
    const labels=['Класс','Только веса','Условие','Что проверить'];
    for(const l of labels){const cell=e('th',l);cell.scope='col';row.append(cell)}
    head.append(row);table.append(head,body);
    const modelAnswer=field('Что получилось локально?','model','select',['Не проверял','Модель не запустилась','Текст нечитаемый','Ответ понятный']);
    const tool=field('Что получил агент?','agent','select',['Не проверял','Нет ответа','Получил ожидаемый текст']);
    const delivery=field('Доставка','receipt','select',['Не проверял','Только подтверждение отправки','Есть ответ в нужном чате']);
    const fields=[kind,ram,bits,goal,modelAnswer,tool,delivery];
    const reason=status();
    const update=()=>{
      const available=guides.ram[+ram.n.value], profile=guides.profiles[+bits.n.value];
      const task=+goal.n.value;
      const focus=task===1?1:0;
      const current=profile.cards[focus].scenarios[+ram.n.value];
      const format=gib=>gib.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ГиБ';
      const device=['При расчёте оставьте запас на дисплей и приложения.','Из общей памяти сначала вычтите расход системы и приложений.','Оцените свободную ОЗУ. Отдельно измеряйте время ответа.'][+kind.n.value];
      result.textContent=profile.cards[focus].title+' · '+format(current.gib)+' из '+available+' ГиБ. '+(current.above?'Одни веса превышают бюджет. ':'Нужно проверить расход во время работы. ')+device;
      meter.max=Math.max(available,current.gib);
      meter.high=available;meter.optimum=0;meter.value=current.gib;
      meter.setAttribute('aria-label','Оценка весов '+format(current.gib)+' при бюджете '+available+' ГиБ');
      body.replaceChildren();
      function tr(values){
        const r=e('tr');
        for(const [i,v]of values.entries()){
          const t=e(i?'td':'th');
          if(i)t.append(e('small',labels[i]+' · '));else t.scope='row';
          t.append(v);r.append(t);
        }body.append(r);
      }
      profile.cards.forEach((card,i)=>{
        const answer=card.scenarios[+ram.n.value];
        tr([i===2?item('qwen4-35b-a3b',card.title):card.title+' · '+card.params+'B',
          format(answer.gib),answer.above?'Сверх бюджета':'Проверить накладные расходы',
          ['Начните с одного короткого вопроса. Измерьте время и расход памяти.',
           'Проверьте поддержку изображений, визуальный модуль и разрешение. Режим 27B условный.',
           'Уточните размер файла, формат и поддержку средой. 35B взято для округлённой оценки.'][i]]);
      });
      tr(['Strata · эксперимент','Нет замера','Совместимость неизвестна','До испытания нужны версия сборки, схема размещения слоёв и пиковый расход памяти.']);
      tool.n.disabled=modelAnswer.n.value!=='3';
      if(tool.n.disabled)tool.n.value='0';
      delivery.n.disabled=tool.n.value!=='2';
      if(delivery.n.disabled)delivery.n.value='0';
      reason.textContent=[
        'Сначала проверьте короткий вопрос в локальной среде. Пример запроса «Сколько минут в двух часах?»',
        'Сверьте формат файла, поддержку этой версии и свободную память. До ответа модели канал проверять рано.',
        'Проверьте шаблон диалога, кодировку и ответ без посредника. Если ошибка повторяется, зафиксируйте версию и остановите проверку.',
        ['Ответ модели есть. Для работы через агента отдельно сверьте его результат.','Сверьте адрес локальной среды и имя модели в профиле агента.','Модель и агент ответили. '+['Доставка ещё не проверена.','Отправка подтверждена. Проверьте появление ответа в нужной теме.','Доставка отмечена по вашему наблюдению.'][+delivery.n.value]][+tool.n.value]
      ][+modelAnswer.n.value];
    };
    fields.forEach(x=>x.n.onchange=update);
    root.append(p('Сначала посмотрите, сколько памяти свободно на устройстве. Введите бюджет после вычета занятой памяти. Модели не загружаются.','brief'),
      box('tools',...fields.slice(0,4).map(x=>x.label)),report,table,
      p('Расчёт на 27.12.2026. Миллиарды параметров × 10⁹ × биты ÷ 8 ÷ 2³⁰. Это ориентир для весов. Файл, контекст, служебные буферы и формат квантования меняют фактический расход. Скорость, совместимость и стоимость неизвестны.','help'),
      e('h3','Проверка по этапам','rowline'),help('Укажите свои наблюдения. Страница ничего не отправляет в чат.'),
      box('tools',...fields.slice(4).map(x=>x.label)),reason,
      box('tools',item('ollama-local-runtime','Ollama'),item('hermes-agent','Hermes Agent'),a('https://docs.ollama.com/context-length','Память и контекст в Ollama'),a('https://huggingface.co/Qwen/Qwen4-35B-A3B','Карточка Qwen4')));
    update();
    return {capture:()=>({data:data(fields),summary:fields.map(x=>x.n.selectedOptions[0].textContent).join(' · ')+'\n'+result.textContent+'\n'+reason.textContent}),
      restore(values){fill(fields,values);update()}};
  }
  function review(){
    const cases=window.LibraryExercises.cases;
    const task=field('Задание','case','select',cases.map(c=>c.title));
    const a=field('Затраты до правки','before'),b=field('После правки','after');
    const who=field('Независимая сверка','reviewer','select',['Ещё не проверяли','Только автоматическая проверка','Проверил другой человек']);
    const why=field('Что нужно изменить и когда остановиться?','fix','memo');
    a.n.placeholder=b.n.placeholder='Время или сумма с валютой';
    const fields=[task,a,b,who,why], instructions=p('','brief'), pair=box('pair'), result=status(), runs=box('stacked');
    const steps={add:'Добавить A',second:'Добавить B',delete:'Убрать A',undo:'Вернуть A',filter:'Только A',clear:'Сбросить фильтр'};
    let report=[];
    function panel(item,correct){
      const group=box('case',e('h3',correct?'После правки':'Исходный вариант'));
      const stage=box('tools'), state=e('output');
      let rows=[],hidden=false,pos=-1;
      const paint=()=>{
        const visible=rows.filter(id=>!hidden||id==='A');
        state.textContent=visible.length?visible.join(' · '):'Список пуст';
        return visible;
      };
      function apply(k){
        switch(k){
          case 'add': if(!correct||!rows.includes('A'))rows.push('A');break;
          case 'second':if(!rows.includes('B'))rows.push('B');break;
          case 'delete':pos=rows.indexOf('A');if(pos>=0)rows.splice(pos,1);break;
          case 'undo':if(pos>=0&&!rows.includes('A'))rows.splice(correct?pos:rows.length,0,'A');pos=-1;break;
          case 'filter':if(correct)hidden=true;else rows=rows.filter(x=>x==='A');break;
          case 'clear':hidden=false;break;
        }
        return paint();
      }
      for(const key of new Set(item.steps))stage.append(button(steps[key],()=>apply(key)));
      group.append(stage,state);paint();return{group,apply};
    }
    function start(){
      report=[]; runs.replaceChildren();result.textContent='';
      const item=cases[+task.n.value];instructions.textContent=item.goal;
      pair.replaceChildren(panel(item,false).group,panel(item,true).group);
    }
    const compare=(arr,want)=>arr.length===want.length&&arr.every((v,i)=>v===want[i]);
    function verify(){
      const records=[];
      runs.replaceChildren();
      for(const item of cases){
        const tested=[false,true].map(fixed=>{
          const {apply}=panel(item,fixed);
          const snapshots=item.steps.map(k=>apply(k));
          const pass=compare(snapshots.at(-1),item.expected);
          return {snapshots,pass};
        });
        const [before,after]=tested;
        const outcome=stage=>stage.pass?'совпало':'расхождение';
        runs.append(notes(item.title+' · '+outcome(before)+' → '+outcome(after),
          p('Проверяем порядок '+item.expected.join(' · ')),
          ...item.steps.map((k,i)=>p((i+1)+'. '+steps[k]+' → '+(before.snapshots[i].join(', ')||'пусто')+' / '+(after.snapshots[i].join(', ')||'пусто')))));
        records.push({id:item.id,expected:item.expected,before,after});
      }
      report=records;
      const pass=report.filter(v=>v.after.pass).length;
      result.textContent='После правки совпало '+pass+' из '+records.length+'. До правки '+records.filter(v=>v.before.pass).length+' из '+records.length+'. Проверка повторяет действия на отдельных копиях. Ваша проба выше осталась без изменений.';
      if(who.n.value==='0')who.n.value='1';
    }
    task.n.onchange=()=>{
      for(const n of [a.n,b.n,why.n])n.value='';
      who.n.value='0';start();
    };
    root.append(p('Сравните, как два варианта обрабатывают одно действие. Проверьте и соседние сценарии. Никакие агенты не запускаются.','brief'),
      box('tools',task.label,button('Начать заново',start)),instructions,pair,
      box('tools',button('Проверить все сценарии',verify,'primary')),result,runs,
      e('h3','Условия приёмки','rowline'),help('Укажите реальные затраты, если знаете их. Пустое поле означает отсутствие замера. Решение проверяющего записывается с ваших слов.'),
      box('stacked',box('pair',a.label,b.label),why.label,who.label));
    start();
    return {capture(){
      if(!report.length)throw Error('Сначала проверьте все сценарии.');
      if(!why.n.value.trim())throw Error('Укажите, что исправляем и при каком результате заканчиваем.');
      return {data:{...data(fields),report},summary:[cases[+task.n.value].title,result.textContent,why.n.value,'До правки · '+(a.n.value||'не измерено'),'После · '+(b.n.value||'не измерено'),who.n.selectedOptions[0].text].join('\n')};
    },restore(s){if(!cases[+s.case])throw Error();fill(fields,s);start();who.n.value='0'}};
  }
  render();
})();
