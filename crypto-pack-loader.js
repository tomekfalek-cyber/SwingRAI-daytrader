(function () {
  'use strict';
  var files = [
    'crypto-risk-banner.js?v=v1',
    'crypto-oos-filter.js?v=v1',
    'crypto-forward-journal.js?v=v1',
    'crypto-weekly-report.js?v=v1'
  ];
  files.forEach(function (src) {
    if (document.querySelector('script[src="' + src.split('?')[0] + '"]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    (document.head || document.documentElement).appendChild(s);
  });
})();
