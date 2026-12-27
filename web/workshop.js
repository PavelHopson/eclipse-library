(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls, label) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label !== undefined) node.textContent = label;
    return node;
  };
  const button = (label, fn, cls) => {
    const b = el('button', cls, label); b.type = 'button'; b.onclick = fn;
    return b;
  };
  const link = (href,label,cls) => {
    const a=el('a',cls,label); a.href=href;
    return a;
  };
  const note = (title, text) => {
    const group = el('div');
    group.append(el('h3','',title),el('p','',text));
    $('notes').append(group);
  };
  const lessons=window.LibraryLessons;
  function failed(node,reason) {
    node.replaceChildren(el('p','',reason),button('Повторить',()=>location.reload()));
  }
  if(!lessons){
    failed($('board'),'Список примеров не загрузился. Проверьте соединение и повторите.');
    return;
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const menu={motion:'Движение', layouts:'Макеты', actions:'Отклик', sites:'Сайты'};
  const pad=n=>String(n).padStart(2,'0');
  const sections=Object.keys(menu);
  const index=new Map(sections.flatMap(section=>lessons[section].map((row,position)=>[row[0],{section,row,position}])));
  const siteName=id=>index.get(id).row[1];
  let dispose=()=>{}, current, toolsState;
  function show() {
    dispose();dispose=()=>{};toolsState={};
    const key=location.hash.slice(1);
    current=index.has(key)?key:'house';
    const {section,row,position}=index.get(current);
    const list=lessons[section];
    $('sections').replaceChildren();$('rail').replaceChildren();$('pick').replaceChildren();
    for(const s of sections){
      const a=link('#'+lessons[s][0][0],menu[s]);a.append(el('sup','',lessons[s].length));
      if(section===s)a.setAttribute('aria-current','page');
      $('sections').append(a);
    }
    for(const [j,item]of list.entries()){
      const a=link('#'+item[0],item[1]);
      a.prepend(el('span','',pad(j+1)));
      if(j===position)a.setAttribute('aria-current','page');
      $('rail').append(a);
      $('pick').add(new Option(pad(j+1)+'   '+item[1],item[0],false,j===position));
    }
    $('pick').onchange=()=>{location.hash=$('pick').value};
    $('counter').textContent=pad(position+1)+' / '+pad(list.length);
    $('prev').href='#'+list[(position+list.length-1)%list.length][0];
    $('next').href='#'+list[(position+1)%list.length][0];
    $('name').textContent=row[1];document.title=row[1]+' · Мастерская · Eclipse Library';
    $('lead').textContent=section==='sites'?row[3]:row[2];
    $('notice').textContent=key!==current&&key?'Пример не найден. Открыли первый в подборке.':'';
    $('board').replaceChildren();$('notes').replaceChildren();$('journal').replaceChildren();
    $('board').dataset.kind=section;
    if(section==='sites') site(row);
    else if(section==='actions') actions(row);
    else scene(row,section);
    if(window.LibraryJournal) dispose=window.LibraryJournal(row,$('journal'),dispose,toolsState);
    else $('journal').textContent='Журнал не загрузился. Перезагрузите страницу для записи результата.';
  }
  function segment(parent,labels,choose,caption){
    const bar=el('div','options');bar.setAttribute('role','group');bar.setAttribute('aria-label',caption);
    const update=i=>Array.from(bar.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    labels.forEach((s,i)=>bar.append(button(s,()=>{choose(i);update(i)})));
    update(0);parent.append(bar);
    return update;
  }
  function scene(row,section) {
    const [id,name,,choices,source,goal,weak,siteId]=row;
    const isLayout=section==='layouts';
    const stage=el('div','stage');
    const canvas=el('canvas');
    canvas.width=1536;canvas.height=800;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',name);
    stage.append(canvas);$('board').append(stage);
    const states=choices.split('|');
    const controls=el('div','controls');
    $('board').append(controls);
    note(isLayout?'Состав экрана':'Что подготовить',source);
    note('Как проверить',goal);note(isLayout?'На телефоне':'Без сложной графики',weak);
    if(isLayout)$('notes').append(link('#'+siteId,'Похожий приём на сайте «'+siteName(siteId)+'» ↗','relate'));
    let ctx;
    try{ctx=canvas.getContext('2d',{alpha:false})}catch{}
    if(!ctx||!window.paintWorkshop) {
      controls.remove();failed(stage,'Рисунок недоступен. Ниже остаётся текстовый разбор.');return;
    }
    const local=el('div','local-controls');
    const info=el('p','current');info.setAttribute('role','status');
    let t=0,mode=0,frame=0,running=false,tracking=false,rate=1,scrollFrame=0;
    let play,scrub,track,seek,field,slow;
    const duration=4400;
    const value=()=>states[Math.round(t*(states.length-1))];
    function paint(){
      window.paintWorkshop(ctx,id,t,mode);
      if(!isLayout) {
        scrub.value=Math.round(t*1000);seek.textContent=Math.round(t*100)+'%';
        scrub.setAttribute('aria-valuetext',seek.textContent+' · '+value());
      }
      const text=value()+(id==='race'?' · '+[16,13,18][mode]+' число':'');
      if(text!==info.textContent){info.textContent=text;canvas.setAttribute('aria-label',name+' · '+text)}
      canvas.dataset.position=Math.round(1000*t);
      canvas.dataset.variant=mode;
    }
    const stop=()=>{
      cancelAnimationFrame(frame);running=false;
      if(play)play.textContent=t>=1?'Сначала':t>0?'Продолжить':'Запустить';
    };
    const leave=()=>{
      if(!tracking)return;
      tracking=false;cancelAnimationFrame(scrollFrame);track.setAttribute('aria-pressed','false');
      const pinned=field.querySelector('.pinned');
      const visible=pinned.getBoundingClientRect().top<=12 && pinned.getBoundingClientRect().bottom>=0;
      field.classList.remove('tracking');window.removeEventListener('scroll',follow);
      if(visible)field.scrollIntoView({block:'start',behavior:'instant'});
      track.textContent='Прокруткой';$('notice').textContent='';
    };
    function seekTo(v){
      stop();leave();t=Math.max(0,Math.min(1,v));paint();stop();
    }
    if(isLayout) {
      segment(local,states,k=>{
        stop();const from=t,end=k/(states.length-1);mode=k;
        if(motion.matches||!['scent','car','breath','jewel'].includes(id)||from===end){t=end;paint();return}
        const start=performance.now();
        function draw(now){
          const u=Math.max(0,Math.min(1,(now-start)/430));
          t=from+(end-from)*u*u*(3-2*u);paint();
          if(u<1)frame=requestAnimationFrame(draw);
        }
        frame=requestAnimationFrame(draw);
      },'Вариант');
      controls.append(local,info);
    }else{
      const toolbar=el('div','toolbar');
      const run=()=>{
        if(running){stop();return}
        leave();
        if(t===1)t=0;
        play.textContent='Пауза';running=true;
        let last=performance.now();
        function draw(now){
          if(!running)return;
          t=Math.min(1,t+Math.max(0,Math.min(100,now-last))*rate/duration);
          last=now;paint();
          if(t<1)frame=requestAnimationFrame(draw);else stop();
        }
        frame=requestAnimationFrame(draw);
      };
      play=button('Запустить',run,'run');
      const reset=button('Сброс',()=>seekTo(0));
      scrub=el('input');scrub.type='range';scrub.min=0;scrub.max=1000;scrub.step=1;scrub.value=0;
      scrub.setAttribute('aria-label','Позиция в сцене');
      scrub.oninput=()=>seekTo(scrub.valueAsNumber/1000);
      seek=el('span','amount','0%');
      slow=button('× 0,5',()=>{rate=rate===1?.5:1;slow.setAttribute('aria-pressed',rate===.5);});
      slow.setAttribute('aria-pressed','false');slow.setAttribute('aria-label','Вдвое медленнее');
      toolbar.append(play,scrub,seek,reset,slow);controls.append(toolbar);
      const points=el('div','points');
      for(const [k,s] of states.entries())points.append(button(s,()=>seekTo(k/(states.length-1))));
      track=button('Прокруткой',()=>{
        if(tracking){leave();return}
        stop();tracking=true;track.setAttribute('aria-pressed','true');track.textContent='Отключить прокрутку';
        field.classList.add('tracking');$('notice').textContent='Листайте страницу в любую сторону. Для выхода нажмите Esc или выключите прокрутку.';
        const rect=field.getBoundingClientRect();
        scrollTo({top:window.scrollY+rect.top-8+t*travel(),behavior:'instant'});
        window.addEventListener('scroll',follow,{passive:true});follow();
      });
      track.setAttribute('aria-pressed','false');
      points.append(track);controls.append(points);
      field=el('div','track');
      $('board').insertBefore(field,stage);const pin=el('div','pinned');field.append(pin);pin.append(stage,controls);
      const variants={eight:['Блок','Поршни','Контур','Разборка','Фазы'],can:['Апельсин','Лайм','Голубика'],lamp:['Терракота','Хвоя','Индиго']}[id];
      if(variants){segment(local,variants,k=>{mode=k;paint()},'Вариант');controls.append(local)}
      controls.append(info);
    }
    toolsState={
      capture(){
        const label=local.querySelector('[aria-pressed=true]')?.textContent;
        const summary=[value(),label, Math.round(t*100)+'%',!isLayout?'× '+rate:''].filter(Boolean).join(' · ');
        return {summary,data:{t,mode,rate}};
      },
      restore(s){
        const choices=local.querySelectorAll('button');
        if(!Number.isFinite(s.t)||s.t<0||s.t>1||![1,.5].includes(s.rate)||!Number.isInteger(s.mode)||s.mode<0||s.mode>=Math.max(1,choices.length))throw Error();
        stop();leave();mode=s.mode;rate=s.rate;t=s.t;
        if(slow)slow.setAttribute('aria-pressed',rate===.5);
        choices.forEach((b,j)=>b.setAttribute('aria-pressed',j===mode));
        paint();stop();
      }
    };
    function travel(){return field.offsetHeight-field.querySelector('.pinned').offsetHeight}
    function follow(){
      cancelAnimationFrame(scrollFrame);
      scrollFrame=requestAnimationFrame(()=>{
        if(!tracking)return;
        t=Math.max(0,Math.min(1,(8-field.getBoundingClientRect().top)/Math.max(1,travel())));
        paint();
      });
    }
    const keydown=e=>{if(e.key==='Escape'){stop();leave()}};
    const pause=()=>{if(document.hidden)stop()};
    const freeze=()=>{
      stop();leave();
      if(isLayout){t=mode/(states.length-1);paint()}
      if(play){
        play.hidden=motion.matches;
        play.parentNode.querySelector('[aria-label="Вдвое медленнее"]').hidden=motion.matches;
        track.hidden=motion.matches;
        if(motion.matches)$('notice').textContent='Движение отключено. Выбирайте этапы или перемещайте ползунок.';
        else if($('notice').textContent.startsWith('Движение отключено'))$('notice').textContent='';
      }
    };
    window.addEventListener('keydown',keydown);
    document.addEventListener('visibilitychange',pause);
    motion.addEventListener('change',freeze);freeze();paint();
    dispose=()=>{
      stop();leave();motion.removeEventListener('change',freeze);
      document.removeEventListener('visibilitychange',pause);window.removeEventListener('keydown',keydown);
    };
  }
  function site([id,name,kind]){
    const target=el('div','site');
    $('board').append(target);
    note('Назначение',kind+'. Откройте в отдельной вкладке, чтобы проверить поведение на ширине окна.');
    note('Границы использования','Самостоятельный учебный образец для локального просмотра. Лицензия на распространение не выбрана.');
    const src='/templates/'+id+'/index.html';
    if(location.hostname!=='127.0.0.1'){
      target.textContent='Шесть сайтов доступны только в локальном просмотрщике Библиотеки.';return;
    }
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),6000);let closed=false;
    target.textContent='Проверяем доступность сайта…';
    fetch(src,{signal:controller.signal,method:'HEAD',redirect:'error'}).then(response=>{
      if(closed)return;
      if(!response.ok||!response.headers.get('content-type')?.startsWith('text/html'))throw Error();
      const f=el('iframe');f.title='Сайт «'+name+'»';f.sandbox='allow-scripts';f.src=src;
      target.replaceChildren(f);
      const full=link(src,'Открыть сайт отдельно ↗','relate');full.target='_blank';full.rel='noopener';
      $('board').append(full);
    }).catch(()=>{if(!closed)failed(target,'Сайт не открылся. Проверьте локальный просмотрщик.')}).finally(()=>clearTimeout(timer));
    dispose=()=>{closed=true;clearTimeout(timer);controller.abort()};
  }
  function actions([id,name,,example]){
    const block=el('div','activity');block.dataset.id=id;
    const tools=el('div','action-tools');
    const status=el('p','answer');status.setAttribute('role','status');
    $('board').append(block,tools,status);
    if(example){
      const cover=el('img');cover.src='assets/exhibits/'+example+'.jpg';cover.alt='';
      cover.onerror=()=>{cover.remove();block.classList.add('missing');status.textContent='Обложка не загрузилась. Сцену можно открыть по ссылке.'};
      const start=link('exhibits.html?example='+example,'Открыть в галерее ↗','relate');
      block.append(cover);tools.append(start);
      const remove=id==='remove';
      note('Действие',remove?'Запустите удаление и отмените его на полпути. Затем дождитесь окончания и восстановите запись.':'Запустите сцену в галерее. Подвигайте указателем и выберите другую цветовую тему. Для клавиатуры используйте кнопки сцены.');
      note('Проверка',remove?'При быстром повторе счётчик меняется только один раз. Восстановленная запись возвращается на своё место.':'Вернитесь к обложке. Трёхмерная сцена должна прекратить работу. Повторный запуск возвращает исходный вид.');
      note('Ограничение',remove?'Изменения действуют только внутри примера. Файлы устройства остаются на месте.':'Для объёмной версии требуется поддержка графики браузером. Если запуск тяжёлый, оставьте статичную обложку.');
    }else if(id==='stack'){
      const basket=el('div','basket'),ticket=el('div','ticket'),rows=el('ul'),sum=el('strong');
      const items=[['Томат',30,'tomato'],['Сыр',45,'cheese'],['Салат',25,'leaf'],['Котлета',90,'patty']];
      const order=[];
      const top=el('div','bun hat');
      basket.setAttribute('aria-hidden','true');
      basket.append(el('div','bun base'),top);
      ticket.append(el('small','','Состав'),rows,sum);block.append(basket,ticket);
      const add=items.map(([label,price,cls],i)=>button('+ '+label,()=>{
        if(order.length>=6)return;
        order.push(i);const item=el('div','food '+cls);
        top.before(item);sync(label+' добавлен. Слоёв '+order.length+' из 6.');
      }));
      const undo=button('Убрать слой',()=>{
        if(order.length){const value=order.pop();top.previousElementSibling.remove();sync('Убрали слой «'+items[value][0]+'».')}
      });
      const reset=button('Собрать заново',()=>{
        order.length=0;basket.querySelectorAll('.food').forEach(n=>n.remove());sync('Можно собирать заново.');
      });
      function sync(text){
        rows.replaceChildren();
        const total=order.reduce((n,i)=>n+items[i][1],0);
        for(let j=0;j<items.length;j++){
          const count=order.filter(v=>v===j).length;
          if(count)rows.append(el('li','',items[j][0]+' × '+count+'  ·  '+count*items[j][1]+' ₽'));
        }
        if(!order.length)rows.append(el('li','','Пока только булочка'));
        sum.textContent=total+' ₽';status.textContent=order.length===6?'Шесть слоёв. Уберите один, чтобы выбрать другой.':text;
        const focus=document.activeElement;
        for(const b of add)b.disabled=order.length===6;
        reset.disabled=undo.disabled=!order.length;
        if(focus.disabled)(order.length===6?undo:add[0]).focus({preventScroll:true});
      }
      toolsState={
        capture:()=>({data:{order:[...order]},summary:[...order.map(i=>items[i][0]),sum.textContent].join(' · ')}),
        restore(s){
          if(!Array.isArray(s.order)||s.order.length>6||s.order.some(i=>!Number.isInteger(i)||!items[i]))throw Error();
          order.splice(0,order.length,...s.order);sync('Состав восстановлен.');
        }
      };
      tools.append(...add,undo,reset);sync('Выберите начинку. Булочка входит в заказ.');
      note('Как проверить','Добавьте сыр дважды. Получится 90 ₽. Уберите слой, должно остаться 45 ₽.');
      note('Граница','Проверяем состав и пересчёт учебной суммы. Оформления заказа и оплаты нет.');
    }else{
      const card=el('div','paper');
      card.append(el('small','','ОТПЕЧАТОК   ·   01'),el('div','print'),el('em','','Равновесие'));
      block.append(card);
      let value=0,velocity=0,end=0,raf=0,kind=0,start=0;
      const paint=()=>{
        card.style.transform='translateX('+(-49+value*98)+'%) rotate('+(-12+value*18)+'deg)';
        card.dataset.position=value.toFixed(3);
      };
      const settle=()=>{
        cancelAnimationFrame(raf);raf=0;value=end;velocity=0;paint();
        pause.disabled=true;
        status.textContent=end?'Карточка справа. Её можно вернуть.':'Карточка слева. Запустите переход.';
      };
      function run(){
        cancelAnimationFrame(raf);
        if(motion.matches){settle();return}
        pause.disabled=false;start=performance.now();
        status.textContent='Движение можно остановить или развернуть.';
        let prev=start;
        function tick(now){
          const seconds=Math.max(0,Math.min(50,now-prev))/1000;
          prev=now;
          // Time-based, substepped spring. Retargeting keeps velocity.
          for(let dt=seconds;dt>0;dt-=.005){
            const h=Math.min(.005,dt);
            velocity+=h*(94*(end-value)-(kind?20:9)*velocity);value+=h*velocity;
          }
          paint();
          if((Math.abs(value-end)<.001&&Math.abs(velocity)<.005)||now-start>2400)settle();
          else raf=requestAnimationFrame(tick);
        }
        raf=requestAnimationFrame(tick);
      }
      const toggle=button('Вправо',()=>{
        end=1-end;toggle.textContent=end?'Вернуть':'Вправо';run();
      },'run');
      const pause=button('Остановить',()=>{
        cancelAnimationFrame(raf);raf=0;velocity=0;pause.disabled=true;
        status.textContent='Положение зафиксировано. Можно вернуть или повторить.';
        toggle.focus({preventScroll:true});
      });
      const reset=button('Сброс',()=>{end=0;toggle.textContent='Вправо';settle()});
      const setVariant=segment(tools,['Пружина','Мягко'],k=>{kind=k},'Тип движения');
      toolsState={
        capture:()=>({data:{kind,end,value},summary:(kind?'Мягко':'Пружина')+' · '+Math.round(100*value)+'%'}),
        restore(s){
          if(![0,1].includes(s.end)||![0,1].includes(s.kind)||!Number.isFinite(s.value)||Math.abs(s.value)>2)throw Error();
          cancelAnimationFrame(raf);raf=0;velocity=0;
          setVariant(kind=s.kind);end=s.end;value=s.value;paint();pause.disabled=true;
          toggle.textContent=end?'Вернуть':'Вправо';status.textContent='Положение восстановлено.';
        }
      };
      tools.append(toggle,pause,reset);
      const reduce=()=>{pause.hidden=motion.matches;settle()};
      motion.addEventListener('change',reduce);reduce();
      dispose=()=>{cancelAnimationFrame(raf);motion.removeEventListener('change',reduce)};
      note('Как проверить','Нажмите «Вправо» и сразу «Вернуть». Направление изменится без скачка в начало.');
      note('Сравнение','В режиме «Мягко» практически нет перелёта через конечную точку. Повторите в режиме «Пружина».');
    }
    note('Повтор','Проверьте Enter, быстрое повторное нажатие и выход из сцены. При уменьшении движения используйте конечные состояния.');
  }
  window.addEventListener('hashchange',()=>{
    const selecting=document.activeElement===$('pick');
    show();
    if(!selecting)$('work').focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  });
  window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()});
  show();
})();
