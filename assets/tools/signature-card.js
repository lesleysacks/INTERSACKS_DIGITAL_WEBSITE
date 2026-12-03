/* Email signature and business card maker. Builds everything with DOM methods and textContent, never raw HTML strings from user input,
   and keeps the details only in this tab. */
(function () {
  'use strict';
  var K = window.ToolKit;
  var $ = function (id) { return document.getElementById(id); };
  var form = $('sig-form');
  var status = $('status');
  if (window.qrcode) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  function hex(value, fallback) { return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback; }
  function val(id) { return $(id).value.trim(); }
  function webHref(web) {
    if (!web) return '';
    var url = /^https?:\/\//i.test(web) ? web : 'https://' + web;
    try { var u = new URL(url); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; }
  }
  function webLabel(web) { return web.replace(/^https?:\/\//i, '').replace(/\/$/, ''); }
  // Darken a colour so text in that colour stays readable on white.
  function inkFor(colour) {
    var n = parseInt(colour.slice(1), 16);
    var rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    var lum = function (c) { return c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); };
    for (var i = 0; i < 12; i++) {
      var l = lum(rgb);
      var L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
      if ((1.05) / (L + 0.05) >= 4.6) break;
      rgb = rgb.map(function (v) { return Math.round(v * 0.85); });
    }
    return '#' + rgb.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  function el(tag, style, text) {
    var node = document.createElement(tag);
    if (style) node.setAttribute('style', style);
    if (text != null) node.textContent = text;
    return node;
  }

  function data() {
    var accent = hex($('s-accent').value, '#c8a15a');
    return {
      name: val('s-name'), role: val('s-role'), business: val('s-business'),
      phone: val('s-phone'), email: val('s-email'), web: val('s-web'), area: val('s-area'),
      accent: accent, ink: inkFor(accent), dark: hex($('s-dark').value, '#081423'), qr: $('s-qr').checked
    };
  }

  // Email clients need tables and inline styles.
  function signature(d) {
    var font = 'font-family:Arial,Helvetica,sans-serif;';
    var table = el('table', 'border-collapse:collapse;' + font + 'color:#14202d;');
    table.setAttribute('cellpadding', '0');
    table.setAttribute('cellspacing', '0');
    table.setAttribute('role', 'presentation');
    var tr = el('tr');
    var bar = el('td', 'width:4px;background:' + d.accent + ';');
    bar.textContent = ' ';
    var gap = el('td', 'width:14px;');
    gap.textContent = ' ';
    var body = el('td', 'vertical-align:top;' + font);
    if (d.name) body.appendChild(el('div', 'font-size:17px;font-weight:bold;color:#14202d;line-height:1.3;', d.name));
    var line = [d.role, d.business].filter(Boolean).join(' · ');
    if (line) body.appendChild(el('div', 'font-size:13px;color:' + d.ink + ';line-height:1.5;padding-bottom:6px;', line));
    var contact = el('div', 'font-size:13px;color:#3d4650;line-height:1.6;');
    function addLink(label, href, text) {
      if (!text) return;
      var row = el('div');
      row.appendChild(el('span', 'color:' + d.ink + ';font-weight:bold;', label + ' '));
      if (href) {
        var a = el('a', 'color:#3d4650;text-decoration:none;', text);
        a.href = href;
        row.appendChild(a);
      } else row.appendChild(document.createTextNode(text));
      contact.appendChild(row);
    }
    var phone = K.saPhone(d.phone);
    addLink('T', phone ? 'tel:+' + phone : '', d.phone);
    addLink('E', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? 'mailto:' + d.email : '', d.email);
    addLink('W', webHref(d.web), d.web ? webLabel(d.web) : '');
    if (d.area) contact.appendChild(el('div', 'color:#6b737b;', d.area));
    body.appendChild(contact);
    tr.appendChild(bar);
    tr.appendChild(gap);
    tr.appendChild(body);
    var tbody = el('tbody');
    tbody.appendChild(tr);
    table.appendChild(tbody);
    return table;
  }

  function cardFront(d) {
    var card = el('div');
    card.className = 'card card-front';
    card.style.setProperty('--accent', d.accent);
    card.style.setProperty('--card-bg', d.dark);
    var b = el('p', null, d.business); b.className = 'c-business';
    var n = el('p', null, d.name); n.className = 'c-name';
    var r = el('p', null, d.role); r.className = 'c-role';
    card.appendChild(b); card.appendChild(n); card.appendChild(r);
    card.setAttribute('aria-label', 'Business card front');
    card.setAttribute('role', 'img');
    return card;
  }

  function cardBack(d) {
    var card = el('div');
    card.className = 'card card-back';
    card.style.setProperty('--accent', d.accent);
    card.style.setProperty('--accent-ink', d.ink);
    var info = el('div');
    var list = el('ul');
    [['T', d.phone], ['E', d.email], ['W', d.web ? webLabel(d.web) : '']].forEach(function (pair) {
      if (!pair[1]) return;
      var li = el('li');
      li.appendChild(el('b', null, pair[0]));
      li.appendChild(el('span', null, pair[1]));
      list.appendChild(li);
    });
    info.appendChild(list);
    if (d.area) { var a = el('div', null, d.area); a.className = 'c-area'; info.appendChild(a); }
    card.appendChild(info);
    var href = webHref(d.web);
    if (d.qr && href && window.qrcode) {
      try {
        var qr = qrcode(0, 'M');
        qr.addData(href, 'Byte');
        qr.make();
        var count = qr.getModuleCount();
        var c = el('canvas');
        c.width = c.height = count + 2;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = '#14202d';
        for (var y = 0; y < count; y++) for (var x = 0; x < count; x++) if (qr.isDark(y, x)) ctx.fillRect(x + 1, y + 1, 1, 1);
        c.setAttribute('aria-hidden', 'true');
        card.appendChild(c);
      } catch (e) { /* too long for a QR code: leave it off */ }
    }
    card.setAttribute('aria-label', 'Business card back');
    card.setAttribute('role', 'img');
    return card;
  }

  var latest = null;
  function update() {
    var d = data();
    latest = signature(d);
    var out = $('sig-out');
    out.textContent = '';
    out.appendChild(latest);
    var cards = $('card-preview');
    cards.textContent = '';
    cards.appendChild(cardFront(d));
    cards.appendChild(cardBack(d));
  }

  function buildPrintSheet() {
    var d = data();
    var sheet = $('print-sheet');
    sheet.textContent = '';
    [cardFront, cardBack].forEach(function (make) {
      var page = el('div');
      page.className = 'print-page';
      for (var i = 0; i < 10; i++) page.appendChild(make(d));
      sheet.appendChild(page);
    });
  }

  $('copy-sig').addEventListener('click', function () {
    var html = latest.outerHTML;
    var plain = latest.innerText || latest.textContent;
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write && window.isSecureContext) {
      navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' })
      })]).then(function () { K.say(status, 'Signature copied. Paste it into your email signature settings.'); }, fallback);
    } else fallback();
    function fallback() {
      var range = document.createRange();
      range.selectNode(latest);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      sel.removeAllRanges();
      K.say(status, ok ? 'Signature copied. Paste it into your email signature settings.' : 'Copy did not work here. Select the signature preview and copy it by hand.', !ok);
    }
  });

  $('copy-html').addEventListener('click', function () {
    K.copyText(latest.outerHTML).then(function () { K.say(status, 'HTML code copied.'); },
      function () { K.say(status, 'Copy did not work in this browser.', true); });
  });

  $('print-cards').addEventListener('click', function () {
    buildPrintSheet();
    window.print();
  });
  window.addEventListener('beforeprint', buildPrintSheet);

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  update();
})();
