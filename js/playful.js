/*
 * Homepage hero motion. The photo, note and project cards drift slightly
 * with the mouse (desktop only) and with scrolling.
 *
 * Each moving element has data-depth (how far it moves). This script only
 * sets the CSS custom properties --mx and --my; css/styles.css applies them.
 * Nothing runs when the visitor prefers reduced motion, and nothing breaks
 * if the hero is missing.
 */
(function () {
  var stage = document.querySelector('[data-parallax-stage]');
  if (!stage || !window.matchMedia) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var items = Array.prototype.slice.call(stage.querySelectorAll('[data-depth]'));
  if (!items.length) return;
  var hero = stage.closest('.hero') || stage;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var pointerX = 0;
  var pointerY = 0;
  var scrolled = 0;
  var frame = 0;

  function apply() {
    frame = 0;
    items.forEach(function (item) {
      var depth = parseFloat(item.getAttribute('data-depth')) || 0.5;
      item.style.setProperty('--mx', (pointerX * depth * 22).toFixed(2) + 'px');
      item.style.setProperty('--my', (pointerY * depth * 22 - scrolled * depth * 0.12).toFixed(2) + 'px');
    });
  }

  function queue() {
    if (!frame) frame = window.requestAnimationFrame(apply);
  }

  if (finePointer) {
    hero.addEventListener('pointermove', function (event) {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      queue();
    });
    hero.addEventListener('pointerleave', function () {
      pointerX = 0;
      pointerY = 0;
      queue();
    });
  }

  window.addEventListener('scroll', function () {
    scrolled = Math.min(window.scrollY || 0, 900);
    queue();
  }, { passive: true });
})();
