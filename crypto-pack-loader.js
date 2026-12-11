/**
 * Crypto pack loader v7 — pełna lista, bez duplikatów.
 */
(function () {
  'use strict';
  if (window.__CRYPTO_PACK_LOADED_V7__) return;
  window.__CRYPTO_PACK_LOADED_V7__ = true;

  var files = [
    'crypto-healthy-dt.js?v=v6',
    'crypto-daytrade-fix.js?v=v6',
    'crypto-risk-banner.js?v=v6',
    'crypto-go-nogo.js?v=v6',
    'crypto-streak-guard.js?v=v6',
    'crypto-oos-filter.js?v=v6',
    'crypto-forward-journal.js?v=v6',
    'crypto-weekly-report.js?v=v6',
    'crypto-copy-journal.js?v=v6',
    'crypto-ls-asymmetry.js?v=v6',
    'crypto-random-ui.js?v=v6',
    'crypto-paper-market.js?v=v4',
    'crypto-paper-sim.js?v=v4',
    'crypto-precision-desk.js?v=v3'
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
