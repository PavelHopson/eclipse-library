// Browser-only exercise notes. The public catalog and the account API are never involved.
(() => {
  'use strict';
  function el(tag, label, cls) {
    const n=document.createElement(tag);
    if(label)n.textContent=label;
    if(cls)n.className=cls;
    return n;
  }
  function button(label, fn) {
    const b=el('button',label);
    b.type='button'; b.onclick=fn;
    return b;
  }
  function records(key, entry) {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('library.experiments.v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('journal',{keyPath:['key','attempt']});
      req.onerror=req.onblocked=()=>reject(new Error('storage'));
      req.onsuccess=()=>{
        const db=req.result;
        try {
          const t=db.transaction('journal',entry?'readwrite':'readonly');
          const store=t.objectStore('journal');
          if(entry)store.add(entry);
          const read=store.getAll(IDBKeyRange.bound([key,0],[key,Number.MAX_SAFE_INTEGER]));
          t.oncomplete=()=>resolve(read.result);
          t.onabort=()=>reject(t.error||new Error('write'));
          db.close();
        }catch(e){db.close();reject(e)}
      };
    });
  }
  function download(name, data) {
    const a=el('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    a.download='library-'+name+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  window.LibraryJournal=function([id,title],root,dispose=()=>{},bridge={}) {
    const key=location.pathname.split('/').pop()+'#'+id;
    const source=key.startsWith('exhibits.html')?'exhibits.html?example='+id:key;
    const section=el('details',null,'experiments'), heading=el('summary','Записать результат');
    const info=el('p','Записи останутся в этом браузере. Введите только данные своего опыта, без ключей и личных сведений.');
    const form=el('form'), controls={}, feedback=el('p'), list=el('div',null,'entries');
    let loaded=false, ready=false, busy=false, gone=false, previous=[];
    feedback.setAttribute('role','status');
    feedback.tabIndex=-1;
    root.replaceChildren(section);
    section.append(heading,info,form,feedback,list);
    function field(name,label,options={}) {
      const row=el('label',label);
      const n=el(options.lines?'textarea':'input');
      if(options.lines){row.className='wide';n.rows=options.lines}
      if(options.number){n.type='number';n.min='0';n.max='10000000';n.step='0.01'}
      n.name=name;n.maxLength=options.lines?900:140;
      n.required=!!options.required;
      if(options.value)n.value=options.value;
      if(options.hint)n.placeholder=options.hint;
      controls[name]=n;row.append(n);form.append(row);
    }
    field('device','Устройство и окно',{required:true,value:innerWidth+' × '+innerHeight+' CSS px · '+(matchMedia('(pointer:coarse)').matches?'сенсорный ввод':'точный указатель')});
    field('version','Версия опыта',{required:true,value:bridge.version||'1'});
    field('minutes','Время, мин',{number:true,required:true,hint:'0,5'});
    field('cost','Затраты с валютой',{hint:'Не измерены'});
    field('parameters','Свои настройки',{lines:2,hint:'Положение сцены запишется, если его можно считать.'});
    field('observed','Что получилось у вас *',{lines:2,required:true});
    const more=el('details');
    more.className='wide';more.append(el('summary','Ошибки, слова автора и предположения'));
    for(const [code,label]of [['errors','Что не сработало'],['reported','Что заявлено в источнике'],['hypothesis','Что ещё предстоит проверить']]){
      field(code,label,{lines:2});more.append(form.lastElementChild);
    }
    const label=el('label','Решение'), choice=el('select');
    choice.name='decision';
    for(const s of ['Проверить ещё раз','Использовать','Отказаться'])choice.add(new Option(s,s));
    label.append(choice);form.append(more,label);
    const save=el('button','Записать попытку');
    save.type='submit';save.disabled=true;form.append(save);
    const exportAll=button('Скачать записи',()=>download(id,{schema:'library.experiments.v1',source,attempts:previous}));
    const sync=button('Обновить список',async()=>load());
    const links=el('div',null,'exp-links');
    links.append(sync,exportAll);section.append(links);
    exportAll.disabled=true;
    function draw(rows) {
      previous=rows;
      const count=rows.length;
      heading.textContent=count?'Мои попытки ('+count+')':'Записать результат';
      exportAll.disabled=!count;
      list.replaceChildren();
      for(const row of rows.slice(-8).reverse()){
        const d=el('details');
        d.append(el('summary','№'+row.attempt+' · '+row.decision+' · '+new Date(row.time).toLocaleDateString('ru')));
        const table=el('dl');
        for(const [name,value]of Object.entries({'Источник':row.source,'Условия':row.device+' · '+row.version,'Минуты':row.minutes,'Затраты':row.cost,
          'Настройки':row.parameters,'Состояние':row.summary,'Мой результат':row.observed,'Ошибки':row.errors,'Данные автора':row.reported,'Гипотеза':row.hypothesis})){
          if(value!==''&&value!=null)table.append(el('dt',name),el('dd',String(value)));
        }
        d.append(table);
        const repeat=button('Повторить условия',()=>{
          if(busy)return;
          if((controls.observed.value||controls.parameters.value)&&!confirm('Заменить незаписанные поля условиями этой попытки?'))return;
          if(bridge.restore&&row.data) {
            try{bridge.restore(row.data)}
            catch{feedback.textContent='Эта версия примера не принимает сохранённые настройки. Сверьте их вручную.';feedback.focus();return}
          }
          form.reset();
          for(const k of ['version','parameters','reported','hypothesis'])controls[k].value=row[k]||'';
          controls.minutes.value='';
          feedback.textContent=bridge.restore?'Условия восстановлены. Запишите новый замер.':'Поля заполнены. Повторите действия в примере вручную.';
          controls.minutes.focus();
        });
        d.append(repeat);list.append(d);
      }
      if(count>8)list.append(el('p','Показаны восемь последних попыток. Полная история доступна в файле.'));
    }
    async function load(entry) {
      if(busy||gone)return;
      busy=save.disabled=sync.disabled=true;form.inert=true;
      feedback.textContent=entry?'Сохраняем…':'Загружаем записи…';
      try{
        const rows=await records(key,entry);
        if(gone)return;
        draw(rows);ready=true;
        if(entry){
          feedback.textContent='Попытка №'+entry.attempt+' записана на этом устройстве.';
          form.reset();feedback.focus();
        }else feedback.textContent=rows.length?'Записей в этом примере '+rows.length+'.':'Записей пока нет.';
      } catch(e) {
        ready=false;
        feedback.textContent=e.name==='ConstraintError'?'В другом окне уже есть такая попытка. Обновите список. Ваш текст остался в форме.':'Записи недоступны. Проверьте свободное место и доступ к хранилищу. Введённые данные остались в форме.';
        feedback.focus();
      } finally{
        form.inert=busy=sync.disabled=false; save.disabled=!ready;
      }
    }
    section.ontoggle=()=>{if(section.open&&!loaded){loaded=true;load()}};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!ready||busy)return;
      for(const n of Object.values(controls)){
        if(n.required&&!n.value.trim()){feedback.textContent='Заполните поле без пустых строк.';n.focus();return}
      }
      const fields=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
      let captured;
      try{captured=bridge.capture?.()||{}}
      catch(e){feedback.textContent=e.message;feedback.focus();return}
      load({...fields,key,title,source,cost:fields.cost||'Не измерены',time:new Date().toISOString(),
        attempt:(previous.at(-1)?.attempt||0)+1,summary:captured.summary||'',data:captured.data||null});
    };
    return ()=>{gone=true;dispose()};
  };
})();
