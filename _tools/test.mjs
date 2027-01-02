import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] || 'http://127.0.0.1:8764/cv/');
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
  args: ['--enable-unsafe-swiftshader']
});
const errors = [];
const roles = ['telsmart', 'compass', 'wolfram', 'ef', 'liqquid', 'galway'];

async function open({ mobile = false, still = false, js = true, hash = '', manualClock = false } = {}) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile, hasTouch: mobile, javaScriptEnabled: js, reducedMotion: 'reduce'
  });
  page.setDefaultTimeout(20000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (!r.ok() && r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
  page.on('request', r => {
    if (new URL(r.url()).origin !== url.origin) errors.push('Unexpected request to ' + r.url());
  });
  if (still) {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
        return type === 'webgl2' ? null : original.call(this, type, ...rest);
      };
    });
  }
  if (manualClock) {
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 1000);
  }
  await page.goto(url.href + hash);
  if (js) await page.waitForSelector(still ? '#world.still' : '#world.playing');
  return page;
}

async function expectRole(page, id) {
  await page.waitForSelector('dialog[open] article#' + id);
  assert.equal(new URL(page.url()).hash, '#' + id);
  assert.equal(await page.locator('#dialog-title').count(), 1);
}

async function exploration() {
  const page = await open({ manualClock: true });
  // Sample the rendered avatar against a stationary, reduced-motion scene.
  const snapshot = () => page.screenshot({ clip: { x: 550, y: 392, width: 180, height: 314 } });
  async function advance(frames) {
    for (let i = 0; i < frames; i++) await page.clock.fastForward(50);
  }
  await page.clock.fastForward(1000);
  const grounded = await snapshot();
  await page.keyboard.press('Space');
  await advance(7);
  assert.ok(!grounded.equals(await snapshot()), 'Space should lift the avatar at rest');

  await page.keyboard.down('Space'); // another press in midair
  await advance(11);
  assert.ok(grounded.equals(await snapshot()), 'Midair presses must not restart a jump');
  await page.keyboard.down('Space'); // key repeat after landing
  await advance(5);
  assert.ok(grounded.equals(await snapshot()), 'Holding Space must not cause another jump');
  await page.keyboard.up('Space');

  await page.keyboard.press('Space');
  await advance(6);
  assert.ok(!grounded.equals(await snapshot()), 'A new press should jump after landing');
  await page.keyboard.press('Home');
  await advance(1);
  assert.ok(grounded.equals(await snapshot()), 'Reset should immediately ground the avatar');

  // Click the visible stairs behind Wolfram, then sprint off the top to the north.
  const marker = () => page.locator('.dial i').evaluate(el =>
    [parseFloat(el.style.left), parseFloat(el.style.top)]);
  await page.mouse.click(408, 302);
  await advance(150);
  const [left, top] = await marker();
  assert.ok(Math.abs(left - 32) < 1 && Math.abs(top - 12) < 1, 'Expected to reach the summit');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await advance(50);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  assert.ok((await marker())[1] > 85, 'Crossing the north edge should put the walker in the south');
  await page.keyboard.press('Home');
  await advance(1);
  assert.deepEqual(await marker(), [50, 50]);
  await page.close();
  console.log('Passed jumping, landing, repeat prevention, click-to-climb, map crossing and reset');
}

async function desktop() {
  const page = await open();
  const canonical = 'https://conorcosnett.com/';
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), canonical);
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), canonical);
  assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), canonical + 'gallery.jpg');
  assert.equal(await page.locator('.label:visible').count(), 3);
  await page.mouse.click(640, 315);
  await expectRole(page, 'telsmart');
  // With idle motion disabled, only a deliberate drag changes the artwork.
  const clip = { x: 120, y: 120, width: 425, height: 420 };
  const initial = await page.screenshot({ clip });
  await page.mouse.move(260, 312);
  await page.mouse.down();
  await page.mouse.move(427, 312, { steps: 4 });
  await page.mouse.up();
  await expectRole(page, 'telsmart');
  assert.ok(!initial.equals(await page.screenshot({ clip })));
  assert.equal(await page.evaluate(() => getSelection().toString()), '');
  for (const id of roles) {
    await expectRole(page, id);
    await page.locator('#next').click();
  }
  await expectRole(page, roles[0]);
  await page.locator('#prev').click();
  await expectRole(page, 'galway');
  await page.locator('#back').click();
  assert.equal(await page.locator('dialog #index ol a').count(), roles.length);
  await page.locator('#index a[href="#contact"]').click();
  await page.waitForSelector('dialog .contacts a[href^="mailto:"]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog', { state: 'hidden' });

  // Keyboard walking, plinth collision, proximity interaction and reset.
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.waitForFunction(() => parseFloat(document.querySelector('.dial i').style.top) < 24);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  assert.equal(await page.locator('#inspect').getAttribute('href'), '#telsmart');
  await page.keyboard.press('e');
  await expectRole(page, 'telsmart');
  await page.locator('#close').click();
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.querySelector('.dial i').style.top === '50%');

  // Drag halfway around the gallery. The other three exhibits must come into view.
  await page.mouse.move(1040, 580);
  await page.mouse.down();
  await page.mouse.move(252, 580, { steps: 5 });
  await page.mouse.up();
  for (const id of roles.slice(3)) await page.waitForSelector('.label[href="#' + id + '"]:visible');
  await page.close();
  console.log('Passed desktop movement, camera, contact and six exhibits');
}

async function phone() {
  const page = await open({ mobile: true });
  await page.waitForSelector('#stick');
  // A real tap emits both pointerup and click. The latter must not dismiss the sheet.
  await page.touchscreen.tap(188, 312);
  await expectRole(page, 'telsmart');
  await page.locator('#close').tap();
  await page.waitForSelector('dialog', { state: 'hidden' });
  // Tap the small rotary phone itself, independently of the large TelSmart sculpture.
  await page.touchscreen.tap(302, 574);
  await page.waitForSelector('dialog[open] #call');
  await page.setViewportSize({ width: 667, height: 375 });
  assert.ok(await page.locator('#call-action').evaluate(action => {
    const area = action.closest('.scroll').getBoundingClientRect();
    const button = action.getBoundingClientRect();
    return button.top >= area.top && button.bottom <= area.bottom;
  }), 'Call now should fit on a small landscape screen without scrolling');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#close').tap();
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.locator('#reset').tap();
  await page.touchscreen.tap(113, 559);
  await page.waitForFunction(() => parseFloat(document.querySelector('.dial i').style.left) < 49);
  await page.locator('#reset').tap();
  await page.locator('nav a[href="#index"]').tap();
  await page.locator('#index a[href="#compass"]').tap();
  await expectRole(page, 'compass');
  await page.goBack();
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.goForward();
  await expectRole(page, 'compass');
  await page.close();
  console.log('Passed touch selection, walking and CV index');
}

async function recruiterCall() {
  const page = await open({ manualClock: true });
  const marker = page.locator('#call-marker');
  const inspect = page.locator('#inspect');
  const advance = async frames => {
    for (let i = 0; i < frames; i++) await page.clock.fastForward(50);
  };
  await page.evaluate(() => {
    window.actions = [];
    document.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || link.origin === location.origin) return;
      event.preventDefault();
      window.actions.push(link.href);
    }, true);
  });
  await advance(2);
  assert.ok(await marker.isVisible());
  // Manual input cancels a walk started by the marker.
  await marker.click();
  await advance(2);
  await page.keyboard.down('a');
  await advance(9);
  await page.keyboard.up('a');
  await advance(8);
  assert.ok(!await page.locator('dialog').isVisible());
  await page.keyboard.press('Home');
  await advance(2);
  await page.keyboard.down('d');
  await advance(14);
  await page.keyboard.up('d');
  await advance(6);
  assert.ok(await inspect.isVisible());
  assert.equal(await inspect.getAttribute('href'), '#call');
  assert.match(await inspect.innerText(), /Pick up phone/);
  assert.ok(!await page.locator('dialog').isVisible());
  await page.keyboard.press('e');
  await page.waitForSelector('dialog[open] #call');
  assert.equal(new URL(page.url()).hash, '#call');
  assert.deepEqual(await page.evaluate(() => window.actions), []);
  const action = page.locator('dialog #call-action');
  const destination = new URL(await action.getAttribute('href'));
  assert.equal(destination.protocol, 'tel:');
  assert.match(destination.pathname, /^\+353\d{9}$/);
  assert.equal((await page.locator('#call .number').innerText()).replaceAll(' ', ''), destination.pathname);
  assert.ok(await page.locator('#call img').evaluate(image => image.naturalWidth > 0));
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: value => { window.copied = value; } } });
  });
  await page.locator('#copy-number').click();
  assert.equal(await page.evaluate(() => window.copied), destination.pathname);
  assert.deepEqual(await page.evaluate(() => window.actions), []);
  await action.click();
  assert.deepEqual(await page.evaluate(() => window.actions), [destination.href]);
  await page.locator('#back').click();
  await page.locator('dialog #contact a[href="#call"]').click();
  await page.waitForSelector('dialog[open] #call');
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.keyboard.press('Home');
  await advance(2);
  // The golden arrow is also a target. Walk onto the platform before opening.
  await page.mouse.click(881, 432);
  await advance(2);
  assert.ok(!await page.locator('dialog').isVisible());
  await advance(22);
  assert.ok(await page.locator('dialog[open] #call').isVisible());
  assert.ok(await page.locator('.dial i').evaluate(el => parseFloat(el.style.left) > 54));
  assert.equal(await page.evaluate(() => window.actions.length), 1);
  await page.close();
  console.log('Passed red phone, arrow, cancel, proximity, keyboard, copy and explicit dial action');
}

async function fallbacks() {
  const page = await open({ still: true, hash: '#wolfram' });
  await expectRole(page, 'wolfram');
  await page.locator('#close').click();
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.locator('.label[href="#telsmart"]').click();
  await expectRole(page, 'telsmart');
  await page.locator('#close').click();
  await page.waitForSelector('dialog', { state: 'hidden' });
  await page.mouse.click(876, 526);
  await page.waitForSelector('dialog[open] #call');
  await page.close();
  const text = await open({ js: false });
  assert.equal(await text.locator('#archive article:visible').count(), roles.length);
  assert.ok(await text.locator('#archive #call-action').isVisible());
  await text.close();
  console.log('Passed direct links, static gallery and JavaScript-free CV');
}

try {
  // Only the GitHub Pages layout has a separate booking page above the gallery.
  if (url.pathname === '/cv/') {
    const root = await (await browser.newContext()).request.get(new URL('../', url).href);
    assert.equal(root.status(), 200);
    const html = await root.text();
    assert.match(html, /href="\.\/cv\/"/);
    assert.match(html, /calendly-inline-widget/);
  }
  await exploration();
  await desktop();
  await phone();
  await recruiterCall();
  await fallbacks();
  assert.deepEqual(errors, []);
  console.log('Passed', url.href);
} finally {
  await browser.close();
}
