/**
 * GO / NO-GO — paper-first: bez Workera nie ma GO LIVE
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_GONOGO_V2__) return;
  global.__CRYPTO_GONOGO_V2__ = true;
  global.__CRYPTO_GONOGO__ = true;

  var KEY_STREAK = 'CRYPTO_STREAK_PAUSE_UNTIL';

  function paperSimOk() {
    try {
      var raw = localStorage.getItem('CRYPTO_PAPER_SIM');
      if (raw) {
        var j = JSON.parse(raw);
        if (j && j.sum) {
          var s = j.sum;
          if (s.status === 'NO-GO') return { ok: false, detail: 'sim NO-GO avgR=' + s.avgR };
          if (s.status === 'GO-PAPER') return { ok: true, detail: 'sim GO-PAPER avgR=' + s.avgR };
          return { ok: null, detail: 'sim ' + (s.status || 'PAPER') };
        }
      }
    } catch (e) {}
    return { ok: null, detail: 'brak paper-sim' };
  }

  function streakOk() {
    try {
      var until = +localStorage.getItem(KEY_STREAK) || 0;
      if (until > Date.now()) return { ok: false, detail: 'pauza serii strat' };
    } catch (e) {}
    return { ok: true, detail: 'brak pauzy' };
  }

  function decide() {
    var parts = [paperSimOk(), streakOk()];
    var hardFail = parts.some(function (x) { return x.ok === false; });
    if (hardFail) return { status: 'NO-GO', parts: parts, live: false };
    if (parts[0] && parts[0].ok === true) return { status: 'GO-PAPER', parts: parts, live: false };
    return { status: 'PAPER-ONLY', parts: parts, live: false };
  }

  function paint() {
    var d = decide();
    var el = document.getElementById('crypto-gonogo-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-gonogo-badge';
      el.style.cssText = 'position:fixed;top:56px;right:12px;z-index:9992;padding:8px 12px;border-radius:8px;font-size:11px;font-weight:700;border:1px solid rgba(255,255,255,.15)';
      document.body.appendChild(el);
    }
    var col = d.status === 'GO-PAPER' ? '#86efac' : (d.status === 'NO-GO' ? '#fca5a5' : '#fde68a');
    el.style.background = 'rgba(15,23,42,.94)';
    el.style.color = col;
    el.style.borderColor = col;
    el.textContent = d.status + ' · LIVE wyłączone';
    el.title = (d.parts || []).map(function (p) { return p.detail; }).join(' | ');
  }

  global.CRYPTO_GONOGO = { decide: decide, paint: paint };

  function boot() {
    paint();
    setInterval(paint, 8000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 2000); });
  else setTimeout(boot, 2000);
})(typeof window !== 'undefined' ? window : globalThis);
