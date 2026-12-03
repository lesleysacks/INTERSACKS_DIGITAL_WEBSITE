/* Price list and menu builder. State lives in memory only; text is always written with textContent. */
(function () {
  'use strict';
  var K = window.ToolKit;
  var $ = function (id) { return document.getElementById(id); };
  var MAX_SECTIONS = 10;
  var MAX_ITEMS = 20;

  var PRESETS = {
    salon: {
      kicker: 'Price list', business: 'Fern & Fringe Hair Studio', tagline: 'Cuts, colour and care in a relaxed studio',
      contact: 'Book on WhatsApp: 082 123 4567', note: 'Prices include VAT. Long or thick hair may cost more.', theme: 'pink', cols: '2',
      sections: [
        { title: 'Cuts & styling', items: [['Ladies cut & blow-dry', 'Wash, cut and finish', 'R380'], ['Gents cut', '', 'R180'], ['Kids cut (under 12)', '', 'R140'], ['Blow-dry', 'Short / long', 'R220 / R300']] },
        { title: 'Colour', items: [['Root touch-up', 'Up to 3 cm regrowth', 'R550'], ['Full head colour', '', 'From R750'], ['Balayage', 'Includes toner', 'From R1 450'], ['Toner', '', 'R320']] },
        { title: 'Treatments', items: [['Deep conditioning', '', 'R190'], ['Keratin smoothing', 'Lasts up to 4 months', 'From R1 800']] }
      ]
    },
    trades: {
      kicker: 'Standard rates', business: 'Ridgeway Plumbing & Electrical', tagline: 'Registered, insured and on time',
      contact: 'Call or WhatsApp 082 123 4567', note: 'Rates exclude VAT and materials. Quotes valid for 14 days.', theme: 'navy', cols: '1',
      sections: [
        { title: 'Call-outs', items: [['Call-out fee', 'Includes the first 30 minutes', 'R550'], ['After-hours call-out', 'Weekdays after 17:00, weekends', 'R950'], ['Labour per hour', 'After the first 30 minutes', 'R480']] },
        { title: 'Plumbing', items: [['Geyser replacement (150 L)', 'Labour only, standard install', 'From R2 400'], ['Blocked drain', 'Hand rod or machine', 'From R750'], ['Leak detection', '', 'R850']] },
        { title: 'Electrical', items: [['Certificate of Compliance (COC)', 'Up to 3-bedroom home', 'From R1 950'], ['Install plug point', 'Per point', 'R650']] }
      ]
    },
    cafe: {
      kicker: 'Menu', business: 'Juniper Lane Café', tagline: 'Good coffee, slow mornings',
      contact: 'Open Mon–Sat, 07:00–15:00', note: 'Ask about dairy-free milk (+R8). Prices include VAT.', theme: 'green', cols: '2',
      sections: [
        { title: 'Coffee', items: [['Espresso', '', 'R26'], ['Americano', '', 'R30'], ['Cappuccino', 'Regular / large', 'R34 / R40'], ['Flat white', '', 'R38']] },
        { title: 'Breakfast', items: [['Avo toast', 'Sourdough, feta, chilli', 'R95'], ['Farm breakfast', 'Eggs, bacon, mushrooms, toast', 'R115'], ['Granola bowl', 'Yoghurt, berries, honey', 'R78']] },
        { title: 'Something sweet', items: [['Carrot cake', '', 'R52'], ['Lemon meringue tart', '', 'R48']] }
      ]
    },
    blank: {
      kicker: 'Price list', business: 'Your business name', tagline: '', contact: '', note: '', theme: 'navy', cols: '2',
      sections: [{ title: 'Services', items: [['', '', '']] }]
    }
  };

  var state;
  var form = $('pl-form');
  var sectionsEl = $('sections');
  var paper = $('paper');
  var status = $('status');

  function clone(preset) {
    var p = PRESETS[preset];
    return {
      kicker: p.kicker, business: p.business, tagline: p.tagline, contact: p.contact, note: p.note, theme: p.theme, cols: p.cols,
      sections: p.sections.map(function (s) { return { title: s.title, items: s.items.map(function (i) { return { name: i[0], desc: i[1], price: i[2] }; }) }; })
    };
  }

  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function input(value, label, maxlength, onInput) {
    var i = node('input');
    i.type = 'text';
    i.value = value;
    i.maxLength = maxlength;
    i.setAttribute('aria-label', label);
    i.addEventListener('input', function () { onInput(i.value); renderPaper(); });
    return i;
  }

  function button(text, cls, label, onClick) {
    var b = node('button', 'button ' + cls, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function renderEditor(focusSelector) {
    sectionsEl.textContent = '';
    state.sections.forEach(function (section, si) {
      var box = node('div', 'section-editor');
      var head = node('div', 'section-head');
      var field = node('div', 'field');
      var id = 'sec-title-' + si;
      var label = node('label', null, 'Section ' + (si + 1) + ' title');
      label.htmlFor = id;
      var title = input(section.title, null, 50, function (v) { section.title = v; });
      title.removeAttribute('aria-label');
      title.id = id;
      field.appendChild(label);
      field.appendChild(title);
      head.appendChild(field);
      head.appendChild(button('Remove section', 'button-danger', 'Remove section ' + (section.title || si + 1), function () {
        state.sections.splice(si, 1);
        renderAll('#add-section');
      }));
      box.appendChild(head);

      var labels = node('div', 'item-labels');
      labels.setAttribute('aria-hidden', 'true');
      ['Item', 'Description', 'Price', ''].forEach(function (t) { labels.appendChild(node('span', null, t)); });
      box.appendChild(labels);

      section.items.forEach(function (item, ii) {
        var row = node('div', 'item-row');
        var n = (section.title || 'section ' + (si + 1)) + ', item ' + (ii + 1);
        var name = input(item.name, 'Item name, ' + n, 60, function (v) { item.name = v; });
        name.setAttribute('data-focus', si + '-' + ii);
        var desc = input(item.desc, 'Description, ' + n, 90, function (v) { item.desc = v; });
        desc.className = 'field-desc';
        var price = input(item.price, 'Price, ' + n, 24, function (v) { item.price = v; });
        row.appendChild(name);
        row.appendChild(desc);
        row.appendChild(price);
        row.appendChild(button('Remove', 'button-danger', 'Remove item ' + (item.name || ii + 1) + ' from ' + (section.title || 'section ' + (si + 1)), function () {
          section.items.splice(ii, 1);
          renderAll('#sec-title-' + si);
        }));
        box.appendChild(row);
      });

      var add = button('+ Add item', 'button-secondary add-row', 'Add an item to ' + (section.title || 'section ' + (si + 1)), function () {
        if (section.items.length >= MAX_ITEMS) return K.say(status, 'A section can hold up to ' + MAX_ITEMS + ' items.', true);
        section.items.push({ name: '', desc: '', price: '' });
        renderAll('[data-focus="' + si + '-' + (section.items.length - 1) + '"]');
      });
      box.appendChild(add);
      sectionsEl.appendChild(box);
    });
    if (focusSelector) {
      var target = form.querySelector(focusSelector) || $('add-section');
      target.focus();
    }
  }

  function renderPaper() {
    paper.className = 'paper' + (state.theme !== 'navy' ? ' theme-' + state.theme : '');
    if (state.theme === 'navy') paper.style.setProperty('--pl-accent-ink', '#755216');
    else paper.style.removeProperty('--pl-accent-ink');
    paper.textContent = '';
    var header = node('header');
    if (state.kicker) header.appendChild(node('p', 'pl-kicker', state.kicker));
    header.appendChild(node('p', 'pl-business', state.business || 'Your business name'));
    if (state.tagline) header.appendChild(node('p', 'pl-tagline', state.tagline));
    paper.appendChild(header);
    var cols = node('div', 'pl-columns' + (state.cols === '1' ? ' single' : ''));
    state.sections.forEach(function (section) {
      var items = section.items.filter(function (i) { return i.name || i.price; });
      if (!section.title && !items.length) return;
      var s = node('section');
      if (section.title) s.appendChild(node('h2', null, section.title));
      items.forEach(function (i) {
        var row = node('div', 'pl-item');
        row.appendChild(node('span', 'pl-name', i.name));
        row.appendChild(node('span', 'pl-price', i.price));
        if (i.desc) row.appendChild(node('span', 'pl-desc', i.desc));
        s.appendChild(row);
      });
      cols.appendChild(s);
    });
    paper.appendChild(cols);
    if (state.contact || state.note) {
      var footer = node('footer');
      if (state.contact) { footer.appendChild(node('strong', null, state.contact)); }
      if (state.contact && state.note) footer.appendChild(document.createElement('br'));
      if (state.note) footer.appendChild(document.createTextNode(state.note));
      paper.appendChild(footer);
    }
    document.title = (state.business ? state.business + ' price list' : 'Price list') + ' | InterSacks Digital';
  }

  function fillFields() {
    Array.prototype.forEach.call(form.querySelectorAll('[data-key]'), function (f) { f.value = state[f.getAttribute('data-key')] || ''; });
  }

  function renderAll(focusSelector) { renderEditor(focusSelector); renderPaper(); }

  function load(preset) {
    state = clone(preset);
    fillFields();
    renderAll();
  }

  Array.prototype.forEach.call(form.querySelectorAll('[data-key]'), function (f) {
    var key = f.getAttribute('data-key');
    f.addEventListener('input', function () { state[key] = f.value; renderPaper(); });
    f.addEventListener('change', function () { state[key] = f.value; renderPaper(); });
  });

  $('presets').addEventListener('click', function (event) {
    var b = event.target.closest('[data-preset]');
    if (!b) return;
    load(b.getAttribute('data-preset'));
    K.say(status, 'Loaded the ' + b.textContent.toLowerCase() + ' example. Change anything you like.');
  });

  $('add-section').addEventListener('click', function () {
    if (state.sections.length >= MAX_SECTIONS) return K.say(status, 'You can add up to ' + MAX_SECTIONS + ' sections.', true);
    state.sections.push({ title: '', items: [{ name: '', desc: '', price: '' }] });
    renderAll('#sec-title-' + (state.sections.length - 1));
  });

  $('print-list').addEventListener('click', function () { window.print(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  load('salon');
})();
