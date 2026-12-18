/* Headless playthrough: feed, reveal, place, album, trade, and finish the map. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const base = process.env.PP_URL || 'http://127.0.0.1:4173/?nosw=1';
const out = process.env.PP_SHOTS || '/tmp/pp-shots';
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});

const errors = [];
async function clickView(page, name) {
  await page.evaluate(view => {
    const btn = [...document.querySelectorAll('[data-view="' + view + '"]')].find(b => b.offsetParent !== null);
    if (!btn) throw new Error('no visible ' + view + ' button');
    btn.click();
  }, name);
}

async function shot(page, name) {
  const file = path.join(out, name + '.png');
  await page.screenshot({ path: file, fullPage: false });
  console.log('shot', file);
}

async function run(width, height, tag) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', err => errors.push(tag + ' ' + err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(tag + ' console ' + msg.text()); });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(base + (base.includes('?') ? '&' : '?') + 'debug=1', { waitUntil: 'networkidle0' });
  const howOpen = await page.$('#how:not([hidden])');
  if (howOpen) await page.click('#how .btn.primary');
  const coachOpen = await page.$('#coach:not([hidden])');
  if (coachOpen) await page.click('#coachSkip');
  const expectSeeds = await page.evaluate(() => String(window.PP_LOGIC.CFG.startPlain));
  const seeds = await page.$eval('#seedCount', el => el.textContent);
  if (seeds !== expectSeeds) throw new Error(tag + ' expected ' + expectSeeds + ' seeds, got ' + seeds);
  await shot(page, tag + '-grove');

  // every pet heart can be tapped: nothing in the grove sits on top of it
  const coveredHearts = await page.evaluate(() => [...document.querySelectorAll('.parrot-card:not(.away) .pet')].filter(b => {
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !(hit && b.contains(hit));
  }).map(b => b.getAttribute('aria-label')));
  if (coveredHearts.length) throw new Error(tag + ' covered hearts: ' + coveredHearts.join(', '));

  // the first pet of the day tells a real parrot fact; a second pet does not repeat it
  await page.click('.parrot-card[data-parrot="mango"] .pet');
  await page.waitForSelector('#factCard.show');
  await new Promise(r => setTimeout(r, 300));
  const factText = await page.$eval('#factText', el => el.textContent);
  const todayFact = await page.evaluate(() => window.PP_LOGIC.factOfDay(Date.now()).text);
  if (factText !== todayFact) throw new Error(tag + ' fact card shows ' + factText);
  await shot(page, tag + '-fact');
  await page.click('#factCard');
  await page.waitForSelector('#factCard[hidden]');
  await page.click('.parrot-card[data-parrot="mango"] .pet');
  await new Promise(r => setTimeout(r, 1400));
  if (await page.$('#factCard.show')) throw new Error(tag + ' fact card came back on the same day');
  console.log(tag, 'fact', factText.slice(0, 40) + '…');

  await page.click('.parrot[data-parrot="mango"]');
  await page.waitForSelector('#reveal:not([hidden])');
  const rarity = await page.$eval('#revealRarity', el => el.textContent);
  const name = await page.$eval('#revealName', el => el.textContent);
  if (!name) throw new Error('reveal had no name');
  console.log(tag, 'reveal', rarity, name);
  await shot(page, tag + '-reveal');
  await page.click('#revealPlace');
  await page.waitForSelector('#viewMap:not([hidden])');
  // the tile waits in the tray: pick it up, then tap its matching spot
  const trayId = await page.$eval('.tray-card', el => el.dataset.id);
  await page.click('.tray-card[data-id="' + trayId + '"]');
  await page.click('.slot.ready[data-id="' + trayId + '"]');
  const placed = await page.$$eval('.slot.placed', els => els.length);
  if (placed !== 1) throw new Error(tag + ' placed ' + placed);
  await shot(page, tag + '-map');

  await clickView(page, 'album');
  await page.waitForSelector('#viewAlbum:not([hidden])');
  await page.evaluate(() => {
    const L = window.PP_LOGIC;
    window.PP_GAME.debug.grant('palm-heart');
    window.PP_GAME.debug.grant('palm-heart');
    window.PP_GAME.debug.grant('palm-heart');
    window.PP_GAME.debug.grant('palm-heart');
    window.PP_GAME.debug.grant('sun-peak');
    window.PP_GAME.debug.grant('hidden-falls');
    window.PP_GAME.debug.grant('treasure-x');
    void L;
  });
  await clickView(page, 'album');
  await page.waitForSelector('.book-cell');
  const labels = await page.$$eval('.book-cell .pip', els => els.map(e => e.textContent));
  for (const need of ['Common', 'Epic', 'Legendary', 'Extra']) {
    if (!labels.includes(need)) throw new Error(tag + ' album missing ' + need + ' ' + labels.join(','));
  }
  await shot(page, tag + '-album');
  const heard = await page.$$eval('#factList .fact-item:not(.locked)', els => els.length);
  if (heard !== 1) throw new Error(tag + ' fact book shows ' + heard + ' heard facts');
  await page.$eval('.factbook', el => el.scrollIntoView({ block: 'center' }));
  await shot(page, tag + '-factbook');
  await page.$eval('.nest', el => el.scrollIntoView({ block: 'center' }));
  await shot(page, tag + '-nest');

  const traded = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('#nestRows button')].find(b => b.textContent === 'Trade' && !b.disabled);
    if (!btn) return 'no-trade';
    btn.click();
    return document.querySelector('#toast').textContent;
  });
  console.log(tag, 'trade', traded);
  if (!/plain seed/.test(traded)) throw new Error(tag + ' trade failed ' + traded);

  if (tag === 'desktop') {
    await page.evaluate(() => window.PP_GAME.debug.grantAll());
    await clickView(page, 'map');
    await page.waitForSelector('.slot.ready');
    await page.click('#btnAutoPlace');
    await page.waitForSelector('#treasure:not([hidden])');
    await page.waitForFunction(() => !document.querySelector('#toast').classList.contains('show'));
    const title = await page.$eval('#treasureTitle', el => el.textContent);
    if (!/Heart/.test(title)) throw new Error('treasure title ' + title);
    const done = await page.$eval('#mapCount', el => el.textContent);
    if (done !== '16') throw new Error('map count ' + done);
    await shot(page, 'desktop-treasure');
    await page.click('#treasure [data-close]');
    await page.waitForFunction(() => !document.querySelector('#toast').classList.contains('show'));
    await shot(page, 'desktop-complete-map');
  }

  await context.close();
}

try {
  await run(1280, 800, 'desktop');
  await run(390, 844, 'mobile');
} finally {
  await browser.close();
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('playcheck ok');
