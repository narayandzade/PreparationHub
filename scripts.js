const API_ENDPOINT = 'backend.php';
const READY_SET_TARGET = 3;
const REVIEW_DAYS = [1, 2, 4, 8, 16];
const DAY_MS = 86400000;
const HEAT_WEEKS = 12;
const DAILY_GOAL_SECONDS = 1200;

const STORAGE_KEYS = {
    activeTopic: 'prep_active_topic',
    difficultyFilter: 'prep_active_filter',
    statusFilter: 'prep_status_filter',
    smartFilter: 'prep_smart_filter',
    smartOrder: 'prep_smart_order',
    listScroll: 'prep_scroll_pos_',
    openQuestions: 'prep_open_map',
    theme: 'prep_theme',
    practiceMode: 'prep_practice_mode',
    focusMode: 'prep_focus_mode',
    railCollapsed: 'prep_rail_collapsed',
    reads: 'prep_reads_',
    lastRead: 'prep_lastread_',
    sets: 'prep_sets_',
    time: 'prep_time_',
    day: 'prep_day_',
    conf: 'prep_conf_',
    star: 'prep_star_',
    note: 'prep_note_',
    mockBest: 'prep_mock_best',
    mockRuns: 'prep_mock_runs',
};

const STATUS_NEXT = { new: 'reading', reading: 'done', done: 'new' };

const STATUS_META = {
    new: { label: 'New', icon: 'bi-circle' },
    reading: { label: 'Reading', icon: 'bi-book-half' },
    done: { label: 'Done', icon: 'bi-check-circle-fill' },
};

const CONF_META = {
    missed: { label: 'Missed', icon: 'bi-emoji-frown', weight: 0, key: '1' },
    shaky: { label: 'Shaky', icon: 'bi-emoji-neutral', weight: 0.4, key: '2' },
    nailed: { label: 'Nailed it', icon: 'bi-emoji-smile', weight: 1, key: '3' },
};

const LANGUAGE_LABELS = { python: 'Python', javascript: 'JavaScript', php: 'PHP', sql: 'SQL', bash: 'Bash', java: 'Java', text: 'Text' };
const EDITOR_MODES = { python: 'python', javascript: 'javascript', php: 'php', sql: 'sql', bash: 'shell', java: 'text/x-java', text: null };
const HIGHLIGHT_LANGUAGES = ['python', 'javascript', 'php', 'sql', 'bash', 'java', 'xml', 'css', 'json'];
const CONFETTI_COLORS = ['#1fc9b7', '#f2b138', '#ee8a6c', '#2f3a4a', '#4fb872', '#e5604f'];
const ACCENT_BUTTON_COLOR = '#10a798';

const PIPE_ROW = /^\s*\|.*\|\s*$/;
const PIPE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const TIPS = [
    'Answer out loud first. If you cannot say it, you do not know it yet.',
    'Three sets turn a question into a habit. Spread them over different days.',
    'Rate your recall honestly. Missed questions come back sooner.',
    'Practice mode hides the answer until you decide to reveal it.',
    'Star the questions you dread. They jump the queue in your plan.',
    'Short sessions every day beat one long cram.',
    'Press Ctrl K to jump to any question, topic or action.',
    'Run a mock interview to test recall under a timer.',
];

const state = {
    topics: [],
    activeTopic: null,
    selectedQuestionId: null,
    statusFilter: 'all',
    difficultyFilter: 'all',
    smartFilter: 'all',
    smartOrder: false,
    rank: null,
    questionCache: {},
    isSearching: false,
    practiceMode: false,
    focusMode: false,
    railCollapsed: false,
};

const studyTimer = { questionId: null, intervalId: null, sessionSeconds: 0, tickCount: 0, estimateSeconds: 60 };
const mock = { active: false, config: { scope: 'all', count: 5, seconds: 120, pick: 'smart' }, queue: [], index: 0, results: [], timerId: null, remaining: 0, revealed: false, startedAt: 0 };
const palette = { open: false, items: [], index: 0 };

let codeEditor = null;
let answerEditor = null;
let searchTimeout = null;
let deferredInstallPrompt = null;
let tipTimer = null;
let tipIndex = 0;
const noteTimers = {};

const $ = id => document.getElementById(id);
const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const storage = {
    get: key => { try { return localStorage.getItem(key); } catch (_) { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} },
    remove: key => { try { localStorage.removeItem(key); } catch (_) {} },
};

async function apiRequest(action, method = 'GET', body = null, params = {}) {
    const url = new URL(API_ENDPOINT, location.href);
    url.searchParams.set('action', action);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    const options = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) options.body = JSON.stringify(body);
    try {
        const response = await fetch(url, options);
        return await response.json();
    } catch (_) {
        return { success: false, message: 'Network error. Check your connection and try again.' };
    }
}

function escapeHtml(value) {
    if (!value) return '';
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function setText(id, value) {
    const element = $(id);
    if (element && element.textContent !== String(value)) element.textContent = value;
}

function showToast(icon, title) {
    Swal.fire({ toast: true, position: 'top-end', icon, title, timer: icon === 'error' ? 2200 : 1800, showConfirmButton: false });
}

const isSplitView = () => window.matchMedia('(min-width: 900px)').matches;
const isWideScreen = () => window.matchMedia('(min-width: 1200px)').matches;
const shuffle = list => { const copy = list.slice(); for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; };
const startOfDay = value => { const date = new Date(value); date.setHours(0, 0, 0, 0); return date.getTime(); };
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function animateNumber(element, target, duration = 900) {
    if (!element) return;
    target = Number(target) || 0;
    if (prefersReducedMotion() || target === 0) { element.textContent = target; return; }
    const startTime = performance.now();
    const step = now => {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = Math.round(target * eased);
        if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

/* ---------- code highlighting and rich answers ---------- */

function highlightCode(text, language) {
    if (!window.hljs) return escapeHtml(text);
    try {
        if (language && language !== 'text' && hljs.getLanguage(language)) return hljs.highlight(text, { language, ignoreIllegals: true }).value;
        const subset = HIGHLIGHT_LANGUAGES.filter(name => hljs.getLanguage(name));
        return hljs.highlightAuto(text, subset).value;
    } catch (_) {
        return escapeHtml(text);
    }
}

function highlightAnswerCode(root) {
    root.querySelectorAll('.answer-content.is-rich').forEach(answer => {
        const language = answer.dataset.language || '';
        answer.querySelectorAll('pre').forEach(block => {
            if (block.dataset.highlighted) return;
            const text = (block.textContent || '').replace(/\n+$/, '');
            if (!text.trim()) return;
            block.innerHTML = highlightCode(text, language);
            block.dataset.highlighted = '1';
        });
    });
}

function cleanAnswerHtml(html) {
    if (!html) return '';
    const container = document.createElement('div');
    container.innerHTML = html;
    container.querySelectorAll('pre').forEach(block => {
        block.textContent = (block.textContent || '').replace(/\n+$/, '');
        block.className = 'ql-syntax';
        block.setAttribute('spellcheck', 'false');
        block.removeAttribute('data-highlighted');
    });
    return container.innerHTML;
}

function refreshAnswerEditorHighlight() {
    if (!answerEditor) return;
    try {
        const syntax = answerEditor.getModule('syntax');
        if (syntax && typeof syntax.highlight === 'function') syntax.highlight(null, true);
    } catch (_) {}
}

/* ---------- theme ---------- */

function applyTheme(theme, animate) {
    const root = document.documentElement;
    if (animate) {
        root.classList.add('is-theme-changing');
        setTimeout(() => root.classList.remove('is-theme-changing'), 450);
    }
    root.setAttribute('data-theme', theme);
    storage.set(STORAGE_KEYS.theme, theme);
    document.querySelectorAll('.theme-opt').forEach(button => {
        const active = button.dataset.themeValue === theme;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
    });
    const meta = $('themeColorMeta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1c1e25' : '#2f3a4a');
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
}

/* ---------- per-question memory (localStorage) ---------- */

const statusOf = question => (STATUS_META[question?.status] ? question.status : 'new');

function purgeLegacyLocalStatuses() {
    try {
        Object.keys(localStorage).filter(key => /^prep_status_\d+$/.test(key)).forEach(key => localStorage.removeItem(key));
    } catch (_) {}
}

const getReads = id => parseInt(storage.get(STORAGE_KEYS.reads + id)) || 0;
const getLastRead = id => parseInt(storage.get(STORAGE_KEYS.lastRead + id)) || 0;
const getSets = id => parseInt(storage.get(STORAGE_KEYS.sets + id)) || 0;
const getTime = id => parseInt(storage.get(STORAGE_KEYS.time + id)) || 0;
const isStarred = id => storage.get(STORAGE_KEYS.star + id) === '1';
const getNote = id => storage.get(STORAGE_KEYS.note + id) || '';

function getConf(id) {
    try {
        const saved = JSON.parse(storage.get(STORAGE_KEYS.conf + id));
        if (saved && CONF_META[saved.l]) return { level: saved.l, at: saved.t || 0 };
    } catch (_) {}
    return { level: null, at: 0 };
}

function saveConf(id, level) {
    storage.set(STORAGE_KEYS.conf + id, JSON.stringify({ l: level, t: Date.now() }));
}

function addStudySeconds(id, seconds) {
    if (!seconds || seconds < 1) return;
    storage.set(STORAGE_KEYS.time + id, String(getTime(id) + seconds));
    const dayKey = STORAGE_KEYS.day + getDayKey();
    storage.set(dayKey, String((parseInt(storage.get(dayKey)) || 0) + seconds));
}

function formatClock(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const minuteText = hours ? String(minutes).padStart(2, '0') : String(minutes);
    return (hours ? hours + ':' : '') + minuteText + ':' + String(seconds).padStart(2, '0');
}

function formatShort(totalSeconds) {
    if (totalSeconds < 60) return totalSeconds + 's';
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function formatRelativeDay(timestamp) {
    if (!timestamp) return 'never';
    const days = Math.round((startOfDay(Date.now()) - startOfDay(timestamp)) / DAY_MS);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    return days + ' days ago';
}

function describeSetLevel(sets) {
    if (sets >= READY_SET_TARGET) return 'Interview ready';
    if (sets === 2) return 'Getting solid';
    if (sets === 1) return 'Learning';
    return 'Not revised yet';
}

function getDayKey(date = new Date()) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

const getDaySeconds = date => parseInt(storage.get(STORAGE_KEYS.day + getDayKey(date))) || 0;

function getStreakDays() {
    const date = new Date();
    if (!getDaySeconds(date)) date.setDate(date.getDate() - 1);
    let streak = 0;
    while (getDaySeconds(date) > 0) {
        streak++;
        date.setDate(date.getDate() - 1);
    }
    return streak;
}

/* ---------- smart engine: spaced review, priority, readiness ---------- */

function getQuestions(topicId) {
    return state.questionCache[topicId] || [];
}

const allQuestions = () => Object.values(state.questionCache).flat();
const findQuestion = id => allQuestions().find(question => String(question.id) === String(id));
const topicOf = topicId => state.topics.find(topic => String(topic.id) === String(topicId));

const lastTouch = question => Math.max(getLastRead(question.id), getConf(question.id).at || 0);

function effectiveLevel(question) {
    const conf = getConf(question.id).level;
    let level = getSets(question.id);
    if (conf === 'nailed') level += 1;
    else if (conf === 'shaky') level -= 1;
    else if (conf === 'missed') level -= 2;
    return Math.max(0, Math.min(REVIEW_DAYS.length - 1, level));
}

function nextReviewAt(question) {
    const touched = lastTouch(question);
    return touched ? startOfDay(touched) + REVIEW_DAYS[effectiveLevel(question)] * DAY_MS : 0;
}

function isDue(question) {
    const at = nextReviewAt(question);
    return !!at && startOfDay(Date.now()) >= at;
}

function reviewLabel(question) {
    const at = nextReviewAt(question);
    if (!at) return { text: 'Not started', cls: 'is-new' };
    const days = Math.round((at - startOfDay(Date.now())) / DAY_MS);
    if (days < 0) return { text: `Overdue ${days * -1}d`, cls: 'is-due' };
    if (days === 0) return { text: 'Due today', cls: 'is-due' };
    if (days === 1) return { text: 'Review tomorrow', cls: 'is-later' };
    return { text: `Review in ${days}d`, cls: 'is-later' };
}

function priorityOf(question) {
    const status = statusOf(question);
    const sets = getSets(question.id);
    const conf = getConf(question.id).level;
    let score = status === 'new' ? 3 : status === 'reading' ? 2 : 0.5;
    score += Math.max(0, READY_SET_TARGET - sets) * 1.2;
    const touched = lastTouch(question);
    score += touched ? Math.min(14, (Date.now() - touched) / DAY_MS) * 0.35 : 5;
    if (conf === 'missed') score += 4;
    else if (conf === 'shaky') score += 2;
    else if (conf === 'nailed') score -= 1.5;
    if (isDue(question)) score += 2.5;
    if (question.difficulty === 'advanced') score += 0.5;
    if (isStarred(question.id)) score += 2;
    return score;
}

function reasonOf(question) {
    const conf = getConf(question.id).level;
    if (conf === 'missed') return { text: 'Missed last time', cls: 'is-red' };
    if (isDue(question)) return { text: 'Due for review', cls: 'is-teal' };
    if (conf === 'shaky') return { text: 'Felt shaky', cls: 'is-yellow' };
    if (isStarred(question.id)) return { text: 'Starred', cls: 'is-coral' };
    if (statusOf(question) === 'new') return { text: 'Not started', cls: 'is-grey' };
    return { text: 'Keep it warm', cls: 'is-grey' };
}

function questionReadiness(question) {
    const sets = Math.min(getSets(question.id) / READY_SET_TARGET, 1);
    const status = { new: 0, reading: 0.4, done: 1 }[statusOf(question)];
    const conf = getConf(question.id).level;
    const confidence = conf ? CONF_META[conf].weight : sets;
    return Math.round((sets * 0.5 + status * 0.2 + confidence * 0.3) * 100);
}

const averageReadiness = questions => (questions.length ? Math.round(questions.reduce((sum, question) => sum + questionReadiness(question), 0) / questions.length) : 0);
const topicReadiness = topicId => averageReadiness(getQuestions(topicId));
const readyCount = questions => questions.filter(question => getSets(question.id) >= READY_SET_TARGET).length;

function getVisibleQuestions() {
    let questions = getQuestions(state.activeTopic?.id);
    if (state.difficultyFilter !== 'all') questions = questions.filter(question => question.difficulty === state.difficultyFilter);
    if (state.statusFilter !== 'all') questions = questions.filter(question => statusOf(question) === state.statusFilter);
    if (state.smartFilter === 'due') questions = questions.filter(isDue);
    else if (state.smartFilter === 'starred') questions = questions.filter(question => isStarred(question.id));
    else if (state.smartFilter === 'weak') questions = questions.filter(question => ['missed', 'shaky'].includes(getConf(question.id).level));
    if (state.smartOrder) {
        if (!state.rank) {
            state.rank = {};
            questions.slice().sort((a, b) => priorityOf(b) - priorityOf(a)).forEach((question, index) => { state.rank[question.id] = index; });
        }
        questions = questions.slice().sort((a, b) => (state.rank[a.id] ?? 1e9) - (state.rank[b.id] ?? 1e9));
    }
    return questions;
}

function estimateReadSeconds(question) {
    const stripTags = text => String(text || '').replace(/<[^>]*>/g, ' ');
    const points = Array.isArray(question?.points) ? question.points.join(' ') : '';
    const words = (stripTags(question?.answer) + ' ' + stripTags(question?.description) + ' ' + points).split(/\s+/).filter(Boolean).length;
    return Math.max(20, Math.round((words / 180) * 60));
}

function formatReadEstimate(question) {
    const seconds = estimateReadSeconds(question);
    return seconds < 60 ? `about ${seconds}s` : `about ${Math.ceil(seconds / 60)} min`;
}

/* ---------- study timer ---------- */

function startStudyTimer(questionId) {
    stopStudyTimer();
    studyTimer.questionId = questionId;
    studyTimer.sessionSeconds = 0;
    studyTimer.tickCount = 0;
    studyTimer.estimateSeconds = estimateReadSeconds(findQuestion(questionId));
    studyTimer.intervalId = setInterval(tickStudyTimer, 1000);
    paintStudyBar(questionId);
}

function stopStudyTimer() {
    if (studyTimer.intervalId) clearInterval(studyTimer.intervalId);
    studyTimer.intervalId = null;
    studyTimer.questionId = null;
}

function tickStudyTimer() {
    if (document.hidden || !studyTimer.questionId || mock.active) return;
    studyTimer.sessionSeconds++;
    studyTimer.tickCount++;
    addStudySeconds(studyTimer.questionId, 1);
    paintStudyBar(studyTimer.questionId, true);
    paintStudyMeter();
    if (studyTimer.tickCount % 10 === 0 && state.activeTopic) renderTopicStats(state.activeTopic.id);
}

function paintStudyMeter() {
    const streak = getStreakDays();
    const today = getDaySeconds(new Date());
    setText('streakCount', streak);
    setText('todayTime', formatShort(today));
    setText('railStreak', streak);
    setText('railToday', formatShort(today));
}

function paintStudyBar(id, isLive) {
    const bar = $('study-bar-' + id);
    if (!bar) return;
    const setField = (name, value) => {
        const element = bar.querySelector(`[data-field="${name}"]`);
        if (element && element.textContent !== String(value)) element.textContent = value;
    };
    const question = findQuestion(id);
    const isTimed = String(studyTimer.questionId) === String(id);
    const session = isTimed ? studyTimer.sessionSeconds : 0;
    const estimate = isTimed ? studyTimer.estimateSeconds : estimateReadSeconds(question);
    setField('session', formatClock(session));
    setField('estimate', `of ${formatReadEstimate(question)}`);
    setField('total', formatClock(getTime(id)));
    setField('sets', getSets(id));
    setField('level', describeSetLevel(getSets(id)));
    setField('opens', getReads(id));
    setField('last', 'last read ' + formatRelativeDay(getLastRead(id)));
    const progress = bar.querySelector('[data-field="bar"]');
    if (progress) {
        const percent = Math.min(100, Math.round((session / estimate) * 100));
        progress.style.width = percent + '%';
        progress.classList.toggle('is-full', percent >= 100);
    }
    if (!isLive) paintQuestionBadges(id);
}

function buildPips(sets) {
    let markup = '';
    for (let index = 0; index < READY_SET_TARGET; index++) markup += `<i class="pip${index < sets ? ' is-on' : ''}"></i>`;
    return markup;
}

function paintQuestionBadges(id, shouldBump) {
    const question = findQuestion(id);
    const sets = getSets(id);
    const reads = getReads(id);
    const pips = document.querySelector(`[data-pips-for="${id}"]`);
    const readCount = document.querySelector(`[data-reads-for="${id}"]`);
    if (pips) {
        pips.innerHTML = buildPips(sets);
        pips.title = `${sets} completed ${sets === 1 ? 'set' : 'sets'} · ${describeSetLevel(sets)}`;
        if (shouldBump) {
            pips.classList.remove('is-bumping');
            void pips.offsetWidth;
            pips.classList.add('is-bumping');
        }
    }
    if (readCount) {
        readCount.classList.toggle('is-zero', !reads);
        readCount.innerHTML = `<i class="bi bi-eye"></i>${reads}`;
    }
    if (!question) return;
    const dueChip = document.querySelector(`[data-due-for="${id}"]`);
    if (dueChip) dueChip.hidden = !isDue(question);
    const dot = document.querySelector(`[data-conf-for="${id}"]`);
    if (dot) {
        const level = getConf(id).level;
        dot.hidden = !level;
        dot.className = `conf-dot${level ? ' is-' + level : ''}`;
        dot.title = level ? `Last recall: ${CONF_META[level].label}` : '';
    }
    const star = document.querySelector(`[data-row-star="${id}"]`);
    if (star) star.hidden = !isStarred(id);
    const review = document.querySelector(`[data-review-for="${id}"]`);
    if (review) {
        const label = reviewLabel(question);
        review.className = `review-chip ${label.cls}`;
        review.querySelector('span').textContent = label.text;
    }
}

function completeSet(id, event) {
    storage.set(STORAGE_KEYS.sets + id, String(getSets(id) + 1));
    paintStudyBar(id);
    paintQuestionBadges(id, true);
    const question = findQuestion(id);
    if (question && statusOf(question) === 'new') setStatus(id, 'reading');
    if (state.activeTopic) renderTopicStats(state.activeTopic.id);
    refreshAggregates();
    const sets = getSets(id);
    showToast('success', `Set ${sets} complete. ${describeSetLevel(sets)}`);
    if (sets === READY_SET_TARGET) burstConfetti(event.clientX, event.clientY);
}

function bumpRead(id) {
    storage.set(STORAGE_KEYS.reads + id, String(getReads(id) + 1));
    storage.set(STORAGE_KEYS.lastRead + id, String(Date.now()));
    paintStudyBar(id);
    if (state.activeTopic) renderTopicStats(state.activeTopic.id);
}

/* ---------- recall rating and stars ---------- */

function paintRecall(id) {
    const level = getConf(id).level;
    document.querySelectorAll(`[data-recall-for="${id}"] .recall-btn`).forEach(button => {
        button.classList.toggle('is-picked', button.dataset.level === level);
    });
}

function rateQuestion(id, level) {
    const question = findQuestion(id);
    if (!question || !CONF_META[level]) return;
    saveConf(id, level);
    if (statusOf(question) === 'new') setStatus(id, 'reading');
    paintRecall(id);
    paintQuestionBadges(id, true);
    refreshAggregates();
    const label = reviewLabel(question);
    showToast(level === 'missed' ? 'warning' : 'success', `${CONF_META[level].label}. ${label.text}`);
    if (level === 'nailed') {
        const button = document.querySelector(`[data-recall-for="${id}"] [data-level="nailed"]`);
        if (button) { const box = button.getBoundingClientRect(); burstConfetti(box.left + box.width / 2, box.top, 14); }
    }
}

function toggleStar(id) {
    if (!id) return;
    if (isStarred(id)) storage.remove(STORAGE_KEYS.star + id); else storage.set(STORAGE_KEYS.star + id, '1');
    const on = isStarred(id);
    document.querySelectorAll(`[data-star-for="${id}"]`).forEach(button => {
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
        button.innerHTML = `<i class="bi ${on ? 'bi-star-fill' : 'bi-star'}"></i>`;
        button.classList.remove('is-pop');
        void button.offsetWidth;
        button.classList.add('is-pop');
    });
    paintQuestionBadges(id);
    showToast('success', on ? 'Starred. It will rank higher in your plan.' : 'Star removed');
}

function getOpenQuestionMap() {
    try { return JSON.parse(storage.get(STORAGE_KEYS.openQuestions)) || {}; } catch (_) { return {}; }
}

function saveOpenQuestion(topicId, questionId) {
    const map = getOpenQuestionMap();
    if (questionId) map[topicId] = String(questionId); else delete map[topicId];
    storage.set(STORAGE_KEYS.openQuestions, JSON.stringify(map));
}

const getSavedOpenQuestion = topicId => getOpenQuestionMap()[topicId] || null;

function burstConfetti(x, y, amount = 44) {
    if (prefersReducedMotion()) return;
    const originX = x || innerWidth / 2;
    const originY = y || 160;
    for (let index = 0; index < amount; index++) {
        const piece = document.createElement('i');
        piece.className = 'confetti-piece';
        const angle = Math.random() * Math.PI * 2;
        const distance = 90 + Math.random() * 190;
        piece.style.left = originX + 'px';
        piece.style.top = originY + 'px';
        piece.style.background = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
        piece.style.setProperty('--drift-x', Math.cos(angle) * distance + 'px');
        piece.style.setProperty('--drift-y', Math.sin(angle) * distance - 60 + 'px');
        piece.style.setProperty('--spin', Math.round(Math.random() * 720 - 360) + 'deg');
        piece.style.animationDelay = Math.random() * 120 + 'ms';
        document.body.appendChild(piece);
        setTimeout(() => piece.remove(), 1800);
    }
}

/* ---------- status ---------- */

function paintStatusControls(id, status) {
    const meta = STATUS_META[status] || STATUS_META.new;
    document.querySelectorAll(`[data-status-button="${id}"]`).forEach(button => {
        const isLarge = button.classList.contains('is-large');
        const isStudy = button.classList.contains('study-status');
        button.dataset.status = status;
        button.className = `status-chip is-${status}${isLarge ? ' is-large' : ''}${isStudy ? ' study-status' : ''}`;
        button.innerHTML = `<i class="bi ${meta.icon}"></i><span>${meta.label}</span>`;
        button.title = `Mark as ${STATUS_NEXT[status]}`;
    });
    const row = $('question-row-' + id);
    if (row) {
        row.classList.remove('status-new', 'status-reading', 'status-done');
        row.classList.add('status-' + status);
    }
}

async function setStatus(id, next) {
    const question = findQuestion(id);
    const previous = question ? statusOf(question) : 'new';
    const topicId = question?.topic_id ?? state.activeTopic?.id;
    if (question) question.status = next;
    paintStatusControls(id, next);
    updateTopicProgress(topicId);

    const response = await apiRequest('update_status', 'POST', { id, status: next });
    const saved = !response || response.success !== false;
    if (!saved) {
        if (question) question.status = previous;
        paintStatusControls(id, previous);
        updateTopicProgress(topicId);
        showToast('error', 'Could not save status');
    }
    return saved;
}

async function cycleStatus(id, current, event) {
    const next = STATUS_NEXT[current] || 'new';
    const originX = event.clientX;
    const originY = event.clientY;
    const saving = setStatus(id, next);

    document.querySelectorAll(`[data-status-button="${id}"]`).forEach(button => {
        button.classList.add('is-swapping');
        setTimeout(() => button.classList.remove('is-swapping'), 420);
    });
    const row = $('question-row-' + id);
    if (row) {
        row.classList.add('is-flashing');
        setTimeout(() => row.classList.remove('is-flashing'), 700);
    }
    if (next === 'done') {
        const questions = getQuestions(state.activeTopic?.id);
        if (questions.length && questions.every(question => statusOf(question) === 'done')) burstConfetti(originX, originY);
    }
    if (!(await saving)) return;
    if (state.statusFilter !== 'all' && next !== state.statusFilter) removeQuestionRow(id);
}

function removeQuestionRow(id) {
    const row = $('question-row-' + id);
    if (!row) return;
    const wasSelected = String(state.selectedQuestionId) === String(id);
    const neighbour = [row.nextElementSibling, row.previousElementSibling].find(sibling => sibling && sibling.classList.contains('question-row'));
    row.classList.add('is-leaving');
    setTimeout(() => {
        row.remove();
        const list = $('questionList');
        if (!list.querySelector('.question-row')) { renderQuestionList(); return; }
        renumberQuestionRows();
        if (!wasSelected) { paintReaderPosition(); return; }
        if (neighbour && neighbour.isConnected && isSplitView()) selectQuestion(neighbour.dataset.id, { countRead: false });
        else closeReader();
    }, 320);
}

function renumberQuestionRows() {
    $('questionList').querySelectorAll('.question-row').forEach((row, index) => {
        const number = row.querySelector('.question-row-number');
        if (number) number.textContent = index + 1;
    });
}

/* ---------- topic stats, rail and dashboard ---------- */

function renderTopicStats(topicId) {
    const box = $('topicStats');
    if (!box) return;
    const questions = state.questionCache[topicId];
    if (!questions) { box.innerHTML = ''; return; }
    let newCount = 0, readingCount = 0, doneCount = 0, setCount = 0, seconds = 0, dueCount = 0;
    questions.forEach(question => {
        const status = statusOf(question);
        if (status === 'done') doneCount++; else if (status === 'reading') readingCount++; else newCount++;
        setCount += getSets(question.id);
        seconds += getTime(question.id);
        if (isDue(question)) dueCount++;
    });
    const percent = averageReadiness(questions);

    if (!box.querySelector('.ring-value')) {
        box.innerHTML = `
            <div class="progress-ring" title="Topic readiness">
                <svg viewBox="0 0 44 44" aria-hidden="true">
                    <circle class="ring-track" cx="22" cy="22" r="18"></circle>
                    <circle class="ring-value" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="0 100"></circle>
                </svg>
                <span class="ring-label"></span>
            </div>
            <div class="stat-chips">
                <span class="stat-chip stat-chip-done" title="Questions marked done"><i class="bi bi-check-circle-fill"></i><b data-metric="done"></b></span>
                <span class="stat-chip stat-chip-reading" title="Questions being read"><i class="bi bi-book-half"></i><b data-metric="reading"></b></span>
                <span class="stat-chip stat-chip-new" title="New questions"><i class="bi bi-circle"></i><b data-metric="new"></b></span>
                <span class="stat-chip stat-chip-due" title="Due for review"><i class="bi bi-arrow-repeat"></i><b data-metric="due"></b></span>
                <span class="stat-chip stat-chip-sets" title="Completed revision sets"><i class="bi bi-layers-fill"></i><b data-metric="sets"></b></span>
                <span class="stat-chip stat-chip-time" title="Total study time in this topic"><i class="bi bi-stopwatch"></i><b data-metric="time"></b></span>
            </div>`;
        box.querySelector('.ring-value').getBoundingClientRect();
    }
    const setMetric = (name, value) => {
        const element = box.querySelector(`[data-metric="${name}"]`);
        if (!element || element.textContent === String(value)) return;
        element.textContent = value;
        const chip = element.closest('.stat-chip');
        chip.classList.remove('is-bumping');
        void chip.offsetWidth;
        chip.classList.add('is-bumping');
    };
    box.querySelector('.ring-value').setAttribute('stroke-dasharray', `${percent} 100`);
    box.querySelector('.progress-ring').classList.toggle('is-complete', percent >= 90);
    box.querySelector('.ring-label').textContent = percent + '%';
    setMetric('done', doneCount);
    setMetric('reading', readingCount);
    setMetric('new', newCount);
    setMetric('due', dueCount);
    setMetric('sets', setCount);
    setMetric('time', formatShort(seconds));
}

function updateTopicProgress(topicId) {
    if (!topicId || !state.questionCache[topicId]) return;
    if (state.activeTopic && String(state.activeTopic.id) === String(topicId)) renderTopicStats(topicId);
    const questions = state.questionCache[topicId];
    const total = questions.length;
    if (!total) return;
    const done = questions.filter(question => statusOf(question) === 'done').length;
    const percent = topicReadiness(topicId);
    const fill = document.querySelector(`[data-topic-fill="${topicId}"]`);
    const label = document.querySelector(`[data-topic-done="${topicId}"]`);
    if (fill) {
        fill.style.width = percent + '%';
        fill.classList.toggle('is-complete', percent >= 90);
    }
    if (label) label.textContent = `${done}/${total}`;
    refreshAggregates();
}

function refreshAggregates() {
    paintRail();
    paintStudyMeter();
}

function paintRail() {
    const questions = allQuestions();
    const percent = averageReadiness(questions);
    const ring = $('railRing');
    if (ring) ring.setAttribute('stroke-dasharray', `${percent} 100`);
    setText('railPct', percent);
    setText('railReadyText', questions.length ? `${readyCount(questions)} of ${questions.length} questions interview ready` : 'Add questions to start tracking');
    const spark = $('railSpark');
    if (spark) {
        const days = [];
        for (let offset = 7; offset >= 0; offset--) { const date = new Date(); date.setDate(date.getDate() - offset); days.push(getDaySeconds(date)); }
        const peak = Math.max(...days, 1);
        spark.innerHTML = days.map(value => `<i style="--h:${Math.max(10, Math.round((value / peak) * 100))}%"></i>`).join('');
    }
}

function greeting() {
    const hour = new Date().getHours();
    if (hour < 5) return 'Late night session';
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
}

function renderDashboard() {
    const questions = allQuestions();
    const percent = averageReadiness(questions);
    const dueCount = questions.filter(isDue).length;
    const readyTotal = readyCount(questions);
    const streak = getStreakDays();
    const todaySeconds = getDaySeconds(new Date());

    setText('dashGreet', greeting() + (state.topics.length ? '' : '. Let us set things up'));
    const bigRing = $('bigRing');
    if (bigRing) {
        bigRing.setAttribute('stroke-dasharray', '0 100');
        requestAnimationFrame(() => requestAnimationFrame(() => bigRing.setAttribute('stroke-dasharray', `${percent} 100`)));
    }
    animateNumber($('bigPct'), percent, 1100);
    animateNumber($('statStreak'), streak);
    animateNumber($('statReady'), readyTotal);
    animateNumber($('statDue'), dueCount);
    animateNumber($('dueCountPill'), dueCount, 600);
    setText('statToday', formatShort(todaySeconds));
    const goal = Math.min(100, Math.round((todaySeconds / DAILY_GOAL_SECONDS) * 100));
    const goalBar = $('statTodayBar');
    if (goalBar) { goalBar.style.width = '0%'; requestAnimationFrame(() => requestAnimationFrame(() => { goalBar.style.width = goal + '%'; })); }
    setText('statStreakMeta', todaySeconds > 0 ? 'You studied today' : 'Study today to keep it going');
    setText('statTodayMeta', `${goal}% of a ${DAILY_GOAL_SECONDS / 60} minute goal`);
    setText('statReadyMeta', questions.length ? `of ${plural(questions.length, 'question')}` : 'No questions yet');
    setText('statDueMeta', dueCount ? 'Ready to review now' : 'All caught up');
    $('reviewDueBtn')?.classList.toggle('is-quiet', dueCount === 0);

    renderPlan();
    renderHeatmap();
    renderWeakTopics();
    startTipRotation();
}

function renderPlan(jitter = 0) {
    const list = $('planList');
    if (!list) return;
    const questions = allQuestions();
    if (!questions.length) {
        list.innerHTML = '<div class="panel-empty"><i class="bi bi-folder-plus"></i><p>Add a topic and a few questions. Your daily plan appears here.</p></div>';
        return;
    }
    const picks = questions
        .map(question => ({ question, score: priorityOf(question) + Math.random() * jitter }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    list.innerHTML = picks.map(({ question }, index) => {
        const topic = topicOf(question.topic_id);
        const reason = reasonOf(question);
        return `
        <button type="button" class="plan-item" data-action="open-plan" data-topic-id="${question.topic_id}" data-id="${question.id}" style="--topic-color:${escapeHtml(topic?.color || '#1fc9b7')};--i:${index}">
            <span class="plan-rank">${index + 1}</span>
            <span class="plan-body"><b>${escapeHtml(question.question)}</b><small><i class="bi ${escapeHtml(topic?.icon || 'bi-folder')}"></i>${escapeHtml(topic?.name || '')}</small></span>
            <span class="reason-chip ${reason.cls}">${reason.text}</span>
            <i class="bi bi-arrow-right plan-go"></i>
        </button>`;
    }).join('');
}

function renderHeatmap() {
    const box = $('heatmap');
    if (!box) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekday = (today.getDay() + 6) % 7;
    const total = (HEAT_WEEKS - 1) * 7 + weekday + 1;
    let html = '';
    let seconds = 0;
    let activeDays = 0;
    for (let back = total - 1; back >= 0; back--) {
        const date = new Date(today);
        date.setDate(date.getDate() - back);
        const value = getDaySeconds(date);
        seconds += value;
        if (value) activeDays++;
        const level = value === 0 ? 0 : value < 300 ? 1 : value < 900 ? 2 : value < 1800 ? 3 : 4;
        html += `<i class="heat-cell lv${level}" style="--i:${total - 1 - back}" title="${date.toDateString()} · ${value ? formatShort(value) : 'no study'}"></i>`;
    }
    box.innerHTML = html;
    setText('heatSum', activeDays ? `${plural(activeDays, 'active day')} · ${formatShort(seconds)} studied in ${HEAT_WEEKS} weeks` : 'No study time logged yet. Open a question to start the clock.');
}

function renderWeakTopics() {
    const list = $('weakList');
    if (!list) return;
    const rows = state.topics
        .map(topic => ({ topic, total: getQuestions(topic.id).length, percent: topicReadiness(topic.id) }))
        .filter(row => row.total > 0)
        .sort((a, b) => a.percent - b.percent)
        .slice(0, 4);
    if (!rows.length) {
        list.innerHTML = '<div class="panel-empty"><i class="bi bi-bar-chart"></i><p>Topic readiness shows up once you add questions.</p></div>';
        return;
    }
    list.innerHTML = rows.map(({ topic, percent, total }, index) => `
        <button type="button" class="weak-item" data-action="select-topic" data-id="${topic.id}" style="--topic-color:${escapeHtml(topic.color)};--i:${index}">
            <span class="topic-badge"><i class="bi ${escapeHtml(topic.icon)}"></i></span>
            <span class="weak-body"><b>${escapeHtml(topic.name)}</b><span class="weak-bar"><i style="width:${percent}%"></i></span></span>
            <span class="weak-pct">${percent}%<small>${total} q</small></span>
        </button>`).join('');
}

function startTipRotation() {
    clearInterval(tipTimer);
    const tip = $('dashTip');
    if (!tip) return;
    const show = () => {
        tip.classList.remove('is-in');
        void tip.offsetWidth;
        tip.textContent = TIPS[tipIndex % TIPS.length];
        tip.classList.add('is-in');
        tipIndex++;
    };
    tipIndex = Math.floor(Math.random() * TIPS.length);
    show();
    tipTimer = setInterval(() => { if (!$('welcomeScreen').hidden) show(); }, 7000);
}

/* ---------- loading ---------- */

async function loadTopics(preferredTopicId) {
    const response = await apiRequest('get_topics');
    if (!response.success) {
        setText('dashGreet', response.message || 'Could not load topics.');
        return;
    }
    state.topics = response.data;
    await Promise.all(state.topics.map(topic => preloadTopicQuestions(topic.id)));
    renderTopicList();
    refreshAggregates();
    updateCrumbs();
    const targetId = preferredTopicId ?? storage.get(STORAGE_KEYS.activeTopic);
    const topic = state.topics.find(item => String(item.id) === String(targetId));
    if (topic) selectTopic(topic, true);
    else if (!$('welcomeScreen').hidden) renderDashboard();
}

async function preloadTopicQuestions(topicId) {
    if (state.questionCache[topicId]) return;
    const response = await apiRequest('get_questions', 'GET', null, { topic_id: topicId });
    if (response.success) state.questionCache[topicId] = response.data;
}

async function refreshWorkspace() {
    state.questionCache = {};
    state.rank = null;
    await loadTopics(state.activeTopic?.id);
}

function persistFilters() {
    if (state.activeTopic) storage.set(STORAGE_KEYS.activeTopic, state.activeTopic.id);
    storage.set(STORAGE_KEYS.statusFilter, state.statusFilter);
    storage.set(STORAGE_KEYS.difficultyFilter, state.difficultyFilter);
    storage.set(STORAGE_KEYS.smartFilter, state.smartFilter);
    storage.set(STORAGE_KEYS.smartOrder, state.smartOrder ? '1' : '0');
}

function applyRailCollapsed() {
    document.body.classList.toggle('is-rail-collapsed', state.railCollapsed);
    document.documentElement.classList.remove('is-rail-preload');
    const button = document.querySelector('[data-action="toggle-rail-collapse"]');
    if (!button) return;
    const label = state.railCollapsed ? 'Expand topics (B)' : 'Collapse topics (B)';
    button.title = label;
    button.setAttribute('aria-label', label);
}

function toggleRailCollapse() {
    state.railCollapsed = !state.railCollapsed;
    storage.set(STORAGE_KEYS.railCollapsed, state.railCollapsed ? '1' : '0');
    applyRailCollapsed();
}

function restoreFilters() {
    state.statusFilter = storage.get(STORAGE_KEYS.statusFilter) || 'all';
    state.difficultyFilter = storage.get(STORAGE_KEYS.difficultyFilter) || 'all';
    state.smartFilter = storage.get(STORAGE_KEYS.smartFilter) || 'all';
    state.smartOrder = storage.get(STORAGE_KEYS.smartOrder) === '1';
    state.practiceMode = storage.get(STORAGE_KEYS.practiceMode) === '1';
    state.focusMode = storage.get(STORAGE_KEYS.focusMode) === '1';
    state.railCollapsed = storage.get(STORAGE_KEYS.railCollapsed) === '1';
    document.body.classList.toggle('is-focus-mode', state.focusMode);
    document.documentElement.classList.remove('is-focus-preload');
    applyRailCollapsed();
    syncFilterButtons();
}

function syncFilterButtons() {
    document.querySelectorAll('[data-action="filter-status"]').forEach(button => button.classList.toggle('is-active', button.dataset.value === state.statusFilter));
    document.querySelectorAll('[data-action="filter-difficulty"]').forEach(button => button.classList.toggle('is-active', button.dataset.value === state.difficultyFilter));
    document.querySelectorAll('[data-action="filter-smart"]').forEach(button => button.classList.toggle('is-active', button.dataset.value === state.smartFilter));
    document.querySelectorAll('[data-action="toggle-order"]').forEach(button => {
        button.classList.toggle('is-active', state.smartOrder);
        button.setAttribute('aria-pressed', String(state.smartOrder));
    });
}

function renderTopicList() {
    const list = $('topicList');
    if (!state.topics.length) {
        list.innerHTML = '<div class="rail-empty"><i class="bi bi-folder2-open"></i><p>No topics yet. Add one to start collecting questions.</p></div>';
        return;
    }
    list.innerHTML = state.topics.map((topic, index) => {
        const questions = state.questionCache[topic.id];
        const total = parseInt(topic.question_count) || 0;
        const done = questions ? questions.filter(question => statusOf(question) === 'done').length : 0;
        const percent = questions ? topicReadiness(topic.id) : 0;
        const dueNow = questions ? questions.filter(isDue).length : 0;
        const isActive = String(state.activeTopic?.id) === String(topic.id);
        return `
        <div class="topic-item${isActive ? ' is-active' : ''}" role="button" tabindex="0" data-action="select-topic" data-id="${topic.id}" title="${escapeHtml(topic.name)} · ${total} questions" style="--topic-color:${escapeHtml(topic.color)};--i:${index}">
            <span class="topic-badge"><i class="bi ${escapeHtml(topic.icon)}"></i>${dueNow ? `<em class="topic-due" title="${dueNow} due for review">${dueNow}</em>` : ''}</span>
            <span class="topic-info">
                <span class="topic-name">${escapeHtml(topic.name)}</span>
                <span class="topic-meter"><span class="topic-meter-fill${percent >= 90 ? ' is-complete' : ''}" data-topic-fill="${topic.id}" style="width:${percent}%"></span></span>
            </span>
            <span class="topic-tally">
                <span class="topic-total">${topic.question_count}</span>
                <span class="topic-done-label" data-topic-done="${topic.id}">${done ? done + '/' + total : ''}</span>
            </span>
            <span class="topic-tools">
                <button type="button" data-action="edit-topic" data-id="${topic.id}" title="Edit topic" aria-label="Edit topic"><i class="bi bi-pencil"></i></button>
                <button type="button" class="is-danger" data-action="delete-topic" data-id="${topic.id}" title="Delete topic" aria-label="Delete topic"><i class="bi bi-trash"></i></button>
            </span>
        </div>`;
    }).join('');
}

function showStage(mode) {
    $('welcomeScreen').hidden = mode !== 'welcome';
    $('studyDesk').hidden = mode !== 'desk';
    if (mode === 'welcome') renderDashboard();
}

const showPaneHeader = show => { $('paneHeader').hidden = !show; };

function toggleQuestionButtons(show) {
    $('topbarAddQuestion').hidden = !show;
    $('navAddQuestion').hidden = !show;
}

function showReaderEmpty() {
    $('readerEmpty').hidden = false;
    $('readerContent').hidden = true;
    document.body.classList.remove('reader-open');
}

function updateCrumbs() {
    const box = $('crumbs');
    if (!box) return;
    const parts = ['<a href="#" data-action="go-home"><i class="bi bi-house-door-fill"></i>Home</a>'];
    if (state.isSearching) parts.push('<span class="is-current">Search</span>');
    else if (state.activeTopic) {
        const question = state.selectedQuestionId ? findQuestion(state.selectedQuestionId) : null;
        const index = question ? getVisibleQuestions().findIndex(item => String(item.id) === String(question.id)) : -1;
        parts.push(question ? `<a href="#" data-action="select-topic" data-id="${state.activeTopic.id}">${escapeHtml(state.activeTopic.name)}</a>` : `<span class="is-current">${escapeHtml(state.activeTopic.name)}</span>`);
        if (question && index !== -1) parts.push(`<span class="is-current">Question ${index + 1}</span>`);
    } else parts[0] = '<span class="is-current"><i class="bi bi-speedometer2"></i>Dashboard</span>';
    box.innerHTML = parts.join('<i class="bi bi-chevron-right crumb-sep"></i>');
}

function goHome() {
    stopStudyTimer();
    state.activeTopic = null;
    state.selectedQuestionId = null;
    state.isSearching = false;
    $('searchInput').value = '';
    storage.remove(STORAGE_KEYS.activeTopic);
    renderTopicList();
    showPaneHeader(false);
    showReaderEmpty();
    toggleQuestionButtons(false);
    showStage('welcome');
    updateCrumbs();
    closeRail();
}

function selectTopic(topic, keepFilters) {
    stopStudyTimer();
    state.activeTopic = topic;
    state.selectedQuestionId = null;
    state.isSearching = false;
    state.rank = null;
    $('searchInput').value = '';
    if (!keepFilters) {
        state.statusFilter = 'all';
        state.difficultyFilter = 'all';
        state.smartFilter = 'all';
    }
    syncFilterButtons();
    renderTopicList();
    $('paneTopicName').textContent = topic.name;
    $('paneTopicIcon').innerHTML = `<i class="bi ${escapeHtml(topic.icon)}"></i>`;
    $('paneTopicIcon').style.setProperty('--topic-color', topic.color);
    toggleQuestionButtons(true);
    showStage('desk');
    showPaneHeader(true);
    showReaderEmpty();
    renderTopicStats(topic.id);
    loadQuestions(topic.id);
    persistFilters();
    updateCrumbs();
}

function skeletonList() {
    return Array.from({ length: 6 }, (_, index) => `<div class="skeleton-row" style="--i:${index}"><i></i><span></span></div>`).join('');
}

async function loadQuestions(topicId, forceReload) {
    const list = $('questionList');
    if (!forceReload && state.questionCache[topicId]) { renderQuestionList(); return; }
    list.innerHTML = skeletonList();
    const response = await apiRequest('get_questions', 'GET', null, { topic_id: topicId });
    if (String(state.activeTopic?.id) !== String(topicId) || state.isSearching) return;
    if (!response.success) {
        list.innerHTML = '<div class="empty-state"><i class="bi bi-exclamation-circle"></i><p>Questions could not be loaded. Check your connection and try again.</p></div>';
        return;
    }
    state.questionCache[topicId] = response.data;
    renderQuestionList();
    updateTopicProgress(topicId);
    renderTopicList();
}

/* ---------- rich answer helpers ---------- */

const isRichHtml = text => /<(p|ul|ol|li|strong|em|h[123]|blockquote|br|pre|table|tr)[^>]*>/i.test(text);

function splitIntoSentences(text) {
    const sentences = [];
    let lastIndex = 0;
    const pattern = /[.!?]+(?=\s|$)/g;
    let match;
    while ((match = pattern.exec(text))) {
        const end = match.index + match[0].length;
        sentences.push(text.slice(lastIndex, end));
        lastIndex = end;
    }
    if (lastIndex < text.length) sentences.push(text.slice(lastIndex));
    return sentences;
}

function wrapTextNodeSentences(node) {
    const text = node.nodeValue;
    if (!text || !text.trim() || !node.parentNode) return;
    const fragment = document.createDocumentFragment();
    splitIntoSentences(text).forEach(part => {
        if (!part.trim()) { fragment.appendChild(document.createTextNode(part)); return; }
        const span = document.createElement('span');
        span.className = 'sentence-mark';
        span.textContent = part;
        fragment.appendChild(span);
    });
    node.parentNode.replaceChild(fragment, node);
}

function wrapSentencesInNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return wrapTextNodeSentences(node);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (['PRE', 'CODE', 'SCRIPT', 'STYLE'].includes(node.tagName) || node.classList.contains('sentence-mark')) return;
    Array.from(node.childNodes).forEach(wrapSentencesInNode);
}

function enhanceReadableSections(root) {
    root.querySelectorAll('.answer-content, .description-text, .key-point-text').forEach(section => {
        Array.from(section.childNodes).forEach(wrapSentencesInNode);
    });
}

const isBlankParagraph = paragraph => (paragraph.textContent || '').replace(/[\s\u00A0]/g, '').length === 0;
const matchDashBullet = paragraph => (paragraph.textContent || '').match(/^([\u00A0]*)-\s*(.*)$/s);

const splitPipeCells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.replace(/&nbsp;|\u00A0/g, ' ').trim());

function buildTableFromLines(lines, mapCell) {
    const hasSeparator = lines.length > 1 && PIPE_SEPARATOR.test(lines[1]);
    const aligns = hasSeparator ? splitPipeCells(lines[1]).map(cell => (/^:-+:$/.test(cell) ? 'center' : /-:$/.test(cell) ? 'right' : '')) : [];
    const head = splitPipeCells(lines[0]);
    const bodyLines = lines.slice(hasSeparator ? 2 : 1);
    const cell = (tag, text, index) => `<${tag}${aligns[index] ? ` class="col-${aligns[index]}"` : ''}>${mapCell(text)}</${tag}>`;
    const headRow = `<tr>${head.map((text, index) => cell('th', text, index)).join('')}</tr>`;
    const bodyRows = bodyLines.map(line => `<tr>${splitPipeCells(line).map((text, index) => cell('td', text, index)).join('')}</tr>`).join('');
    return `<div class="answer-table-wrap"><table><thead>${headRow}</thead><tbody>${bodyRows}</tbody></table></div>`;
}

const isPipeParagraph = node => node.tagName === 'P' && PIPE_ROW.test((node.textContent || '').replace(/\u00A0/g, ' '));

function convertPipeTables(element) {
    const children = Array.from(element.children);
    let index = 0;
    while (index < children.length) {
        if (!isPipeParagraph(children[index])) { index++; continue; }
        let end = index;
        while (end < children.length && isPipeParagraph(children[end])) end++;
        if (end - index >= 2) {
            const rows = children.slice(index, end);
            const lines = rows.map(row => row.innerHTML.replace(/<br\s*\/?>/gi, '').replace(/&nbsp;/g, ' '));
            const holder = document.createElement('div');
            holder.innerHTML = buildTableFromLines(lines, text => text);
            element.insertBefore(holder.firstChild, rows[0]);
            rows.forEach(row => row.remove());
        }
        index = end;
    }
}

function wrapTables(root) {
    root.querySelectorAll('table').forEach(table => {
        if (table.parentElement && table.parentElement.classList.contains('answer-table-wrap')) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'answer-table-wrap';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
    });
}

function normalizeRichAnswer(element) {
    convertPipeTables(element);
    wrapTables(element);
    const children = Array.from(element.children);
    let index = 0;
    while (index < children.length) {
        const node = children[index];
        if (node.tagName !== 'P') { index++; continue; }
        if (isBlankParagraph(node)) { node.remove(); index++; continue; }
        if (!matchDashBullet(node)) { index++; continue; }
        let end = index;
        const items = [];
        while (end < children.length) {
            const candidate = children[end];
            if (candidate.tagName !== 'P') break;
            const match = matchDashBullet(candidate);
            if (!match) break;
            items.push({ level: match[1].length, html: candidate.innerHTML.replace(/^(?:&nbsp;|\u00A0)*-\s*/, '') });
            end++;
        }
        const list = document.createElement('ul');
        list.className = 'answer-list';
        let parentItem = null;
        items.forEach(item => {
            const listItem = document.createElement('li');
            listItem.innerHTML = item.html;
            if (item.level > 0 && parentItem) {
                let sublist = parentItem.querySelector(':scope > ul.answer-sublist');
                if (!sublist) {
                    sublist = document.createElement('ul');
                    sublist.className = 'answer-sublist';
                    parentItem.appendChild(sublist);
                }
                sublist.appendChild(listItem);
            } else {
                list.appendChild(listItem);
                parentItem = listItem;
            }
        });
        element.insertBefore(list, children[index]);
        for (let position = index; position < end; position++) children[position].remove();
        index = end;
    }
}

/* ---------- question list ---------- */

function buildQuestionRow(question, number) {
    const status = statusOf(question);
    const meta = STATUS_META[status];
    const difficulty = escapeHtml(question.difficulty);
    const sets = getSets(question.id);
    const reads = getReads(question.id);
    const conf = getConf(question.id).level;
    const isSelected = String(question.id) === String(state.selectedQuestionId);
    return `
    <article class="question-row status-${status}${isSelected ? ' is-selected' : ''}" id="question-row-${question.id}" role="button" tabindex="0" data-action="select-question" data-id="${question.id}" style="--i:${Math.min(number, 8)}">
        <span class="question-row-number">${number}</span>
        <h3 class="question-row-title">${escapeHtml(question.question)}</h3>
        <div class="question-row-meta">
            <button type="button" class="status-chip is-${status}" data-action="cycle-status" data-status-button="${question.id}" data-id="${question.id}" data-status="${status}" title="Mark as ${STATUS_NEXT[status]}">
                <i class="bi ${meta.icon}"></i><span>${meta.label}</span>
            </button>
            <span class="difficulty-tag is-${difficulty}">${difficulty}</span>
            <span class="readiness-pips" data-pips-for="${question.id}" title="${sets} completed ${sets === 1 ? 'set' : 'sets'} · ${describeSetLevel(sets)}">${buildPips(sets)}</span>
            <span class="due-chip" data-due-for="${question.id}" title="Due for review"${isDue(question) ? '' : ' hidden'}><i class="bi bi-arrow-repeat"></i>Due</span>
            <i class="conf-dot${conf ? ' is-' + conf : ''}" data-conf-for="${question.id}"${conf ? ` title="Last recall: ${CONF_META[conf].label}"` : ' hidden'}></i>
            <i class="bi bi-star-fill row-star" data-row-star="${question.id}" title="Starred"${isStarred(question.id) ? '' : ' hidden'}></i>
            <span class="read-count${reads ? '' : ' is-zero'}" data-reads-for="${question.id}" title="Times opened"><i class="bi bi-eye"></i>${reads}</span>
        </div>
    </article>`;
}

function emptyMessage() {
    if (state.smartFilter === 'due') return ['bi-check2-all', 'Nothing is due in this topic. Come back tomorrow or run a mock interview.'];
    if (state.smartFilter === 'starred') return ['bi-star', 'No starred questions here. Star the ones you dread and they jump the queue.'];
    if (state.smartFilter === 'weak') return ['bi-emoji-smile', 'No weak spots yet. Rate your recall after revealing an answer to build this list.'];
    return ['bi-inbox', 'No questions match these filters. Try a different status or level.'];
}

function renderQuestionList() {
    const list = $('questionList');
    const visible = getVisibleQuestions();
    const topicId = state.activeTopic?.id;

    if (!visible.length) {
        stopStudyTimer();
        state.selectedQuestionId = null;
        const [icon, text] = getQuestions(topicId).length ? emptyMessage() : ['bi-inbox', 'This topic has no questions yet. Use Add question to create the first one.'];
        list.innerHTML = `<div class="empty-state"><i class="bi ${icon}"></i><p>${text}</p></div>`;
        showReaderEmpty();
        updateCrumbs();
        return;
    }

    const visibleIds = visible.map(question => String(question.id));
    const candidates = [state.selectedQuestionId, getSavedOpenQuestion(topicId)];
    let targetId = candidates.find(id => id && visibleIds.includes(String(id)));
    if (!targetId && isSplitView()) targetId = visible[0].id;

    state.selectedQuestionId = targetId ? String(targetId) : null;
    list.innerHTML = visible.map((question, index) => buildQuestionRow(question, index + 1)).join('');

    if (targetId) {
        selectQuestion(targetId, { countRead: false });
    } else {
        stopStudyTimer();
        showReaderEmpty();
        const savedScroll = storage.get(STORAGE_KEYS.listScroll + topicId);
        if (savedScroll) list.scrollTop = parseInt(savedScroll);
        updateCrumbs();
    }
}

/* ---------- reader ---------- */

function buildPlainBlock(text) {
    let html = '';
    let buffer = [];
    let run = [];
    const flushText = () => {
        const joined = buffer.join('\n').trim();
        if (joined) html += `<p class="answer-paragraph">${escapeHtml(joined).replace(/\n/g, '<br>')}</p>`;
        buffer = [];
    };
    const flushRun = () => {
        if (run.length >= 2) {
            flushText();
            html += buildTableFromLines(run, escapeHtml);
        } else {
            buffer.push(...run);
        }
        run = [];
    };
    text.split('\n').forEach(line => {
        if (PIPE_ROW.test(line)) run.push(line);
        else { flushRun(); buffer.push(line); }
    });
    flushRun();
    flushText();
    return html;
}

function buildAnswerHtml(answer, language) {
    if (!answer) return '';
    if (isRichHtml(answer)) return `<div class="answer-content is-rich" data-language="${escapeHtml(language)}">${answer}</div>`;
    const paragraphs = answer.split(/\n\n+/).filter(part => part.trim()).map(part => {
        const text = part.trim();
        if (text.startsWith('```') || /^(def |class |import |from |SELECT |INSERT |UPDATE |function |<\?php)/.test(text)) {
            return `<pre class="answer-code">${escapeHtml(text.replace(/^```\w*\n?/, '').replace(/```$/, '').trim())}</pre>`;
        }
        return buildPlainBlock(text);
    }).join('');
    return `<div class="answer-content">${paragraphs}</div>`;
}

function buildRecallRow(id) {
    const buttons = Object.entries(CONF_META).map(([level, meta]) => `
        <button type="button" class="recall-btn is-${level}${getConf(id).level === level ? ' is-picked' : ''}" data-action="rate" data-level="${level}" data-id="${id}">
            <i class="bi ${meta.icon}"></i>${meta.label}<kbd>${meta.key}</kbd>
        </button>`).join('');
    return `<div class="recall-row" data-recall-for="${id}"><span class="recall-label">How well did you recall it? The answer decides when it comes back.</span><div class="recall-buttons">${buttons}</div></div>`;
}

function buildReader(question) {
    const language = question.language || 'python';
    const highlightLanguage = language === 'text' ? 'plaintext' : language;
    const status = statusOf(question);
    const meta = STATUS_META[status];
    const difficulty = escapeHtml(question.difficulty);
    const topic = state.activeTopic || topicOf(question.topic_id);
    const id = question.id;
    const review = reviewLabel(question);
    const starred = isStarred(id);

    const visible = getVisibleQuestions();
    const position = visible.findIndex(item => String(item.id) === String(id));
    const upNext = position !== -1 ? visible[position + 1] : null;

    const answerSection = question.answer ? `
        <section class="reader-section answer-block${state.practiceMode ? ' is-concealed' : ''}" id="answerBlock">
            <h4 class="section-label"><i class="bi bi-chat-square-text"></i>Answer</h4>
            <div class="answer-frame">
                ${buildAnswerHtml(question.answer, language)}
                <button type="button" class="reveal-button" data-action="reveal-answer"><i class="bi bi-eye"></i>Reveal answer</button>
            </div>
            ${buildRecallRow(id)}
        </section>` : '';

    const descriptionSection = question.description ? `
        <section class="reader-section">
            <h4 class="section-label"><i class="bi bi-card-text"></i>Description</h4>
            <div class="description-text">${escapeHtml(question.description)}</div>
        </section>` : '';

    const notesSection = `
        <section class="reader-section notes-block">
            <h4 class="section-label"><i class="bi bi-journal-text"></i>My notes<span class="note-saved" id="noteSaved"><i class="bi bi-check2"></i>Saved</span></h4>
            <textarea class="note-input" id="noteInput" data-note-for="${id}" rows="3" placeholder="A memory hook, a gotcha, or your own example. Saved in this browser."></textarea>
        </section>`;

    const pointsSection = question.points?.length ? `
        <section class="reader-section">
            <h4 class="section-label"><i class="bi bi-lightbulb"></i>Key points</h4>
            <div class="key-points">${question.points.map(point => `<div class="key-point"><span class="key-point-text">${escapeHtml(point)}</span></div>`).join('')}</div>
        </section>` : '';

    const codeSection = question.code_example ? `
        <section class="reader-section">
            <h4 class="section-label"><i class="bi bi-code-slash"></i>Example code</h4>
            <div class="code-window">
                <div class="code-window-bar">
                    <span class="code-window-language">${escapeHtml(LANGUAGE_LABELS[language] || language)}</span>
                    <button type="button" class="copy-button" data-action="copy-code"><i class="bi bi-clipboard"></i>Copy</button>
                </div>
                <pre><code class="language-${highlightLanguage}">${escapeHtml(question.code_example)}</code></pre>
            </div>
        </section>` : '';

    const sideColumn = pointsSection + codeSection;

    const upNextCard = upNext ? `
        <button type="button" class="up-next" data-action="next-question">
            <span class="up-next-text"><small>Up next</small><b>${escapeHtml(upNext.question)}</b></span>
            <i class="bi bi-arrow-right"></i>
        </button>` : '';

    return `
    <div class="reader-toolbar">
        <button type="button" class="button button-ghost button-small reader-back" data-action="close-reader"><i class="bi bi-chevron-left"></i>Questions</button>
        <div class="reader-nav">
            <button type="button" class="icon-button icon-button-small" data-action="previous-question" title="Previous question (K)" aria-label="Previous question"><i class="bi bi-chevron-up"></i></button>
            <span class="reader-position" data-field="position"></span>
            <button type="button" class="icon-button icon-button-small" data-action="next-question" title="Next question (J)" aria-label="Next question"><i class="bi bi-chevron-down"></i></button>
        </div>
        <div class="reader-toolbar-actions">
            <button type="button" class="button button-ghost button-small mode-toggle practice-toggle${state.practiceMode ? ' is-active' : ''}" data-action="toggle-practice" aria-pressed="${state.practiceMode}" title="Hide the answer until you reveal it (P)">
                <i class="bi bi-eye-slash"></i><span class="toolbar-label">Practice</span>
            </button>
            <button type="button" class="button button-ghost button-small mode-toggle focus-toggle${state.focusMode ? ' is-active' : ''}" data-action="toggle-focus" aria-pressed="${state.focusMode}" title="Hide the question list for a wider reading area (F)">
                <i class="bi bi-arrows-fullscreen"></i><span class="toolbar-label">Focus</span>
            </button>
            <button type="button" class="icon-button icon-button-small star-button${starred ? ' is-on' : ''}" data-action="toggle-star" data-star-for="${id}" data-id="${id}" aria-pressed="${starred}" title="Star this question (S)" aria-label="Star question"><i class="bi ${starred ? 'bi-star-fill' : 'bi-star'}"></i></button>
            <button type="button" class="icon-button icon-button-small" data-action="edit-question" data-id="${id}" title="Edit question" aria-label="Edit question"><i class="bi bi-pencil"></i></button>
            <button type="button" class="icon-button icon-button-small icon-button-danger" data-action="delete-question" data-id="${id}" title="Delete question" aria-label="Delete question"><i class="bi bi-trash"></i></button>
        </div>
    </div>
    <div class="read-progress" aria-hidden="true"><span id="readProgress"></span></div>

    <div class="reader-scroll" id="readerScroll">
        <header class="reader-hero">
            <div class="reader-tags">
                <span class="reader-topic" style="--topic-color:${escapeHtml(topic?.color || '#1fc9b7')}"><i class="bi ${escapeHtml(topic?.icon || 'bi-folder')}"></i>${escapeHtml(topic?.name || '')}</span>
                <span class="difficulty-tag is-${difficulty}">${difficulty}</span>
                <span class="reader-estimate"><i class="bi bi-hourglass-split"></i>${formatReadEstimate(question)} read</span>
                <span class="review-chip ${review.cls}" data-review-for="${id}"><i class="bi bi-arrow-repeat"></i><span>${review.text}</span></span>
            </div>
            <h1 class="reader-question">${escapeHtml(question.question)}</h1>
        </header>

        <div class="reader-columns${sideColumn ? '' : ' is-single'}">
            <div class="reader-column reader-column-main">
                ${answerSection}
                ${descriptionSection}
                ${notesSection}
            </div>
            ${sideColumn ? `<div class="reader-column reader-column-side">${sideColumn}</div>` : ''}
        </div>

        ${upNextCard}
    </div>

    <footer class="study-bar" id="study-bar-${id}">
        <div class="study-stat study-stat-timer">
            <i class="bi bi-stopwatch"></i>
            <div><b data-field="session">0:00</b><small data-field="estimate"></small></div>
            <span class="study-bar-progress"><span data-field="bar"></span></span>
        </div>
        <div class="study-stat study-stat-total">
            <i class="bi bi-hourglass-split"></i>
            <div><b data-field="total">0:00</b><small>total time</small></div>
        </div>
        <div class="study-stat study-stat-sets">
            <i class="bi bi-layers-fill"></i>
            <div><b data-field="sets">0</b><small data-field="level"></small></div>
            <button type="button" class="set-button" data-action="complete-set" data-id="${id}">+1 set</button>
        </div>
        <div class="study-stat study-stat-opens">
            <i class="bi bi-eye"></i>
            <div><b data-field="opens">0</b><small data-field="last"></small></div>
        </div>
        <button type="button" class="status-chip is-${status} is-large study-status" data-action="cycle-status" data-status-button="${id}" data-id="${id}" data-status="${status}" title="Mark as ${STATUS_NEXT[status]}">
            <i class="bi ${meta.icon}"></i><span>${meta.label}</span>
        </button>
    </footer>`;
}

function renderReader(question, direction) {
    const content = $('readerContent');
    content.innerHTML = buildReader(question);
    $('readerEmpty').hidden = true;
    content.hidden = false;
    content.classList.remove('is-entering', 'dir-next', 'dir-prev');
    void content.offsetWidth;
    content.classList.add('is-entering');
    if (direction) content.classList.add('dir-' + direction);
    content.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
    content.querySelectorAll('.answer-content.is-rich').forEach(normalizeRichAnswer);
    highlightAnswerCode(content);
    enhanceReadableSections(content);
    const note = $('noteInput');
    if (note) note.value = getNote(question.id);
    const scroller = $('readerScroll');
    const bar = $('readProgress');
    if (scroller && bar) {
        scroller.addEventListener('scroll', () => {
            const max = scroller.scrollHeight - scroller.clientHeight;
            bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scroller.scrollTop / max) : 0})`;
        }, { passive: true });
    }
    paintReaderPosition();
    paintStudyBar(question.id);
}

function paintReaderPosition() {
    const label = document.querySelector('[data-field="position"]');
    if (!label) return;
    const ids = getVisibleQuestions().map(question => String(question.id));
    const index = ids.indexOf(String(state.selectedQuestionId));
    label.textContent = index === -1 ? '' : `${index + 1} of ${ids.length}`;
}

function selectQuestion(id, options = {}) {
    const question = findQuestion(id);
    if (!question || !state.activeTopic) return;
    state.selectedQuestionId = String(id);
    document.querySelectorAll('.question-row.is-selected').forEach(row => row.classList.remove('is-selected'));
    const row = $('question-row-' + id);
    if (row) {
        row.classList.add('is-selected');
        row.scrollIntoView({ block: 'nearest' });
    }
    saveOpenQuestion(state.activeTopic.id, id);
    renderReader(question, options.direction);
    if (options.countRead) bumpRead(id);
    startStudyTimer(id);
    document.body.classList.add('reader-open');
    updateCrumbs();
}

function closeReader() {
    stopStudyTimer();
    document.body.classList.remove('reader-open');
    if (state.activeTopic) saveOpenQuestion(state.activeTopic.id, null);
    state.selectedQuestionId = null;
    document.querySelectorAll('.question-row.is-selected').forEach(row => row.classList.remove('is-selected'));
    updateCrumbs();
    setTimeout(() => { if (!state.selectedQuestionId) showReaderEmpty(); }, 320);
}

function navigateQuestion(step) {
    const ids = getVisibleQuestions().map(question => String(question.id));
    if (!ids.length) return;
    const current = ids.indexOf(String(state.selectedQuestionId));
    const next = Math.min(ids.length - 1, Math.max(0, current === -1 ? 0 : current + step));
    if (current !== -1 && next === current) return;
    selectQuestion(ids[next], { countRead: true, direction: step > 0 ? 'next' : 'prev' });
}

function togglePracticeMode() {
    state.practiceMode = !state.practiceMode;
    storage.set(STORAGE_KEYS.practiceMode, state.practiceMode ? '1' : '0');
    document.querySelectorAll('[data-action="toggle-practice"]').forEach(button => {
        button.classList.toggle('is-active', state.practiceMode);
        button.setAttribute('aria-pressed', String(state.practiceMode));
    });
    $('answerBlock')?.classList.toggle('is-concealed', state.practiceMode);
}

function toggleFocusMode() {
    state.focusMode = !state.focusMode;
    storage.set(STORAGE_KEYS.focusMode, state.focusMode ? '1' : '0');
    document.body.classList.toggle('is-focus-mode', state.focusMode);
    closeRail();
    document.querySelectorAll('[data-action="toggle-focus"]').forEach(button => {
        button.classList.toggle('is-active', state.focusMode);
        button.setAttribute('aria-pressed', String(state.focusMode));
    });
    if (state.focusMode && !state.selectedQuestionId && isSplitView() && state.activeTopic) {
        const first = getVisibleQuestions()[0];
        if (first) selectQuestion(first.id, { countRead: false });
    }
    if (!state.focusMode && state.selectedQuestionId) {
        const row = $('question-row-' + state.selectedQuestionId);
        if (row) requestAnimationFrame(() => row.scrollIntoView({ block: 'center' }));
    }
}

function revealAnswer() {
    const block = $('answerBlock');
    if (!block || !block.classList.contains('is-concealed')) return;
    block.classList.remove('is-concealed');
    block.classList.add('is-revealed');
}

function afterFilterChange() {
    state.rank = null;
    syncFilterButtons();
    persistFilters();
    stopStudyTimer();
    if (state.activeTopic) loadQuestions(state.activeTopic.id);
}

const setStatusFilter = value => { state.statusFilter = value; afterFilterChange(); };
const setDifficultyFilter = value => { state.difficultyFilter = value; afterFilterChange(); };
const setSmartFilter = value => { state.smartFilter = value; afterFilterChange(); };
const toggleOrder = () => { state.smartOrder = !state.smartOrder; afterFilterChange(); };

function copyCode(button) {
    const code = button.closest('.code-window').querySelector('code').innerText;
    navigator.clipboard.writeText(code).then(() => {
        button.innerHTML = '<i class="bi bi-check2"></i>Copied';
        setTimeout(() => { button.innerHTML = '<i class="bi bi-clipboard"></i>Copy'; }, 2000);
    });
}

/* ---------- search, plans and rails ---------- */

async function runSearch() {
    const term = $('searchInput').value.trim();
    if (term.length < 2) { leaveSearch(); return; }
    stopStudyTimer();
    state.isSearching = true;
    state.selectedQuestionId = null;
    showStage('desk');
    showPaneHeader(false);
    showReaderEmpty();
    updateCrumbs();
    const list = $('questionList');
    list.innerHTML = skeletonList();
    const response = await apiRequest('search', 'GET', null, { q: term });
    if (!state.isSearching) return;
    if (!response.success) {
        list.innerHTML = `<div class="empty-state"><i class="bi bi-exclamation-circle"></i><p>${escapeHtml(response.message)}</p></div>`;
        return;
    }
    if (!response.data.length) {
        list.innerHTML = `<div class="empty-state"><i class="bi bi-search"></i><p>No results for <b>${escapeHtml(term)}</b>. Try a shorter keyword.</p></div>`;
        return;
    }
    list.innerHTML = `<div class="search-count">${plural(response.data.length, 'result')} for <b>${escapeHtml(term)}</b></div>` +
        response.data.map((item, index) => {
            const meta = STATUS_META[statusOf(item)];
            return `
            <article class="search-hit" role="button" tabindex="0" data-action="open-search-result" data-topic-id="${item.topic_id}" data-id="${item.id}" style="--i:${Math.min(index, 8)}">
                <span class="search-hit-topic">${escapeHtml(item.topic_name)}</span>
                <h3 class="search-hit-question">${escapeHtml(item.question)}</h3>
                <span class="status-chip is-${statusOf(item)}"><i class="bi ${meta.icon}"></i><span>${meta.label}</span></span>
            </article>`;
        }).join('');
}

function leaveSearch() {
    if (!state.isSearching && !$('studyDesk').hidden) return;
    state.isSearching = false;
    if (state.activeTopic) {
        showStage('desk');
        showPaneHeader(true);
        renderQuestionList();
    } else {
        showStage('welcome');
        showReaderEmpty();
    }
    updateCrumbs();
}

function openSearchResult(topicId, questionId) {
    const topic = topicOf(topicId);
    if (!topic) return;
    if (questionId) saveOpenQuestion(topicId, questionId);
    state.statusFilter = 'all';
    state.difficultyFilter = 'all';
    state.smartFilter = 'all';
    selectTopic(topic, true);
}

function reviewDue() {
    const due = allQuestions().filter(isDue);
    if (!due.length) { showToast('success', 'Nothing due right now. Nice work.'); return; }
    const counts = {};
    due.forEach(question => { counts[question.topic_id] = (counts[question.topic_id] || 0) + 1; });
    const topicId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const topic = topicOf(topicId);
    if (!topic) return;
    state.statusFilter = 'all';
    state.difficultyFilter = 'all';
    state.smartFilter = 'due';
    saveOpenQuestion(topicId, null);
    selectTopic(topic, true);
}

function toggleRail() {
    if (isWideScreen() && !state.focusMode) {
        if (state.railCollapsed) toggleRailCollapse();
        const rail = $('topicRail');
        rail.classList.remove('is-flash');
        void rail.offsetWidth;
        rail.classList.add('is-flash');
        return;
    }
    const isOpen = $('topicRail').classList.toggle('is-open');
    $('drawerBackdrop').classList.toggle('is-visible', isOpen);
}

function closeRail() {
    $('topicRail').classList.remove('is-open');
    $('drawerBackdrop').classList.remove('is-visible');
}

const focusSearch = () => { closeRail(); $('searchInput').focus(); };

/* ---------- topics ---------- */

function openAddTopic() {
    $('topicModalTitle').textContent = 'Add topic';
    $('topicIdField').value = '';
    $('topicNameField').value = '';
    $('topicIconField').value = 'bi-folder';
    $('topicColorField').value = '#1fc9b7';
    $('topicOrderField').value = '0';
    bootstrap.Modal.getOrCreateInstance($('topicModal')).show();
}

function openEditTopic(id) {
    const topic = topicOf(id);
    if (!topic) return;
    $('topicModalTitle').textContent = 'Edit topic';
    $('topicIdField').value = topic.id;
    $('topicNameField').value = topic.name;
    $('topicIconField').value = topic.icon;
    $('topicColorField').value = topic.color;
    $('topicOrderField').value = topic.sort_order;
    bootstrap.Modal.getOrCreateInstance($('topicModal')).show();
}

async function saveTopic() {
    const body = {
        id: $('topicIdField').value || null,
        name: $('topicNameField').value.trim(),
        icon: $('topicIconField').value.trim() || 'bi-folder',
        color: $('topicColorField').value,
        sort_order: $('topicOrderField').value,
    };
    if (!body.name) {
        Swal.fire({ icon: 'warning', title: 'Topic name is required', confirmButtonColor: ACCENT_BUTTON_COLOR });
        return;
    }
    const response = await apiRequest('save_topic', 'POST', body);
    bootstrap.Modal.getInstance($('topicModal'))?.hide();
    if (response.success) {
        showToast('success', response.message);
        await refreshWorkspace();
    } else {
        Swal.fire({ icon: 'error', title: response.message, confirmButtonColor: ACCENT_BUTTON_COLOR });
    }
}

async function deleteTopic(id) {
    const result = await Swal.fire({
        title: 'Delete this topic?',
        text: 'Every question in this topic will be deleted too.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Delete topic',
        confirmButtonColor: '#e5604f',
        cancelButtonColor: '#6f7482',
    });
    if (!result.isConfirmed) return;
    const response = await apiRequest('delete_topic', 'POST', { id });
    if (!response.success) {
        Swal.fire({ icon: 'error', title: response.message, confirmButtonColor: ACCENT_BUTTON_COLOR });
        return;
    }
    showToast('success', response.message);
    saveOpenQuestion(id, null);
    delete state.questionCache[id];
    if (String(state.activeTopic?.id) === String(id)) {
        stopStudyTimer();
        state.activeTopic = null;
        state.selectedQuestionId = null;
        storage.remove(STORAGE_KEYS.activeTopic);
        showPaneHeader(false);
        showReaderEmpty();
        showStage('welcome');
        toggleQuestionButtons(false);
    }
    await loadTopics(state.activeTopic?.id);
}

/* ---------- editors and questions ---------- */

function initAnswerEditor() {
    if (answerEditor) { answerEditor.setContents([]); return; }
    answerEditor = new Quill('#answerEditor', {
        theme: 'snow',
        placeholder: 'Write a clear, concise answer',
        modules: {
            syntax: { highlight: text => highlightCode(text, $('questionLanguageField').value) },
            toolbar: [
                [{ header: [1, 2, 3, false] }],
                ['bold', 'italic', 'underline', 'strike'],
                [{ list: 'ordered' }, { list: 'bullet' }],
                ['blockquote', 'code-block'],
                [{ indent: '-1' }, { indent: '+1' }],
                ['clean'],
            ],
        },
    });
    const Delta = Quill.import('delta');
    answerEditor.clipboard.addMatcher('TR', node => {
        const cells = Array.from(node.children).map(cell => (cell.textContent || '').replace(/\s+/g, ' ').trim());
        let text = '| ' + cells.join(' | ') + ' |\n';
        if (Array.from(node.children).some(cell => cell.tagName === 'TH')) text += '| ' + cells.map(() => '---').join(' | ') + ' |\n';
        return new Delta().insert(text);
    });
}

function setAnswerEditorContent(html) {
    if (!answerEditor) return;
    if (html && html.trim()) answerEditor.root.innerHTML = html; else answerEditor.setContents([]);
    setTimeout(refreshAnswerEditorHighlight, 0);
}

function getAnswerEditorContent() {
    if (!answerEditor) return '';
    const html = answerEditor.root.innerHTML;
    if (html === '<p><br></p>' || !html.trim()) return '';
    return cleanAnswerHtml(html);
}

function initCodeEditor(initialValue) {
    const shell = $('codeEditorShell');
    shell.innerHTML = '';
    codeEditor = CodeMirror(shell, {
        value: initialValue || '',
        mode: EDITOR_MODES[$('questionLanguageField').value] || null,
        theme: 'dracula',
        lineNumbers: true,
        indentUnit: 4,
        tabSize: 4,
        indentWithTabs: false,
        lineWrapping: false,
        extraKeys: { Tab: editor => editor.replaceSelection('    ', 'end') },
    });
}

function updateEditorMode() {
    if (codeEditor) codeEditor.setOption('mode', EDITOR_MODES[$('questionLanguageField').value] || null);
    refreshAnswerEditorHighlight();
}

function showQuestionModal(onShown) {
    const modalElement = $('questionModal');
    modalElement.addEventListener('shown.bs.modal', onShown, { once: true });
    bootstrap.Modal.getOrCreateInstance(modalElement).show();
}

function openAddQuestion() {
    if (!state.activeTopic) return;
    $('questionModalTitle').textContent = 'Add question';
    $('questionIdField').value = '';
    $('questionTopicField').value = state.activeTopic.id;
    $('questionTextField').value = '';
    $('questionPointsField').value = '';
    $('questionDifficultyField').value = 'intermediate';
    $('questionLanguageField').value = 'python';
    $('questionOrderField').value = '0';
    showQuestionModal(() => {
        initAnswerEditor();
        setAnswerEditorContent('');
        initCodeEditor('');
    });
}

async function openEditQuestion(id) {
    const response = await apiRequest('get_question', 'GET', null, { id });
    if (!response.success) { showToast('error', response.message || 'Could not load the question'); return; }
    const question = response.data;
    $('questionModalTitle').textContent = 'Edit question';
    $('questionIdField').value = question.id;
    $('questionTopicField').value = question.topic_id;
    $('questionTextField').value = question.question;
    $('questionDifficultyField').value = question.difficulty;
    $('questionPointsField').value = Array.isArray(question.points) ? question.points.join('\n') : '';
    $('questionLanguageField').value = question.language ?? 'python';
    $('questionOrderField').value = question.sort_order;
    showQuestionModal(() => {
        initAnswerEditor();
        setAnswerEditorContent(question.answer ?? '');
        initCodeEditor(question.code_example ?? '');
        updateEditorMode();
    });
}

async function saveQuestion() {
    const body = {
        id: $('questionIdField').value || null,
        topic_id: $('questionTopicField').value,
        question: $('questionTextField').value.trim(),
        answer: getAnswerEditorContent(),
        difficulty: $('questionDifficultyField').value,
        language: $('questionLanguageField').value,
        points: $('questionPointsField').value.trim(),
        code_example: (codeEditor ? codeEditor.getValue() : '').trim(),
        sort_order: $('questionOrderField').value,
    };
    if (!body.question || !body.answer) {
        Swal.fire({ icon: 'warning', title: 'Question and answer are required', confirmButtonColor: ACCENT_BUTTON_COLOR });
        return;
    }
    const response = await apiRequest('save_question', 'POST', body);
    bootstrap.Modal.getInstance($('questionModal'))?.hide();
    if (response.success) {
        if (body.id && state.activeTopic) saveOpenQuestion(state.activeTopic.id, body.id);
        showToast('success', response.message);
        await refreshWorkspace();
    } else {
        Swal.fire({ icon: 'error', title: response.message, confirmButtonColor: ACCENT_BUTTON_COLOR });
    }
}

async function deleteQuestion(id) {
    const result = await Swal.fire({
        title: 'Delete this question?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Delete question',
        confirmButtonColor: '#e5604f',
        cancelButtonColor: '#6f7482',
    });
    if (!result.isConfirmed) return;
    const response = await apiRequest('delete_question', 'POST', { id });
    if (!response.success) {
        Swal.fire({ icon: 'error', title: response.message, confirmButtonColor: ACCENT_BUTTON_COLOR });
        return;
    }
    showToast('success', response.message);
    if (state.activeTopic && getSavedOpenQuestion(state.activeTopic.id) === String(id)) saveOpenQuestion(state.activeTopic.id, null);
    stopStudyTimer();
    await refreshWorkspace();
}

/* ---------- install ---------- */

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIosDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function updateInstallButton() {
    const button = $('installButton');
    if (!button) return;
    button.hidden = isStandalone() || !(deferredInstallPrompt || isIosDevice());
}

async function installApp() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        updateInstallButton();
        return;
    }
    Swal.fire({
        icon: 'info',
        title: 'Install on iPhone or iPad',
        html: 'Open this page in Safari, tap the <b>Share</b> button, then choose <b>Add to Home Screen</b>.',
        confirmButtonColor: ACCENT_BUTTON_COLOR,
    });
}

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallButton();
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallButton();
    showToast('success', 'App installed');
});

/* ---------- mock interview ---------- */

const mockScope = () => (state.activeTopic && mock.config.scope === 'topic' ? 'topic' : 'all');
const mockPool = () => (mockScope() === 'topic' ? getQuestions(state.activeTopic.id) : allQuestions());

function openMock() {
    closePalette();
    closeRail();
    stopStudyTimer();
    mock.active = true;
    mock.config.scope = state.activeTopic ? 'topic' : 'all';
    $('mockOverlay').hidden = false;
    document.body.classList.add('mock-open');
    renderMockSetup();
}

function closeMock() {
    clearInterval(mock.timerId);
    mock.timerId = null;
    mock.active = false;
    $('mockOverlay').hidden = true;
    document.body.classList.remove('mock-open');
    renderTopicList();
    refreshAggregates();
    if (!$('welcomeScreen').hidden) renderDashboard();
    else if (!$('studyDesk').hidden && !state.isSearching && state.activeTopic) renderQuestionList();
}

function mockOptionGroup(label, key, options) {
    const buttons = options.map(option => `<button type="button" class="segment${String(mock.config[key]) === String(option.v) ? ' is-active' : ''}" data-action="mock-config" data-key="${key}" data-value="${option.v}">${option.t}</button>`).join('');
    return `<div class="mock-group"><span class="mock-group-label">${label}</span><div class="segmented" role="group" aria-label="${label}">${buttons}</div></div>`;
}

function renderMockSetup() {
    const pool = mockPool();
    const scopes = state.activeTopic
        ? [{ v: 'topic', t: escapeHtml(state.activeTopic.name) }, { v: 'all', t: 'All topics' }]
        : [{ v: 'all', t: 'All topics' }];
    const best = storage.get(STORAGE_KEYS.mockBest);
    const runs = parseInt(storage.get(STORAGE_KEYS.mockRuns)) || 0;
    $('mockOverlay').innerHTML = `
    <div class="mock-shell mock-setup" role="document">
        <button type="button" class="mock-close" data-action="close-mock" aria-label="Close mock interview"><i class="bi bi-x-lg"></i></button>
        <div class="mock-setup-head">
            <span class="mock-badge"><i class="bi bi-mic-fill"></i></span>
            <div>
                <h2>Mock interview</h2>
                <p>${plural(pool.length, 'question')} in scope. Answer each one out loud before you reveal it, then rate yourself honestly.</p>
            </div>
        </div>
        <div class="mock-options">
            ${mockOptionGroup('Scope', 'scope', scopes)}
            ${mockOptionGroup('Questions', 'count', [{ v: 3, t: '3' }, { v: 5, t: '5' }, { v: 10, t: '10' }])}
            ${mockOptionGroup('Time per question', 'seconds', [{ v: 60, t: '1 min' }, { v: 120, t: '2 min' }, { v: 180, t: '3 min' }])}
            ${mockOptionGroup('Pick', 'pick', [{ v: 'smart', t: 'Weakest first' }, { v: 'random', t: 'Random' }])}
        </div>
        <div class="mock-setup-foot">
            <span class="mock-best">${runs ? `Best score ${best || 0}% · ${plural(runs, 'run')}` : 'No runs yet'}</span>
            <button type="button" class="button button-primary button-large" data-action="start-mock"${pool.length ? '' : ' disabled'}><i class="bi bi-play-fill"></i>Start interview</button>
        </div>
    </div>`;
}

function startMock() {
    const pool = mockPool().slice();
    if (!pool.length) return;
    const ordered = mock.config.pick === 'smart'
        ? pool.map(question => ({ question, score: priorityOf(question) + Math.random() * 0.8 })).sort((a, b) => b.score - a.score).map(item => item.question)
        : shuffle(pool);
    mock.queue = ordered.slice(0, Math.min(Number(mock.config.count), pool.length));
    mock.index = 0;
    mock.results = [];
    showMockQuestion();
}

function showMockQuestion() {
    clearInterval(mock.timerId);
    const question = mock.queue[mock.index];
    const topic = topicOf(question.topic_id);
    const total = mock.queue.length;
    mock.revealed = false;
    mock.remaining = Number(mock.config.seconds);
    mock.startedAt = Date.now();
    const ticks = mock.queue.map((_, index) => `<i class="${index < mock.index ? 'is-done' : index === mock.index ? 'is-now' : ''}"></i>`).join('');
    $('mockOverlay').innerHTML = `
    <div class="mock-shell mock-run" role="document">
        <header class="mock-head">
            <span class="mock-count"><b>${mock.index + 1}</b> of ${total}</span>
            <div class="mock-ticks" aria-hidden="true">${ticks}</div>
            <button type="button" class="mock-close is-inline" data-action="close-mock" aria-label="End interview"><i class="bi bi-x-lg"></i></button>
        </header>
        <div class="mock-body">
            <div class="mock-meta">
                <span class="reader-topic" style="--topic-color:${escapeHtml(topic?.color || '#1fc9b7')}"><i class="bi ${escapeHtml(topic?.icon || 'bi-folder')}"></i>${escapeHtml(topic?.name || '')}</span>
                <span class="difficulty-tag is-${escapeHtml(question.difficulty)}">${escapeHtml(question.difficulty)}</span>
            </div>
            <div class="mock-main">
                <h2 class="mock-question">${escapeHtml(question.question)}</h2>
                <div class="mock-timer" id="mockTimer" role="timer" aria-label="Time left">
                    <svg viewBox="0 0 44 44" aria-hidden="true"><circle class="rt-track" cx="22" cy="22" r="18"></circle><circle class="rt-value" id="mockRing" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="100 100"></circle></svg>
                    <b id="mockClock">${formatClock(mock.remaining)}</b>
                </div>
            </div>
            <p class="mock-hint" id="mockHint">Say your answer out loud, as if the interviewer is in the room. Reveal when you are done.</p>
            <div class="mock-answer" id="mockAnswer" hidden></div>
        </div>
        <footer class="mock-foot" id="mockFoot">
            <button type="button" class="button button-primary button-large" data-action="mock-reveal"><i class="bi bi-eye"></i>Reveal answer<kbd>Space</kbd></button>
        </footer>
    </div>`;
    mock.timerId = setInterval(tickMock, 1000);
}

function tickMock() {
    if (document.hidden) { mock.startedAt += 1000; return; }
    mock.remaining--;
    paintMockTimer();
    if (mock.remaining <= 0) mockReveal(true);
}

function paintMockTimer() {
    const ring = $('mockRing');
    const clock = $('mockClock');
    if (!ring || !clock) return;
    const percent = Math.max(0, (mock.remaining / Number(mock.config.seconds)) * 100);
    ring.setAttribute('stroke-dasharray', `${percent} 100`);
    clock.textContent = formatClock(Math.max(0, mock.remaining));
    $('mockTimer').classList.toggle('is-low', mock.remaining <= 15);
}

function mockReveal(timedOut) {
    if (mock.revealed || !mock.active || !mock.queue[mock.index]) return;
    mock.revealed = true;
    clearInterval(mock.timerId);
    const question = mock.queue[mock.index];
    const language = question.language || 'python';
    const points = question.points?.length ? `<div class="mock-points"><h4 class="section-label"><i class="bi bi-lightbulb"></i>Key points</h4>${question.points.map(point => `<div class="key-point"><span class="key-point-text">${escapeHtml(point)}</span></div>`).join('')}</div>` : '';
    const answer = $('mockAnswer');
    answer.innerHTML = buildAnswerHtml(question.answer, language) + points;
    answer.hidden = false;
    answer.querySelectorAll('.answer-content.is-rich').forEach(normalizeRichAnswer);
    highlightAnswerCode(answer);
    $('mockHint').textContent = timedOut ? 'Time is up. Compare your spoken answer with this one.' : 'Compare your spoken answer with this one, then rate your recall.';
    $('mockTimer')?.classList.add('is-stopped');
    $('mockFoot').innerHTML = `<div class="recall-buttons is-mock">${Object.entries(CONF_META).map(([level, meta]) => `<button type="button" class="recall-btn is-${level}" data-action="mock-rate" data-level="${level}"><i class="bi ${meta.icon}"></i>${meta.label}<kbd>${meta.key}</kbd></button>`).join('')}</div>`;
    bumpRead(question.id);
}

function mockRate(level) {
    if (!mock.revealed || !CONF_META[level]) return;
    const question = mock.queue[mock.index];
    addStudySeconds(question.id, Math.min(600, Math.max(1, Math.round((Date.now() - mock.startedAt) / 1000))));
    saveConf(question.id, level);
    if (level === 'nailed') storage.set(STORAGE_KEYS.sets + question.id, String(getSets(question.id) + 1));
    if (statusOf(question) === 'new') setStatus(question.id, 'reading');
    mock.results.push({ question, level });
    mock.index++;
    if (mock.index >= mock.queue.length) showMockSummary(); else showMockQuestion();
}

function showMockSummary() {
    clearInterval(mock.timerId);
    const total = mock.results.length;
    const score = total ? Math.round((mock.results.reduce((sum, item) => sum + CONF_META[item.level].weight, 0) / total) * 100) : 0;
    const best = parseInt(storage.get(STORAGE_KEYS.mockBest)) || 0;
    const isBest = score > best;
    if (isBest) storage.set(STORAGE_KEYS.mockBest, String(score));
    storage.set(STORAGE_KEYS.mockRuns, String((parseInt(storage.get(STORAGE_KEYS.mockRuns)) || 0) + 1));
    const weak = mock.results.filter(item => item.level !== 'nailed');
    const message = score >= 80 ? 'Interview sharp. Keep the streak going.' : score >= 50 ? 'Solid base. A few answers still wobble.' : 'Better to find the gaps here than in the room.';
    $('mockOverlay').innerHTML = `
    <div class="mock-shell mock-summary" role="document">
        <button type="button" class="mock-close" data-action="close-mock" aria-label="Close"><i class="bi bi-x-lg"></i></button>
        <div class="mock-score">
            <div class="big-ring is-small"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="rr-track" cx="22" cy="22" r="18"></circle><circle class="rr-val" id="mockScoreRing" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="0 100"></circle></svg><div><b id="mockScoreNum">0</b><small>% score</small></div></div>
            <div>
                <h2>${message}</h2>
                <p>${plural(total, 'question')} answered${isBest && total ? ' · New personal best' : ` · Best ${Math.max(best, score)}%`}</p>
            </div>
        </div>
        <div class="mock-results">
            ${mock.results.map((item, index) => `<div class="mock-result" style="--i:${index}"><span class="recall-dot is-${item.level}"><i class="bi ${CONF_META[item.level].icon}"></i></span><span class="mock-result-q">${escapeHtml(item.question.question)}</span><span class="reason-chip ${item.level === 'nailed' ? 'is-teal' : item.level === 'shaky' ? 'is-yellow' : 'is-red'}">${CONF_META[item.level].label}</span></div>`).join('')}
        </div>
        <div class="mock-setup-foot">
            ${weak.length ? '<button type="button" class="button" data-action="mock-review-weak"><i class="bi bi-arrow-repeat"></i>Review weak answers</button>' : '<span class="mock-best">Every answer nailed</span>'}
            <div class="mock-foot-actions"><button type="button" class="button button-ghost" data-action="mock-again"><i class="bi bi-arrow-clockwise"></i>Run again</button><button type="button" class="button button-primary" data-action="close-mock">Done</button></div>
        </div>
    </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => $('mockScoreRing')?.setAttribute('stroke-dasharray', `${score} 100`)));
    animateNumber($('mockScoreNum'), score, 1000);
    if (score >= 80) setTimeout(() => burstConfetti(innerWidth / 2, innerHeight / 3, 70), 350);
}

function mockReviewWeak() {
    const weak = mock.results.filter(item => item.level !== 'nailed');
    if (!weak.length) return;
    const topic = topicOf(weak[0].question.topic_id);
    closeMock();
    if (!topic) return;
    state.statusFilter = 'all';
    state.difficultyFilter = 'all';
    state.smartFilter = 'weak';
    saveOpenQuestion(topic.id, null);
    selectTopic(topic, true);
}

function handleMockKey(event) {
    if (event.key === 'Escape') { closeMock(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!mock.queue[mock.index] || !$('mockOverlay').querySelector('.mock-run')) return;
    if (!mock.revealed && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); mockReveal(false); return; }
    const level = Object.keys(CONF_META).find(name => CONF_META[name].key === event.key);
    if (level && mock.revealed) mockRate(level);
}

/* ---------- command palette ---------- */

function paletteEntries() {
    const actions = [
        { icon: 'bi-mic-fill', label: 'Start mock interview', hint: 'Practice under a timer', run: openMock },
        { icon: 'bi-arrow-repeat', label: 'Review due questions', hint: 'Spaced review', run: reviewDue },
        { icon: 'bi-speedometer2', label: 'Go to dashboard', hint: 'Plan and progress', run: goHome },
        { icon: 'bi-eye-slash', label: 'Toggle practice mode', hint: 'P', run: togglePracticeMode },
        { icon: 'bi-circle-half', label: 'Switch light or dark theme', hint: '', run: toggleTheme },
        { icon: 'bi-folder-plus', label: 'Add topic', hint: '', run: openAddTopic },
    ];
    if (state.activeTopic) {
        actions.push({ icon: 'bi-plus-lg', label: 'Add question', hint: state.activeTopic.name, run: openAddQuestion });
        if (isSplitView()) actions.push({ icon: 'bi-arrows-fullscreen', label: 'Toggle focus mode', hint: 'F', run: toggleFocusMode });
    }
    actions.forEach(item => { item.type = 'Action'; });
    const topics = state.topics.map(topic => ({ type: 'Topic', icon: topic.icon, label: topic.name, hint: plural(parseInt(topic.question_count) || 0, 'question'), run: () => selectTopic(topic) }));
    const questions = allQuestions().map(question => ({ type: 'Question', icon: 'bi-patch-question', label: question.question, hint: topicOf(question.topic_id)?.name || '', run: () => openSearchResult(question.topic_id, question.id) }));
    return { actions, topics, questions };
}

function searchPalette(query) {
    const term = query.trim().toLowerCase();
    const { actions, topics, questions } = paletteEntries();
    if (!term) return actions.concat(topics.slice(0, 4));
    const words = term.split(/\s+/);
    return actions.concat(topics, questions)
        .map(item => {
            const hay = (item.label + ' ' + item.hint).toLowerCase();
            if (!words.every(word => hay.includes(word))) return null;
            const label = item.label.toLowerCase();
            return { item, score: (label.startsWith(term) ? -100 : 0) + hay.indexOf(words[0]) + (item.type === 'Question' ? 5 : 0) };
        })
        .filter(Boolean)
        .sort((a, b) => a.score - b.score)
        .slice(0, 12)
        .map(entry => entry.item);
}

function openPalette() {
    palette.open = true;
    closeRail();
    $('palette').hidden = false;
    document.body.classList.add('palette-open');
    $('paletteInput').value = '';
    renderPalette('');
    setTimeout(() => $('paletteInput').focus(), 30);
}

function closePalette() {
    if (!palette.open) return;
    palette.open = false;
    $('palette').hidden = true;
    document.body.classList.remove('palette-open');
}

function renderPalette(query) {
    palette.items = searchPalette(query);
    palette.index = 0;
    const box = $('paletteResults');
    if (!palette.items.length) {
        box.innerHTML = `<div class="palette-empty"><i class="bi bi-search"></i><p>Nothing matches <b>${escapeHtml(query)}</b>. Try fewer words.</p></div>`;
        return;
    }
    box.innerHTML = palette.items.map((item, index) => `
        <button type="button" class="palette-item${index === 0 ? ' is-active' : ''}" data-action="palette-pick" data-index="${index}" role="option" style="--i:${index}">
            <span class="palette-icon"><i class="bi ${escapeHtml(item.icon)}"></i></span>
            <span class="palette-text"><b>${escapeHtml(item.label)}</b>${item.hint ? `<small>${escapeHtml(item.hint)}</small>` : ''}</span>
            <span class="palette-type">${item.type}</span>
        </button>`).join('');
}

function movePalette(step) {
    if (!palette.items.length) return;
    palette.index = (palette.index + step + palette.items.length) % palette.items.length;
    document.querySelectorAll('.palette-item').forEach((element, index) => element.classList.toggle('is-active', index === palette.index));
    document.querySelectorAll('.palette-item')[palette.index]?.scrollIntoView({ block: 'nearest' });
}

function runPaletteItem(index) {
    const item = palette.items[index];
    if (!item) return;
    closePalette();
    setTimeout(item.run, 40);
}

function handlePaletteKey(event) {
    if (event.key === 'Escape' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) { event.preventDefault(); closePalette(); return; }
    if (event.key === 'ArrowDown') { event.preventDefault(); movePalette(1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); movePalette(-1); }
    else if (event.key === 'Enter') { event.preventDefault(); runPaletteItem(palette.index); }
}

/* ---------- events ---------- */

const clickActions = {
    'toggle-rail': () => toggleRail(),
    'toggle-rail-collapse': () => toggleRailCollapse(),
    'close-rail': () => closeRail(),
    'focus-search': () => focusSearch(),
    'toggle-theme': () => toggleTheme(),
    'set-theme': element => applyTheme(element.dataset.themeValue, true),
    'install-app': () => installApp(),
    'go-home': () => goHome(),
    'open-palette': () => openPalette(),
    'close-palette': (element, event) => { if (event.target === element) closePalette(); },
    'palette-pick': element => runPaletteItem(Number(element.dataset.index)),
    'open-mock': () => openMock(),
    'close-mock': () => closeMock(),
    'start-mock': () => startMock(),
    'mock-config': element => {
        const key = element.dataset.key;
        mock.config[key] = ['count', 'seconds'].includes(key) ? Number(element.dataset.value) : element.dataset.value;
        renderMockSetup();
    },
    'mock-reveal': () => mockReveal(false),
    'mock-rate': element => mockRate(element.dataset.level),
    'mock-again': () => renderMockSetup(),
    'mock-review-weak': () => mockReviewWeak(),
    'review-due': () => reviewDue(),
    'refresh-plan': () => renderPlan(3),
    'open-plan': element => openSearchResult(element.dataset.topicId, element.dataset.id),
    'add-topic': () => openAddTopic(),
    'add-question': () => openAddQuestion(),
    'save-topic': () => saveTopic(),
    'save-question': () => saveQuestion(),
    'edit-topic': element => openEditTopic(element.dataset.id),
    'delete-topic': element => deleteTopic(element.dataset.id),
    'select-topic': element => {
        const topic = topicOf(element.dataset.id);
        if (!topic) return;
        selectTopic(topic);
        closeRail();
    },
    'filter-status': element => setStatusFilter(element.dataset.value),
    'filter-difficulty': element => setDifficultyFilter(element.dataset.value),
    'filter-smart': element => setSmartFilter(element.dataset.value),
    'toggle-order': () => toggleOrder(),
    'select-question': element => {
        if (String(element.dataset.id) === String(state.selectedQuestionId) && isSplitView()) return;
        selectQuestion(element.dataset.id, { countRead: true });
    },
    'cycle-status': (element, event) => cycleStatus(element.dataset.id, element.dataset.status, event),
    'complete-set': (element, event) => completeSet(element.dataset.id, event),
    'rate': element => rateQuestion(element.dataset.id, element.dataset.level),
    'toggle-star': element => toggleStar(element.dataset.id),
    'edit-question': element => openEditQuestion(element.dataset.id),
    'delete-question': element => deleteQuestion(element.dataset.id),
    'close-reader': () => closeReader(),
    'previous-question': () => navigateQuestion(-1),
    'next-question': () => navigateQuestion(1),
    'toggle-practice': () => togglePracticeMode(),
    'toggle-focus': () => toggleFocusMode(),
    'reveal-answer': () => revealAnswer(),
    'copy-code': element => copyCode(element),
    'open-search-result': element => openSearchResult(element.dataset.topicId, element.dataset.id),
};

document.addEventListener('click', event => {
    const element = event.target.closest('[data-action]');
    if (!element) return;
    const handler = clickActions[element.dataset.action];
    if (!handler) return;
    if (element.tagName === 'A') event.preventDefault();
    handler(element, event);
});

document.addEventListener('change', event => {
    if (event.target.matches('[data-action="change-language"]')) updateEditorMode();
});

document.addEventListener('input', event => {
    const target = event.target;
    if (target.matches('[data-note-for]')) {
        const id = target.dataset.noteFor;
        clearTimeout(noteTimers[id]);
        noteTimers[id] = setTimeout(() => {
            if (target.value.trim()) storage.set(STORAGE_KEYS.note + id, target.value); else storage.remove(STORAGE_KEYS.note + id);
            const saved = $('noteSaved');
            if (saved) { saved.classList.add('is-visible'); setTimeout(() => saved.classList.remove('is-visible'), 1400); }
        }, 450);
    }
    if (target.id === 'paletteInput') renderPalette(target.value);
});

document.addEventListener('pointermove', event => {
    const card = event.target.closest && event.target.closest('.stat-card, .panel, .plan-item, .weak-item');
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', event.clientX - box.left + 'px');
    card.style.setProperty('--my', event.clientY - box.top + 'px');
}, { passive: true });

document.addEventListener('keydown', event => {
    const target = event.target;
    if (palette.open) { handlePaletteKey(event); return; }
    if (mock.active) { handleMockKey(event); return; }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!document.body.classList.contains('modal-open')) openPalette();
        return;
    }
    if (event.key === 'Enter' && target.matches && target.matches('[role="button"][data-action]')) {
        event.preventDefault();
        target.click();
        return;
    }
    if (event.key === 'Escape') {
        closeRail();
        if (!isSplitView() && document.body.classList.contains('reader-open')) closeReader();
        return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const isTyping = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable || (target.closest && target.closest('.CodeMirror')));
    if (isTyping || document.body.classList.contains('modal-open') || document.body.classList.contains('swal2-shown')) return;
    const key = event.key.toLowerCase();
    if (key === '/') { event.preventDefault(); focusSearch(); }
    else if (key === 'j') navigateQuestion(1);
    else if (key === 'k') navigateQuestion(-1);
    else if (key === 'p' && state.selectedQuestionId) togglePracticeMode();
    else if (key === 'f' && state.activeTopic && isSplitView()) toggleFocusMode();
    else if (key === 'b' && isWideScreen()) toggleRailCollapse();
    else if (key === 'm') openMock();
    else if (key === 's' && state.selectedQuestionId && !$('readerContent').hidden) toggleStar(state.selectedQuestionId);
    else if (key === 'n' && state.selectedQuestionId && $('noteInput')) { event.preventDefault(); $('noteInput').focus(); }
    else if (state.selectedQuestionId && !$('readerContent').hidden && !$('answerBlock')?.classList.contains('is-concealed')) {
        const level = Object.keys(CONF_META).find(name => CONF_META[name].key === key);
        if (level) rateQuestion(state.selectedQuestionId, level);
    }
});

$('searchInput').addEventListener('input', () => {
    clearTimeout(searchTimeout);
    if (!$('searchInput').value.trim()) { leaveSearch(); return; }
    searchTimeout = setTimeout(runSearch, 380);
});

$('questionList').addEventListener('scroll', event => {
    if (state.activeTopic && !state.isSearching) storage.set(STORAGE_KEYS.listScroll + state.activeTopic.id, event.target.scrollTop);
}, { passive: true });

document.addEventListener('DOMContentLoaded', () => {
    purgeLegacyLocalStatuses();
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);
    restoreFilters();
    paintStudyMeter();
    paintRail();
    renderDashboard();
    updateCrumbs();
    updateInstallButton();
    registerServiceWorker();
    loadTopics();
});