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

const shot = (name) => page.screenshot({ path: path.join(OUT, `le-${name}.png`), timeout: 30000 });

let pass = 0;
let fail = 0;
function check(cond, label) {
  if (cond) {
    pass += 1;
    console.log(`PASS ${label}`);
  } else {
    fail += 1;
    console.log(`FAIL ${label}`);
  }
}

/** 读取布局编辑器自动保存到 localStorage 的当前方案（table 场景）。 */
const readTableEls = () =>
  page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('fateloom.pagelayouts.v1') || 'null');
    const activeId = localStorage.getItem('fateloom.pagelayout.active.v1');
    const scheme = store?.schemes?.find((s) => s.id === activeId) ?? store?.schemes?.[0];
    return scheme?.scenes?.table?.elements ?? [];
  });

/** 读取当前生效的完整布局方案（含 spreadLayouts）。 */
const readActiveScheme = () =>
  page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('fateloom.pagelayouts.v1') || 'null');
    const activeId = localStorage.getItem('fateloom.pagelayout.active.v1');
    return store?.schemes?.find((s) => s.id === activeId) ?? store?.schemes?.[0] ?? null;
  });

/** 量一组 DOM 元素在画面里的真实位置（含旋转后的外接矩形）。 */
const domRects = (selector) =>
  page.evaluate((sel) => {
    return [...document.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-le-el') || '',
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        w: r.width,
        h: r.height,
      };
    });
  }, selector);

function matchRects(actual, expected, tolerance = 1.6) {
  if (actual.length !== expected.length) return { ok: false, maxDiff: Infinity, detail: `数量不同 ${actual.length}/${expected.length}` };
  let maxDiff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    const a = actual[i];
    const e = expected[i];
    const d = Math.max(Math.abs(a.cx - e.cx), Math.abs(a.cy - e.cy), Math.abs(a.w - e.w), Math.abs(a.h - e.h));
    maxDiff = Math.max(maxDiff, d);
    if (d > tolerance) return { ok: false, maxDiff: d, detail: `第 ${i + 1} 张偏差 ${d.toFixed(2)}px` };
  }
  return { ok: true, maxDiff, detail: `最大偏差 ${maxDiff.toFixed(2)}px` };
}

await page.goto(`${URL}/?dev=layout`, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="le-app"]');
await page.evaluate(() => {
  localStorage.removeItem('fateloom.pagelayouts.v1');
  localStorage.removeItem('fateloom.pagelayout.active.v1');
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="le-app"]');
await page.waitForTimeout(600);
await shot('01-table');
console.log('scene:', await page.locator('[data-testid="le-frame"]').getAttribute('data-scene'));
console.log('layers:', await page.locator('[data-testid="le-layers"] .le-layer').count());
console.log('notice:', await page.locator('[data-testid="le-notice"]').count());

// cover + ai scenes
await page.locator('[data-testid="le-scene-cover"]').click();
await page.waitForTimeout(300);
await shot('02-cover');
await page.locator('[data-testid="le-scene-ai"]').click();
await page.waitForTimeout(300);
await shot('03-ai');
await page.locator('[data-testid="le-scene-table"]').click();
await page.waitForTimeout(300);

// select title and drag
const title = page.locator('.le-el--text').first();
const tb = await title.boundingBox();
await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
await page.mouse.down();
await page.mouse.move(tb.x + tb.width / 2 + 80, tb.y + tb.height / 2 + 50, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(200);
await shot('04-dragged-text');
console.log('after drag inspector:', await page.locator('[data-testid="le-inspector"]').innerText().then((t) => t.slice(0, 80).replace(/\n/g, ' | ')));

// undo
await page.keyboard.press('Control+z');
await page.waitForTimeout(200);
console.log('undo disabled?', await page.locator('[data-testid="le-undo"]').isDisabled());

// spread group select → explode
await page.locator('[data-testid="le-layer-tb-spread"]').click();
await page.waitForTimeout(200);
await shot('05-spread-selected');
await page.locator('[data-testid="le-explode"]').click();
await page.waitForTimeout(350);
await shot('06-exploded');
console.log('spread el count after explode:', await page.locator('.le-el--spread').count(), 'cards:', await page.locator('.le-el--card').count());
check((await page.locator('.le-el--spread').count()) === 0 && (await page.locator('.le-el--card').count()) === 3, '整组牌阵拆开后变成 3 张独立单卡');

const cardIds = await page.locator('.le-el--card').evaluateAll((els) => els.map((e) => e.getAttribute('data-le-el')));
const before = await domRects('.le-el--card');
console.log('exploded card ids:', cardIds.join(', '));

// 1) 移动第 1 张
await page.locator(`[data-testid="le-layer-${cardIds[0]}"]`).click();
await page.waitForTimeout(150);
const b0 = await page.locator(`[data-le-el="${cardIds[0]}"]`).boundingBox();
await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
await page.mouse.down();
await page.mouse.move(b0.x + b0.width / 2 + 58, b0.y + b0.height / 2 + 34, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(300);

// 2) 缩放第 2 张（拖右下角手柄）
await page.locator(`[data-testid="le-layer-${cardIds[1]}"]`).click();
await page.waitForTimeout(200);
const handle = await page.locator('[data-testid="le-handle-se"]').boundingBox();
if (handle) {
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 34, handle.y + handle.height / 2 + 22, { steps: 8 });
  await page.mouse.up();
} else {
  console.log('WARN: 未找到缩放手柄');
}
await page.waitForTimeout(300);

// 3) 旋转第 3 张（拖顶部旋转钮）
await page.locator(`[data-testid="le-layer-${cardIds[2]}"]`).click();
await page.waitForTimeout(200);
const c2 = await page.locator(`[data-le-el="${cardIds[2]}"]`).boundingBox();
const knob = await page.locator('[data-testid="le-rotate"]').boundingBox();
if (knob && c2) {
  const cx = c2.x + c2.width / 2;
  const cy = c2.y + c2.height / 2;
  await page.mouse.move(knob.x + knob.width / 2, knob.y + knob.height / 2);
  await page.mouse.down();
  await page.mouse.move(cx + c2.height / 2 + 46, cy + 6, { steps: 12 });
  await page.mouse.up();
} else {
  console.log('WARN: 未找到旋转手柄');
}
await page.waitForTimeout(400);
await shot('07-adjusted-cards');

const adjustedEls = await readTableEls();
const adjustedCards = adjustedEls
  .filter((e) => e.kind === 'card' && e.groupId === 'tb-spread')
  .sort((a, b) => a.slotIndex - b.slotIndex);
const adjustedRects = await domRects('.le-el--card');
console.log('adjusted cards:', adjustedCards.map((c) => `${c.slotIndex}: x=${c.x.toFixed(2)} y=${c.y.toFixed(2)} w=${c.w.toFixed(2)} h=${c.h.toFixed(2)} rot=${(c.rot || 0).toFixed(1)}`).join(' | '));
check(adjustedCards.length === 3, '调整后仍跟踪 3 张单卡的真实坐标');
check(Math.abs(adjustedRects[0].cx - before[0].cx) > 20 || Math.abs(adjustedRects[0].cy - before[0].cy) > 20, '第 1 张单卡已被移动');
check(Math.abs(adjustedRects[1].w - before[1].w) > 8 || Math.abs(adjustedRects[1].h - before[1].h) > 8, '第 2 张单卡尺寸已改变');
check(Math.abs(adjustedCards[2].rot || 0) > 8, `第 3 张单卡已旋转 (${(adjustedCards[2].rot || 0).toFixed(1)}°)`);

// multi select two cards via layer list shift-click
await page.locator(`[data-testid="le-layer-${cardIds[0]}"]`).click();
await page.locator(`[data-testid="le-layer-${cardIds[1]}"]`).click({ modifiers: ['Shift'] });
await page.waitForTimeout(200);
await shot('08-multi-select');
console.log('inspector text:', await page.locator('[data-testid="le-inspector"]').innerText().then((t) => t.slice(0, 120).replace(/\n/g, ' | ')));

// merge → 必须保留调整后的布局
await page.locator('[data-testid="le-merge"]').first().click();
await page.waitForTimeout(450);
await shot('09-merged-custom-layout');
const spreadCountAfterMerge = await page.locator('.le-el--spread').count();
const cardCountAfterMerge = await page.locator('.le-el--card').count();
console.log('after merge spread count:', spreadCountAfterMerge, 'cards:', cardCountAfterMerge);
check(spreadCountAfterMerge === 1 && cardCountAfterMerge === 0, '多选单卡后「合并为整组牌阵」生成 1 组牌阵');

const mergedScheme = await readActiveScheme();
const mergedSpread = mergedScheme.scenes.table.elements.find((e) => e.kind === 'spread');
check(Boolean(mergedSpread && mergedSpread.id === 'tb-spread'), '合并后牌阵沿用原牌阵 id');
const tableThreeLayout = mergedScheme.spreadLayouts?.['tb-spread']?.three;
check(Array.isArray(tableThreeLayout) && tableThreeLayout.length === 3, '合并后的牌阵把 3 个自定义单卡位置保存到 spreadLayouts["tb-spread"].three');
check(Boolean(mergedSpread && mergedSpread.slotLayout === undefined), '不再把微调挂在单个牌阵元素上（避免切换牌阵时串用）');
if (Array.isArray(tableThreeLayout)) {
  const sortedSlots = [...tableThreeLayout].sort((a, b) => a.slotIndex - b.slotIndex);
  let maxFieldDiff = 0;
  for (let i = 0; i < 3; i += 1) {
    const c = adjustedCards[i];
    const s = sortedSlots[i];
    maxFieldDiff = Math.max(
      maxFieldDiff,
      Math.abs(mergedSpread.x + s.dx * mergedSpread.w - c.x),
      Math.abs(mergedSpread.y + s.dy * mergedSpread.h - c.y),
      Math.abs(s.sw * mergedSpread.w - c.w),
      Math.abs(s.sh * mergedSpread.h - c.h),
      Math.abs(s.rot - (c.rot || 0)),
    );
  }
  check(maxFieldDiff < 0.05, `合并后的牌阵坐标能反推出调整前的 3 张单卡 (最大差 ${maxFieldDiff.toFixed(4)}%)`);
}

const mergedRects = await domRects('[data-le-el="tb-spread"] .le-spread-slot');
const mergedMatch = matchRects(mergedRects, adjustedRects);
check(mergedMatch.ok, `合并为整组牌阵后画面仍是调整后的位置/尺寸/旋转 (${mergedMatch.detail})`);

// reload → 刷新后自定义布局仍在
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="le-app"]');
await page.waitForSelector('[data-le-el="tb-spread"] .le-spread-slot');
await page.waitForTimeout(700);
const reloadedScheme = await readActiveScheme();
check(Array.isArray(reloadedScheme?.spreadLayouts?.['tb-spread']?.three) && reloadedScheme.spreadLayouts['tb-spread'].three.length === 3, '刷新后 spreadLayouts["tb-spread"].three 仍保存 3 张自定义微调');
const reloadedRects = await domRects('[data-le-el="tb-spread"] .le-spread-slot');
const reloadedMatch = matchRects(reloadedRects, adjustedRects);
check(reloadedMatch.ok, `刷新页面后合并牌阵仍保留自定义布局 (${reloadedMatch.detail})`);
await shot('10-merged-after-reload');

// 切换牌阵模板：切到凯尔特十字应显示 10 张默认布局，不沿用时间之流的 3 张微调
await page.locator('[data-testid="le-layer-tb-spread"]').click();
await page.waitForTimeout(220);
check((await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'true', '时间之流在「主牌桌」显示已保存自定义微调');
const threeLayoutSnapshot = JSON.stringify(reloadedScheme.spreadLayouts['tb-spread'].three);
await page.locator('[data-testid="le-prop-spread"]').selectOption('celtic');
await page.waitForTimeout(350);
check((await page.locator('.le-el--spread .le-spread-slot').count()) === 10, '把牌阵模板切到凯尔特十字后显示 10 张牌位（没有卡在旧的 3 张微调）');
check((await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'false', '凯尔特十字未微调时状态为默认模板');
const afterCelticSwitch = await readActiveScheme();
check(JSON.stringify(afterCelticSwitch.spreadLayouts?.['tb-spread']?.three) === threeLayoutSnapshot, '切到凯尔特十字不会改动时间之流已保存的微调');
await shot('spread-celtic-default');

// 单独微调凯尔特十字：拆开 → 移动第 1 张 → 合并；两份牌阵微调互不影响
await page.locator('[data-testid="le-explode"]').click();
await page.waitForTimeout(450);
check((await page.locator('.le-el--card').count()) === 10, '凯尔特十字可拆成 10 张单卡');
await page.locator('[data-testid="le-layer-tb-spread-c0"]').click();
await page.waitForTimeout(150);
const celticFirst = await page.locator('[data-le-el="tb-spread-c0"]').boundingBox();
if (celticFirst) {
  await page.mouse.move(celticFirst.x + celticFirst.width / 2, celticFirst.y + celticFirst.height / 2);
  await page.mouse.down();
  await page.mouse.move(celticFirst.x + celticFirst.width / 2 + 46, celticFirst.y + celticFirst.height / 2 + 26, { steps: 8 });
  await page.mouse.up();
}
await page.waitForTimeout(280);
await page.locator('[data-testid="le-merge"]').first().click();
await page.waitForTimeout(500);
const afterCelticEdit = await readActiveScheme();
const celticLayout = afterCelticEdit.spreadLayouts?.['tb-spread']?.celtic;
check(Array.isArray(celticLayout) && celticLayout.length === 10, '凯尔特十字合并后单独保存 10 张自定义微调 (spreadLayouts["tb-spread"].celtic)');
check(Array.isArray(afterCelticEdit.spreadLayouts?.['tb-spread']?.three) && afterCelticEdit.spreadLayouts['tb-spread'].three.length === 3, '微调凯尔特十字后时间之流的微调仍保留');
const tableThreeBeforeReset = JSON.stringify(afterCelticEdit.spreadLayouts?.['tb-spread']?.three);
await shot('spread-celtic-custom');

// 切回时间之流：画面恢复之前的 3 张自定义布局
await page.locator('[data-testid="le-prop-spread"]').selectOption('three');
await page.waitForTimeout(350);
check((await page.locator('.le-el--spread .le-spread-slot').count()) === 3, '切回时间之流显示 3 张牌位');
const backThreeRects = await domRects('[data-le-el="tb-spread"] .le-spread-slot');
const backThreeMatch = matchRects(backThreeRects, adjustedRects);
check(backThreeMatch.ok, `切回时间之流后仍是之前保存的自定义微调 (${backThreeMatch.detail})`);
check((await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'true', '切回时间之流状态显示已保存自定义微调');
await shot('spread-back-three');

// 切回凯尔特十字，确认它自己的微调也还在；没调过的月相周期显示默认 6 张
await page.locator('[data-testid="le-prop-spread"]').selectOption('celtic');
await page.waitForTimeout(320);
check(
  (await page.locator('.le-el--spread .le-spread-slot').count()) === 10 &&
    (await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'true',
  '切回凯尔特十字显示它自己的 10 张自定义微调',
);
await page.locator('[data-testid="le-prop-spread"]').selectOption('moon');
await page.waitForTimeout(320);
check(
  (await page.locator('.le-el--spread .le-spread-slot').count()) === 6 &&
    (await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'false',
  '没调过的月相周期仍显示 6 张默认模板',
);

// 恢复当前牌阵默认：只清当前牌阵，不影响时间之流
await page.locator('[data-testid="le-prop-spread"]').selectOption('celtic');
await page.waitForTimeout(250);
await page.locator('[data-testid="le-spread-reset"]').click();
await page.waitForTimeout(320);
const afterReset = await readActiveScheme();
check(afterReset.spreadLayouts?.['tb-spread']?.celtic === undefined, '「恢复当前牌阵默认布局」只清除当前凯尔特十字的微调');
check(JSON.stringify(afterReset.spreadLayouts?.['tb-spread']?.three) === tableThreeBeforeReset, '恢复凯尔特十字默认不会影响时间之流微调');
await page.locator('[data-testid="le-prop-spread"]').selectOption('three');
await page.waitForTimeout(300);

// 再次拆开时间之流 → 单卡仍在调整后的位置
await page.locator('[data-testid="le-explode"]').click();
await page.waitForTimeout(450);
const reExplodedRects = await domRects('.le-el--card');
const reExplodedMatch = matchRects(reExplodedRects, adjustedRects);
check((await page.locator('.le-el--card').count()) === 3, '合并后的牌阵可以再次拆成 3 张单卡');
check(reExplodedMatch.ok, `再次拆开后单卡仍在调整后的位置/尺寸/旋转 (${reExplodedMatch.detail})`);
await shot('11-reexploded-keeps-layout');
// 合并回整组，继续检查按场景分开保存
await page.locator('[data-testid="le-merge"]').first().click();
await page.waitForTimeout(450);
const tableBeforeAi = await readActiveScheme();
const tableThreeBeforeAi = JSON.stringify(tableBeforeAi.spreadLayouts?.['tb-spread']?.three);

// 主牌桌与 AI 场景各存各的微调
await page.locator('[data-testid="le-scene-ai"]').click();
await page.waitForTimeout(320);
await page.locator('[data-testid="le-layer-ai-spread"]').click();
await page.waitForTimeout(250);
check(
  (await page.locator('.le-el--spread .le-spread-slot').count()) === 3 &&
    (await page.locator('[data-testid="le-spread-layout-status"]').getAttribute('data-custom')) === 'false',
  'AI 场景的时间之流不受主牌桌微调影响，仍为默认布局',
);
const beforeAiEdit = await readActiveScheme();
check(JSON.stringify(beforeAiEdit.spreadLayouts?.['tb-spread']?.three) === tableThreeBeforeAi, '切到 AI 场景不会改动主牌桌时间之流微调');
await page.locator('[data-testid="le-explode"]').click();
await page.waitForTimeout(450);
await page.locator('[data-testid="le-layer-ai-spread-c0"]').click();
await page.waitForTimeout(150);
const aiFirst = await page.locator('[data-le-el="ai-spread-c0"]').boundingBox();
if (aiFirst) {
  await page.mouse.move(aiFirst.x + aiFirst.width / 2, aiFirst.y + aiFirst.height / 2);
  await page.mouse.down();
  await page.mouse.move(aiFirst.x + aiFirst.width / 2 + 44, aiFirst.y + aiFirst.height / 2 + 24, { steps: 8 });
  await page.mouse.up();
}
await page.waitForTimeout(280);
await page.locator('[data-testid="le-merge"]').first().click();
await page.waitForTimeout(500);
const afterAiEdit = await readActiveScheme();
const aiLayout = afterAiEdit.spreadLayouts?.['ai-spread']?.three;
check(Array.isArray(aiLayout) && aiLayout.length === 3, 'AI 场景的时间之流微调单独保存到 spreadLayouts["ai-spread"].three');
check(JSON.stringify(afterAiEdit.spreadLayouts?.['tb-spread']?.three) === tableThreeBeforeAi, '微调 AI 场景不会覆盖主牌桌时间之流的微调');
check(
  Boolean(aiLayout?.[0]) &&
    (aiLayout[0].dx !== afterAiEdit.spreadLayouts?.['tb-spread']?.three?.[0]?.dx ||
      aiLayout[0].dy !== afterAiEdit.spreadLayouts?.['tb-spread']?.three?.[0]?.dy),
  '主牌桌与 AI 场景的时间之流微调坐标各自独立',
);
await shot('spread-ai-separate');
await page.locator('[data-testid="le-scene-table"]').click();
await page.waitForTimeout(320);
await page.locator('[data-testid="le-layer-tb-spread"]').click();
await page.waitForTimeout(250);
const tableAfterAi = await domRects('[data-le-el="tb-spread"] .le-spread-slot');
const tableAfterAiMatch = matchRects(tableAfterAi, adjustedRects);
check(tableAfterAiMatch.ok, `从 AI 场景切回主牌桌，时间之流微调仍保留 (${tableAfterAiMatch.detail})`);

// 旧版 JSON 兼容：把时间之流微调放回牌阵元素的 slotLayout 旧字段，刷新后自动迁移
await page.evaluate(() => {
  const store = JSON.parse(localStorage.getItem('fateloom.pagelayouts.v1') || 'null');
  if (!store?.schemes?.length) return;
  const scheme = store.schemes.find((s) => s.id === localStorage.getItem('fateloom.pagelayout.active.v1')) ?? store.schemes[0];
  const legacy = JSON.parse(JSON.stringify(scheme));
  const threeLayout = legacy.spreadLayouts?.['tb-spread']?.three;
  delete legacy.spreadLayouts;
  const tbSpread = legacy.scenes.table.elements.find((e) => e.id === 'tb-spread');
  if (tbSpread && threeLayout) tbSpread.slotLayout = threeLayout;
  localStorage.setItem('fateloom.pagelayouts.v1', JSON.stringify({ version: 1, schemes: [legacy] }));
  localStorage.setItem('fateloom.pagelayout.active.v1', legacy.id);
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="le-app"]');
await page.waitForSelector('[data-le-el="tb-spread"] .le-spread-slot');
await page.waitForTimeout(600);
const migratedScheme = await readActiveScheme();
check(Array.isArray(migratedScheme?.spreadLayouts?.['tb-spread']?.three) && migratedScheme.spreadLayouts['tb-spread'].three.length === 3, '旧版 slotLayout 方案刷新后自动迁移到 spreadLayouts["tb-spread"].three');
const migratedSpreadEl = migratedScheme?.scenes?.table?.elements?.find((e) => e.id === 'tb-spread');
check(Boolean(migratedSpreadEl && migratedSpreadEl.slotLayout === undefined), '迁移后不再保留旧版元素级 slotLayout 字段');
const migratedRects = await domRects('[data-le-el="tb-spread"] .le-spread-slot');
const migratedMatch = matchRects(migratedRects, adjustedRects);
check(migratedMatch.ok, `旧版方案迁移后仍按自定义微调显示 (${migratedMatch.detail})`);

// safe area report
await page.locator('[data-testid="le-safe-btn"]').click();
await page.waitForTimeout(250);
await shot('12-safe-report');

console.log(`\nlayout-smoke: ${pass} 通过 / ${fail} 失败`);
console.log('errors:', errors);
if (errors.length > 0) fail += errors.length;
await browser.close();
process.exitCode = fail > 0 ? 1 : 0;
