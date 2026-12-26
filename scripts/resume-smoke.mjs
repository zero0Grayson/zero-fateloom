import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = path.join(ROOT, 'preview');
const report = { checks: [], errors: [] };
const check = (ok, label) => {
  report.checks.push(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) throw new Error(`CHECK FAILED: ${label}`);
};
const readActive = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.active.v1') || 'null'));

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.setDefaultTimeout(20000);
page.on('pageerror', (e) => report.errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') report.errors.push(`console: ${m.text()}`);
});
page.on('dialog', async (d) => d.accept());

async function resetApp() {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('fateloom.settings.v1', JSON.stringify({ motion: false }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-testid="cover-start"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
}

async function prepare(question, spreadId) {
  await page.locator('[data-testid="nav-ask"]').click();
  await page.waitForSelector('.prep-modal');
  await page.locator('[data-testid="prep-question"]').fill(question);
  if (spreadId) await page.locator(`[data-testid="spread-${spreadId}"]`).click();
  await page.locator('[data-testid="prep-confirm"]').click();
  await page.waitForSelector('.prep-modal', { state: 'detached' });
  await page.waitForTimeout(150);
}

async function toDeckOut() {
  await page.locator('[data-testid="card-box"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === 'drawer');
  await page.locator('[data-testid="card-box"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === 'deckOut');
}

const boxPhase = () => page.locator('[data-testid="card-box"]').getAttribute('data-phase');
const sameOrder = (a, b) =>
  JSON.stringify(a?.deckOrder) === JSON.stringify(b?.deckOrder) && JSON.stringify(a?.orientations) === JSON.stringify(b?.orientations);

try {
  /* ---------- 1. 发牌中途刷新（凯尔特十字 10 张） ---------- */
  await resetApp();
  await prepare('发牌中途刷新测试：这次牌序会不会被重新打乱？', 'celtic');
  await toDeckOut();
  await page.locator('[data-testid="deck-stack"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === 'dealing');
  await page.waitForTimeout(950);
  const midDeal = await readActive(page);
  check(midDeal && midDeal.phase === 'dealing', `发牌中状态已真实保存（当前 phase=${midDeal?.phase}）`);
  check(midDeal.deckOrder.length === 78 && midDeal.orientations.length === 78, '洗牌后已固定 78 张真实牌序与正逆位');
  check(midDeal.drawn.length >= 1 && midDeal.drawn.length < 10, `刷新前只发出 ${midDeal.drawn.length} / 10 张（确实是中途）`);
  const midCount = midDeal.drawn.length;

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="cover-resume"]');
  const coverLabel = (await page.locator('[data-testid="cover-resume"]').innerText()).replace(/\s+/g, ' ');
  check(coverLabel.includes('已翻开 0/10') && coverLabel.includes('凯尔特十字'), `刷新回到封面，续玩入口显示 0/10：${coverLabel.replace(/\n/g, ' ')}`);
  if (midCount < 10) {
    // 中途未发完的牌不能直接出现在封面预览/历史里；续玩后自动补齐到翻牌阶段
  }
  await page.locator('[data-testid="cover-resume"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.waitForTimeout(300);
  check((await boxPhase()) === 'flip', '刷新恢复：直接补齐为稳定「逐张翻牌」阶段，不需要重新洗牌/发牌');
  const recovered = await readActive(page);
  check(sameOrder(midDeal, recovered), '刷新恢复：牌序与正逆位完全没变（没有重新随机）');
  check(recovered.drawn.length === 10, '刷新恢复：10 张牌已全部补发到牌位');
  check(
    recovered.drawn.every((c, i) => c.cardId === recovered.deckOrder[i] && c.reversed === recovered.orientations[i] && c.slotIndex === i && c.flipped === false),
    '刷新恢复：每张牌位上的牌与固定牌序一一对应，全部还是未翻开的牌背',
  );
  check((await page.locator('.slot-card .tc').count()) === 10, '刷新恢复：牌桌 DOM 上真实呈现 10 张牌');
  await page.screenshot({ path: path.join(OUT, 'resume-01-recovered-celtic.png'), timeout: 30000 });

  // 翻开两张后再刷新：已翻开的保持翻开。
  // 凯尔特十字的 0 号「现状」被 1 号「交叉力量」横压住中心（真实牌阵排法），所以点它露出的下沿。
  const slot0 = page.locator('.slot-anchor[data-slot-index="0"] .slot-card .tc');
  const b0 = await slot0.boundingBox();
  if (!b0) throw new Error('找不到 0 号牌位');
  await page.mouse.click(b0.x + b0.width / 2, b0.y + b0.height - 22);
  await page.waitForTimeout(450);
  await page.locator('.slot-anchor[data-slot-index="2"] .slot-card .tc').click();
  await page.waitForTimeout(550);
  const flippedState = await readActive(page);
  check(flippedState.drawn.filter((c) => c.flipped).length === 2, '翻开 2 张后状态已保存');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="cover-resume"]');
  const coverLabel2 = (await page.locator('[data-testid="cover-resume"]').innerText()).replace(/\s+/g, ' ');
  check(coverLabel2.includes('已翻开 2/10'), `再次刷新封面续玩显示 已翻开 2/10：${coverLabel2}`);
  await page.locator('[data-testid="cover-resume"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.waitForTimeout(300);
  check((await boxPhase()) === 'flip', '翻开两张再刷新后仍是可继续翻牌阶段');
  const recovered2 = await readActive(page);
  check(sameOrder(flippedState, recovered2), '再次刷新：牌序仍完全一致');
  check(recovered2.drawn.filter((c) => c.flipped).map((c) => c.slotIndex).join(',') === '0,2', '再次刷新：已翻开的是同样的两张牌（0、2 号位）');
  const flipped0 = (await slot0.getAttribute('data-face')) || '';
  const flipped2 = (await page.locator('.slot-anchor[data-slot-index="2"] .slot-card .tc').getAttribute('data-face')) || '';
  check(flipped0 === 'up' && flipped2 === 'up', '再次刷新：已翻开的牌在牌桌上仍是正面朝上');

  /* ---------- 2. 洗牌中途刷新（三张牌阵） ---------- */
  await resetApp();
  await prepare('洗牌中途刷新测试：牌序还会变吗？', null);
  await toDeckOut();
  await page.locator('[data-testid="deck-stack"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === 'shuffling');
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('fateloom.active.v1') || 'null')?.phase === 'shuffling'), null, { timeout: 5000 });
  const midShuffle = await readActive(page);
  check(midShuffle.phase === 'shuffling' && midShuffle.deckOrder.length === 78 && midShuffle.drawn.length === 0, '洗牌一开始就已固定牌序并保存为 shuffling');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="cover-resume"]');
  const coverShuffle = (await page.locator('[data-testid="cover-resume"]').innerText()).replace(/\s+/g, ' ');
  check(coverShuffle.includes('已翻开 0/3'), `洗牌中途刷新：封面续玩入口显示 0/3：${coverShuffle}`);
  await page.locator('[data-testid="cover-resume"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.waitForTimeout(300);
  check((await boxPhase()) === 'flip', '洗牌中途刷新：恢复为稳定翻牌阶段，自动补发 3 张');
  const recoveredShuffle = await readActive(page);
  check(sameOrder(midShuffle, recoveredShuffle), '洗牌中途刷新：固定牌序完全没变（不重新洗牌）');
  check(recoveredShuffle.drawn.length === 3, '洗牌中途刷新：3 张牌全部补发到牌位');

  report.errors = report.errors;
  check(report.errors.length === 0, '全程无 console/page 错误');
  report.ok = true;
} catch (error) {
  report.ok = false;
  report.failure = error instanceof Error ? error.message : String(error);
  report.errors = report.errors;
  try {
    await page.screenshot({ path: path.join(OUT, 'resume-FAIL.png'), timeout: 15000 });
  } catch {
    // ignore
  }
} finally {
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'resume-report.json'), JSON.stringify(report, null, 2));
}
if (!report.ok) {
  console.error('RESUME SMOKE FAILED:', report.failure);
  console.error(report.checks.slice(-3).join('\n'));
  process.exitCode = 1;
} else {
  console.log('RESUME SMOKE OK:', report.checks.length, 'checks');
}
