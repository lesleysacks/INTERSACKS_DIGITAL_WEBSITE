/**
 * Release 2 Free tools: the four new browser tools and the Python script library.
 * Static checks only; the browser smoke test exercises the tools themselves.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');

const TOOLS = {
  'assets/business_calculators.html': 'assets/tools/calculators.js',
  'assets/whatsapp_link_qr.html': 'assets/tools/whatsapp-qr.js',
  'assets/email_signature_card.html': 'assets/tools/signature-card.js',
  'assets/price_list_builder.html': 'assets/tools/price-list.js'
};

test('new browser tools are self-contained, locked down and linked from the hub', () => {
  const hub = read('resources.html');
  const sitemap = read('sitemap.xml');
  for (const [page, script] of Object.entries(TOOLS)) {
    const html = read(page);
    const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
    assert.match(csp, /default-src 'self'/, `${page} has a default-src`);
    assert.match(csp, /form-action 'none'/, `${page} cannot submit forms anywhere`);
    assert.match(csp, /object-src 'none'/, `${page} blocks plugins`);
    const scripts = [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(scripts.every((src) => !/^https?:/.test(src)), `${page} loads no third-party script files`);
    assert.equal(/<script>(?!\s*<\/script>)/.test(html), false, `${page} has no inline script`);
    assert.ok(scripts.includes('tools/tool-kit.js') && scripts.includes(script.replace('assets/', '')), `${page} loads its scripts`);
    assert.ok(html.includes('href="../privacy.html"'), `${page} links to the privacy notice`);
    assert.ok(/Nothing (you type )?is (uploaded|sent)|Nothing is uploaded|never stored/i.test(html), `${page} says data stays in the browser`);
    const js = read(script);
    assert.equal(/innerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|fetch\(|XMLHttpRequest|localStorage|sessionStorage/.test(js), false, `${script} never injects HTML, sends or stores data`);
    const file = page.split('/').pop();
    assert.ok(hub.includes(`href="assets/${file}"`), `resources.html links to ${file}`);
    assert.ok(sitemap.includes(`https://www.intersacks.co.za/assets/${file}`), `sitemap lists ${file}`);
  }
  const vendor = read('assets/vendor/qrcode.js');
  assert.match(vendor, /Copyright \(c\) 2009 Kazuhiko Arase/);
  assert.match(vendor, /Licensed under the MIT license/);
});

test('every Python script is downloadable from the hub and safe by default', () => {
  const hub = read('resources.html');
  const dir = 'assets/resources/python/';
  const scripts = readdirSync(root + dir).filter((f) => f.endsWith('.py'));
  assert.equal(scripts.length, 14);
  for (const name of scripts) {
    assert.ok(hub.includes(`href="${dir}${name}" download`), `${name} has a download link`);
    const source = read(dir + name);
    assert.match(source, /ArgumentParser\(/, `${name} has --help`);
    assert.match(source, /if __name__ == "__main__":/, `${name} only runs when called`);
    assert.equal(/os\.remove|unlink\(|shutil\.rmtree|subprocess|os\.system|eval\(|exec\(/.test(source), false, `${name} deletes nothing and runs no commands`);
  }
  for (const name of ['merge_pdfs.py', 'invoices_from_csv.py', 'excel_to_csv.py', 'social_resize.py', 'watermark.py', 'contact_sheet.py']) {
    assert.match(read(dir + name), /--force/, `${name} will not overwrite without --force`);
  }
  assert.match(read(dir + 'rename_invoices.py'), /--apply/, 'renaming is a dry run unless --apply');
  for (const link of [...hub.matchAll(/href="(assets\/resources\/[^"]+)" download/g)]) {
    assert.ok(existsSync(root + link[1]), `${link[1]} exists`);
  }
});
