import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = path.join(ROOT, 'preview');

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(12000);
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

let pass = 0;
let fail = 0;
function check(cond, label) {
  if (cond) { pass += 1; console.log(`PASS ${label}`); }
  else { fail += 1; console.log(`FAIL ${label}`); }
}
const shot = (name) => page.screenshot({ path: path.join(OUT, `v04-${name}.png`), timeout: 30000 });
const phaseOf = () => page.locator('[data-testid="card-box"]').getAttribute('data-phase');
async function waitPhase(target, timeout = 16000) {
  await page.waitForFunction((p) => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === p, target, { timeout });
}
const readCustomSpreads = () =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      const value = localStorage.getItem(key);
      if (!value || !value.includes('custom-spread-')) continue;
      try {
        const parsed = JSON.parse(value);
        const list = Array.isArray(parsed) ? parsed : parsed?.spreads;
        if (Array.isArray(list) && list.some((item) => String(item?.id || '').startsWith('custom-spread-'))) return list;
      } catch {}
    }
    return [];
  });

await page.goto(URL, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('fateloom.settings.v1', JSON.stringify({ motion: false }));
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="cover"]');

// 美术素材已接入：封面引路人图、牌盒图
check((await page.locator('[data-testid="cover-mascot"] img').getAttribute('src')) === '/assets/art/mascot-guide.png', '封面引路人使用正式美术图');
check((await page.locator('.cover-decor').count()) === 4, '封面仍保留 4 个装饰');
await shot('01-cover');

await page.locator('[data-testid="cover-start"]').click();
await page.waitForSelector('[data-testid="table-screen"]');
check((await page.locator('[data-testid="table-mascot"] img').getAttribute('src')) === '/assets/art/mascot-guide.png', '牌桌引路人使用正式美术图');
check((await page.locator('.card-box .box-art--closed').getAttribute('src')) === '/assets/art/box-closed.png', '牌盒关闭态使用正式美术图');
check((await page.locator('.card-box .box-drawer-art').getAttribute('src')) === '/assets/art/box-drawer.png', '牌盒抽屉使用正式美术图');
check((await page.locator('.box-closed-frame').count()) === 1, '牌盒有独立浅金色描边外框（关闭盒身不会被拿掉）');
check((await page.locator('.page-deco-layer').count()) === 0, '桌面不再使用场景专属固定烛火/罗盘背景装饰（统一走桌面布置公用背景）');
await shot('02-table-empty');

// 音效文件与服务可用
const audioNames = ['click.ogg', 'confirm.ogg', 'open-drawer.ogg', 'take-deck.ogg', 'shuffle.ogg', 'deal.ogg', 'flip.ogg', 'complete.ogg', 'error.ogg', 'bgm-mystical-enigmatic.mp3'];
const audioMissing = audioNames.filter((name) => !fs.existsSync(path.join(ROOT, 'public', 'assets', 'audio', name)));
check(audioMissing.length === 0, `CC0 音效与循环背景音乐文件齐全（${audioNames.length} 个）`);
const audioStatuses = await page.evaluate(async (names) => Promise.all(names.map(async (n) => (await fetch(`/assets/audio/${n}`)).status)), audioNames);
check(audioStatuses.every((s) => s === 200), 'CC0 音效/音乐文件通过本地服务返回 200');
check((await page.locator('[data-testid="nav-music"]').getAttribute('aria-pressed')) === 'true', '循环背景音乐默认开启');
await page.locator('[data-testid="nav-music"]').click();
check((await page.locator('[data-testid="nav-music"]').getAttribute('aria-pressed')) === 'false', '点击顶栏音乐按钮可关闭背景音乐');
await page.locator('[data-testid="nav-music"]').click();
check((await page.locator('[data-testid="nav-music"]').getAttribute('aria-pressed')) === 'true', '再次点击顶栏音乐按钮可开启背景音乐');

// 打开问卜 -> 自定义牌阵入口
await page.locator('[data-testid="nav-ask"]').click();
await page.waitForSelector('[data-testid="prep-modal"]');
check((await page.locator('[data-testid="custom-spread-entry"]').count()) === 1, '问卜窗口提供「自定义牌阵」入口');
check((await page.locator('.spread-tile').count()) === 8, '未保存自定义牌阵时仍只列 8 个内置牌阵');

// 新建第一套自定义牌阵
await page.locator('[data-testid="custom-spread-entry"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]');
check((await page.locator('[data-testid="spread-editor-modal"]').count()) === 1, '点击自定义牌阵进入编辑页面');
check((await page.locator('[data-testid="spread-editor-slot-row-0"]').count()) === 1 && (await page.locator('.se-slot').count()) === 3, '新建草稿默认 3 个可拖拽牌位');
await page.locator('[data-testid="spread-editor-name"]').fill('三重心门');
await page.locator('[data-testid="spread-editor-subtitle"]').fill('看见彼此，也看见关系');
const namesA = ['你的心', '对方的心', '关系现状', '未来走向'];
const meaningsA = ['你在这段关系里的真实感受。', '对方此刻的态度与顾虑。', '两个人之间正在发生的互动。', '关系接下来可能走到的方向。'];
for (let i = 0; i < 3; i += 1) {
  await page.locator(`[data-testid="spread-editor-slot-name-${i}"]`).fill(namesA[i]);
  await page.locator(`[data-testid="spread-editor-slot-meaning-${i}"]`).fill(meaningsA[i]);
}
await page.locator('[data-testid="spread-editor-add-slot"]').click();
await page.waitForTimeout(150);
check((await page.locator('.se-slot').count()) === 4 && (await page.locator('.se-slot-row').count()) === 4, '可添加第 4 个牌位');
await page.locator('[data-testid="spread-editor-slot-name-3"]').fill(namesA[3]);
await page.locator('[data-testid="spread-editor-slot-meaning-3"]').fill(meaningsA[3]);
await page.locator('[data-testid="spread-editor-slot-labelpos-3"]').selectOption('bottom');
const slot3Before = await page.locator('[data-testid="spread-editor-slot-3"]').boundingBox();
if (slot3Before) {
  await page.mouse.move(slot3Before.x + slot3Before.width / 2, slot3Before.y + slot3Before.height / 2);
  await page.mouse.down();
  await page.mouse.move(slot3Before.x + slot3Before.width / 2 - 70, slot3Before.y + slot3Before.height / 2 + 55, { steps: 8 });
  await page.mouse.up();
}
await page.waitForTimeout(200);
const slot3After = await page.locator('[data-testid="spread-editor-slot-3"]').boundingBox();
check(Boolean(slot3Before && slot3After && Math.abs(slot3After.x - slot3Before.x) > 12 && Math.abs(slot3After.y - slot3Before.y) > 8), '可在画布上拖动自定义牌位调整位置');
await shot('03-editor-draft');
await page.locator('[data-testid="spread-editor-save"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]', { state: 'detached' });
await page.waitForSelector('[data-testid="prep-modal"]');
const saved1 = await readCustomSpreads();
check(saved1.length === 1 && saved1[0].name === '三重心门' && saved1[0].slots.length === 4, '保存自定义牌阵：名称与 4 个牌位写入本地，可保存多套');
check(saved1[0].slots.every((slot, i) => slot.name === namesA[i] && slot.meaning === meaningsA[i] && slot.id === `slot-${i}` && slot.index === i), '每张牌的编号、牌位名称与注释逐项保存');
check(saved1[0].slots[3].labelPos === 'bottom', '每张牌的编号标签上方/下方位置保存');
const idA = saved1[0].id;
check((await page.locator(`[data-testid="spread-${idA}"]`).count()) === 1 && (await page.locator(`[data-testid="spread-${idA}"]`).getAttribute('aria-pressed')) === 'true', '保存后自动选用并显示在问卜牌阵列表里');

// 新建第二套（2 张），并测试多套保存 / 使用 / 删除 / 改名
await page.locator('[data-testid="custom-spread-entry"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]');
await page.locator('[data-testid="spread-editor-new"]').click();
await page.locator('[data-testid="spread-editor-name"]').fill('二选一');
await page.locator('[data-testid="spread-editor-slot-delete-2"]').click();
await page.waitForTimeout(120);
check((await page.locator('.se-slot').count()) === 2, '编辑页可删除多余牌位（至少保留 1 个）');
await page.locator('[data-testid="spread-editor-slot-name-0"]').fill('选择 A');
await page.locator('[data-testid="spread-editor-slot-name-1"]').fill('选择 B');
await page.locator('[data-testid="spread-editor-save"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]', { state: 'detached' });
const saved2 = await readCustomSpreads();
const itemB = saved2.find((item) => item.name === '二选一');
check(saved2.length === 2 && Boolean(itemB && itemB.slots.length === 2), '自定义牌阵可以保存多套');
const idB = itemB?.id;
check((await page.locator(`[data-testid="spread-${idB}"]`).getAttribute('aria-pressed')) === 'true', '第二套保存后自动选中');

await page.locator('[data-testid="custom-spread-entry"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]');
await page.locator(`[data-testid="spread-editor-use-${idA}"]`).click();
await page.waitForSelector('[data-testid="spread-editor-modal"]', { state: 'detached' });
check((await page.locator(`[data-testid="spread-${idA}"]`).getAttribute('aria-pressed')) === 'true', '已保存的自定义牌阵可点「使用」切回');

await page.locator('[data-testid="custom-spread-entry"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]');
page.once('dialog', (dialog) => dialog.accept());
await page.locator(`[data-testid="spread-editor-delete-${idB}"]`).click();
await page.waitForTimeout(250);
check((await readCustomSpreads()).length === 1, '自定义牌阵可删除（不影响其他牌阵）');
await page.locator(`[data-testid="spread-editor-saved-${idA}"] .se-saved-main`).click();
await page.locator('[data-testid="spread-editor-name"]').fill('三重心门·改');
await page.locator('[data-testid="spread-editor-save"]').click();
await page.waitForSelector('[data-testid="spread-editor-modal"]', { state: 'detached' });
const savedAfterEdit = await readCustomSpreads();
check(savedAfterEdit.length === 1 && savedAfterEdit[0].id === idA && savedAfterEdit[0].name === '三重心门·改' && savedAfterEdit[0].slots.length === 4, '自定义牌阵可编辑改名保存且不丢牌位');
await shot('04-prep-with-custom');

// 选用自定义牌阵并开局
await page.locator('[data-testid="prep-question"]').fill('我该如何理解我们之间的关系？');
await page.locator('[data-testid="prep-confirm"]').click();
await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
check((await page.locator('.spread-stage').getAttribute('data-spread')) === idA, '正式牌桌按自定义牌阵 ID 展开');
check((await page.locator('.slot-ghost').count()) === 4, '发牌前出现 4 个自定义牌位虚影');
const ghostNames = await page.locator('.slot-ghost-name').allInnerTexts();
const ghostNums = await page.locator('.slot-ghost-num').allInnerTexts();
check(ghostNums.join(',') === '01,02,03,04', '自定义牌位虚影显示编号 01–04');
check(namesA.every((n, i) => ghostNames[i] === n), '自定义牌位虚影显示每张牌自己的牌位名称');
await shot('05-table-custom-ghosts');

// 发牌并检查自定义牌背面仍使用、牌盒抽屉、牌堆大小、洗牌等待、一键翻牌
await page.locator('[data-testid="card-box"]').click();
await waitPhase('drawer');
await page.waitForTimeout(700);
check((await page.locator('.card-box .box-closed-frame').evaluate((el) => getComputedStyle(el).opacity)) === '1', '打开抽屉后盒身仍在（不是把盖子拿掉）');
const frameBox = await page.locator('.box-closed-frame').boundingBox();
const drawerBox = await page.locator('.box-drawer-panel').boundingBox();
check(Boolean(frameBox && drawerBox && drawerBox.y + drawerBox.height > frameBox.y + frameBox.height + 40), '抽屉从盒身下方拉出');
check((await page.locator('.box-mini-deck img').count()) === 3, '牌堆随抽屉一起出现（3 张牌背叠放）');
await shot('06-box-drawer');
await page.locator('[data-testid="card-box"]').click();
await waitPhase('deckOut');
await page.waitForTimeout(700);
const deckSize = await page.locator('[data-testid="deck-stack"]').boundingBox();
const ghostSize = await page.locator('.slot-ghost').first().boundingBox();
check(Boolean(deckSize && ghostSize && deckSize.width > 100 && Math.abs(deckSize.width - ghostSize.width) <= ghostSize.width * 0.25), `取出的牌堆放大到与要发的牌差不多大 (${deckSize?.width?.toFixed(0)} / ${ghostSize?.width?.toFixed(0)}px)`);
const shuffleStart = Date.now();
await page.locator('[data-testid="deck-stack"]').click();
await waitPhase('dealing', 12000);
const shuffleWait = Date.now() - shuffleStart;
check(shuffleWait >= 3800, `洗牌音效放完后还停顿约 1 秒才发牌 (${shuffleWait}ms)`);
await waitPhase('flip', 20000);
check((await page.locator('.slot-card').count()) === 4, '自定义 4 张牌阵完成洗牌与逐张发牌');
check((await page.locator('.slot-label-name').allInnerTexts()).every((n, i) => n === namesA[i]), '发牌后的牌位标签仍显示自定义牌位名称');
const tcWillChange = await page.locator('.slot-card .tc-inner').first().evaluate((el) => getComputedStyle(el).willChange);
const freshWillChange = await page.locator('.slot-card.is-fresh').first().evaluate((el) => getComputedStyle(el).willChange);
check(tcWillChange === 'auto' && freshWillChange === 'auto', '移除常驻动画合成层（改善牌背/牌面缩小后发糊）');
const bgBefore = await page.locator('.table-scene').getAttribute('class');
await shot('07-custom-dealt');
check((await page.locator('[data-testid="flip-all-btn"]').count()) === 1, '发完牌后左上角出现「一键翻牌」按钮');
await page.locator('.slot-card .tc').first().click();
await page.waitForTimeout(750);
check((await page.locator('[data-testid="tray"]').innerText()).includes('你的心'), '翻开自定义牌位后牌义条显示自定义牌位名称');
await page.locator('[data-testid="flip-all-btn"]').click();
await waitPhase('complete', 5000);
await page.waitForTimeout(750);
check((await page.locator('.slot-card .tc[data-face="up"]').count()) === 4 && (await page.locator('[data-testid="flip-all-btn"]').count()) === 0, '点「一键翻牌」后 4 张牌一次全部翻开并完成牌阵');
await page.locator('[data-testid="nav-ai"]').click();
await page.waitForSelector('.tray--open');
const bgAfter = await page.locator('.table-scene').getAttribute('class');
check(bgBefore === bgAfter, 'AI 解牌打开后桌面背景与翻牌界面使用同一套背景层');
check((await page.locator('.page-deco-layer').count()) === 0, 'AI 解牌与翻牌界面都不再叠加场景专属背景装饰');
await shot('08-ai-open');

// 刷新恢复自定义牌阵
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="cover-resume"]');
check((await page.locator('[data-testid="cover-resume"]').innerText()).includes('三重心门·改'), '刷新后封面续玩标签显示自定义牌阵名称');
await page.locator('[data-testid="cover-resume"]').click();
await page.waitForSelector('[data-testid="table-screen"]');
await page.waitForTimeout(350);
check((await page.locator('.spread-stage').getAttribute('data-spread')) === idA && (await page.locator('.slot-card').count()) === 4, '刷新续玩后自定义牌阵与 4 张牌完整恢复');
check((await page.locator('.slot-label-name').allInnerTexts()).every((n, i) => n === namesA[i]), '刷新续玩后自定义牌位名称仍正确');
await shot('09-resumed-custom');

console.log(`\nspread-editor-smoke: ${pass} 通过 / ${fail} 失败`);
console.log('errors:', errors);
if (errors.length > 0) fail += errors.length;
await browser.close();
process.exitCode = fail > 0 ? 1 : 0;
