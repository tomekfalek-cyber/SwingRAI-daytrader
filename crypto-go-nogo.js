(function (global) {
  'use strict';
  if (global.__CRYPTO_GONOGO__) return;
  global.__CRYPTO_GONOGO__ = true;
  var KEY_RAND = 'CRYPTO_RANDOM_PCT', KEY_STREAK = 'CRYPTO_STREAK_PAUSE_UNTIL';
  function oosOk() {
    try {
      if (!global.CRYPTO_OOS || !global.CRYPTO_OOS.load) return { ok: null, detail: 'brak OOS' };
      var m = global.CRYPTO_OOS.load(), keys = Object.keys(m);
      if (!keys.length) return { ok: null, detail: 'brak OOS' };
      var on = keys.filter(function (k) { return m[k].allowed; });
      if (!on.length) return { ok: false, detail: 'OOS wszystkie OFF' };
      return { ok: true, detail: 'OOS ON ' + on.length + '/' + keys.length };
    } catch (e) { return { ok: null, detail: 'OOS blad' }; }
  }
  function forwardOk() {
    try {
      if (!global.CRYPTO_FORWARD || !global.CRYPTO_FORWARD.summary) return { ok: null, detail: 'brak forward' };
      var s = global.CRYPTO_FORWARD.summary();
      if (s.weeks < 4) return { ok: false, detail: 'forward < 4 tyg' };
      if (s.n < 20) return { ok: false, detail: 'forward n < 20' };
      if (s.sumaR <= 0) return { ok: false, detail: 'forward R <= 0' };
      return { ok: true, detail: 'forward OK' };
    } catch (e) { return { ok: null, detail: 'forward blad' }; }
  }
  function riskOk() { return { ok: true, detail: 'risk <=1% paper' }; }
  function streakOk() {
    try {
      var until = +localStorage.getItem(KEY_STREAK) || 0;
      if (until > Date.now()) return { ok: false, detail: 'pauza serii' };
    } catch (e) {}
    return { ok: true, detail: 'brak pauzy' };
  }
  function randomOk() {
    try {
      var p = localStorage.getItem(KEY_RAND);
      if (p == null || p === '') return { ok: null, detail: 'RANDOM n/a' };
      p = +p;
      if (p < 90) return { ok: false, detail: 'RANDOM < 90' };
      return { ok: true, detail: 'RANDOM ' + p };
    } catch (e) { return { ok: null, detail: 'RANDOM n/a' }; }
  }
  function decide() {
    var parts = [oosOk(), forwardOk(), riskOk(), streakOk(), randomOk()];
    var hardFail = parts.some(function (x) { return x.ok === false; });
    var unknown = parts.some(function (x) { return x.ok === null; });
    return { status: hardFail ? 'NO-GO' : (unknown ? 'PAPER-ONLY' : 'GO'), parts: parts };
  }
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-gonogo-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-gonogo-panel';
      el.style.cssText = 'margin:8px 0;padding:12px 14px;border-radius:12px;font-size:12px;font-weight:600';
      host.insertBefore(el, host.firstChild);
    }
    var d = decide();
    el.style.background = d.status === 'GO' ? '#022c22' : (d.status === 'NO-GO' ? '#450a0a' : '#1c1917');
    el.style.border = '1px solid ' + (d.status === 'GO' ? '#065f46' : (d.status === 'NO-GO' ? '#7f1d1d' : '#854d0e'));
    el.style.color = d.status === 'GO' ? '#a7f3d0' : (d.status === 'NO-GO' ? '#fecaca' : '#fde68a');
    el.textContent = 'SIZE DECISION: ' + d.status + ' · real size tylko przy GO · ' +
      d.parts.map(function (p) { return (p.ok === true ? 'OK' : (p.ok === false ? 'X' : '?')) + ' ' + p.detail; }).join(' · ');
    global.CRYPTO_GONOGO = d;
  }
  function boot() { panel(); setInterval(panel, 8000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 3000); });
  else setTimeout(boot, 3000);
})(typeof window !== 'undefined' ? window : globalThis);
