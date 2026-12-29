/* XERA Hop. Original EVOXERA Technology game: bounce from tile to tile. */
(function () {
  "use strict";
  var W = 360, H = 560, G = 1500, JUMP = -720, SPRING = -1050, TW = 64, TH = 14;
  var cv = document.getElementById("c"), ctx = cv.getContext("2d");
  var menu = document.getElementById("menu"), over = document.getElementById("over");
  var state = "menu", p, tiles, cam, top, golds, last, tx = W / 2, keys = {}, best = 0, dragging = false;
  try { best = +localStorage.getItem("xeraHopBest") || 0; } catch (e) {}

  function addTile(y, forceKind) {
    var kind = forceKind || "normal", d = Math.min(1, Math.max(0, -y / 6000)), r = Math.random();
    if (!forceKind) {
      if (r < 0.10 + d * 0.15) kind = "crumble";
      else if (r < 0.22 + d * 0.2) kind = "move";
      else if (r < 0.30 + d * 0.05) kind = "gold";
    }
    tiles.push({ x: Math.random() * (W - TW), y: y, kind: kind, dir: Math.random() < 0.5 ? -1 : 1, gone: false, fall: 0 });
  }
  function reset() {
    tiles = []; golds = 0; cam = 0;
    p = { x: W / 2, y: H - 80, vx: 0, vy: JUMP, r: 12 };
    tx = p.x;
    tiles.push({ x: W / 2 - TW / 2, y: H - 50, kind: "normal", dir: 1, gone: false, fall: 0 });
    for (var y = H - 50 - 75; y > -H; y -= 75) addTile(y);
    top = -H;
  }
  function start() { reset(); state = "play"; menu.classList.add("hidden"); over.classList.add("hidden"); last = performance.now(); }
  function height() { return Math.max(0, Math.floor((H - 80 - cam - p.y + cam) * 0 + (-cam) / 10)); }
  function die() {
    state = "over";
    var s = height(), isBest = s > best;
    if (isBest) { best = s; try { localStorage.setItem("xeraHopBest", String(s)); } catch (e) {} }
    document.getElementById("fs").textContent = s;
    document.getElementById("fc").textContent = golds;
    document.getElementById("fb").textContent = isBest ? "New best!" : "Best: " + best;
    setTimeout(function () { if (state === "over") over.classList.remove("hidden"); }, 350);
  }

  function update(dt) {
    var k = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (k) tx = p.x + k * 300;
    var vxT = Math.max(-320, Math.min(320, (tx - p.x) * 6));
    p.vx += (vxT - p.vx) * Math.min(1, dt * 12);
    p.x += p.vx * dt;
    if (p.x < -p.r) p.x = W + p.r; if (p.x > W + p.r) p.x = -p.r; // wrap
    var prevY = p.y;
    p.vy += G * dt; p.y += p.vy * dt;
    if (p.vy > 0) {
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i];
        if (t.gone) continue;
        var ty = t.y;
        if (prevY + p.r <= ty + 2 && p.y + p.r >= ty && p.x + p.r * 0.6 > t.x && p.x - p.r * 0.6 < t.x + TW) {
          p.y = ty - p.r;
          if (t.kind === "crumble") { t.gone = true; p.vy = JUMP * 0.85; }
          else if (t.kind === "gold") { p.vy = SPRING; golds++; }
          else p.vy = JUMP;
          break;
        }
      }
    }
    tiles.forEach(function (t) {
      if (t.kind === "move" && !t.gone) { t.x += t.dir * 70 * dt; if (t.x < 0) { t.x = 0; t.dir = 1; } if (t.x > W - TW) { t.x = W - TW; t.dir = -1; } }
    });
    // camera follows upward
    var lim = cam + H * 0.4;
    if (p.y < lim) { var d = lim - p.y; cam -= d; }
    cam = Math.min(cam, 0);
    // recompute camera as offset: world y -> screen y = y - cam ... we keep world coords, cam = top-of-screen world y
    while (top > cam - 100) { top -= 75 - Math.random() * 10; addTile(top); }
    tiles = tiles.filter(function (t) { return t.y < cam + H + 80 && !(t.gone && t.y > cam + H); });
    if (p.y - cam > H + 40) die();
  }

  function draw() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0f3a2a"); g.addColorStop(1, "#0a2219"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!p) return;
    ctx.save(); ctx.translate(0, -cam);
    tiles.forEach(function (t) {
      if (t.gone) return;
      ctx.fillStyle = t.kind === "gold" ? "#ffb020" : t.kind === "crumble" ? "#ce1126" : t.kind === "move" ? "#3b9bd9" : "#2fbf71";
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(t.x, t.y, TW, TH, 6) : ctx.rect(t.x, t.y, TW, TH); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(t.x + 4, t.y + 2, TW - 8, 3);
    });
    ctx.fillStyle = "#e8f5ee"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.strokeStyle = "#ffb020"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#0a2219"; ctx.fillRect(p.x - 5, p.y - 4, 3, 5); ctx.fillRect(p.x + 2, p.y - 4, 3, 5);
    ctx.restore();
    ctx.fillStyle = "#e8f5ee"; ctx.font = "bold 18px system-ui,sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(height() + " m", 12, 10);
    ctx.textAlign = "right"; ctx.fillStyle = "rgba(232,245,238,.55)"; ctx.font = "13px system-ui,sans-serif";
    if (best) ctx.fillText("Best " + best, W - 12, 12);
  }

  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (state === "play") update(dt);
    draw(); requestAnimationFrame(loop);
  }
  function gx(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) * W / r.width; }
  cv.addEventListener("pointerdown", function (e) { if (state !== "play") return; dragging = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} tx = gx(e); });
  cv.addEventListener("pointermove", function (e) { if (state !== "play" || (!dragging && e.pointerType === "touch")) return; tx = gx(e); });
  ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { dragging = false; }); });
  var map = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
  window.addEventListener("keydown", function (e) { if (map[e.code]) { keys[map[e.code]] = true; e.preventDefault(); } if ((e.code === "Enter" || e.code === "Space") && state !== "play") start(); });
  window.addEventListener("keyup", function (e) { if (map[e.code]) { keys[map[e.code]] = false; if (!keys.left && !keys.right) tx = p ? p.x : W / 2; } });
  document.addEventListener("visibilitychange", function () { last = performance.now(); });
  document.getElementById("play").addEventListener("click", start);
  document.getElementById("again").addEventListener("click", start);
  reset(); last = performance.now(); requestAnimationFrame(loop);
  window.__xh = { get p() { return p; }, get state() { return state; }, get tiles() { return tiles; }, get cam() { return cam; }, height: height, die: die };
})();
