/* WhatsApp click-to-chat link and QR code maker. Uses the self-hosted MIT qrcode-generator library.
   Everything happens in the browser; nothing is uploaded. */
(function () {
  'use strict';
  var K = window.ToolKit;
  var $ = function (id) { return document.getElementById(id); };
  var form = $('qr-form');
  var canvas = $('qr-canvas');
  var status = $('status');
  var current = { text: '', qr: null };
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  function mode() { return form.querySelector('input[name="mode"]:checked').value; }

  function buildText() {
    if (mode() === 'whatsapp') {
      var phone = K.saPhone($('wa-number').value);
      if (!phone) return { error: 'Enter a valid WhatsApp number, for example 082 123 4567.' };
      var message = $('wa-message').value.trim();
      return { text: 'https://wa.me/' + phone + (message ? '?text=' + encodeURIComponent(message) : '') };
    }
    var url = $('url-input').value.trim();
    if (!url) return { error: 'Enter a web address.' };
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    try {
      var parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) return { error: 'Use a web address that starts with https://' };
      return { text: parsed.href };
    } catch (e) {
      return { error: 'That does not look like a web address.' };
    }
  }

  function makeQr(text) {
    var qr = qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    return qr;
  }

  function draw(target, qr, size, colour) {
    var count = qr.getModuleCount();
    var quiet = 4;
    var cell = size / (count + quiet * 2);
    var ctx = target.getContext('2d');
    target.width = size;
    target.height = size;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = colour;
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(Math.floor((c + quiet) * cell), Math.floor((r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }

  function luminance(hex) {
    var n = parseInt(hex.slice(1), 16);
    var ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function update() {
    Array.prototype.forEach.call(form.querySelectorAll('fieldset[data-mode]'), function (fs) { fs.hidden = fs.getAttribute('data-mode') !== mode(); });
    var built = buildText();
    $('qr-caption-out').textContent = $('qr-caption').value.trim();
    if (built.error) {
      current = { text: '', qr: null };
      $('link-out').value = '';
      $('test-link').setAttribute('aria-disabled', 'true');
      $('test-link').removeAttribute('href');
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      K.say(status, built.error, true);
      return;
    }
    try {
      current = { text: built.text, qr: makeQr(built.text) };
    } catch (e) {
      current = { text: '', qr: null };
      K.say(status, 'That is too much text for one QR code. Shorten the message.', true);
      return;
    }
    $('link-out').value = built.text;
    $('test-link').href = built.text;
    $('test-link').removeAttribute('aria-disabled');
    var colour = $('qr-colour').value;
    draw(canvas, current.qr, 296, colour);
    canvas.setAttribute('aria-label', 'QR code that opens ' + built.text);
    if (luminance(colour) > 0.35) K.say(status, 'That colour is quite light. Some phones may struggle to scan it; a darker colour is safer.', true);
    else if (status.classList.contains('is-error')) { status.textContent = ''; status.classList.remove('is-error'); }
  }

  function fileName(ext) { return (mode() === 'whatsapp' ? 'whatsapp-qr' : 'link-qr') + '.' + ext; }

  function save(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  $('download-png').addEventListener('click', function () {
    if (!current.qr) return K.say(status, 'Fix the details above first.', true);
    var size = parseInt($('qr-size').value, 10);
    var caption = $('qr-caption').value.trim();
    var out = document.createElement('canvas');
    var qrCanvas = document.createElement('canvas');
    draw(qrCanvas, current.qr, size, $('qr-colour').value);
    var extra = caption ? Math.round(size * 0.14) : 0;
    out.width = size;
    out.height = size + extra;
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(qrCanvas, 0, 0);
    if (caption) {
      ctx.fillStyle = $('qr-colour').value;
      ctx.font = '700 ' + Math.round(size * 0.055) + 'px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(caption, size / 2, size + extra / 2 - size * 0.02, size * 0.92);
    }
    out.toBlob(function (blob) { save(blob, fileName('png')); K.say(status, 'PNG downloaded.'); }, 'image/png');
  });

  $('download-svg').addEventListener('click', function () {
    if (!current.qr) return K.say(status, 'Fix the details above first.', true);
    var qr = current.qr;
    var count = qr.getModuleCount();
    var quiet = 4;
    var total = count + quiet * 2;
    var path = '';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) path += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
      }
    }
    var colour = $('qr-colour').value;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges">' +
      '<rect width="100%" height="100%" fill="#fff"/><path fill="' + colour + '" d="' + path + '"/></svg>';
    save(new Blob([svg], { type: 'image/svg+xml' }), fileName('svg'));
    K.say(status, 'SVG downloaded.');
  });

  $('copy-link').addEventListener('click', function () {
    if (!current.text) return K.say(status, 'Fix the details above first.', true);
    K.copyText(current.text).then(function () { K.say(status, 'Link copied.'); }, function () {
      $('link-out').select();
      K.say(status, 'Copy did not work here. The link is selected: press Ctrl+C or Cmd+C.', true);
    });
  });

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  update();
})();
