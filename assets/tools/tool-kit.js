/* Small helpers shared by the InterSacks Digital browser tools. Nothing here sends or stores data. */
(function () {
  'use strict';
  var money = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function num(el) {
    if (!el) return 0;
    var value = parseFloat(String(el.value).replace(/\s/g, '').replace(',', '.'));
    return isFinite(value) ? value : 0;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.remove();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function say(statusEl, message, isError) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', !!isError);
    clearTimeout(statusEl._t);
    statusEl._t = setTimeout(function () { statusEl.textContent = ''; }, 4000);
  }

  // Accessible tabs: arrow keys move between tabs, the selected tab shows its panel.
  function tabs(list) {
    if (!list) return;
    var all = Array.prototype.slice.call(list.querySelectorAll('[role=tab]'));
    function select(tab, focus) {
      all.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      if (history.replaceState) history.replaceState(null, '', '#' + tab.getAttribute('aria-controls').replace('panel-', ''));
    }
    all.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight') next = all[(i + 1) % all.length];
        if (event.key === 'ArrowLeft') next = all[(i - 1 + all.length) % all.length];
        if (event.key === 'Home') next = all[0];
        if (event.key === 'End') next = all[all.length - 1];
        if (next) { event.preventDefault(); select(next, true); }
      });
    });
    var wanted = location.hash && document.getElementById('tab-' + location.hash.slice(1));
    if (wanted) select(wanted, false);
  }

  // South African numbers: 082 123 4567 -> 27821234567. Returns '' when it can't be a valid number.
  function saPhone(raw) {
    var digits = String(raw || '').replace(/[^\d+]/g, '');
    if (digits.indexOf('+') === 0) digits = digits.slice(1);
    digits = digits.replace(/\D/g, '');
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.indexOf('0') === 0 && digits.length === 10) digits = '27' + digits.slice(1);
    if (digits.indexOf('27') === 0 && digits.length !== 11) return '';
    if (digits.length < 8 || digits.length > 15) return '';
    return digits;
  }

  window.ToolKit = { money: function (v) { return money.format(v || 0); }, num: num, copyText: copyText, say: say, tabs: tabs, saPhone: saPhone };
})();
