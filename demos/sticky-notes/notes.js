/* Sticky Notes live demo. Notes are held in memory only: nothing is stored or sent. */
(function () {
  'use strict';
  var notes = [
    { id: 1, title: 'Quote for the Joubert kitchen', body: 'Send by Friday. Include tiling and the extra plug points.', colour: 'yellow' },
    { id: 2, title: 'Order stock', body: 'Paint rollers x10\nMasking tape x6\nDrop sheets', colour: 'blue' },
    { id: 3, title: 'Follow up', body: 'Mrs Daniels asked about a Saturday booking. Call back after 2pm.', colour: 'pink' },
    { id: 4, title: 'Website ideas', body: 'Add photos of the last three jobs and a WhatsApp button.', colour: 'green' }
  ];
  var nextId = 5;
  var editingId = null;
  var created = {};
  var now = new Date();
  notes.forEach(function (n, i) { created[n.id] = new Date(now.getTime() - (i + 1) * 3600e3 * 5); });

  var form = document.getElementById('note-form');
  var title = document.getElementById('note-title');
  var body = document.getElementById('note-body');
  var error = document.getElementById('form-error');
  var saveBtn = document.getElementById('save-btn');
  var cancelBtn = document.getElementById('cancel-edit');
  var board = document.getElementById('board');
  var search = document.getElementById('search');
  var count = document.getElementById('count');
  var empty = document.getElementById('empty');
  var fmt = new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function render(highlightId) {
    var q = search.value.trim().toLowerCase();
    var shown = notes.filter(function (n) { return !q || (n.title + ' ' + n.body).toLowerCase().indexOf(q) !== -1; });
    board.textContent = '';
    shown.forEach(function (n, i) {
      var li = el('li', 'note ' + n.colour + (n.id === highlightId ? ' is-new' : ''));
      li.style.setProperty('--tilt', ((n.id * 37) % 5 - 2) * 0.6 + 'deg');
      li.appendChild(el('h2', '', n.title));
      if (n.body) li.appendChild(el('p', '', n.body));
      var t = el('time', '', fmt.format(created[n.id]));
      t.dateTime = created[n.id].toISOString();
      li.appendChild(t);
      var actions = el('div', 'note-actions');
      var edit = el('button', 'btn small ghost', 'Edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', 'Edit note: ' + n.title);
      edit.addEventListener('click', function () { startEdit(n.id); });
      var del = el('button', 'btn small danger', 'Delete');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete note: ' + n.title);
      del.addEventListener('click', function () { remove(n.id); });
      actions.appendChild(edit);
      actions.appendChild(del);
      li.appendChild(actions);
      board.appendChild(li);
    });
    count.textContent = notes.length + (notes.length === 1 ? ' note' : ' notes') + (q ? ', ' + shown.length + ' matching' : '');
    empty.hidden = shown.length !== 0;
  }

  function colourValue() {
    var checked = form.querySelector('input[name="colour"]:checked');
    return checked ? checked.value : 'yellow';
  }

  function resetForm() {
    form.reset();
    editingId = null;
    saveBtn.textContent = 'Add note';
    cancelBtn.hidden = true;
    error.textContent = '';
  }

  function startEdit(id) {
    var n = notes.find(function (x) { return x.id === id; });
    if (!n) return;
    editingId = id;
    title.value = n.title;
    body.value = n.body;
    var radio = form.querySelector('input[name="colour"][value="' + n.colour + '"]');
    if (radio) radio.checked = true;
    saveBtn.textContent = 'Save changes';
    cancelBtn.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    title.focus({ preventScroll: true });
  }

  function remove(id) {
    notes = notes.filter(function (n) { return n.id !== id; });
    if (editingId === id) resetForm();
    render();
    // Keep keyboard focus somewhere sensible once the note's buttons are gone.
    count.setAttribute('tabindex', '-1');
    count.focus();
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var t = title.value.trim();
    if (!t) {
      error.textContent = 'Give the note a title.';
      title.focus();
      return;
    }
    var data = { title: t, body: body.value.trim(), colour: colourValue() };
    var id;
    if (editingId) {
      id = editingId;
      notes = notes.map(function (n) { return n.id === id ? Object.assign({ id: id }, data) : n; });
    } else {
      id = nextId++;
      created[id] = new Date();
      notes.unshift(Object.assign({ id: id }, data));
    }
    resetForm();
    search.value = '';
    render(id);
    title.focus();
  });

  cancelBtn.addEventListener('click', resetForm);
  search.addEventListener('input', function () { render(); });
  render();
})();
