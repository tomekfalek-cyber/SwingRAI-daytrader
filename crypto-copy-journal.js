(function (global) {
  'use strict';
  if (global.__CRYPTO_COPY_J__) return;
  global.__CRYPTO_COPY_J__ = true;
  var KEY = 'CRYPTO_COPY_JOURNAL';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-300))); } catch (e) {} }
  function record(plan, executed) {
    var row = { t: Date.now(), sym: plan.sym || '', side: plan.side || '', entry: plan.entry || null, sl: plan.sl || null, tp: plan.tp || null, size: plan.size || null, why: plan.why || '', paperShort: plan.side === 'SHORT', executed: !!executed };
    var a = load(); a.push(row); save(a); return row;
  }
  function markPlan(plan) {
    global.CRYPTO_LAST_PLAN = plan || {};
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-copy-hint');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-copy-hint';
      el.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid #1e3a5f;background:#0c1929;color:#93c5fd;font-size:11px';
      host.appendChild(el);
    }
    var p = plan || {};
    var note = p.side === 'SHORT' ? ' | SHORT = PAPER (spot)' : '';
    el.textContent = 'PLAN REAL 1:1 → ' + (p.sym || '?') + ' ' + (p.side || '') + ' SL=' + (p.sl || '?') + ' TP=' + (p.tp || '?') + note;
  }
  global.CRYPTO_COPY = { load: load, record: record, markPlan: markPlan };
})(typeof window !== 'undefined' ? window : globalThis);
