(function () {
  'use strict';
  const R = window.EclipseLearningRuntime;
  const courses = window.EclipseLearningContent.courses;
  let host, activeCourse, state, blocked = false, revision = 0;
  const pending = new Map();
  let baseline;
  function warnUnsaved(event) { event.preventDefault(); event.returnValue = ''; }
  function updatePending(course, value) {
    if (value) pending.set(course.id, {state:value, baseline, error:null}); else pending.delete(course.id);
    window.removeEventListener('beforeunload', warnUnsaved);
    if (pending.size) window.addEventListener('beforeunload', warnUnsaved);
  }
  function readProgress(course) {
    return pending.has(course.id) ? pending.get(course.id) : R.loadProgress(course);
  }
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const link = (text, href) => { const n = el('a', text); n.href = href; return n; };
  const button = (text, action) => { const n = el('button', text); n.type = 'button'; n.addEventListener('click', action); return n; };
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = link(name, url); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function notice(text, error = false) {
    const n = host.querySelector('.learning-status'); n.textContent = text; n.classList.toggle('is-error', error);
  }
  function persist() {
    if (blocked) { notice('Сохранённые данные повреждены. Сначала импортируйте копию или сбросьте прогресс.', true); return false; }
    const result = R.saveProgress(activeCourse, state, undefined, baseline);
    if (result.ok) baseline = R.exportProgress(activeCourse, state);
    updatePending(activeCourse, result.ok ? null : state);
    notice(result.ok ? 'Сохранено в этом браузере' : 'Не удалось сохранить: ' + result.error, !result.ok);
    return result.ok;
  }
  function fileInput(label, max, read) {
    const wrap = el('label', label, 'learning-file');
    const renderRevision = revision; let selection = 0;
    const input = el('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      const file = input.files[0]; if (!file) return;
      const request = ++selection;
      try {
        if (file.size > max) throw new Error('Файл превышает допустимый размер');
        const raw = await file.text();
        if (renderRevision !== revision || request !== selection) return;
        await read(raw);
      }
      catch (error) { if (renderRevision === revision && request === selection) notice(error.message, true); }
      finally { input.value = ''; }
    });
    wrap.append(input); return wrap;
  }
  function deckPanel() {
    const details = el('details', undefined, 'learning-deck'); details.append(el('summary', 'Импорт учебного материала из презентации'));
    details.append(el('p', 'JSON deck.job.v1, статус approved, до 128 КиБ. Сначала проверьте содержание. Генерация ИИ здесь не выполняется.'));
    const preview = el('div');
    details.append(fileInput('Выбрать JSON презентации', 128 * 1024, raw => {
      preview.replaceChildren();
      const deck = R.parseApprovedDeckJob(raw);
      preview.append(el('h3', deck.input.title), el('p', deck.input.objective), el('p', 'Аудитория: ' + deck.input.audience));
      deck.input.evidenceUrls.forEach(url => { const a = link(url, url); a.target = '_blank'; a.rel = 'noopener noreferrer'; preview.append(a, el('br')); });
      const list = el('ol');
      deck.slides.forEach(slide => { const item = el('li'); item.append(el('strong', slide.title)); slide.bullets.forEach(b => item.append(el('p', b))); if (slide.speakerNotes) item.append(el('p', slide.speakerNotes)); list.append(item); });
      preview.append(list);
      const label = el('label', undefined, 'learning-check'); const check = el('input'); check.type = 'checkbox'; label.append(check, el('span', 'Я проверил(а) материал как преподаватель и подтверждаю экспорт'));
      const exportButton = button('Экспорт урока в Markdown', () => { if (check.checked) download(deck.id + '.md', R.deckToLessonMarkdown(deck), 'text/markdown;charset=utf-8'); }); exportButton.disabled = true;
      check.addEventListener('change', () => { exportButton.disabled = !check.checked; });
      preview.append(label, exportButton); notice('Материал проверен по формату. Проверьте содержание ниже.');
    }), preview); return details;
  }
  function goalPlanner() {
    const details = el('details', undefined, 'learning-deck'); details.append(el('summary', 'Подобрать практикум'));
    details.append(el('p', 'Выберите навык и запишите, что хотите отработать. Цель и прежние ответы сохранятся вместе.'));
    const form = el('form');
    const goalLabel = el('label', undefined, 'learning-field'); goalLabel.append(el('span', 'Что хотите отработать?'));
    const goal = el('textarea'); goal.name = 'practice-goal'; goal.rows = 3; goal.maxLength = R.MAX_GOAL; goal.required = true; goalLabel.append(goal, el('small', 'До 600 символов. Без паролей и личных данных.'));
    const focusLabel = el('label', undefined, 'learning-field'); focusLabel.append(el('span', 'Направление'));
    const focus = el('select'); focus.name = 'practice-focus';
    [['accessible-form', 'Доступная форма'], ['support-analysis', 'Очередь поддержки'], ['other', 'Другое']].forEach(([value, title]) => { const option = el('option', title); option.value = value; focus.append(option); }); focusLabel.append(focus);
    const submit = el('button', 'Открыть подходящий практикум'); submit.type = 'submit';
    form.append(goalLabel, focusLabel, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const plan = R.planPracticum(goal.value, focus.value); const course = courses.find(c => c.id === plan.courseId);
        const loaded = readProgress(course);
        if (loaded.error) { notice(loaded.error + ' Откройте практикум и восстановите прогресс перед изменением цели.', true); return; }
        const next = R.editGoal(course, loaded.state, plan.goal); const saved = R.saveProgress(course, next);
        updatePending(course, saved.ok ? null : next);
        location.hash = '#learn/' + course.id;
      } catch (error) { notice(error.message, true); }
    }); details.append(form); return details;
  }
  function goalAndReport(course) {
    const details = el('details', undefined, 'learning-deck'); details.append(el('summary', 'Цель и отчёт'));
    const label = el('label', undefined, 'learning-field'); label.append(el('span', 'Моя цель обучения'));
    const goal = el('textarea'); goal.name = 'learning-goal'; goal.rows = 3; goal.maxLength = R.MAX_GOAL; goal.value = state.goal || ''; goal.disabled = blocked;
    label.append(goal, el('small', 'Необязательно. Изменение цели сохраняет ответы и самооценку.'));
    const report = el('details', undefined, 'course-question'); report.append(el('summary', 'Предпросмотр отчёта'));
    const preview = el('pre', '', 'learning-body'); report.append(preview);
    const refresh = () => { preview.textContent = blocked ? 'Сначала восстановите сохранённый прогресс, чтобы получить отчёт.' : R.practicumReport(course, state); };
    goal.addEventListener('input', () => { try { state = R.editGoal(course, state, goal.value); persist(); refresh(); } catch (error) { notice(error.message, true); } });
    const exportButton = button('Скачать отчёт .txt', () => { if (blocked) return; try { download(course.id + '-report.txt', R.practicumReport(course, state), 'text/plain;charset=utf-8'); } catch (error) { notice(error.message, true); } }); exportButton.disabled = blocked;
    details.append(label, exportButton, report); refresh(); return { node: details, refresh };
  }
  function progressSummary(course, state) {
    const total = course.lessons.length;
    const completed = Object.values(state.lessons).filter(lesson => lesson.completed).length;
    return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
  }
  function briefPanel() {
    const intro = el('details', undefined, 'brief-panel');
    intro.append(el('summary', 'Как поставить задачу по первому экрану'),
      el('p', 'Сначала скажите, кому нужен экран и что человек должен понять до нажатия. Запишите известные условия и то, чего обещать нельзя.'),
      el('p', 'Для примера возьмём выезд мастера. Нужен расчёт цены без звонка. Если район не выбран, показываем базовую ставку и просим указать район. Итог пока неизвестен.'));
    const branches = [
      ['Новый проект', 'Начните с результата и двух примеров. Для известного района посчитайте полный итог. Для неизвестного объясните, чего не хватает. В плане разделите расчёт, отображение и проверку.'],
      ['Существующий проект', 'Зафиксируйте прежнюю сумму для известного района. Опишите только изменение для неизвестного. В плане укажите, какие ответы сервиса и действия пользователя нужно сохранить. После правки повторите оба сценария.']
    ];
    intro.append(el('h3', 'Два варианта задания для Spec Kit'));
    for (const [label, body] of branches) {
      const section = el('details'); section.append(el('summary', label), el('p', body)); intro.append(section);
    }
    const source = link('Документация Spec Kit', 'https://github.github.com/spec-kit/');
    source.target = '_blank'; source.rel = 'noopener noreferrer';
    intro.append(el('p', 'Сравните варианты в Open Design или на бумаге. Для Codex опишите, что менять, какие данные оставить прежними и как повторить проверку. Откройте экран на телефоне. Видно ли, когда можно узнать цену?'),
      el('p', 'Практику можно пройти без установки программ. Всё ниже происходит в браузере.'), source);
    return intro;
  }
  function examplePanel(lesson) {
    const demo = el('section', undefined, 'practice-demo');
    const a = link('Открыть пример в галерее ↗', 'exhibits.html?example=' + encodeURIComponent(lesson.exampleId));
    a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Открыть пример в галерее в новой вкладке');
    const img = el('img'); img.src = 'assets/exhibits/' + lesson.exampleId + '.jpg'; img.alt = '';
    img.addEventListener('error', () => img.remove(), {once:true});
    const text = el('div'); text.append(el('h3', 'Пример решения'), el('p', lesson.example), a, el('p', lesson.hint, 'practice-note'));
    demo.append(img, text);
    return demo;
  }
  function attemptPanel(lesson, attempts) {
    attempts.replaceChildren();
    const rows = state.lessons[lesson.id].attempts;
    attempts.append(el('h3', 'Попытки · ' + rows.length + ' из 12'));
    if (!rows.length) attempts.append(el('p', 'Ответы сохраняются в черновике. Сохраните попытку, чтобы сравнить её со следующей.'));
    rows.forEach((value,i) => {
      const section = el('details');
      section.append(el('summary', 'Попытка ' + (i + 1)));
      for (const [field,label] of [['before','До'],['after','После'],['check','Проверка']]) {
        section.append(el('strong', label), el('p', value[field], 'learning-body'));
      }
      attempts.append(section);
    });
  }
  function overview() {
    host.append(el('h1', 'Практика', 'learning-title'), el('p', 'От инструкции к результату: выполните задание, сохраните доказательства и проверьте себя.', 'learning-intro'));
    host.append(link('Учебные игры: викторины и квесты →', '#learn/games'), el('br'), link('Мои курсы: импорт и чтение →', '#learn/courses'));
    const list = el('div', undefined, 'learning-courses');
    [...courses].sort((a,b) => Number(!!b.practice) - Number(!!a.practice)).forEach(course => {
      const loaded = readProgress(course); const progress = progressSummary(course, loaded.state);
      const row = el('article');
      row.append(el('span', String(progress.total).padStart(2, '0') + (progress.total === 1 ? ' урок · ' : progress.total < 5 ? ' урока · ' : ' уроков · ') + progress.completed + ' завершено', 'learning-meta'), el('h2', course.title), el('p', course.summary));
      const meter = el('div', undefined, 'learning-progress'); meter.setAttribute('role', 'progressbar'); meter.setAttribute('aria-valuemin', '0'); meter.setAttribute('aria-valuemax', String(progress.total)); meter.setAttribute('aria-valuenow', String(progress.completed)); meter.setAttribute('aria-label', 'Прогресс курса: ' + progress.percent + '%');
      const fill = el('span'); fill.setAttribute('style', '--progress:' + (progress.percent / 100)); meter.append(fill); row.append(meter, el('span', progress.percent + '% курса', 'learning-progress__label'), link(progress.completed ? 'Продолжить →' : 'Открыть практику →', '#learn/' + course.id));
      if (loaded.error) row.append(el('p', 'Есть ошибка сохранённых данных. Откройте курс для восстановления.', 'is-error'));
      list.append(row);
    }); host.append(briefPanel(), list, goalPlanner(), deckPanel());
  }
  function courseView(course, lessonId) {
    activeCourse = course; const loaded = readProgress(course); state = loaded.state; baseline = loaded.baseline; blocked = !!loaded.error;
    const lesson = course.lessons.find(l => l.id === (lessonId || state.current)) || course.lessons.find(l => !state.lessons[l.id].completed) || course.lessons[0];
    host.append(link('← Все практикумы', '#learn'), el('h1', course.title, 'learning-title'));
    if (course.practice && !blocked && state.current !== lesson.id) {
      state.current = lesson.id;
      if (!pending.has(course.id)) persist();
    }
    const tools = el('div', undefined, 'learning-tools');
    tools.append(button('Скачать прогресс', () => { try { download(course.id + '-progress.json', R.exportProgress(course, state), 'application/json'); } catch (e) { notice(e.message, true); } }), fileInput('Восстановить прогресс', R.MAX_PROGRESS_BYTES, raw => {
      const imported = R.importProgress(course, raw);
      const count = Object.values(imported.lessons).filter(l => l.completed).length;
      if (!window.confirm('Курс: ' + course.title + '. Завершено уроков: ' + count + '. Заменить текущий прогресс данными из файла?')) return;
      const saved = R.saveProgress(course, imported, undefined, baseline); if (!saved.ok) throw new Error(saved.error);
      updatePending(course, null);
      if (imported.current) history.replaceState(null, '', '#learn/' + course.id + '/' + imported.current);
      open(location.hash); notice('Прогресс восстановлен');
    }), button('Сбросить', () => {
      if (!window.confirm('Удалить ответы и прогресс этого курса в этом браузере? Сначала можно скачать копию.')) return;
      const saved = R.saveProgress(course, R.emptyProgress(course), undefined, baseline); if (!saved.ok) { notice(saved.error, true); return; } updatePending(course, null); open(location.hash); notice('Прогресс сброшен');
    }));
    if (!course.practice) host.append(tools);
    const reporting = R.supportsGoal(course) ? goalAndReport(course) : null;
    const refreshReport = () => { if (reporting) reporting.refresh(); };
    if (reporting) host.append(reporting.node);
    const layout = el('div', undefined, 'learning-layout'); const nav = el('nav', undefined, 'learning-outline'); nav.setAttribute('aria-label', 'Уроки курса');
    course.lessons.forEach((l, index) => { const a = link(String(index + 1).padStart(2, '0') + '  ' + l.title + (state.lessons[l.id].completed ? ' · выполнено' : ''), '#learn/' + course.id + '/' + l.id); if (l.id === lesson.id) a.setAttribute('aria-current', 'step'); nav.append(a); });
    const article = el('article', undefined, 'learning-lesson'); article.append(el('span', 'УРОК ' + (course.lessons.indexOf(lesson) + 1) + ' / ' + course.lessons.length, 'learning-meta'), el('h2', lesson.title), el('p', lesson.body, 'learning-body'), el('h3', 'Задание'), el('p', lesson.task, 'learning-body'));
    const form = el('form'); const answer = state.lessons[lesson.id];
    const attempts = el('section', undefined, 'practice-attempts');
    if (course.practice) {
      layout.classList.add('imported-course','practical-course');
      article.classList.add('course-reader');
      article.append(examplePanel(lesson), el('h3', 'Правка'), el('p', lesson.change, 'learning-body'));
      attemptPanel(lesson, attempts);
    }
    const review = el('section', undefined, 'learning-review'); review.hidden = course.practice ? JSON.stringify(answer.attempts.at(-1)) !== JSON.stringify(answer.answers) : !R.validateLesson(lesson, answer).ok;
    const errors = el('div', undefined, 'learning-errors'); errors.setAttribute('role', 'alert');
    lesson.fields.forEach(field => {
      const label = el('label', undefined, 'learning-field'); label.append(el('span', field.label));
      const input = el('textarea'); input.name = field.id; input.rows = course.practice ? 3 : 5; input.maxLength = R.answerLimit(course); input.value = answer.answers[field.id] || ''; input.disabled = blocked;
      const hint = el('small', 'От ' + field.minLength + ' до ' + input.maxLength + ' символов. Без паролей и личных данных.'); hint.id = 'learn-hint-' + field.id; input.setAttribute('aria-describedby', hint.id);
      input.addEventListener('input', () => { state = R.editAnswer(course, state, lesson.id, field.id, input.value); review.hidden = true; review.querySelectorAll('input').forEach(c => { c.checked = false; }); errors.replaceChildren(); persist(); refreshReport(); });
      label.append(input, hint); form.append(label);
    });
    const submit = el('button', course.practice ? 'Сохранить попытку и открыть разбор' : 'Сохранить и открыть разбор'); submit.type = 'submit'; submit.disabled = blocked; form.append(errors, submit);
    form.addEventListener('submit', event => { event.preventDefault(); errors.replaceChildren(); const result = R.validateLesson(lesson, state.lessons[lesson.id]); if (!result.ok) { result.errors.forEach(e => errors.append(el('p', e))); errors.tabIndex = -1; errors.focus(); return; }
      if (course.practice) {
        try { state = R.addAttempt(course, state, lesson.id); }
        catch (e) { errors.textContent = e.message; return; }
      }
      if (!persist()) { errors.textContent = host.querySelector('.learning-status').textContent; return; }
      if (course.practice) attemptPanel(lesson, attempts);
      review.hidden = false; review.tabIndex = -1; review.focus(); });
    review.append(el('h3', 'Разбор'), el('p', lesson.debrief, 'learning-body'), el('h3', 'Самопроверка'), el('p', 'Это ваша оценка по критериям, а не проверка преподавателя или ИИ.'));
    const checks = [];
    lesson.criteria.forEach((criterion, index) => { const label = el('label', undefined, 'learning-check'); const check = el('input'); check.type = 'checkbox'; check.checked = answer.assessment.includes(index); check.disabled = blocked; checks.push(check); check.addEventListener('change', () => { state = R.setAssessment(course, state, lesson.id, checks.flatMap((c, i) => c.checked ? [i] : [])); persist(); refreshReport(); }); label.append(check, el('span', criterion)); review.append(label); });
    review.append(el('h3', 'Применение'), el('p', lesson.transfer, 'learning-body'), button('Завершить урок', () => { try { state = R.completeLesson(course, state, lesson.id); refreshReport(); if (!persist()) return; const next = course.lessons[course.lessons.indexOf(lesson) + 1]; if (next) location.hash = '#learn/' + course.id + '/' + next.id; else { const done = Object.values(state.lessons).every(s => s.completed); open(location.hash); notice(done ? 'Практикум завершён по вашей самооценке. Прогресс можно скачать.' : 'Урок завершён. В оглавлении остались другие задания.'); } } catch (e) { notice(e.message, true); } }));
    article.append(form, review);
    if (course.practice) {
      const outline = el('details', undefined, 'course-outline');
      const wide = matchMedia('(min-width:901px)');
      outline.open = wide.matches;
      const sync = () => { if (!outline.isConnected) wide.removeEventListener('change',sync); else outline.open = wide.matches; };
      wide.addEventListener('change',sync);
      outline.append(el('summary', 'Задания маршрута'), nav);
      const backup = el('details', undefined, 'brief-panel');
      backup.append(el('summary', 'Резервная копия и сброс'), tools);
      const report = button('Скачать отчёт о практике', () => {
        try { download(course.id + '-report.txt', R.practicumReport(course,state), 'text/plain;charset=utf-8'); }
        catch (e) { notice(e.message, true); }
      });
      report.disabled = blocked;
      article.append(attempts, report, backup);
      layout.append(outline, article);
    } else layout.append(nav, article);
    host.append(layout);
    if (blocked) notice(loaded.error + ' Импортируйте копию или сбросьте данные. Исходная запись не изменена.', true);
  }
  function open(hash) {
    revision++;
    host = document.getElementById('learningView'); host.replaceChildren(); host.hidden = false; document.body.classList.add('learning-mode');
    const status = el('p', '', 'learning-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); host.append(status);
    document.querySelectorAll('[data-view-link]').forEach(a => a.classList.toggle('active', a.dataset.viewLink === 'learn'));
    const parts = hash.split('/'); const course = courses.find(c => c.id === parts[1]);
    if (parts[1] && !course) { host.append(el('h1', 'Курс не найден'), link('Все практикумы', '#learn')); }
    else if (course) courseView(course, parts[2]); else overview();
    host.append(el('p', 'Ответы хранятся только в этом браузере. Для переноса на другое устройство скачайте прогресс.', 'learning-footnote'), link('Educator-AI · MIT', 'licenses/educator-ai-MIT.txt'));
    if (pending.size) notice('Есть несохранённые ответы. Они доступны в этой вкладке; вернитесь в курс и скачайте прогресс до закрытия страницы.', true);
    const title = host.querySelector('h1'); if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0 });
  }
  function close() { revision++; document.body.classList.remove('learning-mode'); const n = document.getElementById('learningView'); if (n) n.hidden = true; }
  window.EclipseLearningView = { open, close };
}());
