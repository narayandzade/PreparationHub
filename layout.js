(function () {
  const body = document.body;
  const byId = id => document.getElementById(id);
  const PIN_KEY = 'prep_q_pinned';
  const CLOSERS = new Set(['select-question', 'select-topic', 'go-home', 'open-plan', 'open-search-result', 'open-spin']);
  let autoOpened = false;
  let frame = 0;

  const store = {
    get: key => { try { return localStorage.getItem(key); } catch (_) { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} },
  };
  const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const isWide = () => window.matchMedia('(min-width: 900px)').matches;
  const isOpen = () => body.classList.contains('q-open');

  function setOpen(open, auto) {
    autoOpened = !!auto && open;
    body.classList.toggle('q-open', open);
    document.querySelectorAll('[data-action="toggle-questions"]').forEach(button => button.setAttribute('aria-expanded', String(open)));
  }

  function setPinned(pinned) {
    body.classList.toggle('q-pinned', pinned);
    store.set(PIN_KEY, pinned ? '1' : '0');
    const button = document.querySelector('[data-action="pin-questions"]');
    if (!button) return;
    button.classList.toggle('is-on', pinned);
    button.setAttribute('aria-pressed', String(pinned));
    button.title = pinned ? 'Float the list as a drawer' : 'Dock beside the answer';
  }

  function renderStrip() {
    frame = 0;
    const list = byId('questionList');
    const chips = byId('qChips');
    if (!list || !chips) return;
    const rows = Array.from(list.querySelectorAll('.question-row'));
    const previousScroll = chips.scrollLeft;
    let done = 0;
    chips.innerHTML = rows.map((row, index) => {
      const status = row.classList.contains('status-done') ? 'done' : row.classList.contains('status-reading') ? 'reading' : 'new';
      if (status === 'done') done++;
      const due = row.querySelector('.due-chip:not([hidden])');
      const title = row.querySelector('.question-row-title');
      const selected = row.classList.contains('is-selected');
      return `<button type="button" class="q-chip is-${status}${selected ? ' is-selected' : ''}${due ? ' is-due' : ''}" data-qid="${esc(row.dataset.id)}" title="${esc(title ? title.textContent : '')}">${index + 1}</button>`;
    }).join('');
    const selectedChip = chips.querySelector('.is-selected');
    chips.scrollLeft = selectedChip ? selectedChip.offsetLeft - (chips.clientWidth - selectedChip.offsetWidth) / 2 : previousScroll;
    byId('qCount').textContent = rows.length;
    byId('qProgress').textContent = rows.length ? `${done} of ${rows.length} done` : '';

    const needsList = !!list.querySelector('.search-hit, .search-count, .empty-state');
    if (needsList && !isOpen()) setOpen(true, true);
    else if (!needsList && autoOpened && isOpen()) setOpen(false);
  }

  function scheduleStrip() {
    if (!frame) frame = requestAnimationFrame(renderStrip);
  }

  document.addEventListener('click', event => {
    const element = event.target.closest('[data-action]');
    if (element && CLOSERS.has(element.dataset.action) && isOpen()) setOpen(false);
  }, true);

  document.addEventListener('click', event => {
    const chip = event.target.closest('.q-chip');
    if (chip) {
      const row = byId('question-row-' + chip.dataset.qid);
      if (row) row.click();
      return;
    }
    const element = event.target.closest('[data-action]');
    if (!element) return;
    const action = element.dataset.action;
    if (action === 'toggle-questions') setOpen(!isOpen());
    else if (action === 'close-questions') setOpen(false);
    else if (action === 'pin-questions') setPinned(!body.classList.contains('q-pinned'));
  });

  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (body.classList.contains('palette-open') || body.classList.contains('spin-open')) return;
    if (event.key === 'Escape') {
      if (isOpen()) setOpen(false);
      return;
    }
    if (event.key.toLowerCase() !== 'q') return;
    const target = event.target;
    const isTyping = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable || (target.closest && target.closest('.CodeMirror')));
    if (isTyping || body.classList.contains('modal-open') || body.classList.contains('swal2-shown')) return;
    if (!isWide() || byId('studyDesk').hidden) return;
    event.preventDefault();
    setOpen(!isOpen());
  });

  setPinned(store.get(PIN_KEY) === '1');
  new MutationObserver(scheduleStrip).observe(byId('questionList'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  renderStrip();
})();

(function (source) {
  const version = source ? new URL(source).search : '';
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = 'spin.css' + version;
  document.head.appendChild(style);
  const script = document.createElement('script');
  script.src = 'spin.js' + version;
  document.body.appendChild(script);
})(document.currentScript && document.currentScript.src);
document.addEventListener('hide.bs.modal', event => {
  if (event.target.contains(document.activeElement)) document.activeElement.blur();
});