(function () {
  'use strict';
  var files = [
    'crypto-healthy-dt.js?v=v4',
    'crypto-daytrade-fix.js?v=v4',
    'crypto-risk-banner.js?v=v4',
    'crypto-go-nogo.js?v=v4',
    'crypto-streak-guard.js?v=v4',
    'crypto-paper-market.js?v=v2',
    'crypto-paper-sim.js?v=v1'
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
