/* XERA Dodge. Original EVOXERA Technology game. */
(function () {
  "use strict";
  var W = 360, H = 560;
  var cv = document.getElementById("c"), ctx = cv.getContext("2d");
  var menu = document.getElementById("menu"), over = document.getElementById("over");
  var state = "menu", player, balls, coins, t, score, coinCount, spawnT, coinT, last, target, keys = {}, best = 0;
  try { best = +localStorage.getItem("xeraDodgeBest") || 0; } catch (e) {}

  function reset() {
    player = { x: W / 2, y: H - 120, r: 13 };
    target = { x: player.x, y: player.y };
    balls = []; coins = []; t = 0; score = 0; coinCount = 0; spawnT = 0.4; coinT = 4;
  }
  function spawnBall() {
    var r = 11 + Math.random() * 9, side = Math.random();
    var sp = 120 + Math.min(t, 60) * 3.2;
    var x = r + Math.random() * (W - 2 * r), ang;
    if (side < 0.75) ang = Math.PI / 2 + (Math.random() - 0.5) * 1.2; // from top
    else ang = Math.random() * Math.PI;
    balls.push({ x: x, y: -r, r: r, vx: Math.cos(ang) * sp, vy: Math.abs(Math.sin(ang)) * sp + 40, life: 14 });
  }
  function spawnCoin() {
    coins.push({ x: 30 + Math.random() * (W - 60), y: 60 + Math.random() * (H - 200), r: 9, life: 7 });
  }
  function start() {
    reset(); state = "play"; menu.classList.add("hidden"); over.classList.add("hidden"); last = performance.now();
  }
  function die() {
    state = "over";
    var s = Math.floor(score), isBest = s > best;
    if (isBest) { best = s; try { localStorage.setItem("xeraDodgeBest", String(s)); } catch (e) {} }
    document.getElementById("fs").textContent = s;
    document.getElementById("fc").textContent = coinCount;
    document.getElementById("fb").textContent = isBest ? "New best!" : "Best: " + best;
    setTimeout(function () { if (state === "over") over.classList.remove("hidden"); }, 350);
  }

  function update(dt) {
    t += dt; score += dt * 10;
    // keyboard
    var kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (kx || ky) { target.x = player.x + kx * 400 * dt; target.y = player.y + ky * 400 * dt; }
    var k = 1 - Math.pow(0.0005, dt);
    player.x += (target.x - player.x) * k; player.y += (target.y - player.y) * k;
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(player.r + 20, Math.min(H - player.r, player.y));
    target.x = Math.max(player.r, Math.min(W - player.r, target.x));
    target.y = Math.max(player.r + 20, Math.min(H - player.r, target.y));

    spawnT -= dt;
    if (spawnT <= 0) { spawnBall(); spawnT = Math.max(0.35, 1.1 - t * 0.012); }
    coinT -= dt;
    if (coinT <= 0) { spawnCoin(); coinT = 3 + Math.random() * 3; }

    balls.forEach(function (b) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.95; }
      if (b.y < b.r && b.vy < 0 && b.life < 13) { b.y = b.r; b.vy = Math.abs(b.vy); }
    });
    balls = balls.filter(function (b) { return b.life > 0; });
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i], dx = b.x - player.x, dy = b.y - player.y, rr = b.r + player.r * 0.8;
      if (dx * dx + dy * dy < rr * rr) return die();
    }
    coins.forEach(function (c) { c.life -= dt; });
    coins = coins.filter(function (c) {
      var dx = c.x - player.x, dy = c.y - player.y;
      if (dx * dx + dy * dy < (c.r + player.r) * (c.r + player.r)) { score += 25; coinCount++; return false; }
      return c.life > 0;
    });
  }

  function draw() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0f3a2a"); g.addColorStop(1, "#0a2219");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.05)"; ctx.lineWidth = 1;
    for (var y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    coins.forEach(function (c) {
      var a = c.life < 2 && Math.floor(c.life * 6) % 2 ? 0.4 : 1;
      ctx.globalAlpha = a; ctx.fillStyle = "#ffb020"; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
      ctx.strokeStyle = "#a86400"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, c.r - 3.5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    });
    balls.forEach(function (b) {
      ctx.fillStyle = "#ce1126"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, 0, 7); ctx.fill();
    });
    if (player) {
      ctx.fillStyle = "#2fbf71"; ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, 7); ctx.fill();
      ctx.strokeStyle = "#ffb020"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(player.x - 5, player.y - 4, 3, 5); ctx.fillRect(player.x + 2, player.y - 4, 3, 5);
    }
    ctx.fillStyle = "#e8f5ee"; ctx.font = "bold 18px system-ui,sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(Math.floor(score), 12, 10);
    ctx.textAlign = "right"; ctx.fillStyle = "#ffb020"; ctx.fillText(coinCount + " coins", W - 12, 10);
    ctx.textAlign = "center"; ctx.fillStyle = "rgba(232,245,238,.5)"; ctx.font = "12px system-ui,sans-serif";
    if (best) ctx.fillText("Best " + best, W / 2, 13);
  }

  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state === "play") update(dt);
    draw(); requestAnimationFrame(loop);
  }

  function toGame(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  var dragging = false;
  cv.addEventListener("pointerdown", function (e) {
    if (state !== "play") return; dragging = true;
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    var p = toGame(e); target.x = p.x; target.y = p.y - (e.pointerType === "touch" ? 46 : 0);
  });
  cv.addEventListener("pointermove", function (e) {
    if (state !== "play" || (!dragging && e.pointerType === "touch")) return;
    var p = toGame(e); target.x = p.x; target.y = p.y - (e.pointerType === "touch" ? 46 : 0);
  });
  ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { dragging = false; }); });
  var map = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down" };
  window.addEventListener("keydown", function (e) { if (map[e.code]) { keys[map[e.code]] = true; e.preventDefault(); } if ((e.code === "Enter" || e.code === "Space") && state !== "play") start(); });
  window.addEventListener("keyup", function (e) { if (map[e.code]) keys[map[e.code]] = false; });
  document.addEventListener("visibilitychange", function () { last = performance.now(); });
  document.getElementById("play").addEventListener("click", start);
  document.getElementById("again").addEventListener("click", start);
  reset(); last = performance.now(); requestAnimationFrame(loop);
  window.__xd = { get balls() { return balls; }, get player() { return player; }, get state() { return state; }, get score() { return score; }, get coins() { return coins; } };
})();
