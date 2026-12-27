<?php require_once 'database.php'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#2f3a4a" id="themeColorMeta">
<title>Interview Prep Hub</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Prep Hub">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<script>
(function () {
  try {
    var theme = localStorage.getItem('prep_theme');
    if (!theme) theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1c1e25' : '#2f3a4a');
    if (localStorage.getItem('prep_rail_collapsed') === null) localStorage.setItem('prep_rail_collapsed', '1');
    if (localStorage.getItem('prep_focus_mode') === '1') document.documentElement.classList.add('is-focus-preload');
    if (localStorage.getItem('prep_rail_collapsed') === '1') document.documentElement.classList.add('is-rail-preload');
  } catch (error) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Lora:ital,wght@0,500;0,600;0,700;1,500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/theme/dracula.min.css">
<link rel="stylesheet" href="https://cdn.quilljs.com/1.3.7/quill.snow.css">
<link rel="stylesheet" href="style.css?v=<?= @filemtime(__DIR__ . '/style.css') ?: time() ?>">
<link rel="stylesheet" href="theme.css?v=<?= @filemtime(__DIR__ . '/theme.css') ?: time() ?>">
<link rel="stylesheet" href="layout.css?v=<?= @filemtime(__DIR__ . '/layout.css') ?: time() ?>">
</head>
<body>

<div class="drawer-backdrop" id="drawerBackdrop" data-action="close-rail"></div>

<div class="app">

  <aside class="topic-rail" id="topicRail" aria-label="Topics">
    <div class="rail-head">
      <a class="brand" href="#" data-action="go-home" aria-label="Interview Prep Hub dashboard">
        <span class="brand-mark"><i class="bi bi-mortarboard-fill"></i></span>
        <span class="brand-text">Prep Hub</span>
      </a>
      <button class="rail-icon rail-collapse" type="button" data-action="toggle-rail-collapse" title="Collapse topics (B)" aria-label="Collapse topics"><i class="bi bi-chevron-bar-left"></i></button>
      <button class="rail-icon rail-close" type="button" data-action="close-rail" aria-label="Close menu"><i class="bi bi-x-lg"></i></button>
    </div>

    <div class="rail-ready" title="Average readiness across every question">
      <div class="ready-ring">
        <svg viewBox="0 0 44 44" aria-hidden="true"><circle class="rr-track" cx="22" cy="22" r="18"></circle><circle class="rr-val" id="railRing" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="0 100"></circle></svg>
        <b><span id="railPct">0</span><small>%</small></b>
      </div>
      <div class="rail-ready-text">
        <strong>Interview readiness</strong>
        <small id="railReadyText">Loading your progress</small>
      </div>
    </div>

    <div class="rail-section">
      <span class="rail-section-title">Topics</span>
      <button class="rail-icon rail-add" type="button" data-action="add-topic" title="New topic" aria-label="New topic"><i class="bi bi-plus-lg"></i></button>
    </div>
    <div class="topic-list" id="topicList"></div>

    <div class="rail-foot">
      <div class="rail-stat">
        <div class="rail-stat-text"><small>Day streak</small><b id="railStreak">0</b></div>
        <div class="spark" id="railSpark" aria-hidden="true"></div>
      </div>
      <div class="rail-stat">
        <div class="rail-stat-text"><small>Today</small><b id="railToday">0m</b></div>
        <div class="spark alt" aria-hidden="true"><i style="--h:35%"></i><i style="--h:60%"></i><i style="--h:45%"></i><i style="--h:80%"></i><i style="--h:55%"></i><i style="--h:100%"></i></div>
      </div>
    </div>
  </aside>

  <div class="main-col">

    <header class="topbar">
      <button class="tb-btn topbar-menu" type="button" data-action="toggle-rail" aria-label="Open topics"><i class="bi bi-list"></i></button>

      <nav class="crumbs" id="crumbs" aria-label="Breadcrumb"></nav>

      <label class="search-box" for="searchInput">
        <i class="bi bi-search search-box-icon"></i>
        <input id="searchInput" type="text" placeholder="Search every question" autocomplete="off" aria-label="Search questions">
        <kbd class="search-box-key">/</kbd>
      </label>

      <div class="study-meter" id="studyMeter" title="Your study streak and time studied today">
        <span class="study-meter-item is-fire"><i class="bi bi-fire"></i><b id="streakCount">0</b><span class="study-meter-label">day streak</span></span>
        <span class="study-meter-divider"></span>
        <span class="study-meter-item"><i class="bi bi-clock-history"></i><b id="todayTime">0m</b><span class="study-meter-label">today</span></span>
      </div>

      <div class="topbar-actions">
        <button class="tb-btn" type="button" data-action="open-palette" title="Command palette (Ctrl K)" aria-label="Open command palette"><i class="bi bi-command"></i></button>
        <button class="button button-soft spin-launch spin-launch-top" type="button" data-action="open-spin" title="Random revision (R)"><i class="bi bi-dice-5-fill"></i><span class="button-label">Revise</span></button>
        <button class="button button-ghost install-button" id="installButton" type="button" data-action="install-app" title="Install this app on your device" hidden><i class="bi bi-download"></i><span class="button-label">Install</span></button>
        <div class="theme-switch" role="group" aria-label="Theme">
          <button class="theme-opt" type="button" data-action="set-theme" data-theme-value="light" aria-label="Light theme" title="Light"><i class="bi bi-sun-fill"></i></button>
          <button class="theme-opt" type="button" data-action="set-theme" data-theme-value="dark" aria-label="Dark theme" title="Dark"><i class="bi bi-moon-stars-fill"></i></button>
        </div>
        <button class="button button-primary" id="topbarAddQuestion" type="button" data-action="add-question" hidden><i class="bi bi-plus-lg"></i><span class="button-label">Add question</span></button>
        <button class="tb-btn topbar-add-topic" type="button" data-action="add-topic" title="Add topic" aria-label="Add topic"><i class="bi bi-folder-plus"></i></button>
      </div>
    </header>

    <main class="stage">

      <section class="welcome" id="welcomeScreen">
        <div class="dash">

          <div class="dash-hero">
            <div class="dash-hero-text">
              <p class="dash-greet" id="dashGreet">Welcome back</p>
              <h1 class="dash-title"><span class="welcome-marker">Say it out loud until it sticks.</span></h1>
              <p class="dash-tip" id="dashTip" aria-live="polite"></p>
              <div class="dash-actions">
                <button class="button button-primary button-large" type="button" data-action="open-spin" data-mode="focus"><i class="bi bi-lightning-charge-fill"></i>Start smart revision</button>
                <button class="button button-large spin-launch" type="button" data-action="open-spin" data-mode="all"><i class="bi bi-dice-5-fill"></i>Random revision</button>
                <button class="button button-large" id="reviewDueBtn" type="button" data-action="open-spin" data-mode="focus"><i class="bi bi-arrow-repeat"></i>Review due<span class="count-pill" id="dueCountPill">0</span></button>
                <button class="button button-ghost button-large" type="button" data-action="toggle-rail"><i class="bi bi-journals"></i>Browse topics</button>
              </div>
            </div>
            <div class="dash-ring" title="Average readiness across every question">
              <div class="big-ring">
                <svg viewBox="0 0 44 44" aria-hidden="true"><circle class="rr-track" cx="22" cy="22" r="18"></circle><circle class="rr-val" id="bigRing" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="0 100"></circle></svg>
                <div><b id="bigPct">0</b><small>% ready</small></div>
              </div>
              <p>Interview readiness</p>
            </div>
          </div>

          <div class="dash-stats">
            <article class="stat-card" style="--c:var(--coral)">
              <span class="stat-icon"><i class="bi bi-fire"></i></span>
              <div class="stat-body"><span class="stat-label">Day streak</span><b class="stat-value" id="statStreak">0</b><span class="stat-meta" id="statStreakMeta"></span></div>
            </article>
            <article class="stat-card" style="--c:var(--teal)">
              <span class="stat-icon"><i class="bi bi-stopwatch"></i></span>
              <div class="stat-body"><span class="stat-label">Studied today</span><b class="stat-value" id="statToday">0s</b><span class="stat-bar"><i id="statTodayBar"></i></span><span class="stat-meta" id="statTodayMeta"></span></div>
            </article>
            <article class="stat-card" style="--c:var(--green)">
              <span class="stat-icon"><i class="bi bi-patch-check-fill"></i></span>
              <div class="stat-body"><span class="stat-label">Interview ready</span><b class="stat-value" id="statReady">0</b><span class="stat-meta" id="statReadyMeta"></span></div>
            </article>
            <article class="stat-card" style="--c:var(--yellow)">
              <span class="stat-icon"><i class="bi bi-arrow-repeat"></i></span>
              <div class="stat-body"><span class="stat-label">Due for review</span><b class="stat-value" id="statDue">0</b><span class="stat-meta" id="statDueMeta"></span></div>
            </article>
          </div>

          <div class="dash-grid">
            <section class="panel panel-plan">
              <header class="panel-head"><h2><i class="bi bi-stars"></i>Today's plan</h2><button class="icon-button icon-button-small" type="button" data-action="refresh-plan" title="Shuffle suggestions" aria-label="Shuffle suggestions"><i class="bi bi-shuffle"></i></button></header>
              <div class="plan-list" id="planList"></div>
            </section>
            <section class="panel panel-heat">
              <header class="panel-head"><h2><i class="bi bi-calendar3"></i>Study activity</h2></header>
              <div class="panel-body">
                <div class="heatmap" id="heatmap" aria-label="Study activity for the last 12 weeks"></div>
                <p class="heat-sum" id="heatSum"></p>
              </div>
            </section>
            <section class="panel panel-weak">
              <header class="panel-head"><h2><i class="bi bi-bullseye"></i>Needs attention</h2></header>
              <div class="weak-list" id="weakList"></div>
            </section>
          </div>

          <p class="welcome-keys">
            <span><kbd>/</kbd> search</span>
            <span><kbd>Ctrl</kbd><kbd>K</kbd> palette</span>
            <span><kbd>Q</kbd> questions</span>
            <span><kbd>J</kbd><kbd>K</kbd> next and previous</span>
            <span><kbd>P</kbd> practice</span>
            <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> rate recall</span>
            <span><kbd>S</kbd> star</span>
            <span><kbd>R</kbd> random revision</span>
          </p>
        </div>
      </section>

      <div class="study-desk" id="studyDesk" hidden>

        <div class="q-backdrop" data-action="close-questions"></div>

        <section class="question-pane" aria-label="Questions">
          <div class="drawer-bar">
            <span class="drawer-title"><i class="bi bi-list-ul"></i>Questions</span>
            <button class="rail-icon" type="button" data-action="pin-questions" title="Dock beside the answer" aria-label="Dock question list" aria-pressed="false"><i class="bi bi-pin-angle-fill"></i></button>
            <button class="rail-icon drawer-close" type="button" data-action="close-questions" title="Close (Q)" aria-label="Close question list"><i class="bi bi-x-lg"></i></button>
          </div>
          <header class="pane-header" id="paneHeader" hidden>
            <div class="pane-title-row">
              <span class="pane-topic-icon" id="paneTopicIcon"></span>
              <h1 class="pane-topic-name" id="paneTopicName"></h1>
            </div>
            <div class="topic-stats" id="topicStats" aria-live="polite"></div>
            <div class="filter-bar">
              <div class="segmented" role="group" aria-label="Filter by status">
                <button class="segment is-active" type="button" data-action="filter-status" data-value="all">All</button>
                <button class="segment" type="button" data-action="filter-status" data-value="new"><i class="bi bi-circle"></i>New</button>
                <button class="segment segment-reading" type="button" data-action="filter-status" data-value="reading"><i class="bi bi-book-half"></i>Reading</button>
                <button class="segment segment-done" type="button" data-action="filter-status" data-value="done"><i class="bi bi-check-circle-fill"></i>Done</button>
              </div>
              <div class="segmented segmented-subtle" role="group" aria-label="Filter by difficulty">
                <button class="segment is-active" type="button" data-action="filter-difficulty" data-value="all" title="Any level">Any</button>
                <button class="segment segment-beginner" type="button" data-action="filter-difficulty" data-value="beginner">Beginner</button>
                <button class="segment segment-intermediate" type="button" data-action="filter-difficulty" data-value="intermediate">Intermediate</button>
                <button class="segment segment-advanced" type="button" data-action="filter-difficulty" data-value="advanced">Advanced</button>
              </div>
              <div class="smart-row">
                <div class="segmented segmented-subtle" role="group" aria-label="Smart filter">
                  <button class="segment is-active" type="button" data-action="filter-smart" data-value="all">Everything</button>
                  <button class="segment segment-due" type="button" data-action="filter-smart" data-value="due"><i class="bi bi-arrow-repeat"></i>Due</button>
                  <button class="segment segment-star" type="button" data-action="filter-smart" data-value="starred"><i class="bi bi-star-fill"></i>Starred</button>
                  <button class="segment segment-weak" type="button" data-action="filter-smart" data-value="weak"><i class="bi bi-emoji-frown"></i>Weak</button>
                </div>
                <button class="sort-toggle" type="button" data-action="toggle-order" aria-pressed="false" title="Put the questions you need most at the top"><i class="bi bi-stars"></i>Smart order</button>
              </div>
            </div>
          </header>
          <div class="question-list" id="questionList"></div>
        </section>

        <section class="reader-pane" id="readerPane" aria-label="Question reader">
          <div class="q-strip" id="qStrip">
            <button class="q-open-btn" type="button" data-action="toggle-questions" aria-expanded="false" title="Question list (Q)"><i class="bi bi-list-ul"></i><span>Questions</span><b id="qCount">0</b><kbd>Q</kbd></button>
            <div class="q-chips" id="qChips" aria-label="Jump to question"></div>
            <span class="q-progress" id="qProgress"></span>
          </div>
          <div class="reader-empty" id="readerEmpty">
            <div class="reader-empty-icon"><i class="bi bi-cursor-text"></i></div>
            <h2>Choose a question to study</h2>
            <p>The answer, key points and example code open here with the full width. Press Q for the list, J and K to move through it.</p>
          </div>
          <div class="reader-content" id="readerContent" hidden></div>
        </section>

      </div>
    </main>
  </div>
</div>

<nav class="mobile-nav" id="mobileNav" aria-label="Quick actions">
  <div class="mobile-nav-inner">
    <button class="mobile-nav-button" type="button" data-action="toggle-rail"><i class="bi bi-journals"></i><span>Topics</span></button>
    <button class="mobile-nav-button" type="button" data-action="focus-search"><i class="bi bi-search"></i><span>Search</span></button>
    <button class="mobile-nav-button mobile-nav-add" id="navAddQuestion" type="button" data-action="add-question" hidden><i class="bi bi-plus-lg"></i><span>Add</span></button>
    <button class="mobile-nav-button" type="button" data-action="open-spin"><i class="bi bi-dice-5-fill"></i><span>Revise</span></button>
  </div>
</nav>


<div class="palette" id="palette" hidden role="dialog" aria-modal="true" aria-label="Command palette" data-action="close-palette">
  <div class="palette-box">
    <div class="palette-input">
      <i class="bi bi-search"></i>
      <input id="paletteInput" type="text" placeholder="Jump to a question, topic or action" autocomplete="off" aria-label="Command palette search">
      <kbd>Esc</kbd>
    </div>
    <div class="palette-results" id="paletteResults" role="listbox"></div>
    <div class="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span></div>
  </div>
</div>

<div class="modal fade" id="topicModal" tabindex="-1" data-bs-backdrop="static" data-bs-keyboard="false" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="topicModalTitle">Add topic</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <input type="hidden" id="topicIdField">
        <div class="mb-3">
          <label class="form-label" for="topicNameField">Topic name</label>
          <input id="topicNameField" class="form-control" placeholder="For example, Python core" required>
        </div>
        <div class="row g-3">
          <div class="col-6">
            <label class="form-label" for="topicIconField">Bootstrap icon class</label>
            <input id="topicIconField" class="form-control" placeholder="bi-folder" value="bi-folder">
          </div>
          <div class="col-6">
            <label class="form-label" for="topicColorField">Colour</label>
            <input id="topicColorField" class="form-control form-control-color-field" type="color" value="#1fc9b7">
          </div>
        </div>
        <div class="mt-3">
          <label class="form-label" for="topicOrderField">Sort order</label>
          <input id="topicOrderField" class="form-control" type="number" value="0">
        </div>
      </div>
      <div class="modal-footer">
        <button class="button button-ghost" type="button" data-bs-dismiss="modal">Cancel</button>
        <button class="button button-primary" type="button" data-action="save-topic">Save topic</button>
      </div>
    </div>
  </div>
</div>

<div class="modal fade" id="questionModal" tabindex="-1" data-bs-backdrop="static" data-bs-keyboard="false" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered modal-xl">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="questionModalTitle">Add question</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <input type="hidden" id="questionIdField">
        <input type="hidden" id="questionTopicField">
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label" for="questionTextField">Question</label>
            <textarea id="questionTextField" class="form-control" rows="1" placeholder="Enter the interview question" required></textarea>
          </div>
          <div class="col-12">
            <label class="form-label">Answer <span class="label-hint">Code blocks are highlighted using the language chosen below</span></label>
            <div class="editor-shell" id="answerEditorShell">
              <div id="answerEditor"></div>
            </div>
          </div>
          <div class="col-12">
            <label class="form-label" for="questionPointsField">Key points <span class="label-hint">One per line</span></label>
            <textarea id="questionPointsField" class="form-control" rows="5" placeholder="Point one&#10;Point two&#10;Point three"></textarea>
          </div>
          <div class="col-12">
            <label class="form-label">Example code</label>
            <div class="code-editor-shell" id="codeEditorShell"></div>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="questionLanguageField">Language</label>
            <select id="questionLanguageField" class="form-select" data-action="change-language">
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="php">PHP</option>
              <option value="sql">SQL</option>
              <option value="bash">Bash</option>
              <option value="java">Java</option>
              <option value="text">Plain text</option>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="questionDifficultyField">Difficulty</label>
            <select id="questionDifficultyField" class="form-select">
              <option value="beginner">Beginner</option>
              <option value="intermediate" selected>Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="questionOrderField">Sort order</label>
            <input id="questionOrderField" class="form-control" type="number" value="0">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="button button-ghost" type="button" data-bs-dismiss="modal">Cancel</button>
        <button class="button button-primary" type="button" data-action="save-question">Save question</button>
      </div>
    </div>
  </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.all.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/python.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/sql.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/php.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/bash.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/languages/java.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/python/python.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/javascript/javascript.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/php/php.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/sql/sql.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/shell/shell.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/clike/clike.min.js"></script>
<script src="https://cdn.quilljs.com/1.3.7/quill.min.js"></script>
<script src="scripts.js?v=<?= @filemtime(__DIR__ . '/scripts.js') ?: time() ?>"></script>
<script src="layout.js?v=<?= @filemtime(__DIR__ . '/layout.js') ?: time() ?>"></script>
</body>
</html>