/* VAT, markup & margin, and hourly rate calculators. Runs entirely in the browser. */
(function () {
  'use strict';
  var K = window.ToolKit;
  var $ = function (id) { return document.getElementById(id); };
  var pct = function (v) { return isFinite(v) ? (Math.round(v * 10) / 10).toLocaleString('en-ZA') + '%' : '–'; };
  var summaries = {};

  function vat() {
    var amount = Math.max(0, K.num($('vat-amount')));
    var rate = Math.max(0, K.num($('vat-rate'))) / 100;
    var mode = document.querySelector('input[name="vat-mode"]:checked').value;
    var excl = mode === 'add' ? amount : amount / (1 + rate);
    var incl = mode === 'add' ? amount * (1 + rate) : amount;
    $('vat-excl').textContent = K.money(excl);
    $('vat-vat').textContent = K.money(incl - excl);
    $('vat-incl').textContent = K.money(incl);
    summaries.vat = 'Excl. VAT: ' + K.money(excl) + '\nVAT (' + pct(rate * 100) + '): ' + K.money(incl - excl) + '\nIncl. VAT: ' + K.money(incl);
  }

  function margin() {
    var cost = Math.max(0, K.num($('m-cost')));
    var price = Math.max(0, K.num($('m-price')));
    var profit = price - cost;
    var tm = Math.min(99.9, Math.max(0, K.num($('m-target-margin')))) / 100;
    var tk = Math.max(0, K.num($('m-target-markup'))) / 100;
    $('m-profit').textContent = K.money(profit);
    $('m-profit-vat').textContent = price ? 'Selling price incl. 15% VAT: ' + K.money(price * 1.15) : '';
    $('m-markup').textContent = cost ? pct(profit / cost * 100) : '–';
    $('m-margin').textContent = price ? pct(profit / price * 100) : '–';
    $('m-price-margin').textContent = K.money(cost / (1 - tm));
    $('m-price-markup').textContent = K.money(cost * (1 + tk));
    summaries.margin = 'Cost: ' + K.money(cost) + '\nPrice: ' + K.money(price) + '\nProfit: ' + K.money(profit) +
      '\nMarkup: ' + $('m-markup').textContent + '\nMargin: ' + $('m-margin').textContent +
      '\nPrice for ' + pct(tm * 100) + ' margin: ' + $('m-price-margin').textContent +
      '\nPrice for ' + pct(tk * 100) + ' markup: ' + $('m-price-markup').textContent;
  }

  function rate() {
    var takehome = Math.max(0, K.num($('r-takehome')));
    var costs = Math.max(0, K.num($('r-costs')));
    var tax = Math.min(60, Math.max(0, K.num($('r-tax')))) / 100;
    var hours = Math.max(0, K.num($('r-hours')));
    var weeks = Math.min(52, Math.max(0, 52 - K.num($('r-weeks'))));
    var yearHours = hours * weeks;
    var yearNeed = (takehome * 12) / (1 - tax) + costs * 12;
    var hourly = yearHours ? yearNeed / yearHours : 0;
    $('r-rate').textContent = yearHours ? K.money(hourly) : '–';
    $('r-rate-vat').textContent = $('r-vat').checked && yearHours ? 'Incl. 15% VAT: ' + K.money(hourly * 1.15) + ' per hour' : '';
    $('r-day').textContent = K.money(hourly * 8);
    $('r-month').textContent = K.money(yearNeed / 12);
    $('r-yearhours').textContent = Math.round(yearHours).toLocaleString('en-ZA');
    $('r-year').textContent = K.money(yearNeed);
    summaries.rate = 'Hourly rate: ' + $('r-rate').textContent + ($('r-vat').checked ? ' (excl. VAT)' : '') +
      '\nDay rate (8 h): ' + $('r-day').textContent + '\nTurnover needed a year: ' + $('r-year').textContent +
      '\nBillable hours a year: ' + $('r-yearhours').textContent;
  }

  var run = { vat: vat, margin: margin, rate: rate };
  Array.prototype.forEach.call(document.querySelectorAll('form[data-calc]'), function (form) {
    var fn = run[form.getAttribute('data-calc')];
    form.addEventListener('input', fn);
    form.addEventListener('change', fn);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    fn();
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-copy-result]'), function (button) {
    var key = button.getAttribute('data-copy-result');
    var status = document.querySelector('[data-status="' + key + '"]');
    button.addEventListener('click', function () {
      K.copyText(summaries[key] || '').then(function () { K.say(status, 'Copied to your clipboard.'); },
        function () { K.say(status, 'Copy did not work in this browser. Select the numbers and copy them by hand.', true); });
    });
  });

  K.tabs(document.querySelector('[role=tablist]'));
})();
