#!/usr/bin/env node
/* Public RC10 verification only: normal HTTPS responses and native touch input.
 * No module interception, init script, controlled clock, state hook or mutation.
 * DOM geometry/visible text are read to verify the actual published interface.
 * Run from a full repository checkout with Playwright browsers installed.
 * RC10_SOURCE_COMMIT identifies the app commit; checkout HEAD is recorded separately.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert/strict');
const { execFileSync } = require('child_process');
let pw;
try { pw = require('playwright'); }
catch { pw = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '', 'playwright')); }
const root = path.resolve(__dirname, '..');
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex < 0 ? path.join(root, 'rc10-public-output') : process.argv[outIndex + 1]);
const base = 'https://thafarmaaitah.github.io/Bouncing-/';
const publicURL = new URL('review/v29-rc10/index.html', base).href;
const readOption = name => { const index = process.argv.indexOf(name); return index < 0 ? null : process.argv[index + 1]; };
const engine = readOption('--engine') || 'webkit';
assert(['chromium', 'webkit'].includes(engine), '--engine must be chromium or webkit');
const selectedCase = readOption('--case');
const requestedCases = selectedCase ? selectedCase.split(',') : null;
const repeat = Number(readOption('--repeat') || '1');
assert(Number.isInteger(repeat) && repeat >= 1 && repeat <= 5, '--repeat must be an integer from 1 to 5');
const availableCases = ['lava', 'storm'].flatMap(stage =>
  [{ width: 390, height: 844 }, { width: 1024, height: 650 }].map(viewport =>
    ({ stage, viewport, name: stage + '-' + viewport.width + 'x' + viewport.height })));
const selectedCases = availableCases.filter(item => !requestedCases || requestedCases.includes(item.name));
if (requestedCases) assert(requestedCases.every(name => availableCases.some(item => item.name === name)), 'Unknown --case selection: ' + selectedCase);
assert(selectedCases.length, 'Unknown --case: ' + selectedCase);
const requestedSessions = selectedCases.length * repeat;

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
let checkoutCommit = null;
try { checkoutCommit = execFileSync('git', ['-c', 'safe.directory=' + root, 'rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch {}
const appFiles = [
  'controls-ipad-rc3.css', 'goals-rc10.css', 'guide-rc10.css', 'guide.js',
  'index.html', 'lava-rc10.js', 'lava-v29-candidate.html', 'local-model.js',
  'overlay-controls-rc10.css', 'progress.js', 'result-flow-rc4.css',
  'session-overlay-rc10.css', 'session.css', 'session.js', 'storm-rc10.js',
  'storm-v29-candidate.html', 'touch-stick.js'
].map(file => 'review/v29-rc10/' + file);
const preservedFiles = [
  'assets/sky-rush-boot-v28.js', 'assets/sky-rush-v28.css',
  'assets/vendor/three-0.160.1/three.module.min.js',
  'assets/vendor/three-0.160.1/GLTFLoader.js',
  'assets/vendor/three-0.160.1/BufferGeometryUtils.js',
  'index.html', 'sky-rush-adventure.html', 'sky-rush-adventure-v28.html',
  'review/v29-rc7/index.html', 'review/v29-rc8/index.html', 'review/v29-rc9/index.html'
];
fs.mkdirSync(out, { recursive: true });
const results = {
  createdAt: new Date().toISOString(), publicURL, engine, browserVersion: null,
  sourceCommit: process.env.RC10_SOURCE_COMMIT || checkoutCommit, checkoutCommit,
  method: {
    page: 'Uninstrumented public HTTPS application; no response changes or test API',
    input: engine === 'chromium' ? 'Native Playwright taps and Chromium CDP held touch gestures' : 'Native Playwright single-touch taps in a touch-enabled WebKit context',
    observation: 'Read-only DOM geometry, visibility, text, displayed timer, route-progress percentage, current arrow highlights and thumb position',
    timing: 'Normal real wall time; no Playwright clock control',
    model: 'Existing course marker; no original or synthetic GLB selected'
  },
  selection: { case: selectedCase, repeat, requestedSessions, freshBrowserForEachRepeat: repeat > 1 },
  fileChecks: [], sessions: [],
  notExecuted: [
    ...(engine === 'webkit' ? ['Native held or simultaneous multi-contact WebKit touch input and pointer capture (standard driver exposes taps only)'] : []),
    'Simultaneous movement/action contacts in this public verifier; focused candidate tests cover those separately',
    'World-coordinate assertions for all four directions in this uninstrumented public verifier',
    'Physical iPad/iPhone Safari, hardware latency and touch comfort',
    'Private V4.1 appearance or model-session transfer',
    'Complete route playthrough, child enjoyment and long sessions'
  ]
};
const save = () => fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function verifyFiles() {
  const paths = [...appFiles, ...preservedFiles];
  const outcomes = await Promise.allSettled(paths.map(async relativePath => {
    const row = { path: relativePath, url: new URL(relativePath, base).href, status: 'RUNNING' };
    try {
      const expected = fs.readFileSync(path.join(root, relativePath));
      row.expectedBytes = expected.length;
      row.expectedSHA256 = sha256(expected);
      const response = await fetch(row.url, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
      row.httpStatus = response.status;
      row.finalURL = response.url;
      assert.equal(response.status, 200, relativePath + ' HTTP status');
      const actual = Buffer.from(await response.arrayBuffer());
      row.actualBytes = actual.length;
      row.actualSHA256 = sha256(actual);
      assert(actual.equals(expected), relativePath + ' must match repository bytes');
      row.status = 'PASS';
    } catch (error) { row.status = 'FAIL'; row.error = error.message; }
    return row;
  }));
  results.fileChecks = outcomes.map((outcome, index) => outcome.status === 'fulfilled' ? outcome.value : {
    path: paths[index], status: 'FAIL', error: String(outcome.reason)
  });
  save();
  console.log(JSON.stringify({ type: 'public-files', passed: results.fileChecks.filter(item => item.status === 'PASS').length,
    failed: results.fileChecks.filter(item => item.status === 'FAIL').length, total: paths.length }));
}

async function waitForFrame(page, stage) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const frame = page.frames().find(item => item.url().includes('/' + stage + '-v29-candidate.html'));
    if (frame) return frame;
    await delay(100);
  }
  throw new Error('Stage iframe not found: ' + stage);
}
async function readTimer(frame) {
  return frame.locator('#timer').evaluate(element => Number.parseFloat(element.textContent));
}
async function waitTimerAdvance(frame, previous) {
  await frame.waitForFunction(value => Number.parseFloat(document.getElementById('timer').textContent) > value, previous, { timeout: 5000 });
}
async function startupDOMSnapshot(frame) {
  return frame.evaluate(() => {
    const get = id => document.getElementById(id);
    const canvas = document.querySelector('#game canvas');
    const rect = canvas?.getBoundingClientRect();
    return {
      wallTime: new Date().toISOString(), performanceNow: performance.now(),
      timerText: get('timer')?.textContent, timer: Number.parseFloat(get('timer')?.textContent || 'NaN'),
      readyHidden: get('readyOverlay')?.hidden,
      startText: get('startRun')?.textContent, startDisabled: get('startRun')?.disabled,
      pauseDisabled: get('pause')?.disabled,
      message: get('message')?.textContent, status: get('status')?.textContent,
      visibilityState: document.visibilityState, hidden: document.hidden, hasFocus: document.hasFocus(),
      activeElement: document.activeElement ? { tag: document.activeElement.tagName, id: document.activeElement.id } : null,
      viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
      canvas: canvas ? { pixelWidth: canvas.width, pixelHeight: canvas.height,
        x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null
    };
  });
}
async function recordStartup(row, frame, phase) {
  const snapshot = await startupDOMSnapshot(frame);
  row.startupTimeline.push({ phase, ...snapshot });
  return snapshot;
}
async function waitFirstTimerAdvance(frame, previous, row) {
  const started = Date.now();
  let sequence = 0;
  while (Date.now() - started < 5000) {
    const state = await recordStartup(row, frame, 'await-first-timer-' + sequence++);
    if (state.timer > previous) return;
    await delay(100);
  }
  await recordStartup(row, frame, 'first-timer-timeout');
  throw new Error('Displayed timer did not advance above ' + previous + ' within 5000ms after Start; see startupTimeline');
}
async function waitPaused(frame) {
  await frame.waitForFunction(() => !document.getElementById('readyOverlay').hidden && document.getElementById('pause').disabled, null, { timeout: 5000 });
}
async function frozenTimer(frame) {
  const before = await readTimer(frame);
  await delay(400);
  const after = await readTimer(frame);
  assert.equal(after, before, 'displayed timer freezes while paused');
  return { before, after, sampleMilliseconds: 400 };
}
async function tapFrame(page, frame, selector) {
  const target = frame.locator(selector);
  const inMenu = await target.evaluate(element => !!element.closest('#readyOverlay'));
  if (inMenu) await target.scrollIntoViewIfNeeded({ timeout: 5000 });
  const local = await target.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
      hit: !!hit && (hit === element || element.contains(hit)) };
  });
  const bounds = await page.locator('#gameSlot iframe').boundingBox();
  assert(bounds && local.hit, selector + ' must receive the tap inside the stage');
  const point = { x: bounds.x + local.x, y: bounds.y + local.y };
  const topHit = await page.evaluate(point => document.elementFromPoint(point.x, point.y) === document.querySelector('#gameSlot iframe'), point);
  assert(topHit, selector + ' must not be covered by the parent toolbar');
  await page.touchscreen.tap(point.x, point.y);
}
async function layoutSnapshot(page) {
  return page.evaluate(() => {
    const iframe = document.querySelector('#gameSlot iframe');
    const fb = iframe.getBoundingClientRect();
    const doc = iframe.contentDocument, child = iframe.contentWindow;
    const canvas = doc.querySelector('#game canvas'), cb = canvas.getBoundingClientRect();
    const rects = {};
    const targets = { touchStick: '#touchStick', jump: '#jump', dash: '#dash', pause: '#pause',
      forward: '#touchStick button[data-dir="forward"]', back: '#touchStick button[data-dir="back"]',
      left: '#touchStick button[data-dir="left"]', right: '#touchStick button[data-dir="right"]' };
    for (const [id, selector] of Object.entries(targets)) {
      const element = doc.querySelector(selector);
      if (!element) throw new Error('Missing published control: ' + selector);
      const rect = element.getBoundingClientRect(), style = child.getComputedStyle(element);
      const hit = doc.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      const parentHit = document.elementFromPoint(fb.x + rect.x + rect.width / 2, fb.y + rect.y + rect.height / 2);
      rects[id] = { x: rect.x, y: rect.y, width: rect.width, height: rect.height,
        display: style.display, visibility: style.visibility, opacity: Number(style.opacity), pointerEvents: style.pointerEvents,
        childHit: !!hit && (hit === element || element.contains(hit)), parentHit: parentHit === iframe };
    }
    return {
      viewport: { width: innerWidth, height: innerHeight },
      frame: { x: fb.x, y: fb.y, width: fb.width, height: fb.height },
      canvas: { x: cb.x, y: cb.y, width: cb.width, height: cb.height, pixelWidth: canvas.width, pixelHeight: canvas.height },
      rects, scrollWidth: doc.documentElement.scrollWidth, childWidth: child.innerWidth
    };
  });
}
function assertLayout(state) {
  const { frame, canvas, viewport, rects } = state;
  assert(Math.abs(frame.x) < 1 && Math.abs(frame.y) < 1, 'stage starts at viewport origin');
  assert(Math.abs(frame.width - viewport.width) < 1 && Math.abs(frame.height - viewport.height) < 1, 'stage fills viewport');
  assert(Math.abs(canvas.x) < 1 && Math.abs(canvas.y) < 1, 'canvas starts at stage origin');
  assert(Math.abs(canvas.width - frame.width) < 1 && Math.abs(canvas.height - frame.height) < 1, 'canvas fills stage');
  assert(canvas.pixelWidth > 0 && canvas.pixelHeight > 0, 'renderer has a nonempty drawing buffer');
  for (const [id, rect] of Object.entries(rects)) {
    assert(rect.width >= 44 && rect.height >= 44, id + ' touch target is at least 44px');
    assert(rect.display !== 'none' && rect.visibility === 'visible' && rect.opacity > 0, id + ' is visible');
    assert(rect.pointerEvents !== 'none' && rect.childHit && rect.parentHit, id + ' receives input through both document layers');
    assert(rect.x >= -1 && rect.y >= -1 && rect.x + rect.width <= canvas.width + 1 && rect.y + rect.height <= canvas.height + 1, id + ' is inside canvas');
  }
  const overlap = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  assert(rects.touchStick.x + rects.touchStick.width < rects.jump.x, 'movement circle is left of Jump');
  assert(!overlap(rects.touchStick, rects.jump) && !overlap(rects.touchStick, rects.dash) && !overlap(rects.jump, rects.dash), 'movement, Jump and Dash do not overlap');
  assert(state.scrollWidth <= state.childWidth + 1, 'no horizontal overflow');
}


async function movementDOM(frame) {
  return frame.evaluate(() => {
    const control = document.getElementById('touchStick');
    return {
      held: [...control.querySelectorAll('button[data-dir].is-held')].map(button => button.dataset.dir).sort(),
      thumbX: Number.parseFloat(control.style.getPropertyValue('--stick-x') || '0'),
      thumbY: Number.parseFloat(control.style.getPropertyValue('--stick-y') || '0'),
      active: control.classList.contains('is-active'),
      progress: Number.parseFloat(document.getElementById('progressBar').style.width || '0'),
      timer: Number.parseFloat(document.getElementById('timer').textContent),
      readyHidden: document.getElementById('readyOverlay').hidden,
      pauseDisabled: document.getElementById('pause').disabled,
      message: document.getElementById('message').textContent
    };
  });
}
async function nativeGlide(page, frame, row) {
  assert.equal(engine, 'chromium', 'Held native glide uses the Chromium driver');
  const points = await page.evaluate(() => {
    const iframe = document.querySelector('#gameSlot iframe'), fb = iframe.getBoundingClientRect();
    const doc = iframe.contentDocument, stick = doc.getElementById('touchStick').getBoundingClientRect();
    const forward = doc.querySelector('#touchStick button[data-dir="forward"]').getBoundingClientRect();
    return {
      forward: { x: fb.x + forward.x + forward.width / 2, y: fb.y + forward.y + forward.height / 2 },
      right: { x: fb.x + stick.x + stick.width * .8, y: fb.y + stick.y + stick.height / 2 },
      centre: { x: fb.x + stick.x + stick.width / 2, y: fb.y + stick.y + stick.height / 2 }
    };
  });
  const cdp = await page.context().newCDPSession(page);
  const touch = point => ({ id: 1, x: point.x, y: point.y, radiusX: 8, radiusY: 8, force: 1 });
  let active = false;
  row.glide = { input: 'Native Chromium CDP touch sequence; one contact and no pointer-up between direction changes', points, before: await movementDOM(frame) };
  try {
    assert(row.glide.before.readyHidden && !row.glide.before.pauseDisabled, 'game is running before native glide');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch(points.forward)] });
    active = true;
    row.glide.forwardPressed = await movementDOM(frame);
    assert.deepEqual(row.glide.forwardPressed.held, ['forward'], 'native arrow press highlights forward');
    assert(row.glide.forwardPressed.thumbY < -1 && Math.abs(row.glide.forwardPressed.thumbX) < 1, 'thumb points forward');
    await frame.waitForFunction(before => {
      const ready = document.getElementById('readyOverlay');
      return ready.hidden && Number.parseFloat(document.getElementById('progressBar').style.width || '0') > before;
    }, row.glide.before.progress, { timeout: 5000 });
    row.glide.forwardAdvanced = await movementDOM(frame);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(points.right)] });
    row.glide.right = await movementDOM(frame);
    assert.deepEqual(row.glide.right.held, ['right'], 'same native contact changes from forward to right');
    assert(row.glide.right.thumbX > 1 && Math.abs(row.glide.right.thumbY) < 1, 'thumb follows right steering');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [touch(points.centre)] });
    row.glide.centre = await movementDOM(frame);
    assert.deepEqual(row.glide.centre.held, [], 'returning the same contact to centre clears direction highlights');
    assert(Math.abs(row.glide.centre.thumbX) < 1 && Math.abs(row.glide.centre.thumbY) < 1, 'thumb returns to centre');
    assert(row.glide.centre.readyHidden && !row.glide.centre.pauseDisabled, 'centre neutrality occurs in a running game');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...touch(points.centre), force: 0 }] });
    active = false;
    row.glide.released = await movementDOM(frame);
    assert.deepEqual(row.glide.released.held, [], 'native release leaves no direction highlighted');
    assert.equal(row.glide.released.active, false, 'native release clears active movement control');
    row.checks.push('Native continuous forward-arrow → right → centre → release; current thumb/highlight feedback follows one contact; forward route progress advances');
  } finally {
    if (active) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }).catch(() => {});
    }
    await cdp.detach();
  }
}

async function session(browser, stage, viewport, iteration) {
  const caseName = stage + '-' + viewport.width + 'x' + viewport.height;
  const name = caseName + (repeat > 1 ? '-repeat-' + iteration : '');
  const row = { name, caseName, iteration, stage, viewport, url: publicURL, status: 'RUNNING', checks: [], startupTimeline: [] };
  results.sessions.push(row);
  let context, page, frame;
  const pageErrors = [], failedRequests = [], requests = [];
  try {
    context = await browser.newContext({ viewport, hasTouch: true, deviceScaleFactor: 1 });
    page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('request', request => requests.push({ url: request.url(), method: request.method() }));
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
    page.on('response', response => { if (response.status() >= 400) failedRequests.push({ url: response.url(), status: response.status() }); });
    const response = await page.goto(publicURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    assert.equal(response.status(), 200, 'public hub HTTP 200');
    await page.locator('[data-stage="' + stage + '"]').tap();
    frame = await waitForFrame(page, stage);
    await frame.waitForFunction(() => !!document.querySelector('#game canvas') && !document.getElementById('startRun').disabled, null, { timeout: 20000 });
    row.checks.push('Published engine/canvas boot and enabled Start');
    await recordStartup(row, frame, 'engine-ready-before-start');
    await tapFrame(page, frame, '#startRun');
    await recordStartup(row, frame, 'after-start-tap');
    await frame.waitForFunction(() => document.getElementById('readyOverlay').hidden && !document.getElementById('pause').disabled, null, { timeout: 5000 });
    await recordStartup(row, frame, 'start-state-observed');
    await waitFirstTimerAdvance(frame, 0, row);
    row.layout = await layoutSnapshot(page);
    assertLayout(row.layout);
    row.checks.push('Full-viewport canvas; four real direction buttons, centre control, Jump/Dash/Pause are visible, at least 44px and reachable inside canvas');
    const screenName = name + '-public-controls.png';
    await page.screenshot({ path: path.join(out, screenName) });
    row.screenshot = screenName;

    const progressBefore = await frame.locator('#progressBar').evaluate(element => Number.parseFloat(element.style.width || '0'));
    const timerBeforeArrow = await readTimer(frame);
    await tapFrame(page, frame, '#touchStick button[data-dir="forward"]');
    await frame.waitForFunction(before => {
      const ready = document.getElementById('readyOverlay');
      const pause = document.getElementById('pause');
      const progress = Number.parseFloat(document.getElementById('progressBar').style.width || '0');
      return ready.hidden && !pause.disabled && progress > before;
    }, progressBefore, { timeout: 5000 });
    row.forwardTap = {
      input: 'Native Playwright ' + engine + ' touchscreen.tap on the real forward button',
      progressBefore,
      progressAfter: await frame.locator('#progressBar').evaluate(element => Number.parseFloat(element.style.width || '0')),
      progressUnit: 'Displayed route-progress percent',
      timerBefore: timerBeforeArrow,
      timerAfter: await readTimer(frame),
      readyHidden: !(await frame.locator('#readyOverlay').isVisible())
    };
    assert(row.forwardTap.progressAfter > row.forwardTap.progressBefore, 'native forward tap must advance the displayed route progress');
    assert(row.forwardTap.timerAfter >= row.forwardTap.timerBefore && row.forwardTap.readyHidden, 'forward tap was observed in the running game');
    row.checks.push('Native forward-arrow tap advances visible route progress while the game is running');

    if (engine === 'chromium') {
      await nativeGlide(page, frame, row);
      // A planned normal UI restart isolates the next action tests from travel.
      // This is not a retry or recovery of a failed gesture: assertions above
      // must all pass before this section is reached.
      await tapFrame(page, frame, '#pause');
      await waitPaused(frame);
      await tapFrame(page, frame, '#reset');
      await tapFrame(page, frame, '#startRun');
      await waitTimerAdvance(frame, 0);
      row.checks.push('Normal UI Restart prepares a fresh course state after the successful glide');
    }

    await tapFrame(page, frame, '#jump');
    await frame.waitForFunction(() => document.getElementById('message').textContent === 'Jump!', null, { timeout: 3000 });
    row.checks.push('Native single Jump tap accepted in visible game message');
    await tapFrame(page, frame, '#pause');
    await waitPaused(frame);
    row.pause = await frozenTimer(frame);
    row.checks.push('Native Pause opens menu and freezes displayed timer');
    await tapFrame(page, frame, '#startRun');
    await waitTimerAdvance(frame, row.pause.after);
    row.checks.push('Native Resume closes menu and advances displayed timer');

    await page.locator('#parentInfo').tap();
    await page.locator('#privacy').waitFor({ state: 'visible' });
    await waitPaused(frame);
    row.parentPause = await frozenTimer(frame);
    await page.locator('#closePrivacy').tap();
    assert.equal(await frame.locator('#readyOverlay').isVisible(), true, 'closing parent information requires explicit Resume');
    row.checks.push('Parent information pauses stage; closing it leaves manual Resume');
    await tapFrame(page, frame, '#startRun');
    await waitTimerAdvance(frame, row.parentPause.after);

    await tapFrame(page, frame, '#dash');
    await frame.waitForFunction(() => document.getElementById('dash').disabled, null, { timeout: 1500 });
    row.dashButtonText = await frame.locator('#dash').textContent();
    row.checks.push('Native single Dash tap enters visible cooldown');
    await tapFrame(page, frame, '#pause');
    await waitPaused(frame);
    await page.locator('#endSession').tap();
    await page.locator('#hub').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#gameSlot iframe').count(), 0, 'End session removes stage iframe');
    assert.equal(await page.locator('#endSession').isVisible(), false, 'End session has no retained local character');
    assert.equal(await page.locator('body').evaluate(element => element.classList.contains('in-stage')), false, 'End session restores hub layout');
    assert.match(await page.locator('#hubNote').textContent(), /Session ended/);
    row.checks.push('End session returns to chooser and removes stage iframe');
    assert.deepEqual(pageErrors, [], 'no JavaScript page errors');
    assert.deepEqual(failedRequests, [], 'no failed or HTTP-error requests');
    assert(requests.every(request => request.method === 'GET' && new URL(request.url).origin === new URL(base).origin), 'observed network traffic is same-origin GET');
    row.checks.push('No page/request errors; observed requests are same-origin GET');
    row.status = 'PASS';
  } catch (error) {
    row.status = 'FAIL'; row.error = error.stack || String(error);
    if (frame) row.failureDOM = await startupDOMSnapshot(frame).catch(snapshotError => ({ readError: snapshotError.message }));
    if (page) await page.screenshot({ path: path.join(out, name + '-failure.png') }).catch(() => {});
  } finally {
    row.pageErrors = pageErrors; row.failedRequests = failedRequests; row.requests = requests;
    if (context) await context.close();
    save();
    console.log(JSON.stringify({ type: 'public-session', name, status: row.status, checks: row.checks.length, error: row.error?.split('\n')[0] }));
  }
}

(async () => {
  let browser;
  try {
    await verifyFiles();
    if (repeat === 1) {
      browser = await pw[engine].launch({ headless: true });
      results.browserVersion = browser.version();
    }
    for (const item of selectedCases) {
      for (let iteration = 1; iteration <= repeat; iteration++) {
        if (repeat > 1) {
          browser = await pw[engine].launch({ headless: true });
          results.browserVersion = browser.version();
        }
        try { await session(browser, item.stage, item.viewport, iteration); }
        finally {
          if (repeat > 1) { await browser.close(); browser = null; }
        }
      }
    }
  } catch (error) { results.environmentFailure = error.stack || String(error); }
  finally {
    if (browser) await browser.close();
    results.summary = {
      filesPassed: results.fileChecks.filter(item => item.status === 'PASS').length,
      filesFailed: results.fileChecks.filter(item => item.status === 'FAIL').length,
      sessionsPassed: results.sessions.filter(item => item.status === 'PASS').length,
      sessionsFailed: results.sessions.filter(item => item.status === 'FAIL').length,
      requestedSessions
    };
    save();
    console.log(JSON.stringify({ type: 'public-summary', publicURL, sourceCommit: results.sourceCommit,
      checkoutCommit, engine, browser: results.browserVersion, ...results.summary,
      environmentFailure: results.environmentFailure?.split('\n')[0] }));
    if (results.environmentFailure || results.summary.filesFailed || results.summary.sessionsFailed || results.summary.sessionsPassed !== requestedSessions) process.exitCode = 1;
  }
})();

