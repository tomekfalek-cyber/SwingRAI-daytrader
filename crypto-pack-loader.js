(function () {
  'use strict';
  var files = [
    'crypto-healthy-dt.js?v=v3',
    'crypto-daytrade-fix.js?v=v3',
    'crypto-risk-banner.js?v=v3',
    'crypto-oos-filter.js?v=v3',
    'crypto-forward-journal.js?v=v3',
    'crypto-weekly-report.js?v=v3',
    'crypto-go-nogo.js?v=v3',
    'crypto-copy-journal.js?v=v3',
    'crypto-streak-guard.js?v=v3',
    'crypto-random-ui.js?v=v3',
    'crypto-ls-asymmetry.js?v=v3',
    'crypto-paper-market.js?v=v1'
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
