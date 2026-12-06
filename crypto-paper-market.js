/**
 * Paper market fallback — gdy Worker OFFLINE, ceny z Binance Vision (publiczne).
 * Nie handluje na LIVE; tylko podgląd cen w UI.
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PAPER_MARKET__) return;
  global.__CRYPTO_PAPER_MARKET__ = true;

  var PAIRS = [
    { ui: 'BTC', binance: 'BTCUSDT' },
    { ui: 'ETH', binance: 'ETHUSDT' },
    { ui: 'SOL', binance: 'SOLUSDT' },
    { ui: 'XRP', binance: 'XRPUSDT' },
    { ui: 'PEPE', binance: 'PEPEUSDT' }
  ];

  var Q = {};
  var BASE = 'https://data-api.binance.vision/api/v3';

  function log(msg, c) {
    try {
      if (typeof global.log === 'function') global.log('[paper-mkt] ' + msg, c || 'info');
    } catch (e) {}
  }

  async function fetchTicker(sym) {
    var r = await fetch(BASE + '/ticker/price?symbol=' + encodeURIComponent(sym));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var j = await r.json();
    return parseFloat(j.price);
  }

  async function refresh() {
    var ok = 0;
    for (var i = 0; i < PAIRS.length; i++) {
      var p = PAIRS[i];
      try {
        var px = await fetchTicker(p.binance);
        if (px > 0) {
          Q[p.ui] = { px: px, at: Date.now(), src: 'binance-vision' };
          ok++;
        }
      } catch (e) {}
    }
    paint();
    return ok;
  }

  function formatPx(px) {
    if (px >= 1000) return px.toFixed(2);
    if (px >= 1) return px.toFixed(4);
    if (px >= 0.01) return px.toFixed(6);
    return px.toPrecision(4);
  }

  function paint() {
    PAIRS.forEach(function (p) {
      var q = Q[p.ui];
      if (!q) return;
      ['price-' + p.ui, 'px-' + p.ui, p.ui + '-price', 'sig-price-' + p.ui].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.textContent = formatPx(q.px);
      });
    });
    var badge = document.getElementById('crypto-paper-mkt-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'crypto-paper-mkt-badge';
      badge.style.cssText = 'position:fixed;bottom:52px;left:12px;z-index:9990;max-width:280px;padding:8px 10px;border-radius:8px;font-size:11px;background:rgba(15,23,42,.94);border:1px solid rgba(251,191,36,.4);color:#fde68a;line-height:1.35';
      document.body.appendChild(badge);
    }
    var n = Object.keys(Q).length;
    var lines = PAIRS.map(function (p) {
      var q = Q[p.ui];
      return p.ui + ' ' + (q ? formatPx(q.px) : '—');
    }).join(' · ');
    badge.innerHTML = '<b>PAPER MARKET</b> · ' + n + '/' + PAIRS.length + '<br>' +
      '<span style="color:#e2e8f0">' + lines + '</span><br>' +
      '<span style="color:#94a3b8">Worker OFFLINE — podgląd Binance Vision. Brak egzekucji Revolut X.</span>';
  }

  function get(sym) {
    var ui = String(sym || '').replace(/USDT|USDC|-\w+/g, '').toUpperCase();
    return Q[ui] || null;
  }

  global.CRYPTO_PAPER_MARKET = { refresh: refresh, get: get, quotes: function () { return Q; } };

  function boot() {
    refresh().then(function (n) { log('załadowano ' + n + ' par (paper)', n ? 'ok' : 'warn'); }).catch(function () {});
    setInterval(function () { refresh().catch(function () {}); }, 30000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 800); });
  else setTimeout(boot, 800);
})(typeof window !== 'undefined' ? window : globalThis);
