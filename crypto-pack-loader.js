(function () {
  'use strict';
  var files = [
    'crypto-healthy-dt.js?v=v1',
    'crypto-daytrade-fix.js?v=v2',
    'crypto-risk-banner.js?v=v2',
    'crypto-oos-filter.js?v=v2',
    'crypto-forward-journal.js?v=v2',
    'crypto-weekly-report.js?v=v2',
    'crypto-go-nogo.js?v=v1',
    'crypto-copy-journal.js?v=v1',
    'crypto-streak-guard.js?v=v1',
    'crypto-random-ui.js?v=v1',
    'crypto-ls-asymmetry.js?v=v1'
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
