(function () {
  const DATA_KEY = 'prep_cycle_v1';
  const QUIZ_KEY = 'prep_cycle_quiz';
  const OFF_KEY = 'prep_cycle_off';
  const MODE_KEY = 'prep_cycle_mode';
  const TOPIC_KEY = 'prep_cycle_topic';
  const view = { open: false, scope: 'all', id: null, revealed: false };

  const BEST_KEY = 'prep_cycle_best';
  const CHALLENGES = [
    'Explain it to a new joiner in simple words.',
    'Start with a real example, then the definition.',
    'Answer in three sentences only.',
    'Name one common mistake people make here.',
    'Answer it, then guess the follow-up question.',
    'Say when you would not use this.',
    'Give your answer in under 60 seconds.',
  ];
  const LEVEL_WEIGHT = { advanced: 5, intermediate: 3, beginner: 1 };
  const levelOf = question => (LEVEL_WEIGHT[question.difficulty] ? question.difficulty : 'intermediate');
  let clock = null;
  const session = { cards: 0, points: 0, combo: 0, note: '' };

  function score(mark, level) {
    session.note = '';
    if (mark === 's') { session.combo = 0; return; }
    session.combo = level === 'nailed' ? session.combo + 1 : level ? 0 : session.combo;
    session.points += level === 'nailed' ? 10 + (session.combo - 1) * 2 : level === 'shaky' ? 6 : level === 'missed' ? 3 : 2;
    session.cards++;
    if (session.points > (Number(storage.get(BEST_KEY)) || 0)) storage.set(BEST_KEY, String(session.points));
    if (session.cards % 5 === 0) {
      session.note = `${session.cards} questions done. Great momentum!`;
      burstConfetti(innerWidth / 2, innerHeight / 3, 60);
    } else if (session.combo >= 3) session.note = `${session.combo} nailed in a row!`;
  }

  function weighted(items, weightOf) {
    let ticket = Math.random() * items.reduce((sum, item) => sum + weightOf(item), 0);
    return items.find(item => (ticket -= weightOf(item)) <= 0) || items[items.length - 1];
  }

  function pick(items) {
    const levels = Object.keys(LEVEL_WEIGHT).filter(level => items.some(item => levelOf(item) === level));
    const level = weighted(levels, name => LEVEL_WEIGHT[name]);
    return weighted(items.filter(item => levelOf(item) === level), item => Math.max(0.5, priorityOf(item)));
  }

  function countDown() {
    if (document.hidden || !view.id) return;
    addStudySeconds(view.id, 1);
    paintStudyMeter();
  }

  const byTopic = () => view.scope !== 'all' && view.scope !== 'focus';
  const dataKey = () => (view.scope === 'focus' ? DATA_KEY + '_focus' : byTopic() ? DATA_KEY + '_topic' : DATA_KEY);
  const isWeak = question => isDue(question) || ['missed', 'shaky'].includes(getConf(question.id).level) || isStarred(question.id);

  function setScope(mode, topicId) {
    const wanted = topicId || storage.get(TOPIC_KEY);
    const topic = topicOf(wanted) || state.topics[0];
    view.scope = mode === 'focus' ? 'focus' : mode === 'topic' && topic ? String(topic.id) : 'all';
    const current = byTopic() ? 'topic' : view.scope;
    storage.set(MODE_KEY, current);
    if (byTopic()) storage.set(TOPIC_KEY, view.scope);
    overlay.querySelectorAll('[data-spin="mode"]').forEach(button => button.classList.toggle('is-active', button.dataset.mode === current));
    part('toggle').hidden = view.scope === 'focus';
    if (view.scope === 'focus') part('topics').hidden = true;
    draw();
  }

  function focusPool() {
    let data = load();
    if (data.day !== getDayKey()) data = { seen: {}, first: data.first, rounds: {}, current: {}, day: getDayKey(), ids: [] };
    data.ids = [...new Set([...(data.ids || []), ...allQuestions().filter(isWeak).map(question => String(question.id))])];
    save(data);
    const ids = new Set(data.ids);
    return allQuestions().filter(question => ids.has(String(question.id)));
  }

  function nextTopic() {
    const list = state.topics.filter(topic => getQuestions(topic.id).length);
    const index = list.findIndex(topic => String(topic.id) === view.scope);
    if (list.length) setScope('topic', String(list[(index + 1) % list.length].id));
  }

  function load() {
    let saved = null;
    try { saved = JSON.parse(storage.get(dataKey())); } catch (_) {}
    return Object.assign({ seen: {}, first: [], rounds: {}, current: {} }, saved || {});
  }
  const save = data => storage.set(dataKey(), JSON.stringify(data));
  function offTopics() {
    try { return new Set(JSON.parse(storage.get(OFF_KEY)) || []); } catch (_) { return new Set(); }
  }
  const pool = () => { if (view.scope === 'focus') return focusPool(); if (byTopic()) return getQuestions(view.scope); const off = offTopics(); return allQuestions().filter(question => !off.has(String(question.topic_id))); };
  const isQuiz = () => storage.get(QUIZ_KEY) === '1';

  const overlay = document.createElement('div');
  overlay.className = 'spin';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Recall roulette');
  overlay.innerHTML = `
    <div class="spin-box">
      <header class="spin-head">
        <span class="spin-dice"><i class="bi bi-dice-5-fill"></i></span>
        <h2>Recall roulette</h2>
        <div class="spin-modes" role="group" aria-label="Cycle type">
          <button type="button" data-spin="mode" data-mode="focus">Smart</button>
          <button type="button" data-spin="mode" data-mode="all">Mixed</button>
          <button type="button" data-spin="mode" data-mode="topic">By topic</button>
        </div>
        <button type="button" class="spin-toggle" data-spin="topics" aria-expanded="false"></button>
        <button type="button" class="spin-close" data-spin="close" aria-label="Close"><i class="bi bi-x-lg"></i></button>
      </header>
      <div class="spin-topics" hidden></div>
      <div class="spin-track"></div>
      <div class="spin-body" tabindex="-1"></div>
      <footer class="spin-foot"></footer>
    </div>`;
  document.body.appendChild(overlay);

  const part = name => overlay.querySelector('.spin-' + name);

  function paintTopics() {
    if (byTopic()) {
      const seen = load().seen;
      part('toggle').innerHTML = `<i class="bi bi-folder-fill"></i><span>${escapeHtml(topicOf(view.scope)?.name || 'Topic')}</span>`;
      part('topics').innerHTML = state.topics.map(topic => {
        const list = getQuestions(topic.id);
        const left = list.filter(question => !seen[question.id]).length;
        const picked = String(topic.id) === view.scope;
        return `<button type="button" class="spin-chip${picked ? ' is-on' : ''}" data-spin="pick" data-id="${topic.id}" aria-pressed="${picked}" style="--topic-color:${escapeHtml(topic.color)}"><i class="bi ${escapeHtml(topic.icon)}"></i>${escapeHtml(topic.name)}<small>${left}/${list.length} left</small></button>`;
      }).join('');
      return;
    }
    const off = offTopics();
    const on = state.topics.filter(topic => !off.has(String(topic.id))).length;
    part('toggle').innerHTML = `<i class="bi bi-funnel-fill"></i>Topics ${on}/${state.topics.length}`;
    part('topics').innerHTML = state.topics.map(topic => {
      const included = !off.has(String(topic.id));
      return `<button type="button" class="spin-chip${included ? ' is-on' : ''}" data-spin="topic" data-id="${topic.id}" aria-pressed="${included}" style="--topic-color:${escapeHtml(topic.color)}"><i class="bi ${included ? 'bi-check-circle-fill' : 'bi-plus-circle'}"></i>${escapeHtml(topic.name)}<small>${getQuestions(topic.id).length}</small></button>`;
    }).join('') + '<button type="button" class="spin-chip is-bulk" data-spin="every">Add all</button><button type="button" class="spin-chip is-bulk" data-spin="none">Remove all</button>';
  }

  function setOff(off) {
    storage.set(OFF_KEY, JSON.stringify([...off]));
    paintTopics();
    draw();
  }

  function toggleTopic(id) {
    const off = offTopics();
    if (!off.delete(id)) off.add(id);
    setOff(off);
  }

  function toggleTopics() {
    const panel = part('topics');
    panel.hidden = !panel.hidden;
    part('toggle').setAttribute('aria-expanded', String(!panel.hidden));
  }

  function paintTrack(data) {
    const list = pool();
    const done = list.filter(question => data.seen[question.id] === 'r').length;
    const skipped = list.filter(question => data.seen[question.id] === 's').length;
    const share = count => (list.length ? (count / list.length) * 100 : 0);
    part('track').innerHTML = `
      <div class="spin-bar"><i style="width:${share(done)}%"></i><b style="width:${share(skipped)}%"></b></div>
      <div class="spin-score">
        <span><i class="bi bi-lightning-charge-fill"></i><b>${session.points}</b> points</span>
        <span class="${session.combo > 1 ? 'is-hot' : ''}"><i class="bi bi-fire"></i><b>${session.combo}</b> combo</span>
        <span><i class="bi bi-trophy-fill"></i><b>${Number(storage.get(BEST_KEY)) || 0}</b> best</span>
        <span class="spin-goal" title="Next celebration">${Array.from({ length: 5 }, (_, index) => `<i class="${index < session.cards % 5 ? 'is-on' : ''}"></i>`).join('')}</span>
        <em aria-live="polite">${session.note}</em>
      </div>
      <div class="spin-counts">
        <span>Cycle ${data.rounds[view.scope] || 1}</span>
        <span class="is-done">${done} revised</span>
        <span class="is-skip">${skipped} skipped for next cycle</span>
        <span>${list.length - done - skipped} left</span>
        ${Object.keys(LEVEL_WEIGHT).map(level => `<span class="difficulty-tag is-${level}">${list.filter(question => !data.seen[question.id] && levelOf(question) === level).length} ${level}</span>`).join('')}
        <button type="button" class="spin-reset" data-spin="reset"><i class="bi bi-arrow-counterclockwise"></i><span>Reset ${byTopic() ? 'topic cycle' : 'cycle'}</span></button>
      </div>`;
  }

  function draw() {
    const list = pool();
    const data = load();
    const left = list.filter(question => !data.seen[question.id]);
    paintTopics();
    paintTrack(data);
    view.id = null;
    view.revealed = false;

    if (!left.length) {
      const skipped = list.filter(question => data.seen[question.id] === 's').length;
      part('body').innerHTML = list.length
        ? `<div class="spin-empty"><i class="bi bi-trophy-fill"></i><h3>Cycle complete</h3><p>${skipped ? `${plural(skipped, 'skipped question')} will come first in the next cycle.` : 'You revised every question without skipping.'}</p></div>`
        : `<div class="spin-empty"><i class="bi bi-inbox"></i><p>${view.scope === 'focus' ? 'Nothing is weak or due. Switch to Mixed to learn new questions.' : 'No questions to draw. Open Topics and add at least one that has questions.'}</p></div>`;
      part('foot').innerHTML = list.length ? '<button type="button" class="button button-primary button-large" data-spin="restart"><i class="bi bi-arrow-repeat"></i>Start next cycle</button>' : '';
      if (byTopic()) part('foot').insertAdjacentHTML('beforeend', '<button type="button" class="button button-soft button-large" data-spin="following"><i class="bi bi-arrow-right-circle"></i>Next topic</button>');
      return;
    }

    const carried = left.filter(question => data.first.includes(String(question.id)));
    const from = carried.length ? carried : left;
    let question = left.find(item => String(item.id) === String(data.current[view.scope]));
    if (!question) {
      question = pick(from);
      data.current[view.scope] = String(question.id);
      save(data);
    }
    view.id = String(question.id);
    render(question, data.first.includes(view.id));
  }

  function render(question, wasSkipped, keep) {
    const topic = topicOf(question.topic_id);
    const language = question.language || 'python';
    const points = question.points?.length ? `<h4 class="section-label"><i class="bi bi-lightbulb"></i>Key points</h4><div class="key-points">${question.points.map(point => `<div class="key-point"><span class="key-point-text">${escapeHtml(point)}</span></div>`).join('')}</div>` : '';
    const code = question.code_example ? `<div class="code-window"><div class="code-window-bar"><span class="code-window-language">${escapeHtml(LANGUAGE_LABELS[language] || language)}</span><button type="button" class="copy-button" data-action="copy-code"><i class="bi bi-clipboard"></i>Copy</button></div><pre><code>${highlightCode(question.code_example, language)}</code></pre></div>` : '';
    const body = part('body');
    if (!keep) view.challenge = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
    body.innerHTML = `
      <div class="spin-card" style="--topic-color:${escapeHtml(topic?.color || '#1fc9b7')}">
        <div class="spin-tags">
          <span class="reader-topic" style="--topic-color:${escapeHtml(topic?.color || '#1fc9b7')}"><i class="bi ${escapeHtml(topic?.icon || 'bi-folder')}"></i>${escapeHtml(topic?.name || '')}</span>
          <span class="difficulty-tag is-${escapeHtml(question.difficulty)}">${escapeHtml(question.difficulty)}</span>
          ${wasSkipped ? '<span class="reason-chip is-coral">Skipped last cycle</span>' : ''}
          <button type="button" class="spin-edit" data-action="edit-question" data-id="${question.id}"><i class="bi bi-pencil"></i>Edit</button>
          ${view.scope !== 'all' ? '' : `<button type="button" class="spin-drop" data-spin="drop" data-id="${question.topic_id}"><i class="bi bi-dash-circle"></i>Leave out this topic</button>`}
        </div>
        <p class="spin-challenge"><i class="bi bi-bullseye"></i>${view.challenge}</p>
        <h3 class="spin-question">${escapeHtml(question.question)}</h3>
        <div class="spin-answer" hidden>${buildAnswerHtml(question.answer, language)}${points}${code}</div>
      </div>`;
    body.querySelectorAll('.answer-content.is-rich').forEach(normalizeRichAnswer);
    highlightAnswerCode(body);
    body.scrollTop = keep ? keep.scroll : 0;
    body.focus({ preventScroll: true });

    if (keep) {
      view.revealed = keep.revealed;
      part('answer').hidden = !keep.revealed;
      paintFoot();
      return;
    }

    const dice = part('dice');
    dice.classList.remove('is-rolling');
    void dice.offsetWidth;
    dice.classList.add('is-rolling');

    if (isQuiz()) paintFoot(); else reveal();
  }

  function paintFoot() {
    const rating = view.revealed
      ? `<div class="recall-buttons">${Object.entries(CONF_META).map(([level, meta]) => `<button type="button" class="recall-btn is-${level}" data-spin="rate" data-level="${level}"><i class="bi ${meta.icon}"></i>${meta.label}<kbd>${meta.key}</kbd></button>`).join('')}</div>`
      : '<button type="button" class="button button-primary" data-spin="reveal"><i class="bi bi-eye"></i>Reveal answer<kbd>Space</kbd></button>';
    part('foot').innerHTML = `
      <button type="button" class="button button-ghost" data-spin="skip"><i class="bi bi-skip-forward-fill"></i>Skip<kbd>X</kbd></button>
      ${rating}
      <button type="button" class="button button-soft" data-spin="next"><i class="bi bi-shuffle"></i>Next random<kbd>N</kbd></button>
      <label class="spin-quiz"><input type="checkbox"${isQuiz() ? ' checked' : ''}>Hide answer first</label>`;
  }

  function reveal() {
    if (!view.id || view.revealed) return;
    view.revealed = true;
    part('answer').hidden = false;
    bumpRead(view.id);
    paintFoot();
  }

  async function refreshCard(id) {
    if (!view.open) return false;
    const response = await apiRequest('get_question', 'GET', null, { id });
    const question = findQuestion(id);
    if (!response.success || !question) return false;
    Object.assign(question, response.data);
    getQuestions(question.topic_id).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
    view.edited = true;
    if (view.id === String(id)) {
      const keep = { revealed: view.revealed, scroll: part('body').scrollTop };
      paintTrack(load());
      render(question, load().first.includes(view.id), keep);
    }
    return true;
  }

  function resolve(mark, level) {
    if (!view.id) return;
    score(mark, level);
    const data = load();
    data.seen[view.id] = mark;
    data.first = data.first.filter(id => id !== view.id);
    delete data.current[view.scope];
    save(data);
    draw();
  }

  function rate(level) {
    if (!view.revealed || !CONF_META[level]) return;
    rateQuestion(view.id, level);
    resolve('r', level);
  }

  function restart() {
    const data = load();
    (view.scope === 'all' ? allQuestions() : pool()).forEach(question => {
      const id = String(question.id);
      if (data.seen[id] === 's' && !data.first.includes(id)) data.first.push(id);
      delete data.seen[id];
    });
    data.rounds[view.scope] = (data.rounds[view.scope] || 1) + 1;
    save(data);
    draw();
  }

  function reset(button) {
    if (!button.classList.contains('is-armed')) {
      const label = button.querySelector('span');
      const original = label.textContent;
      button.classList.add('is-armed');
      label.textContent = 'Click again to reset';
      setTimeout(() => { button.classList.remove('is-armed'); label.textContent = original; }, 3000);
      return;
    }
    const data = load();
    const ids = (view.scope === 'all' ? allQuestions() : pool()).map(question => String(question.id));
    ids.forEach(id => { delete data.seen[id]; });
    data.first = data.first.filter(id => !ids.includes(id));
    delete data.rounds[view.scope];
    delete data.current[view.scope];
    save(data);
    draw();
    showToast('success', 'Cycle reset');
  }

  function open(mode) {
    if (view.open || document.body.classList.contains('modal-open')) return;
    closePalette();
    closeRail();
    stopStudyTimer();
    view.open = true;
    view.edited = false;
    document.body.classList.add('spin-open');
    Object.assign(session, { cards: 0, points: 0, combo: 0, note: '' });
    part('topics').hidden = true;
    part('toggle').setAttribute('aria-expanded', 'false');
    overlay.hidden = false;
    clearInterval(clock);
    clock = setInterval(countDown, 1000);
    setScope(mode || storage.get(MODE_KEY) || 'all', state.activeTopic ? String(state.activeTopic.id) : null);
  }

  function close() {
    view.open = false;
    document.body.classList.remove('spin-open');
    clearInterval(clock);
    overlay.hidden = true;
    renderTopicList();
    refreshAggregates();
    if (!$('welcomeScreen').hidden) renderDashboard();
    else if (view.edited && state.activeTopic && !state.isSearching) renderQuestionList();
    else if (state.selectedQuestionId && !$('readerContent').hidden) startStudyTimer(state.selectedQuestionId);
  }

  const commands = {
    close,
    reveal,
    restart,
    skip: () => resolve('s'),
    next: () => resolve('r'),
    rate: element => rate(element.dataset.level),
    topics: toggleTopics,
    mode: element => setScope(element.dataset.mode),
    pick: element => setScope('topic', element.dataset.id),
    following: nextTopic,
    reset,
    topic: element => toggleTopic(element.dataset.id),
    drop: element => toggleTopic(element.dataset.id),
    every: () => setOff(new Set()),
    none: () => setOff(new Set(state.topics.map(topic => String(topic.id)))),
  };

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-action="open-spin"]');
    if (trigger) { open(trigger.dataset.mode); return; }
    const element = event.target.closest('[data-spin]');
    if (element) commands[element.dataset.spin]?.(element);
  });

  overlay.addEventListener('change', event => {
    if (event.target.closest('.spin-quiz')) {
      storage.set(QUIZ_KEY, event.target.checked ? '1' : '0');
    }
  });

  window.openSpin = open;
  window.refreshSpinCard = refreshCard;

  window.addEventListener('keydown', event => {
    const target = event.target;
    const key = event.key.toLowerCase();
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    if (!view.open) {
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable || target.closest?.('.CodeMirror');
      const blocked = palette.open || document.body.classList.contains('modal-open') || document.body.classList.contains('swal2-shown');
      if (key === 'r' && !modified && !isTyping && !blocked) { event.preventDefault(); open(); }
      return;
    }
    const classes = document.body.classList;
    if (classes.contains('modal-open') || (classes.contains('swal2-shown') && !classes.contains('swal2-toast-shown'))) return;
    event.stopPropagation();
    if (modified || event.repeat) return;
    if (key === ' ' && target.tagName !== 'BUTTON' && target.tagName !== 'INPUT') { if (!view.revealed) { event.preventDefault(); reveal(); } return; }
    if (key === 'n') resolve('r');
    else if (key === 'x') resolve('s');
    else {
      const level = Object.keys(CONF_META).find(name => CONF_META[name].key === key);
      if (level) rate(level);
    }
  }, true);
})();