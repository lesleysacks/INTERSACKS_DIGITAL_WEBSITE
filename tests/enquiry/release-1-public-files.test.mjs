/**
 * Release 1 static checks: what GitHub Pages publishes, the privacy notice
 * against the real implementation, the contact form's consent controls, and
 * the Content Security Policy meta tags. Reads files only.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');
const SITE_PAGES = ['index.html', 'about.html', 'services.html', 'work.html', 'resources.html', 'contact.html', 'privacy.html', 'payments.html', '404.html'];
// Pages that load Google AdSense. The contact form, payments notice and 404 page stay ad-free.
const AD_PAGES = ['index.html', 'about.html', 'services.html', 'work.html', 'resources.html', 'privacy.html'];
const ADSENSE_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8290060782150984';
const ADSENSE_HOSTS = 'https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.google.co.za https://*.gstatic.com https://*.googleadservices.com https://*.adtrafficquality.google';

test('ads.txt authorises only the InterSacks AdSense publisher', () => {
  assert.equal(read('ads.txt'), 'google.com, pub-8290060782150984, DIRECT, f08c47fec0942fa0\n');
});

// GitHub Pages publishes every tracked file except dot-files (Jekyll default).
function publishedFiles() {
  const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  return tracked.filter((file) => !file.split('/').some((part) => part.startsWith('.') || part.startsWith('_')));
}

test('no personal documents, backups, keys or environment files are published', () => {
  const files = publishedFiles();
  const risky = files.filter((file) => /\.(pdf|docx?|xlsx?|csv|bak|orig|old|tmp|swp|pem|key|p12|pfx|sql|sqlite|zip|log)$/i.test(file) || /(^|\/)cv[ ._-]|curriculum|resume/i.test(file));
  assert.deepEqual(risky, []);
  assert.equal(existsSync(root + 'assets/L.S CV 2026.pdf'), false);
  assert.equal(existsSync(root + 'assets/L.S CV 2026.docx'), false);
  const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n');
  assert.equal(tracked.some((file) => /(^|\/)\.env$/.test(file)), false);
});

test('no credentials or private keys appear in published text files', () => {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /AKIA[0-9A-Z]{16}/,
    /AIza[0-9A-Za-z_-]{35}/,
    /gh[pousr]_[0-9A-Za-z]{36}/,
    /xox[abpr]-[0-9A-Za-z-]{10,}/,
    /sk_live_[0-9A-Za-z]{16,}/,
    /(PAYFAST_PASSPHRASE|PAYPAL_CLIENT_SECRET|PAYFAST_MERCHANT_KEY)\s*=\s*(?!your_)[^\s]+/
  ];
  for (const file of publishedFiles()) {
    if (!/\.(html|js|mjs|gs|json|md|txt|xml|css|toml|example)$/i.test(file)) continue;
    const text = read(file);
    for (const pattern of patterns) assert.equal(pattern.test(text), false, `${file} matches ${pattern}`);
  }
});

test('the contact form offers an optional, unchecked marketing choice and a privacy link', () => {
  const page = read('contact.html');
  const box = /<input[^>]*name="marketingConsent"[^>]*>/.exec(page);
  assert.ok(box, 'marketing checkbox');
  assert.match(box[0], /type="checkbox"/);
  assert.match(box[0], /value="yes"/);
  assert.doesNotMatch(box[0], /\bchecked\b/);
  assert.doesNotMatch(box[0], /\brequired\b/);
  assert.match(page, /name="privacyNotice" value="\d{4}-\d{2}-\d{2}"/);
  assert.match(page, /name="formElapsedMs"/);
  assert.match(page, /href="privacy\.html#enquiries"/);
  assert.match(page, /Optional:/);
});

test('the privacy notice matches what the code does', () => {
  const privacy = read('privacy.html');
  const id = /var MEASUREMENT_ID = '(G-[A-Z0-9]+)'/.exec(read('js/analytics.js'))[1];
  assert.equal(id, 'G-XCN1MN0GHR');
  assert.ok(privacy.includes(id));
  assert.equal((privacy.match(/G-[A-Z0-9]{6,}/g) || []).every((value) => value === id), true);
  for (const event of ['whatsapp_click', 'email_click', 'phone_click', 'quote_request_click', 'service_view', 'contact_page_view', 'generate_lead']) {
    assert.ok(privacy.includes(event), event);
    assert.ok(read('js/analytics.js').includes(event) || event === 'generate_lead', event);
  }
  for (const phrase of ['id="enquiries"', 'Google Apps Script', 'Google Sheets', 'Gmail', 'outside South Africa', 'Information Regulator', 'Your rights', 'correct', 'delete', 'withdraw', 'not sent to Google Analytics', 'Google signals and ad personalisation are switched off']) {
    assert.ok(privacy.includes(phrase), phrase);
  }
  assert.doesNotMatch(privacy, /we comply|POPIA compliant|fully compliant|cookies are disabled|consent mode/i);
  // The notice says the payments notice and the 404 page do not load the tag.
  for (const file of ['payments.html', '404.html', 'process.html']) {
    assert.equal(read(file).includes('analytics.js'), false, file);
  }
  // The notice version on the form matches the notice's date.
  const version = /name="privacyNotice" value="(\d{4})-(\d{2})-(\d{2})"/.exec(read('contact.html'));
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  assert.ok(privacy.includes(`Updated ${Number(version[3])} ${months[Number(version[2]) - 1]} ${version[1]}.`));
});

test('every placeholder in the privacy notice is listed in the owner actions report', () => {
  const placeholders = read('privacy.html').match(/\[OWNER TO CONFIRM: [^\]]+\]/g) || [];
  const actions = read('docs/releases/RELEASE_1_OWNER_ACTIONS.md');
  for (const placeholder of placeholders) assert.ok(actions.includes(placeholder), placeholder);
});

test('site pages carry one CSP that keeps the enquiry form unrestricted and blocks inline script', () => {
  for (const page of SITE_PAGES) {
    const html = read(page);
    const metas = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g) || [];
    assert.equal(metas.length, 1, page);
    const policy = /content="([^"]+)"/.exec(metas[0])[1];
    if (AD_PAGES.includes(page)) {
      // AdSense pages: Google's ad hosts are added, and frames are allowed only from them.
      assert.match(policy, new RegExp(`script-src 'self' https://\\*\\.googletagmanager\\.com ${ADSENSE_HOSTS.replace(/[.*]/g, '\\$&')};`), page);
      assert.match(policy, /frame-src https:\/\/\*\.googlesyndication\.com https:\/\/\*\.doubleclick\.net https:\/\/\*\.google\.com https:\/\/\*\.google\.co\.za https:\/\/\*\.adtrafficquality\.google;/, page);
      assert.match(html, new RegExp(`<script async src="${ADSENSE_SRC.replace(/[.?]/g, '\\$&')}" crossorigin="anonymous"></script>`), page);
    } else {
      assert.match(policy, /script-src 'self' https:\/\/\*\.googletagmanager\.com;/, page);
      assert.doesNotMatch(policy, /frame-src/, page);
      assert.equal(html.includes('adsbygoogle'), false, `${page} must not load AdSense`);
    }
    assert.doesNotMatch(policy, /script-src[^;]*'unsafe-(inline|eval)'/, page);
    assert.match(policy, /object-src 'none'/, page);
    assert.match(policy, /base-uri 'self'/, page);
    assert.doesNotMatch(policy, /form-action|default-src|child-src|navigate-to/, page);
    assert.match(html, /<meta name="referrer" content="strict-origin-when-cross-origin">/, page);
    assert.doesNotMatch(html, /\son[a-z]+="/i, `${page} has an inline event handler`);
    assert.equal(/<script(?![^>]*(\bsrc=|type="application\/ld\+json"))[^>]*>/i.test(html), false, `${page} has an inline script`);
    assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), `${page}: CSP must come before the first script`);
  }
});

test('Release 2: removed pages and sections stay removed, and navigation is consistent', () => {
  const stub = read('process.html');
  assert.match(stub, /<meta http-equiv="refresh" content="0; url=services\.html#how-it-works">/);
  assert.match(stub, /<meta name="robots" content="noindex, follow">/);
  assert.match(stub, /<meta http-equiv="Content-Security-Policy"/);
  assert.equal(/<script/i.test(stub), false);
  assert.match(read('services.html'), /<section class="process section-pad" id="how-it-works"/);
  assert.equal(read('sitemap.xml').includes('process.html'), false);
  for (const page of SITE_PAGES) {
    const html = read(page);
    const navs = html.match(/<nav class="(desktop|mobile)-nav"[\s\S]*?<\/nav>/g) || [];
    assert.equal(navs.length, 2, page);
    for (const nav of navs) {
      assert.equal(nav.includes('process.html'), false, `${page} nav links to process.html`);
      assert.equal(nav.includes('resources.html'), false, `${page} nav links to resources.html`);
    }
    assert.match(html, /<footer[\s\S]*href="resources\.html"[^>]*>Free tools<\/a>/, `${page} footer is missing Free tools`);
    assert.equal(/href="process\.html"/.test(html), false, `${page} still links to process.html`);
  }
  const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' });
  assert.equal(/greeting-cards|cay-accessories|lees-salon|valentine|birthday-card/.test(files), false);
  const work = read('work.html');
  for (const gone of ['Cay Accessories', 'Lee’s Nail It Salon', 'Greeting Card', 'SNA Cleaning Services', 'AJ Air Systems', 'Ultimate Liquors', 'D’vine Funeral Home']) {
    assert.equal(work.includes(gone) || read('index.html').includes(gone), false, gone);
  }
  assert.equal(/github\.com\/lesleysacks\/(SNA_CLEANING_SERVICES|AJ-Airconditioning|Ultimate_liquor|Divine-funerals)/.test(work), false);
  const home = read('index.html');
  for (const gone of ['class="intro section-pad"', 'id="process"', 'class="why section-pad"']) assert.equal(home.includes(gone), false, gone);
});

test('Release 2: homepage hero, ticker and motion script are accessible and CSP-safe', () => {
  const home = read('index.html');
  assert.match(home, /<img src="assets\/images\/lesley-sacks-founder\.webp" alt="[^"]+"/);
  assert.match(home, /<section class="ticker" aria-label="[^"]+">\s*<ul class="visually-hidden">(<li>[^<]+<\/li>){5}<\/ul>/);
  assert.match(home, /<div class="ticker-band" aria-hidden="true">/);
  assert.match(home, /<script src="js\/playful\.js" defer><\/script>/);
  for (const img of home.match(/<img class="doodle[^>]*>/g) || []) {
    assert.match(img, /alt=""/);
    assert.match(img, /aria-hidden="true"/);
  }
  for (const card of home.match(/<a class="float-card[^>]*>/g) || []) assert.match(card, /aria-label="[^"]+"/);
  const script = read('js/playful.js');
  assert.match(script, /prefers-reduced-motion: reduce/);
  assert.equal(/innerHTML|eval\(|new Function/.test(script), false);
  const css = read('css/styles.css');
  assert.match(css, /@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*playful-ticker/);
});

test('Release 2: guesthouse and dentist demos are fictional, hidden from search, self-contained and linked from Work', () => {
  // Names, places and numbers of the real businesses the original pitches were made for.
  const REAL = ['5 Mountains', 'Five Mountains', 'Bain', 'Wellington', 'R301', 'Autumn Lane', 'Herfslaan', 'Minie', 'Sonstraal',
    'Soleil', 'Héritage', 'Porto', 'LekkeSlaap', 'BDC', '833102796', '833579596', '835783362', '83 310', '83 357', '83 578', 'place_id', 'google.com/maps', 'wa.me', 'tel:',
    // Dentists from the Lead Scan Log demo links.
    'Somers', 'Jeremy', 'Baker', 'Cecil', 'Allie', 'Fadiel', 'de Kock', 'Whiting', 'Jacobeth', 'Caring Smiles', 'Ottawa', 'Lemoenkloof',
    'Klein Drakenstein', 'Rabiesdale', 'Welgelee', '21 862', '21 872', '21 864', '21 863', '21 873', 'ChIJ', 'maps.google', 'mailto:', 'on Google'];
  const work = read('work.html');
  for (const slug of ['summit-ridge', 'maple-lane', 'vineyard-dental', 'bright-smile']) {
    const page = read(`demos/${slug}/index.html`);
    const data = existsSync(root + `demos/${slug}/site-data.js`) ? read(`demos/${slug}/site-data.js`) : '';
    const script = read(`demos/${slug}/demo.js`) + data;
    for (const word of REAL) assert.equal(page.includes(word) || script.includes(word), false, `${slug} contains ${word}`);
    assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(page, /<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self';[^"]*form-action 'none'">/);
    assert.equal(/analytics\.js|googletagmanager|cdn\.tailwindcss|images\.unsplash\.com/.test(page), false, slug);
    assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/.test(page), false, `${slug} has an inline script`);
    assert.equal(/\son[a-z]+="/i.test(page), false, `${slug} has an inline event handler`);
    assert.match(page, /class="isd-demo-banner"[^>]*>Demo website by <a href="\.\.\/\.\.\/index\.html">InterSacks Digital<\/a>\. [^<]+ is a fictional business\./);
    assert.match(page + script, /Photos from Unsplash|on <a href="https:\/\/unsplash\.com"/);
    assert.equal(/>[^<]*\[[^<]*</.test(page), false, `${slug} shows a [placeholder]`);
    assert.equal(/window\.open|location\.href\s*=/.test(script), false, `${slug} script navigates away`);
    for (const src of page.match(/src="img\/[^"]+"/g) || []) assert.ok(existsSync(root + `demos/${slug}/` + src.slice(5, -1)), src);
    for (const src of data.match(/"src": "img\/[^"]+"/g) || []) assert.ok(existsSync(root + `demos/${slug}/` + src.slice(8, -1)), src);
    assert.match(work, new RegExp(`href="demos/${slug}/index\\.html" target="_blank" rel="noopener noreferrer"`));
    assert.ok(existsSync(root + `assets/images/projects/${slug}.webp`));
  }
  assert.equal(read('sitemap.xml').includes('/demos/'), false);
  assert.match(read('privacy.html'), /demo websites under \/demos\/ do not/);
});

test('Release 2: photo heroes, image-only industry gallery, no loader, CSS page transitions', () => {
  const heroPages = { 'services.html': 'services', 'work.html': 'work', 'about.html': 'about', 'contact.html': 'contact', 'privacy.html': 'privacy', 'resources.html': 'tools', 'payments.html': 'services', '404.html': 'services' };
  for (const [page, name] of Object.entries(heroPages)) {
    const html = read(page);
    const img = /<section class="(?:page-hero|resource-hero)[^"]*"[^>]*><img class="hero-bg" ([^>]+)>/.exec(html);
    assert.ok(img, `${page} hero photo`);
    assert.match(img[1], new RegExp(`src="assets/images/heroes/${name}-1600\\.webp"`), page);
    assert.match(img[1], /srcset="[^"]+800w, [^"]+1600w"/, page);
    assert.match(img[1], /alt=""/, page);
    for (const size of [800, 1600]) assert.ok(existsSync(root + `assets/images/heroes/${name}-${size}.webp`), `${name}-${size}`);
  }
  const home = read('index.html');
  const gallery = /<div class="industry-gallery">([\s\S]*?)\n {6}<\/div>/.exec(home)[1];
  assert.equal((gallery.match(/<figure class="industry-tile/g) || []).length, 12);
  assert.equal(/<a\b/.test(gallery), false, 'gallery tiles are not links');
  assert.equal(/<a class="float-card/.test(home), false, 'hero cards are not links');
  for (const src of gallery.match(/assets\/images\/projects\/[a-z-]+(?:-720)?\.webp/g)) assert.ok(existsSync(root + src), src);
  assert.equal(/generative/i.test(home + read('work.html')), false, 'Generative A.I removed');
  for (const page of SITE_PAGES) assert.equal(/site-loader/.test(read(page)), false, `${page} has no loader`);
  const css = read('css/styles.css');
  assert.match(css, /@view-transition\{\s*navigation:auto\}/);
  assert.equal(/\.js::before|page-leaving|site-loader/.test(css), false, 'old overlay and loader styles removed');
  assert.match(css, /--font:'Manrope','Manrope Fallback'/, 'metric-matched sans fallback');
  assert.match(css, /--serif:'Playfair Display','Playfair Fallback'/, 'metric-matched serif fallback');
  const script = read('js/script.js');
  assert.equal(/location\.assign|page-leaving|setTimeout/.test(script), false, 'links are not delayed by script');
});

test('Release 2: homepage screenshots enlarge on click without becoming links', () => {
  const home = read('index.html');
  assert.equal((home.match(/<script src="js\/zoom\.js" defer><\/script>/g) || []).length, 1);
  const zoom = read('js/zoom.js');
  assert.match(zoom, /\.industry-shot, \.float-inner/);
  assert.match(zoom, /showModal\(\)/);
  assert.match(zoom, /setAttribute\('role', 'button'\)/);
  assert.equal(/<a\b|location\.|window\.open|innerHTML/.test(zoom), false, 'zoom opens a dialog only, never navigates');
  assert.match(read('css/styles.css'), /\.zoom-dialog::backdrop/);
});
