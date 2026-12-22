// Smoke test for the browser build in headless Chromium (Playwright).
//
//   node web/smoke/smoke.cjs <url> <out-dir> [--phone]
//
// Checks: the page starts with no page errors and shows the ride menu (three
// rides) over the attract ride; the canvas draws the night farm (not one flat
// colour); choosing Pumpkin Patch (a click, or a tap on the phone profile)
// starts the ride with the HUD up; a spook peeks out, and pointing at it with
// the real input (the mouse, or a finger on the phone) lights it and catches
// it; then, with the page's autopilot and a faster clock, the ride reaches the
// barn and the score card says "You found N spooks!"; "Pick a ride" goes back
// to the menu; the Sound button turns the sound off. On the phone profile,
// every button is at least 44 CSS pixels and inside the screen, and nothing
// scrolls sideways. Writes PNGs to <out-dir>.
const path = require('path');
// The harness around these checks (the command line, Chromium, fail, open,
// status, until and colourCount) is the Strata web kit's smoke/, vendored in
// web/strata-kit/smoke/ (web/strata-kit/SOURCES). The options are where this
// copy differed from the harness defaults.
const { startSmoke } = require('../strata-kit/smoke/service.cjs');

(async () => {
  const smoke = await startSmoke({
    playwright: require('playwright'), game: 'hayride',
    readyTimeoutMs: 120000, failShotTimeoutMs: 120000, untilMs: 30000, untilPollMs: 150, loaderCheck: 'none',
  });
  const { page, phone, outDir, fail, status, until, colourCount, errors, browser } = smoke;
  // The harness counts console errors; this copy also counts a "frame was not drawn" line of any type.
  page.on('console', (m) => {
    if (m.type() !== 'error' && /frame was not drawn/.test(m.text())) errors.push('console: ' + m.text());
  });
  const shot = (name) => page.screenshot({ path: path.join(outDir, name), timeout: 180000 });
  await smoke.open();
  const checkErrors = async (when) => { if (errors.length) await fail(`page errors ${when}: ${errors.join(' | ')}`); };

  // On a phone, every visible button is big enough and on screen, and nothing scrolls sideways.
  const checkLayout = async (when) => {
    if (!phone) return;
    const r = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('button').forEach((b) => {
        const x = b.getBoundingClientRect();
        if (x.width > 0 && x.height > 0 && b.offsetParent) out.push({ id: b.id || b.textContent.trim(), x: x.left, y: x.top, w: x.width, h: x.height });
      });
      return { out, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth };
    });
    if (r.sw > r.vw + 1) await fail(`${when}: the page scrolls sideways (${r.sw} > ${r.vw})`);
    for (const b of r.out) {
      if (b.w < 44 || b.h < 44) await fail(`${when}: ${b.id} is only ${b.w}x${b.h}`);
      if (b.x < 0 || b.x + b.w > r.vw + 0.5) await fail(`${when}: ${b.id} is off screen`);
    }
    console.log(`ok: ${r.out.length} buttons, all on screen and finger-sized (${when})`);
  };

  // The menu, over the attract ride.
  let s = await status();
  console.log(`ready: mode ${s.mode}, attract ride ${s.ride}`);
  if (s.mode !== 'title') await fail('the game should open on the menu, not ' + s.mode);
  if (!(await page.locator('#menu').isVisible())) await fail('the ride menu is not shown');
  if ((await page.locator('#rides .ride').count()) !== 3) await fail('the menu should offer three rides');
  await page.waitForTimeout(2500);
  await checkLayout('menu');
  const menuShot = await shot('menu.png');
  const colours = colourCount(menuShot);
  console.log(`menu screenshot: ${colours} distinct colours`);
  if (colours < 24) await fail('the page looks blank (' + colours + ' colours)');
  await checkErrors('on the menu');

  // Pumpkin Patch, chosen the way a player would.
  if (phone) await page.locator('#ride0').tap();
  else await page.locator('#ride0').click();
  s = await until((st) => st.mode === 'riding', 10000);
  if (s.mode !== 'riding' || s.ride !== 0) await fail('choosing Pumpkin Patch did not start it: ' + JSON.stringify(s));
  if (!(await page.locator('#hud').isVisible())) await fail('the HUD is not shown while riding');
  if (await page.locator('#menu').isVisible()) await fail('the menu is still up while riding');
  await checkLayout('riding');
  console.log(`riding: ${s.total} spooks on ${s.expected.toFixed(0)} s of road`);

  // Point at the first spook that peeks out, with the mouse or a finger, until it is caught.
  s = await until((st) => st.out > 0 && st.target[0] >= 0, 90000);
  if (!(s.out > 0)) await fail('no spook ever peeked out: ' + JSON.stringify(s));
  console.log(`a spook is out at ${s.target.map((v) => v.toFixed(2)).join(', ')} after ${s.seconds.toFixed(1)} s`);
  const box = await page.locator('#canvas').boundingBox();
  const end = Date.now() + 60000;
  let litSeen = false;
  while (s.caught === 0 && Date.now() < end) {
    if (s.target[0] >= 0) {
      const x = box.x + s.target[0] * box.width, y = box.y + s.target[1] * box.height;
      if (phone) await page.touchscreen.tap(x, y);
      else await page.mouse.move(x, y);
    }
    await page.waitForTimeout(120);
    s = await status();
    litSeen = litSeen || s.lit > 0;
  }
  if (s.caught < 1) await fail('pointing at a peeking spook never caught it: ' + JSON.stringify(s));
  if (s.auto) await fail('the catch was made by the autopilot, not the pointer');
  console.log(`caught one by ${phone ? 'touch' : 'mouse'} at ${s.seconds.toFixed(1)} s (lit seen: ${litSeen})`);
  await shot('catch.png');
  await page.waitForFunction(() => document.getElementById('foundN').textContent === '1', null, { timeout: 5000 })
    .catch(() => fail('the HUD did not count the spook'));

  // The leaderboard on the score card, with a stand-in for the arcade's service (the page is not on the arcade here).
  const service = (me, rows, mine) => page.evaluate(([who, list, answer]) => {
    window.asked = [];
    Object.assign(window.ArcadeScores, {
      whoami: () => Promise.resolve(who),
      top: (board, limit) => { window.asked.push(['top', board, limit]); return Promise.resolve(list); },
      submit: (board, value) => { window.asked.push(['submit', board, value]); return Promise.resolve(answer); },
    });
  }, [me, rows, mine]);
  const rowsShown = () => page.locator('#boardRows li').allInnerTexts().then((t) => t.map((x) => x.replace(/\s+/g, ' ').trim()));
  const long = 'A Very Long Display Name That Has To Be Cut Short';
  await service({ signedIn: true, displayName: 'Pat' },
    [{ rank: 1, displayName: long, value: 11 }, { rank: 2, displayName: 'Pat', value: 9 }, { rank: 3, displayName: '<b>Sam</b>', value: 4 }], { rank: 2 });

  // The rest of the ride, on autopilot and a faster clock, to the score card.
  await page.evaluate(() => { window.hayride.auto(1); window.hayride.speed(8); });
  s = await until((st) => st.mode === 'done', 300000);
  if (s.mode !== 'done') await fail('the ride never reached the barn: ' + JSON.stringify(s));
  await page.waitForFunction(() => !document.getElementById('score').classList.contains('hidden'), null, { timeout: 10000 })
    .catch(() => fail('the score card was not shown'));
  const title = await page.locator('#scoreTitle').innerText();
  console.log(`score card: "${title}" (${s.caught} of ${s.total})`);
  if (!new RegExp(`^You found ${s.caught} spooks?!$`).test(title)) await fail('the score card says ' + title);
  if (s.caught < Math.ceil(s.total * 0.6)) await fail(`the autopilot found only ${s.caught} of ${s.total}`);
  await page.waitForTimeout(1600);
  await checkLayout('score card');
  if (!(await page.locator('#board').isVisible())) await fail('the leaderboard is not on the score card');
  const asked = JSON.stringify(await page.evaluate(() => window.asked));
  if (asked !== JSON.stringify([['submit', 'pumpkin-patch', s.caught], ['top', 'pumpkin-patch', 5]])) await fail("Pumpkin Patch did not use its own board: " + asked);
  const rows = JSON.stringify(await rowsShown());
  if (rows !== JSON.stringify([`1 ${long} 11`, '2 Pat 9', '3 <b>Sam</b> 4'])) await fail('the leaderboard says ' + rows);
  if ((await page.locator('#boardRows li.me').count()) !== 1) await fail('the player is not marked on the leaderboard');
  if (await page.locator('#signIn').isVisible()) await fail('a signed-in player is asked to sign in');
  await page.locator('#board').scrollIntoViewIfNeeded();
  await shot('leaderboard.png');
  await shot('score.png');
  await checkErrors('after the ride');

  // Back to the menu; the best score is remembered on the ride's card.
  if (phone) await page.locator('#pickBtn').tap();
  else await page.locator('#pickBtn').click();
  s = await until((st) => st.mode === 'title', 10000);
  if (s.mode !== 'title' || !(await page.locator('#menu').isVisible())) await fail('"Pick a ride" did not go back to the menu');
  const meta = await page.locator('#ride0 .meta').innerText();
  if (!/Best: \d+/.test(meta)) await fail('the best score is not on the ride card: ' + meta);

  // Signed out with an empty board from here on; the next ride has a board of its own.
  await service({ signedIn: false, displayName: null }, [], null);

  // Sound off, from its button (shown while riding).
  if (phone) await page.locator('#ride1').tap();
  else await page.locator('#ride1').click();
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 10000 }).catch(() => {});
  if (phone) await page.locator('#soundBtn').tap();
  else await page.locator('#soundBtn').click();
  const pressed = await page.locator('#soundBtn').getAttribute('aria-pressed');
  const stored = await page.evaluate(() => localStorage.getItem('hayride-sound'));
  if (pressed !== 'false' || stored !== 'off') await fail(`the Sound button did not turn the sound off (${pressed}, ${stored})`);

  await page.evaluate(() => { window.hayride.auto(1); window.hayride.speed(8); });
  s = await until((st) => st.mode === 'done', 300000);
  if (s.mode !== 'done' || s.ride !== 1) await fail('Scarecrow Lane never reached the barn: ' + JSON.stringify(s));
  await page.locator('#board').waitFor({ state: 'visible', timeout: 10000 }).catch(() => fail('an empty leaderboard was not shown'));
  const second = await page.evaluate(() => window.asked.map((a) => a[1]).join());
  if (second !== 'scarecrow-lane,scarecrow-lane') await fail('Scarecrow Lane did not use its own board: ' + second);
  if ((await page.locator('#boardNote').innerText()) !== 'No scores yet.') await fail('an empty leaderboard does not say so');
  if (!(await page.locator('#signIn').isVisible())) await fail('a signed-out player is not offered the sign-in');
  await checkErrors('at the end');
  console.log('PASS');
  await browser.close();
})().catch((e) => { console.error('FAIL: ' + (e && e.stack || e)); process.exit(1); });
