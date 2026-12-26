import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { writeFixtures } from './lib-fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = path.join(ROOT, 'preview');
const TMP = path.join(os.tmpdir(), 'fateloom-deck-smoke');
fs.rmSync(TMP, { recursive: true, force: true });

const fx = writeFixtures(path.join(TMP, 'images'), {
  renames: {
    0: '愚者.png',
    1: '魔术师.png',
    22: '权杖王牌.png',
    36: 'Ace of Cups.png',
    50: '宝剑王牌.png',
  },
});
console.log('fixtures ready:', fx.faces.length, 'faces, back size', fs.statSync(fx.back).size);

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('dialog', async (d) => { console.log('dialog:', d.message()); await d.accept(); });

const shot = (name) => page.screenshot({ path: path.join(OUT, `deck-${name}.png`), timeout: 30000 });

await page.goto(URL, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  // 自动化默认关闭画面动效：无显卡的无头浏览器在动效全开时渲染很慢（动效开关另有专项用例）。
  localStorage.setItem('fateloom.settings.v1', JSON.stringify({ motion: false }));
});
await page.reload({ waitUntil: 'networkidle' });
await page.locator('[data-testid="cover-start"]').click();
await page.waitForSelector('[data-testid="table-screen"]');

// 1. open decks modal
await page.locator('[data-testid="nav-decks"]').click();
await page.waitForSelector('[data-testid="decks-modal"]');
await page.waitForTimeout(500);
await shot('01-modal');
console.log('options:', await page.locator('[data-testid^="deck-option-"]').count());

// 2. switch to builtin II
await page.locator('[data-testid="deck-use-builtin-loom-ii"]').click();
await page.waitForTimeout(200);
console.log('active after switch II:', await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1')));
console.log('builtin II active attr:', await page.locator('[data-testid="deck-option-builtin-loom-ii"]').getAttribute('data-active'));

// 3. custom deck: name, back, 78 faces
await page.locator('[data-testid="deck-name"]').fill('星夜牌组 · 测试');
await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.back);
await page.waitForSelector('[data-testid="deck-back-info"]');
console.log('back info:', await page.locator('[data-testid="deck-back-info"]').innerText());

// 3a. bad back first (magic bytes)
await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.bad);
await page.waitForSelector('[data-testid="deck-back-error"]');
console.log('bad back error:', await page.locator('[data-testid="deck-back-error"]').innerText());
await shot('02-bad-back');
// re-upload valid back
await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.back);
await page.waitForSelector('[data-testid="deck-back-info"]');

// 3b. faces
const t0 = Date.now();
await page.locator('[data-testid="deck-face-input"]').setInputFiles(fx.faces);
await page.waitForSelector('[data-testid="deck-face-info"], [data-testid="deck-face-error"]', { timeout: 60000 });
console.log('faces result in', Date.now() - t0, 'ms:', await page.locator('[data-testid="deck-face-info"], [data-testid="deck-face-error"]').innerText());
await shot('03-before-save');
await page.locator('[data-testid="deck-save"]').click();
await page.waitForTimeout(1200);
await shot('04-saved');
console.log('toast:', await page.locator('[data-testid="toast"]').innerText());
console.log('active deck id:', await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1')));
console.log('deck options now:', await page.locator('[data-testid^="deck-option-"]').count());

// 4. close modal, open box → drawer, check images
await page.locator('[data-testid="decks-modal"] .sheet-head .icon-btn').click();
await page.waitForTimeout(300);
await page.locator('[data-testid="nav-ask"]').click();
await page.waitForSelector('.prep-modal');
await page.locator('[data-testid="prep-question"]').fill('自定义牌组测试：接下来的方向是什么？');
await page.locator('[data-testid="prep-confirm"]').click();
await page.waitForTimeout(400);
await page.locator('[data-testid="card-box"]').click();
await page.waitForTimeout(900);
await shot('05-drawer-custom-back');
const hrefs = await page.locator('.box-mini-deck img').evaluateAll((els) => els.map((e) => (e.getAttribute('src') || '').slice(0, 32)));
console.log('drawer image src prefixes:', hrefs);

// 5. deal & flip first card, check custom face image
await page.locator('[data-testid="card-box"]').click();
await page.waitForTimeout(500);
await page.locator('[data-testid="deck-stack"]').click();
await page.waitForFunction(() => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === 'flip', null, { timeout: 15000 });
await page.waitForTimeout(500);
await shot('06-dealt-custom-back');
const backImgs = await page.locator('.slot-card .tc-back-img').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('src')?.slice(0, 32)));
console.log('slot back img prefixes:', backImgs);
await page.locator('.slot-anchor[data-slot-index="0"] .slot-card .tc').click();
await page.waitForTimeout(900);
await shot('07-flipped-custom-face');
const faceImg = await page.locator('.slot-anchor[data-slot-index="0"] .tc-front img.tc-face-img').count();
console.log('custom face img in first slot:', faceImg);
const frontData = await page.locator('.slot-anchor[data-slot-index="0"] .tc-front img.tc-face-img').getAttribute('src').catch(() => null);
console.log('face src prefix:', frontData?.slice(0, 32));

// 6. reload → custom deck still active, faces still there
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('after reload cover resume btn:', await page.locator('[data-testid="cover-resume"]').count(), await page.locator('[data-testid="cover-resume"]').innerText().catch(() => ''));
await shot('08-reload-cover');
await page.locator('[data-testid="cover-resume"]').click();
await page.waitForTimeout(600);
console.log('after resume phase:', await page.locator('[data-testid="card-box"]').getAttribute('data-phase'));
const customFaceAfter = await page.locator('.slot-anchor[data-slot-index="0"] .tc-front img.tc-face-img').count();
console.log('custom face after reload:', customFaceAfter);
await shot('09-resumed');

// 7. back to decks modal: export
await page.locator('[data-testid="nav-decks"]').click();
await page.waitForSelector('[data-testid="decks-modal"]');
await page.waitForTimeout(400);
const customId = await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'));
console.log('custom deck id:', customId);
const dlPromise = page.waitForEvent('download', { timeout: 15000 });
await page.locator(`[data-testid="deck-export-${customId}"]`).click();
const dl = await dlPromise;
const zipPath = path.join(TMP, 'exported.zip');
await dl.saveAs(zipPath);
console.log('exported zip:', dl.suggestedFilename(), fs.statSync(zipPath).size, 'bytes');
await page.waitForTimeout(300);
console.log('export toast:', await page.locator('[data-testid="toast"]').innerText());

// 8. import the same zip → duplicate ID rejected
await page.locator('[data-testid="deck-import-input"]').setInputFiles(zipPath);
await page.waitForSelector('[data-testid="deck-zip-error"]', { timeout: 20000 });
console.log('dup import error:', await page.locator('[data-testid="deck-zip-error"]').innerText());
await shot('10-import-duplicate-id');

console.log('errors:', errors);
await browser.close();
fs.writeFileSync(path.join(TMP, 'info.json'), JSON.stringify({ customId, zipPath, fx }, null, 2));
