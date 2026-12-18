/* Headless check of the keyboard keys: P picks the palm, S switches seed, How to play lists the keys. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const base = process.env.PP_URL || 'http://127.0.0.1:4173/?nosw=1';
const out = process.env.PP_SHOTS || '/tmp/pp-shots';
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = m => { throw new Error(m); };
for (const [w, h, tag] of [[1280, 800, 'laptop'], [390, 844, 'phone']]) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(tag + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console ' + m.text()); });
  await page.setViewport({ width: w, height: h });
  await page.goto(base + '&debug=1', { waitUntil: 'networkidle0' });
  if (await page.$('#how:not([hidden])')) await page.click('#how .btn.primary');
  if (await page.$('#coach:not([hidden])')) await page.click('#coachSkip');
  await sleep(200);
  const st = () => page.evaluate(() => { const s = PP_GAME.getState(); return { ripe: s.ripe, pick: s.seedPick, seeds: Object.assign({}, s.seeds) }; });
  // P collects ripe seeds (the palm starts full), even from another view
  await page.keyboard.press('m'); await sleep(200);
  const a = await st();
  if (a.ripe < 1) fail(tag + ' palm should start with ripe seeds');
  await page.keyboard.press('p'); await sleep(300);
  const b = await st();
  if (b.ripe !== 0 || b.seeds.plain <= a.seeds.plain) fail(tag + ' P did not collect: ' + JSON.stringify([a, b]));
  if (await page.$eval('#viewGrove', el => el.hidden)) fail(tag + ' P should show the grove');
  // S with only plain seeds stays on plain
  await page.keyboard.press('s'); await sleep(150);
  if ((await st()).pick !== 'plain') fail(tag + ' S changed seed with only plain seeds');
  // give lucky + golden, S cycles through the kinds you have
  await page.evaluate(() => { const s = PP_GAME.getState(); s.seeds.lucky = 2; s.seeds.golden = 1; s.seedPick = 'plain'; PP_GAME.debug.poke(); });
  const seen = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('S'); await sleep(120); seen.push((await st()).pick); }
  if (seen.join() !== 'lucky,golden,plain') fail(tag + ' S cycle was ' + seen.join());
  const checked = await page.$eval('#seedRow [aria-checked="true"]', el => el.className);
  if (!checked.includes('plain')) fail(tag + ' seed chip not updated: ' + checked);
  await page.evaluate(() => { const s = PP_GAME.getState(); s.seeds.lucky = 0; s.seedPick = 'plain'; PP_GAME.debug.poke(); });
  await page.keyboard.press('s'); await sleep(120);
  if ((await st()).pick !== 'golden') fail(tag + ' S should skip kinds you have none of');
  // keys do nothing while a dialog is open; ? opens help with the key list
  await page.keyboard.press('?'); await sleep(250);
  const help = await page.$eval('#how .keys-help', el => el.textContent);
  if (!/P/.test(help) || !/switches seed/.test(help) || !/Esc/.test(help)) fail(tag + ' help missing keys: ' + help);
  const before = await st();
  await page.keyboard.press('s'); await sleep(120);
  if ((await st()).pick !== before.pick) fail(tag + ' S worked behind the help dialog');
  const sw = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  if (!sw) fail(tag + ' sideways scroll');
  await page.evaluate(() => document.querySelector('#how .keys-help').scrollIntoView({ block: 'center' }));
  await sleep(150);
  await page.screenshot({ path: out + '/' + tag + '-keys-help.png' });
  await page.keyboard.press('Escape'); await sleep(150);
  if (await page.$('#how:not([hidden])')) fail(tag + ' Esc did not close help');
  console.log(tag, 'keys ok');
  await ctx.close();
}
await browser.close();
if (errors.length) { console.error('JS errors:', errors); process.exit(1); }
console.log('keyscheck passed');
