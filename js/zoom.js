/* Homepage image zoom: click (or Enter/Space) on a gallery or hero screenshot to see it full size.
   The images are not links; this only opens an enlarged copy in a dialog on the same page. */
(function () {
  'use strict';

  function largestSource(img) {
    var best = img.currentSrc || img.src;
    var widest = 0;
    (img.getAttribute('srcset') || '').split(',').forEach(function (part) {
      var bits = part.trim().split(/\s+/);
      var width = parseInt(bits[1], 10) || 0;
      if (bits[0] && width > widest) { widest = width; best = bits[0]; }
    });
    return best;
  }

  function start() {
    var targets = document.querySelectorAll('.industry-shot, .float-inner');
    if (!targets.length || typeof HTMLDialogElement !== 'function') return;

    var dialog = document.createElement('dialog');
    dialog.className = 'zoom-dialog';
    dialog.setAttribute('aria-label', 'Enlarged image');
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'zoom-close';
    close.setAttribute('aria-label', 'Close enlarged image');
    close.textContent = '×';
    var figure = document.createElement('figure');
    var big = document.createElement('img');
    big.decoding = 'async';
    var caption = document.createElement('figcaption');
    figure.appendChild(big);
    figure.appendChild(caption);
    dialog.appendChild(close);
    dialog.appendChild(figure);
    document.body.appendChild(dialog);

    var opener = null;
    function open(target) {
      var img = target.querySelector('img');
      if (!img) return;
      opener = target;
      big.src = largestSource(img);
      big.alt = img.alt;
      var tile = target.closest('.industry-tile');
      var heading = tile && tile.querySelector('h3');
      caption.textContent = heading ? heading.textContent : img.alt;
      dialog.showModal();
      document.documentElement.classList.add('zoom-open');
    }
    close.addEventListener('click', function () { dialog.close(); });
    // A click on the dark backdrop (outside the picture) closes it too.
    dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () {
      document.documentElement.classList.remove('zoom-open');
      big.removeAttribute('src');
      if (opener) opener.focus();
    });

    Array.prototype.forEach.call(targets, function (target) {
      var img = target.querySelector('img');
      if (!img) return;
      target.classList.add('zoomable');
      target.setAttribute('role', 'button');
      target.setAttribute('tabindex', '0');
      target.setAttribute('aria-label', 'Enlarge image: ' + img.alt);
      var hint = document.createElement('span');
      hint.className = 'zoom-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.textContent = 'Click to enlarge';
      target.appendChild(hint);
      target.addEventListener('click', function () { open(target); });
      target.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open(target);
        }
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
