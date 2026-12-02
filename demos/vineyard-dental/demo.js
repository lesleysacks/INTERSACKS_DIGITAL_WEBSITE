/* ---------- Fills the page from SITE (no need to edit below this line) ---------- */
(function(){
  const S = SITE, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DAYS = {Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday',Sun:'Sunday'};
  const fmt = t => { const [h,m] = t.split(':').map(Number); const ap = h>=12?'pm':'am'; const hh = h%12||12; return m ? `${hh}:${String(m).padStart(2,'0')}${ap}` : `${hh}${ap}`; };

  $('brand').innerHTML = esc(S.businessName) + (S.subName ? `<small>${esc(S.subName)}</small>` : `<small>${esc(S.town)}</small>`);
  $('heroEyebrow').textContent = (S.subName ? S.subName + ' · ' : '') + S.town;
  $('heroTitle').textContent = S.tagline;
  $('heroIntro').textContent = S.intro;
  $('heroImg').src = S.photos.hero.src; $('heroImg').alt = S.photos.hero.alt;
  $('secondImg').src = S.photos.second.src; $('secondImg').alt = S.photos.second.alt;

  const stars = '★★★★★'.slice(0, Math.round(S.googleRating)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(S.googleRating));
  const rc = $('ratingChip'); rc.href = S.mapsLink;
  rc.innerHTML = `<span class="stars" aria-hidden="true">★</span> ${S.googleRating.toFixed(1)} sample rating · demo`;
  $('ratingBig').textContent = S.googleRating.toFixed(1);
  $('ratingStars').textContent = stars;
  $('ratingCount').textContent = 'Sample rating for this demo';
  $('reviewsLink').href = S.mapsLink;
  $('aboutTitle').textContent = `A ${S.town} practice patients recommend`;
  $('aboutRating').innerHTML = `<strong>Rated ${S.googleRating.toFixed(1)} stars.</strong> A sample rating for this demo.`;

  $('serviceGrid').innerHTML = S.services.map(([t,d]) => `<article class="card"><div class="ic" aria-hidden="true"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 8 .4 2.7 1 5.5 2.5 5.5 1.8 0 1.7-5 4.5-5s2.7 5 4.5 5c1.5 0 2.1-2.8 2.5-5.5.5-3.5 2-5 2-8C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z"/></svg></div><h3>${esc(t)}</h3><p class="muted">${esc(d)}</p></article>`).join('');

  $('faqList').innerHTML = S.faqs.map(([q,a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');

  $('addr').textContent = S.address; $('addrNote').textContent = S.addressNote || '';
  $('dirLink').href = S.mapsLink;
  $('footName').textContent = S.businessName;
  $('footAddr').textContent = `${S.businessName} · ${S.address} · ${S.phoneDisplay}`;
  const p = S.photos; const cred = [p.hero, p.second].filter((v,i,a) => a.findIndex(x => x.by === v.by) === i);
  $('credits').innerHTML = 'Photos: ' + cred.map(c => `<a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.by)}</a>`).join(', ') + ' on <a href="https://unsplash.com" target="_blank" rel="noopener">Unsplash</a>. © ' + new Date().getFullYear();

  // Hours table + live "open now" badge (uses South African time)
  const now = new Date(new Date().toLocaleString('en-US', {timeZone:'Africa/Johannesburg'}));
  const todayKey = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][now.getDay()];
  $('hoursTable').innerHTML = S.hours.map(([d,o,c]) => `<tr class="${d===todayKey?'today':''}"><td>${DAYS[d]}${d===todayKey?' (today)':''}</td><td>${o ? fmt(o)+' – '+fmt(c) : 'Closed'}</td></tr>`).join('');
  const t = S.hours.find(h => h[0] === todayKey); const mins = now.getHours()*60 + now.getMinutes();
  const toM = s => { const [h,m] = s.split(':').map(Number); return h*60+m; };
  if (t && t[1] && mins >= toM(t[1]) && mins < toM(t[2])) { $('openDot').classList.add('open'); $('openText').textContent = `Open now · until ${fmt(t[2])}`; }
  else { const order = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']; let nxt = '';
    for (let i = 0; i < 8; i++) { const k = order[(now.getDay()+i)%7]; const h = S.hours.find(x => x[0]===k);
      if (h && h[1] && (i>0 || mins < toM(h[1]))) { nxt = (i===0?'today':i===1?'tomorrow':DAYS[k]) + ' at ' + fmt(h[1]); break; } }
    $('openText').textContent = 'Closed now' + (nxt ? ' · opens ' + nxt : ''); }

  // Mobile menu
  const mb = $('menuBtn'), mm = $('mobileMenu');
  mb.addEventListener('click', () => { const o = mm.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
  mm.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { mm.classList.remove('open'); mb.setAttribute('aria-expanded', false); }));

  // Booking form (demo): checks the fields, then shows what happens on the live site
  const f = $('bookForm'), n = $('formNotice');
  f.addEventListener('submit', e => { e.preventDefault();
    const name = f.fullname.value.trim(), ph = f.phone.value.replace(/\s/g,'');
    if (!name || !/^(\+27|0)\d{9}$/.test(ph)) { n.textContent = 'Please add your name and a valid SA cellphone number (e.g. 082 123 4567).'; n.classList.add('show'); return; }
    n.innerHTML = `Thanks, ${esc(name)}! <strong>Demo only:</strong> on a live site this request goes straight to the practice.`;
    n.classList.add('show'); f.reset(); });
})();
