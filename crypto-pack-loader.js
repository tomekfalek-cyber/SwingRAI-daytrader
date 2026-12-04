(function () {
  'use strict';
  var files = [
    'crypto-healthy-dt.js?v=dt3',
    'crypto-daytrade-fix.js?v=dt3',
    'crypto-risk-banner.js?v=dt3',
    'crypto-go-nogo.js?v=dt3',
    'crypto-streak-guard.js?v=dt3'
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
