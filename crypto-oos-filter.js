(function (global) {
  'use strict';
  if (global.__CRYPTO_OOS__) return;
  global.__CRYPTO_OOS__ = true;
  var KEY = 'CRYPTO_OOS_SETUPS';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} }
  function applyRows(rows) {
    var map = {};
    (rows || []).forEach(function (r) {
      map[r.setup] = { n: r.n, sredniaR: r.sredniaR, allowed: !!(r.allowed != null ? r.allowed : (r.wiarygodne && r.sredniaR > 0)) };
    });
    save(map);
    panel();
    return map;
  }
  function isAllowed(setup, side) {
    var map = load();
    var keys = Object.keys(map);
    if (!keys.length) return true;
    var k = (setup || 'unknown') + '/' + (side || 'LONG');
    if (map[k]) return !!map[k].allowed;
    if (map[setup]) return !!map[setup].allowed;
    return false;
  }
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-oos-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-oos-panel';
      el.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;font-size:12px';
      host.insertBefore(el, host.firstChild);
    }
    var map = load();
    var keys = Object.keys(map);
    if (!keys.length) {
      el.textContent = 'OOS filtr: brak danych — wszystkie setupy ON. Uruchom: npm run validate:demo lub node crypto-validate.mjs plik.csv';
      return;
    }
    el.textContent = 'OOS filtr: ' + keys.map(function (k) {
      var r = map[k];
      return k + '=' + (r.allowed ? 'ON' : 'OFF') + '(n=' + r.n + ',R=' + r.sredniaR + ')';
    }).join(' · ');
  }
  global.CRYPTO_OOS = { load: load, applyRows: applyRows, isAllowed: isAllowed, panel: panel };
  function boot() { panel(); setInterval(panel, 10000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 2000); });
  else setTimeout(boot, 2000);
})(typeof window !== 'undefined' ? window : globalThis);
