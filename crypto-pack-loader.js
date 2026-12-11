/**
 * Crypto pack loader — jedna kolejność, bez duplikatów.
 * Ładowany z crypto-edge.js (strona). Nie zmienia Workera.
 */
(function () {
  'use strict';
  if (window.__CRYPTO_PACK_LOADED__) return;
  window.__CRYPTO_PACK_LOADED__ = true;

  var files = [
    'crypto-healthy-dt.js?v=v5',
    'crypto-daytrade-fix.js?v=v5',
    'crypto-risk-banner.js?v=v5',
    'crypto-go-nogo.js?v=v5',
    'crypto-streak-guard.js?v=v5',
    'crypto-oos-filter.js?v=v5',
    'crypto-forward-journal.js?v=v5',
    'crypto-weekly-report.js?v=v5',
    'crypto-copy-journal.js?v=v5',
    'crypto-ls-asymmetry.js?v=v5',
    'crypto-random-ui.js?v=v5',
    'crypto-paper-market.js?v=v3',
    'crypto-paper-sim.js?v=v3',
    'crypto-precision-desk.js?v=v2'
  ];

  files.forEach(function (src) {
    var base = src.split('?')[0];
    if (document.querySelector('script[src*="' + base + '"]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    (document.head || document.documentElement).appendChild(s);
  });
})();
