/* XERA Miner. EVOXERA Technology.
   Game idea and flood-reveal / first-click-safe logic inspired by muan/emoji-minesweeper (MIT). */
(function () {
  "use strict";
  var LEVELS = {
    easy:   { cols: 9,  rows: 9,  mines: 10 },
    medium: { cols: 12, rows: 12, mines: 24 },
    hard:   { cols: 14, rows: 14, mines: 40 }
  };
  var ICON = {
    mine: '<svg viewBox="0 0 24 24"><g stroke="#e8f5ee" stroke-width="2" stroke-linecap="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/></g><circle cx="12" cy="12" r="6" fill="#ff5a4f"/><circle cx="10" cy="10" r="1.8" fill="#fff" opacity=".7"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M7 3v18" stroke="#e8f5ee" stroke-width="2.2" stroke-linecap="round"/><path d="M8 4l12 4.5L8 13z" fill="#ffb020"/></svg>',
    pick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9c4-5 12-5 16 0"/><path d="M12 5v16"/></svg>',
    win: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffb020"/><circle cx="12" cy="12" r="7" fill="none" stroke="#a86400" stroke-width="1.6"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#7a4a00" stroke-width="2" stroke-linecap="round"/></svg>',
    lose: '<svg viewBox="0 0 24 24"><g stroke="#e8f5ee" stroke-width="2" stroke-linecap="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/></g><circle cx="12" cy="12" r="6" fill="#ff5a4f"/></svg>'
  };
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $("board"), minesEl = $("mines-left"), timerEl = $("timer"),
      resultEl = $("result"), bestEl = $("best");
  var level = "easy", cfg, cells, state, flagMode = false, timerId = null, seconds = 0,
      started = false, opened = 0, flags = 0, longTimer = null, suppress = false;

  function store(get, key, val) {
    try { if (get) return JSON.parse(localStorage.getItem(key) || "null"); localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    return null;
  }
  function fmt(s) { return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function idx(r, c) { return r * cfg.cols + c; }
  function neighbours(i) {
    var r = Math.floor(i / cfg.cols), c = i % cfg.cols, out = [];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      var nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) out.push(idx(nr, nc));
    }
    return out;
  }

  function newGame(lv) {
    if (lv) level = lv;
    store(false, "xeraMinerLevel", level);
    cfg = LEVELS[level];
    clearInterval(timerId); timerId = null; seconds = 0; started = false;
    opened = 0; flags = 0; state = "ready";
    cells = [];
    for (var i = 0; i < cfg.rows * cfg.cols; i++) cells.push({ mine: false, open: false, flag: false, n: 0 });
    resultEl.hidden = true;
    timerEl.textContent = "0:00";
    minesEl.textContent = cfg.mines;
    document.querySelectorAll(".chip").forEach(function (b) { b.classList.toggle("on", b.dataset.level === level); });
    build(); showBest();
  }

  function build() {
    var avail = Math.min(460, window.innerWidth) - 32 - 12;
    var cs = Math.max(22, Math.min(44, Math.floor((avail - 2 * (cfg.cols - 1)) / cfg.cols)));
    boardEl.style.setProperty("--cs", cs + "px");
    boardEl.style.gridTemplateColumns = "repeat(" + cfg.cols + "," + cs + "px)";
    boardEl.innerHTML = "";
    cells.forEach(function (cell, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "cell"; b.dataset.i = i;
      b.setAttribute("role", "gridcell"); b.setAttribute("aria-label", "Hidden tile");
      cell.el = b; boardEl.appendChild(b);
    });
  }

  function placeMines(safe) {
    var banned = {}; banned[safe] = 1;
    neighbours(safe).forEach(function (n) { banned[n] = 1; });
    var pool = [];
    for (var i = 0; i < cells.length; i++) if (!banned[i]) pool.push(i);
    for (var k = pool.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1)), t = pool[k]; pool[k] = pool[j]; pool[j] = t;
    }
    pool.slice(0, cfg.mines).forEach(function (i) { cells[i].mine = true; });
    cells.forEach(function (cell, i) {
      cell.n = neighbours(i).filter(function (n) { return cells[n].mine; }).length;
    });
  }

  function paint(i) {
    var c = cells[i], el = c.el;
    el.className = "cell"; el.innerHTML = "";
    if (c.open) {
      el.classList.add("open");
      el.setAttribute("aria-label", c.n ? c.n + " nearby" : "Empty");
      if (c.mine) { el.classList.add("boom"); el.innerHTML = ICON.mine; }
      else if (c.n) { el.classList.add("n" + c.n); el.textContent = c.n; }
    } else if (c.flag) {
      el.classList.add("flag"); el.innerHTML = ICON.flag; el.setAttribute("aria-label", "Flagged tile");
    } else el.setAttribute("aria-label", "Hidden tile");
  }

  function startTimer() {
    started = true;
    timerId = setInterval(function () { seconds++; timerEl.textContent = fmt(seconds); }, 1000);
  }

  function reveal(i) {
    var stack = [i];
    while (stack.length) {
      var k = stack.pop(), c = cells[k];
      if (c.open || c.flag) continue;
      c.open = true; opened++; paint(k);
      if (c.mine) return true;
      if (c.n === 0) neighbours(k).forEach(function (n) { if (!cells[n].open) stack.push(n); });
    }
    return false;
  }

  function dig(i) {
    if (state === "over") return;
    var c = cells[i];
    if (c.flag) return;
    if (state === "ready") { placeMines(i); state = "play"; startTimer(); }
    if (c.open) { chord(i); return; }
    if (reveal(i)) return lose(i);
    check();
  }

  function chord(i) {
    var c = cells[i];
    if (!c.n) return;
    var ns = neighbours(i);
    var f = ns.filter(function (n) { return cells[n].flag; }).length;
    if (f !== c.n) return;
    var hit = -1;
    ns.forEach(function (n) { if (!cells[n].open && !cells[n].flag && reveal(n) && hit < 0) hit = n; });
    if (hit >= 0) return lose(hit);
    check();
  }

  function toggleFlag(i) {
    if (state === "over" || cells[i].open) return;
    var c = cells[i];
    if (!c.flag && flags >= cfg.mines) return;
    c.flag = !c.flag; flags += c.flag ? 1 : -1;
    minesEl.textContent = cfg.mines - flags;
    paint(i);
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
  }

  function end() { state = "over"; clearInterval(timerId); }

  function lose(hit) {
    end();
    cells.forEach(function (c, i) {
      if (c.mine && !c.flag) { c.open = true; paint(i); }
      else if (!c.mine && c.flag) { c.el.classList.add("wrong"); }
    });
    cells[hit].el.classList.add("boom");
    show("lose", "Boom! Trap hit", "You uncovered " + opened + " safe tiles. Try again.");
  }

  function check() {
    if (opened !== cells.length - cfg.mines) return;
    end();
    cells.forEach(function (c, i) { if (c.mine && !c.flag) { c.flag = true; paint(i); } });
    minesEl.textContent = 0;
    var best = store(true, "xeraMinerBest") || {};
    var text = "Cleared in " + fmt(seconds) + ".";
    if (!best[level] || seconds < best[level]) {
      if (best[level]) text += " New best!";
      best[level] = seconds; store(false, "xeraMinerBest", best);
    }
    showBest();
    show("win", "Vault cleared!", text);
  }

  function show(kind, title, text) {
    $("result-icon").innerHTML = ICON[kind];
    $("result-title").textContent = title;
    $("result-text").textContent = text;
    setTimeout(function () { resultEl.hidden = false; }, kind === "lose" ? 600 : 250);
  }

  function showBest() {
    var b = store(true, "xeraMinerBest") || {};
    bestEl.textContent = b[level] ? "Best (" + level + "): " + fmt(b[level]) : "";
  }

  // input
  function cellFrom(e) { var t = e.target.closest ? e.target.closest(".cell") : null; return t ? +t.dataset.i : -1; }
  boardEl.addEventListener("pointerdown", function (e) {
    var i = cellFrom(e); if (i < 0) return;
    suppress = false; clearTimeout(longTimer);
    longTimer = setTimeout(function () { suppress = true; toggleFlag(i); }, 420);
  });
  ["pointerup", "pointerleave", "pointercancel", "pointermove"].forEach(function (ev) {
    boardEl.addEventListener(ev, function (e) { if (ev !== "pointermove" || Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 6) clearTimeout(longTimer); });
  });
  boardEl.addEventListener("click", function (e) {
    var i = cellFrom(e); if (i < 0) return;
    if (suppress) { suppress = false; return; }
    if (flagMode && !cells[i].open) toggleFlag(i); else dig(i);
  });
  boardEl.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    var i = cellFrom(e); if (i >= 0) { clearTimeout(longTimer); suppress = false; toggleFlag(i); }
  });

  function setMode(f) {
    flagMode = f;
    $("mode-dig").classList.toggle("on", !f); $("mode-flag").classList.toggle("on", f);
    $("mode-dig").setAttribute("aria-pressed", String(!f)); $("mode-flag").setAttribute("aria-pressed", String(f));
  }
  $("mode-dig").addEventListener("click", function () { setMode(false); });
  $("mode-flag").addEventListener("click", function () { setMode(true); });
  $("new-game").addEventListener("click", function () { newGame(); });
  $("result-again").addEventListener("click", function () { newGame(); });
  document.querySelectorAll(".chip").forEach(function (b) {
    b.addEventListener("click", function () { newGame(b.dataset.level); });
  });
  $("ic-pick").innerHTML = ICON.pick; $("ic-flag").innerHTML = ICON.flag;
  var saved = store(true, "xeraMinerLevel");
  newGame(LEVELS[saved] ? saved : "easy");
  window.__xm = { get cells() { return cells; }, get state() { return state; }, dig: dig };
})();
