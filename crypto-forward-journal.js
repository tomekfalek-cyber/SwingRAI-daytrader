(function (global) {
  'use strict';
  if (global.__CRYPTO_FWD__) return;
  global.__CRYPTO_FWD__ = true;
  var KEY = 'CRYPTO_FORWARD_JOURNAL';
  var START = 'CRYPTO_FORWARD_START';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-500))); } catch (e) {} }
  function ensure() { try { if (!localStorage.getItem(START)) localStorage.setItem(START, new Date().toISOString()); } catch (e) {} }
  function weeks() {
    try { var s = localStorage.getItem(START); return s ? (Date.now() - Date.parse(s)) / (7 * 864e5) : 0; } catch (e) { return 0; }
  }
  function push(row) { ensure(); var a = load(); a.push(row); save(a); }
  function summary() {
    var a = load();
    var n = a.length, wins = a.filter(function (x) { return (x.netR || x.rMult || 0) > 0; }).length;
    var sum = a.reduce(function (s, x) { return s + (x.netR || x.rMult || 0); }, 0);
    return { n: n, winrate: n ? wins / n : 0, sumaR: sum, weeks: weeks() };
  }
  function poll() {
    try {
      var ST = global.state || global.ST;
      if (!ST || !ST.trades) return;
      var seen = global.__CRYPTO_FWD_SEEN__ || (global.__CRYPTO_FWD_SEEN__ = {});
      (ST.trades || []).forEach(function (t, i) {
        var id = (t.ts || t.exitTs || i) + '_' + (t.sym || '');
        if (seen[id]) return;
        seen[id] = 1;
        push({ t: t.ts || Date.now(), sym: t.sym, side: t.side, netR: t.rMult != null ? t.rMult : t.pnlPct, setup: t.setupType || t.setup || '' });
      });
    } catch (e) {}
  }
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-fwd-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-fwd-panel';
      el.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid #065f46;background:#022c22;color:#a7f3d0;font-size:12px';
      host.insertBefore(el, host.firstChild);
    }
    ensure();
    var s = summary();
    var msg = s.weeks < 4 ? 'Cel: min. 4-8 tyg. paper zanim wiekszy size.' : 'Forward >=4 tyg. — ocen wynik zanim zwiekszysz ryzyko.';
    el.textContent = 'FORWARD · n=' + s.n + ' · WR=' + (s.winrate * 100).toFixed(0) + '% · suma R=' + s.sumaR.toFixed(2) + ' · ' + s.weeks.toFixed(1) + ' tyg. · ' + msg;
  }
  global.CRYPTO_FORWARD = { load: load, summary: summary, push: push, panel: panel };
  function boot() { panel(); setInterval(function () { poll(); panel(); }, 8000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 2200); });
  else setTimeout(boot, 2200);
})(typeof window !== 'undefined' ? window : globalThis);
