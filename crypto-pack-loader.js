(function () {
  'use strict';
  var files = [
    'crypto-healthy-dt.js?v=v5',
    'crypto-daytrade-fix.js?v=v5',
    'crypto-risk-banner.js?v=v5',
    'crypto-go-nogo.js?v=v5',
    'crypto-streak-guard.js?v=v5',
    'crypto-paper-market.js?v=v3',
    'crypto-paper-sim.js?v=v2',
    'crypto-precision-desk.js?v=v1'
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
