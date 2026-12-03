import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const failures = [];
const fail = (message) => failures.push(message);

const primary = [
  'index.html',
  'about.html',
  'services.html',
  'work.html',
  'contact.html',
  'resources.html',
  'privacy.html'
];
const tools = [
  'assets/invoice_generator.html',
  'assets/quote_generator.html',
  'assets/job_card_generator.html',
  'assets/whatsapp_order_builder.html',
  'assets/business_calculators.html',
  'assets/whatsapp_link_qr.html',
  'assets/email_signature_card.html',
  'assets/price_list_builder.html'
];
const noindex = [
  'payments.html',
  '404.html',
  'process.html'
];

const titles = new Map();
const descriptions = new Map();

const attr = (html, name) => {
  const match = html.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i'))
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${name}["']`, 'i'));
  return match?.[1] || '';
};

const prop = (html, name) => {
  const match = html.match(new RegExp(`<meta[^>]+property=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i'));
  return match?.[1] || '';
};

for (const file of [...primary, ...tools]) {
  const html = read(file);
  const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  const description = attr(html, 'description');
  const canonical = (html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) || [])[1] || '';
  const robots = attr(html, 'robots');
  const h1s = html.match(/<h1\b/gi) || [];
  if (!title) fail(`${file} is missing a title`);
  if (titles.has(title)) fail(`${file} repeats the title used by ${titles.get(title)}`);
  titles.set(title, file);
  if (description.length < 70 || description.length > 170) fail(`${file} description length is ${description.length}`);
  if (descriptions.has(description)) fail(`${file} repeats a meta description`);
  descriptions.set(description, file);
  if (!canonical.startsWith('https://www.intersacks.co.za/')) fail(`${file} canonical is not on the www domain`);
  if (file === 'index.html' && canonical !== 'https://www.intersacks.co.za/') fail('Homepage canonical is not the root URL');
  if (!robots.includes('index, follow')) fail(`${file} is not explicitly indexable`);
  if (h1s.length !== 1) fail(`${file} has ${h1s.length} h1 elements`);
  if (!prop(html, 'og:title') || !prop(html, 'og:description') || !prop(html, 'og:url') || !prop(html, 'og:image')) {
    fail(`${file} is missing Open Graph metadata`);
  }
  if (!prop(html, 'og:image').startsWith('https://www.intersacks.co.za/')) fail(`${file} Open Graph image is not absolute`);
  const jsonBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  if (primary.includes(file) && jsonBlocks.length !== 1) fail(`${file} should have one JSON-LD block`);
  for (const block of jsonBlocks) {
    try {
      const data = JSON.parse(block[1]);
      const graph = data['@graph'] || [data];
      if (!graph.length) fail(`${file} JSON-LD graph is empty`);
      const text = JSON.stringify(data);
      if (/rating|reviewCount|aggregateRating|award/i.test(text)) fail(`${file} schema includes an unsupported rating or award`);
      if (/streetAddress|postalCode|openingHours/i.test(text)) fail(`${file} schema includes an unpublished address or hours field`);
    } catch (error) {
      fail(`${file} JSON-LD does not parse: ${error.message}`);
    }
  }
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
  for (const image of images) {
    if (!/\balt=/.test(image)) fail(`${file} has an image without alt`);
  }
}

for (const file of noindex) {
  const robots = attr(read(file), 'robots');
  if (!robots.includes('noindex')) fail(`${file} should be noindex`);
}

const robots = read('robots.txt');
if (!robots.includes('Sitemap: https://www.intersacks.co.za/sitemap.xml')) fail('robots.txt is missing the sitemap');
if (/Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt blocks the whole site');

const sitemap = read('sitemap.xml');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (locs.length !== 15) fail(`sitemap has ${locs.length} URLs`);
if (!locs.includes('https://www.intersacks.co.za/privacy.html')) fail('sitemap is missing the privacy page');
if (locs.some((loc) => loc.includes('payments.html') || loc.includes('404') || loc.includes('process.html'))) fail('sitemap includes a noindex page');
const processStub = read('process.html');
if (!processStub.includes('url=services.html#how-it-works') || !read('services.html').includes('id="how-it-works"')) fail('process.html should redirect to services.html#how-it-works');
for (const loc of locs) {
  if (!loc.startsWith('https://www.intersacks.co.za/')) fail(`sitemap URL is off-domain: ${loc}`);
  const relative = loc.replace('https://www.intersacks.co.za/', '') || 'index.html';
  if (!existsSync(join(root, relative))) fail(`sitemap URL has no file: ${relative}`);
}

const enquiry = read('js/script.js');
if (!enquiry.includes('mailto:lesleysacks1@gmail.com?subject=')) fail('enquiry handoff no longer emails the existing recipient');
if (/script\.google|apps script|spreadsheet/i.test(enquiry)) fail('enquiry script gained an unexpected endpoint');
if (enquiry.includes('privacy.html')) fail('privacy.html was added to the page-transition list');

const enquiryForm = read('js/enquiry-form.js');
if (!existsSync(join(root, 'apps-script/EnquiryWebApp.gs'))) fail('Apps Script enquiry web app is missing');
if (enquiryForm.includes('1N2xHXT2t28CdSBkZFihbOxgk9H3kK2-8n0QK2kXrW4M')) fail('spreadsheet id leaked into public javascript');
if (/no-cors/i.test(enquiryForm)) fail('enquiry form uses no-cors fetch');
if (!enquiryForm.includes('postMessage')) fail('enquiry form no longer waits for a confirmed Apps Script result');
if (!read('contact.html').includes('js/enquiry-form.js')) fail('contact page does not load the enquiry controller');
if (read('contact.html').includes('1N2xHXT2t28CdSBkZFihbOxgk9H3kK2-8n0QK2kXrW4M')) fail('spreadsheet id leaked into contact.html');
if (/OWNER_EMAIL|SPREADSHEET_ID|ENQUIRY_PROXY_TOKEN/.test(enquiryForm)) fail('script property names leaked into public javascript');

const privacy = read('privacy.html');
const measurementIds = [...new Set((read('js/analytics.js').match(/G-[A-Z0-9]{6,}/g) || []))];
if (measurementIds.length !== 1) fail(`js/analytics.js should contain exactly one GA4 measurement ID, found ${JSON.stringify(measurementIds)}`);
for (const file of ['privacy.html', 'docs/analytics.md']) {
  const ids = [...new Set((read(file).match(/G-[A-Z0-9]{6,}/g) || []))];
  if (ids.length !== 1 || ids[0] !== measurementIds[0]) fail(`${file} names GA4 ID ${JSON.stringify(ids)} but js/analytics.js uses ${measurementIds[0]}`);
}
for (const phrase of [
  'G-XCN1MN0GHR',
  'Google Analytics 4',
  'whatsapp_click',
  'email_click',
  'phone_click',
  'quote_request_click',
  'service_view',
  'contact_page_view',
  'lesleysacks1@gmail.com',
  'https://policies.google.com/privacy',
  'https://policies.google.com/technologies/cookies'
]) {
  if (!privacy.includes(phrase)) fail(`privacy.html is missing ${phrase}`);
}
if (/we comply|POPIA compliant|fully compliant|cookies are disabled|consent mode/i.test(privacy)) fail('privacy.html claims compliance or a consent control the site does not have');
for (const file of ['index.html', 'about.html', 'services.html', 'work.html', 'contact.html', 'resources.html', '404.html', 'payments.html', 'privacy.html']) {
  if (!read(file).includes('href="privacy.html"')) fail(`${file} is missing the privacy link`);
}
for (const file of tools) {
  if (!read(file).includes('href="../privacy.html"')) fail(`${file} is missing the privacy link`);
}
if (!read('assets/quote_generator.html').includes('Your quote information stays in this browser session and is not uploaded by InterSacks Digital.')) fail('quote tool notice changed');
if (!read('assets/job_card_generator.html').includes('Your job card information stays in this browser session and is not uploaded by InterSacks Digital.')) fail('job card tool notice changed');
if (!read('assets/whatsapp_order_builder.html').includes('Order information remains in this browser session')) fail('order tool notice changed');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`SEO checks passed for ${primary.length + tools.length} indexable pages and ${locs.length} sitemap URLs.`);
