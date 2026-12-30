/* EVOS - "FREE DATA" tab.
 *
 * A bold rectangular tab, separate from the notification bell, shown on a free gift day (the server says so) on every
 * ecosystem page except admin pages. Included with
 *   <script src="/free-data-tab.js" data-product="xera" defer></script>
 * Pressing the cross hides it for that PRODUCT only (xera, hub, evosdata, evosgpt, games, website ...) for the rest of
 * that gift day, remembered on this device. Never shown on admin pages or on public agent stores (/store/...). Other products still show it until they are cancelled there too.
 * FAIL QUIET: if the status request fails, nothing is shown. Reveals nothing but the announcement.
 */
(function () {
  'use strict';
  if (window.__evosFreeData) return;
  window.__evosFreeData = true;
  var me = document.currentScript;
  var PRODUCT = (me && me.getAttribute('data-product')) || 'hub';
  if (/\/admin/i.test(location.pathname)) return;
  // Agent stores (/store/{agentId}) never show the tab, for now.
  if (/\/store\//i.test(location.pathname)) return;

  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var onHub = local || /(^|\.)evoshub\.xyz$/.test(location.hostname);
  var API = local ? 'http://localhost:8000' : 'https://api.evoshub.xyz';
  // Already inside EVOS Data (its own site or under /evosdata): open the code window right here.
  // Anywhere else: go to EVOS Data, which opens the code window on arrival (?freedata=1).
  var inEvosData = PRODUCT === 'evosdata';
  var TARGET = (onHub ? '/evosdata' : 'https://evoshub.xyz/evosdata') + '?freedata=1';
  var KEY = 'evos-free-data-closed-' + PRODUCT;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* ignore */ } }

  function show(date) {
    var css = document.createElement('style');
    css.textContent =
      '#evosFreeData{position:fixed;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482000;' +
      'display:flex;align-items:stretch;border-radius:10px;overflow:hidden;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      'background:linear-gradient(135deg,#22c55e,#16a34a);box-shadow:0 8px 22px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.18);' +
      'animation:evosFdIn .35s ease-out}' +
      '@keyframes evosFdIn{from{transform:translateY(12px);opacity:0}to{transform:none;opacity:1}}' +
      '#evosFreeData a{display:flex;align-items:center;gap:8px;padding:10px 6px 10px 14px;color:#04210f;font-weight:900;font-size:17px;' +
      'letter-spacing:.02em;text-decoration:none;white-space:nowrap}' +
      '#evosFreeData button{border:0;background:rgba(4,33,15,.18);color:#04210f;font-size:13px;font-weight:800;width:34px;cursor:pointer;margin:6px 6px 6px 4px;border-radius:7px}' +
      '@media print{#evosFreeData{display:none}}';
    document.head.appendChild(css);
    var box = document.createElement('div'); box.id = 'evosFreeData'; box.setAttribute('role', 'status');
    var a = document.createElement('a'); a.href = TARGET; a.setAttribute('aria-label', 'Free data: open EVOS Data');
    a.appendChild(document.createTextNode('\uD83C\uDF81 FREE DATA'));
    if (inEvosData) a.addEventListener('click', function (e) { e.preventDefault(); window.dispatchEvent(new CustomEvent('evos:free-data')); });
    var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close free data tab'); x.textContent = '\u2715';
    x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); set(date); box.remove(); });
    box.appendChild(a); box.appendChild(x);
    document.body.appendChild(box);
  }

  function run() {
    fetch(API + '/api/evosdata/gift-day/public').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.active || !d.date || get() === d.date) return;
      show(d.date);
    }).catch(function () { /* quiet */ });
  }
  if (document.body) run(); else document.addEventListener('DOMContentLoaded', run);
})();
