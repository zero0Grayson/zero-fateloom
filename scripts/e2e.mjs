import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { makeBackPng } from './lib-fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = path.join(ROOT, 'preview');
const TMP = path.join(os.tmpdir(), 'fateloom-e2e');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
const UPLOAD_IMAGE = path.join(TMP, 'e2e-upload.png');
fs.writeFileSync(UPLOAD_IMAGE, makeBackPng(700, 1200, [40, 30, 92]));

const SPREADS = [
  ['single', 1, '单张指引'],
  ['three', 3, '时间之流'],
  ['heart', 4, '心之回响'],
  ['career', 5, '事业阶梯'],
  ['choice', 5, '二择之衡'],
  ['moon', 6, '月相周期'],
  ['celtic', 10, '凯尔特十字'],
  ['year', 12, '年度十二宫'],
];

const VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [1024, 768],
  [915, 412],
  [844, 390],
];

let passed = 0;
let failed = 0;
const failures = [];
const browser = await chromium.launch({ executablePath: EDGE, headless: true });

function check(condition, message) {
  if (condition) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(message);
    console.log(`  X ${message}`);
  }
}
function section(title) {
  console.log(`\n== ${title}`);
}
const shot = (page, file) => page.screenshot({ path: path.join(OUT, file), timeout: 30000 });

async function openPage(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  page._errors = [];
  page._dialogs = [];
  page.on('pageerror', (error) => page._errors.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') page._errors.push(`console: ${msg.text()}`);
  });
  page.on('dialog', async (dialog) => {
    page._dialogs.push(dialog.message());
    await dialog.accept();
  });
  return { context, page };
}

async function resetStorage(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    // 无显卡的无头浏览器在动效全开时渲染很慢；动效开关另有专项验证。
    localStorage.setItem('fateloom.settings.v1', JSON.stringify({ motion: false, music: false }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="cover"]');
}

const phaseOf = (page) => page.locator('[data-testid="card-box"]').getAttribute('data-phase');
const waitPhase = (page, phase, timeout = 8000) =>
  page.waitForFunction(
    (target) => document.querySelector('[data-testid="card-box"]')?.getAttribute('data-phase') === target,
    phase,
    { timeout },
  );
const readActive = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.active.v1') || 'null'));
const readHistory = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.history.v1') || '[]'));
const waitCount = (page, selector, expected, timeout = 8000) =>
  page.waitForFunction(
    ({ selector: sel, expected: n }) => document.querySelectorAll(sel).length === n,
    { selector, expected },
    { timeout },
  );
const textOf = async (page, testid) => (await page.locator(`[data-testid="${testid}"]`).innerText()).replace(/\s+/g, ' ').trim();

async function startTable(page) {
  await page.locator('[data-testid="cover-start"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.waitForTimeout(180);
}

async function openPrep(page) {
  await page.locator('[data-testid="nav-ask"]').click();
  await page.waitForSelector('[data-testid="prep-modal"]');
  await page.waitForTimeout(520);
}

async function fillPrepAndConfirm(page, { question, theme, spreadId }) {
  await page.locator('[data-testid="prep-question"]').fill(question);
  if (theme) await page.locator('.theme-chips .chip', { hasText: theme }).click();
  if (spreadId && spreadId !== 'three') await page.locator(`[data-testid="spread-${spreadId}"]`).click();
  await page.locator('[data-testid="prep-confirm"]').click();
  await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
  await page.waitForTimeout(140);
}

async function abandonReading(page) {
  await page.locator('[data-testid="nav-ask"]').click();
  await page.waitForSelector('[data-testid="prep-modal"]');
  await page.locator('[data-testid="abandon-btn"]').click();
  await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
  await page.waitForTimeout(120);
}

async function toDeckOut(page) {
  await page.locator('[data-testid="card-box"]').click();
  await waitPhase(page, 'drawer');
  await page.locator('[data-testid="card-box"]').click();
  await waitPhase(page, 'deckOut');
}

async function dealNaturally(page, timeout = 20000) {
  await page.locator('[data-testid="deck-stack"]').click();
  await waitPhase(page, 'shuffling', timeout);
  await waitPhase(page, 'flip', timeout);
}

async function layoutMetrics(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    };
    const rects = (selector) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
      });
    return {
      vw: innerWidth,
      vh: innerHeight,
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      hud: rect('.top-hud'),
      brand: rect('.hud-brand'),
      q: rect('.question-chip'),
      icons: rect('.hud-icons'),
      hudSW: document.querySelector('.top-hud')?.scrollWidth ?? 0,
      hudCW: document.querySelector('.top-hud')?.clientWidth ?? 0,
      play: rect('[data-testid="playfield"]'),
      stage: rect('.spread-stage'),
      tray: rect('[data-testid="tray"]'),
      box: rect('[data-testid="card-box"]'),
      guide: rect('[data-testid="guide-wrap"]'),
      empty: rect('.empty-table'),
      ghosts: rects('.slot-ghost'),
      labels: rects('.slot-label'),
      cards: rects('.slot-card'),
      tcFaces: rects('.slot-card .tc'),
      cardArea: rect('.table-box-layer'),
    };
  });
}

const within = (r, ref, t = 1.5) => r && ref && r.l >= ref.l - t && r.r <= ref.r + t && r.t >= ref.t - t && r.b <= ref.b + t;
const overlaps = (a, b, tol = 1) => a && b && a.l < b.r - tol && a.r > b.l + tol && a.t < b.b - tol && a.b > b.t + tol;

function checkBaseFit(m, label) {
  check(m.sw <= m.vw + 1 && m.sh <= m.vh + 1, `${label}: 页面没有横向/纵向滚动条 (${m.sw}x${m.sh} / ${m.vw}x${m.vh})`);
  check(Boolean(m.hud && m.brand && m.icons && m.tray && m.box && m.guide), `${label}: 顶栏、牌盒、底部托盘、引路人都存在`);
  if (!m.hud || !m.icons || !m.tray || !m.box) return;
  check(m.hudSW <= m.hudCW + 2, `${label}: 顶栏内容不溢出 (${m.hudSW}/${m.hudCW})`);
  check(m.brand.l >= -1 && m.brand.r <= m.vw + 1, `${label}: 品牌标识在屏幕内`);
  check(m.icons.l >= -1 && m.icons.r <= m.vw + 1, `${label}: 右上角功能按钮全部在屏幕内`);
  if (m.q && m.q.w > 1) {
    check(m.q.l >= -1 && m.q.r <= m.vw + 1, `${label}: 问题气泡在屏幕内`);
    check(m.q.l >= m.brand.r - 2, `${label}: 问题气泡没有压住品牌标识`);
  }
  check(m.box.l >= -1 && m.box.r <= m.vw + 1 && m.box.t >= -1 && m.box.b <= m.vh + 1, `${label}: 木盒完整在屏幕内`);
  check(m.tray.l >= -1 && m.tray.r <= m.vw + 1 && m.tray.t >= -1 && m.tray.b <= m.vh + 1, `${label}: 底部托盘完整在屏幕内`);
  check(m.tray.b >= m.vh - 36, `${label}: 底部托盘贴底显示`);
  if (m.guide) check(m.guide.l >= -1 && m.guide.r <= m.vw + 1 && m.guide.t >= -1 && m.guide.b <= m.vh + 1, `${label}: 引路人在屏幕内`);
}

function checkSpreadFit(m, label, { withCards = false } = {}) {
  checkBaseFit(m, label);
  check(Boolean(m.play && m.stage), `${label}: 牌阵舞台存在`);
  if (!m.play || !m.stage) return;
  check(within(m.stage, m.play, 3), `${label}: 牌阵舞台在 playfield 内`);
  m.ghosts.forEach((g, i) => check(within(g, m.stage, 4), `${label}: 第 ${i + 1} 个牌位在舞台内`));
  m.labels.forEach((lb, i) => check(within(lb, m.stage, 8), `${label}: 第 ${i + 1} 个牌位标签在舞台内`));
  if (withCards) {
    m.cards.forEach((c, i) => {
      check(within(c, m.stage, 4), `${label}: 第 ${i + 1} 张牌在舞台内`);
      check(!overlaps(c, m.tray), `${label}: 第 ${i + 1} 张牌没有被底部托盘压住`);
      check(!overlaps(c, m.box), `${label}: 第 ${i + 1} 张牌没有被右侧木盒压住`);
    });
    m.tcFaces.forEach((c, i) => check(within(c, m.stage, 6), `${label}: 第 ${i + 1} 张牌的可见牌面在舞台内`));
  }
}

try {
  /* ============================================================
     1. 新开局：封面直进空桌 → 右上角问卜浮窗 → 牌盒/抽屉/取堆/洗牌/发牌/翻牌/解读/收纳
     ============================================================ */
  section('1. 开局与主流程（1440×900）');
  {
    const { context, page } = await openPage(1440, 900);
    await resetStorage(page);

    // 封面（方案 A：大号引路人 + 4 个装饰 + 标题/标语/按钮/底部提示）
    check((await page.locator('.cover-title').innerText()).includes('命运织机'), '封面标题显示命运织机');
    check((await page.locator('.cover-en').innerText()).includes('ZERO · FATELOOM'), '封面英文标识为 ZERO · FATELOOM');
    check((await page.locator('.cover-tagline').innerText()).includes('编织命运，向命运织机询问你的问题，获得答案'), '封面宣传语采用最新保存的布局文案');
    check(await page.locator('[data-testid="cover-mascot"]').isVisible(), '封面显示大号引路人');
    check((await page.locator('[data-cover-decor]').count()) === 4, '封面显示 4 个方案装饰（月亮/蜡烛/钥匙/羽毛）');
    check((await page.locator('.cover-note').count()) === 0, '封面按最新保存的布局不再显示底部小字');
    await shot(page, 'v3-01-cover.png');

    // 点开启后直接空牌桌，不弹任何窗
    await startTable(page);
    check((await page.locator('[data-testid="prep-modal"]').count()) === 0, '点「开启命运织机」后不弹问卜窗口');
    check((await page.locator('.modal-backdrop').count()) === 0, '进入牌桌时画面上没有任何遮罩/弹窗');
    check(await page.locator('[data-testid="empty-table"]').isVisible(), '进入后是空牌桌提示');
    check((await phaseOf(page)) === 'closed', '牌盒初始关闭');
    check((await page.locator('.slot-ghost').count()) === 0 && (await page.locator('.slot-card').count()) === 0, '空牌桌没有预抽的牌或牌位');
    check((await textOf(page, 'question-chip')).includes('点右上角「问卜」'), '顶栏问题气泡提示去右上角问卜');
    check(!(await page.locator('[data-testid="rail-hint"]').isVisible()), '牌盒下方不再显示会和大号引路人重叠的小字提示');
    check((await textOf(page, 'guide-text')).includes('先点右上角「问卜」'), '引路人气泡提示先点右上角「问卜」');
    check((await page.locator('.guide-float .guide-mascot').count()) === 0, '提示气泡里不再出现小号引路人头像');
    check((await page.locator('.guide-float .guide-bubble').count()) === 1 && (await textOf(page, 'guide-text')).length > 0, '提示条只保留带文字的引路人气泡');
    check(await page.locator('[data-testid="table-mascot"]').isVisible(), '牌桌右下角显示方案 A 的大号引路人');
    const mascotPos = await page.evaluate(() => {
      const m = document.querySelector('[data-testid="table-mascot"]')?.getBoundingClientRect();
      const g = document.querySelector('[data-testid="guide-wrap"]')?.getBoundingClientRect();
      return m && g ? { m: { l: m.left, r: m.right, t: m.top, b: m.bottom }, g: { l: g.left, r: g.right, t: g.top, b: g.bottom } } : null;
    });
    check(Boolean(mascotPos && mascotPos.g.r <= mascotPos.m.l + 8 && mascotPos.m.l > 1440 * 0.7), '提示气泡位于大号引路人左侧（气泡尾巴朝右指向引路人）');
    await shot(page, 'v3-02-empty-table.png');

    // 没填写就点牌盒 → 自动弹同一个问卜浮窗兜底
    await page.locator('[data-testid="card-box"]').click();
    await page.waitForSelector('[data-testid="prep-modal"]');
    check((await page.locator('[data-testid="prep-question"]').inputValue()) === '', '未填写直接点牌盒时弹出问卜浮窗');
    check((await phaseOf(page)) === 'closed', '兜底弹窗时牌盒没有提前打开');
    check((await textOf(page, 'toast')).includes('先点「问卜」'), '兜底时提示先问卜');
    await page.waitForTimeout(500);
    await shot(page, 'v3-03-prep-fallback.png');

    // 验证浮窗大小、比例、居中、召唤动效
    const prepInfo = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="prep-modal"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height,
        vw: innerWidth, vh: innerHeight,
        anim: cs.animationName,
      };
    });
    check(Boolean(prepInfo), '问卜浮窗真实渲染');
    if (prepInfo) {
      check(Math.abs(prepInfo.w / prepInfo.vw - 0.5) < 0.035, `问卜浮窗宽度约为屏幕一半 (${prepInfo.w.toFixed(0)}/${prepInfo.vw})`);
      check(Math.abs(prepInfo.h / prepInfo.vh - 0.5) < 0.035, `问卜浮窗高度约为屏幕一半 (${prepInfo.h.toFixed(0)}/${prepInfo.vh})`);
      check(Math.abs(prepInfo.w / prepInfo.h - prepInfo.vw / prepInfo.vh) < 0.04, '问卜浮窗宽高比与画面一致');
      const cx = (prepInfo.l + prepInfo.r) / 2;
      const cy = (prepInfo.t + prepInfo.b) / 2;
      check(Math.abs(cx - prepInfo.vw / 2) < 2 && Math.abs(cy - prepInfo.vh / 2) < 2, '问卜浮窗在画面正中');
      check(prepInfo.anim.includes('prepSummon'), `问卜浮窗带召唤出现动效 (${prepInfo.anim})`);
    }

    // 浮窗内容与交互
    check((await page.locator('.theme-chips .chip').count()) === 5, '问卜浮窗提供 5 个主题');
    check((await page.locator('.spread-tile').count()) === 8, '问卜浮窗列出 8 个牌阵');
    await page.locator('.category-chips .chip', { hasText: '爱情' }).click();
    check((await page.locator('.spread-tile').count()) === 1, '牌阵分类筛选（爱情）生效');
    await page.locator('.category-chips .chip', { hasText: '全部' }).click();
    check((await page.locator('.spread-tile').count()) === 8, '切回全部分类恢复 8 个牌阵');

    const QUESTION = '我该如何看待目前的工作方向？';
    await page.locator('[data-testid="prep-question"]').fill(QUESTION);
    await page.locator('.theme-chips .chip', { hasText: '事业前程' }).click();
    await page.locator('[data-testid="spread-three"]').click();
    check((await page.locator('.prep-selected-note').innerText()).includes('时间之流'), '选中时间之流时预览说明同步更新');
    await page.waitForTimeout(350);
    await shot(page, 'v3-04-prep-filled.png');
    await page.locator('[data-testid="prep-confirm"]').click();
    await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
    await page.waitForTimeout(500);

    check((await textOf(page, 'question-chip')).includes(QUESTION), '确认后问题写到顶栏');
    check((await page.locator('.spread-stage').getAttribute('data-spread')) === 'three', '牌阵切到时间之流（three）');
    check((await page.locator('.slot-ghost').count()) === 3, '时间之流生成 3 个真实空牌位');
    check((await phaseOf(page)) === 'closed', '确认后牌盒仍关闭，等玩家自己点');
    const mEmpty = await layoutMetrics(page);
    checkSpreadFit(mEmpty, '1440×900 空牌位');
    check((await textOf(page, 'question-chip')).includes(QUESTION) && (await textOf(page, 'question-chip')).includes('时间之流'), '确认后顶栏问题气泡显示所选问题与牌阵（开局前不落盘，开局后写入进行中存档）');

    // 牌盒 → 抽屉 → 牌堆
    await page.locator('[data-testid="card-box"]').click();
    await waitPhase(page, 'drawer');
    const drawerImages = await page.locator('.box-mini-deck img').evaluateAll((els) => els.map((e) => e.getAttribute('src') || ''));
    check(drawerImages.length === 3 && drawerImages.every((s) => s.endsWith('/assets/backs/back-loom-i.png')), '抽屉里出现牌背朝上的牌堆（默认牌背 I）');
    check(!(await page.locator('[data-testid="rail-hint"]').isVisible()) && (await textOf(page, 'guide-text')).includes('抽屉'), '抽屉打开后由引路人气泡提示取出牌堆');
    await page.waitForTimeout(700);
    await shot(page, 'v3-05-drawer.png');

    await page.locator('[data-testid="card-box"]').click();
    await waitPhase(page, 'deckOut');
    check((await page.locator('[data-testid="deck-stack"]').count()) === 1, '抽屉取出牌堆后，桌面中央出现可点牌堆');
    check((await textOf(page, 'guide-text')).includes('点它一下开始洗牌'), '取堆后引路人气泡提示点牌堆洗牌');

    // 点牌堆 → 真实洗牌 → 自动逐张发牌（全程自然播放，不提供跳过）
    await page.locator('[data-testid="deck-stack"]').click();
    await waitPhase(page, 'shuffling', 4000);
    check((await page.locator('[data-testid="skip-animation"]').count()) === 0 && !(await page.locator('.deal-deck').innerText()).includes('跳过动画'), '洗牌/发牌时不出现「跳过动画」');
    await waitPhase(page, 'dealing', 6000);
    await page.waitForFunction(() => document.querySelectorAll('.slot-card').length >= 1, null, { timeout: 4000 });
    const duringDeal = await readActive(page);
    check(duringDeal.phase === 'dealing' && duringDeal.drawn.length >= 1 && duringDeal.drawn.length < 3, `发牌是自动逐张落下（抓到已发 ${duringDeal?.drawn?.length ?? 0}/3 张的中途状态）`);
    check(duringDeal.deckOrder.length === 78 && new Set(duringDeal.deckOrder).size === 78, '洗牌后固定 78 张不重复真实牌序');
    check(duringDeal.drawn[0]?.cardId === duringDeal.deckOrder[0], '第一张落下的牌就是固定牌序的第一张');

    await waitPhase(page, 'flip', 12000);
    await page.waitForTimeout(380);
    const dealtState = await readActive(page);
    const dealtIds = dealtState.drawn.map((c) => c.cardId);
    check(dealtState.drawn.length === 3 && JSON.stringify(dealtIds) === JSON.stringify(dealtState.deckOrder.slice(0, 3)), '自然发完牌后 3 张牌按真实牌序全部就位');
    check(dealtState.drawn.every((c, i) => c.reversed === dealtState.orientations[i] && c.slotIndex === i && !c.flipped), '每张牌的正逆位与牌位来自真实数据，且都背面朝上');
    check((await page.locator('.slot-card').count()) === 3 && (await page.locator('.slot-card .tc[data-face="down"]').count()) === 3, '牌桌上 3 张牌都是牌背朝上');
    await shot(page, 'v3-06-dealt.png');

    // 进行中锁定：问卜浮窗只能看，不能改问题或牌阵
    await page.locator('[data-testid="nav-ask"]').click();
    await page.waitForSelector('[data-testid="prep-modal"]');
    check((await page.locator('[data-testid="prep-question"]').isDisabled()) && (await page.locator('[data-testid="abandon-btn"]').isVisible()), '发牌后问卜浮窗锁定问题与牌阵并提供「放弃本次占卜」');
    check((await page.locator('.pill--locked').count()) === 1, '锁定时显示「进行中 · 已锁定」标记');
    await page.locator('.prep-head .icon-btn').click();
    await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
    check((await phaseOf(page)) === 'flip', '关闭锁定浮窗不会打断进行中的牌局');

    // 逐张翻牌
    await page.locator('[data-testid="slot-0"]').count().catch(() => 0);
    const slot0 = page.locator('.slot-anchor[data-slot-index="0"] .slot-card .tc');
    await slot0.click();
    await page.waitForFunction(() => document.querySelector('.slot-anchor[data-slot-index="0"] .tc')?.getAttribute('data-face') === 'up');
    await page.waitForTimeout(700);
    const firstCardName = await page.locator('.slot-anchor[data-slot-index="0"] .tc .tc-name-zh').innerText();
    check((await page.locator('.tray-pos').innerText()) === '过去', '翻开第一张后底部牌义条显示牌位「过去」');
    check((await page.locator('.tray-title-row h2').innerText()) === firstCardName, '底部牌义条显示翻开的真实牌名');
    check((await slot0.getAttribute('data-reversed')) === String(dealtState.drawn[0].reversed), '牌面正逆位与保存的数据一致');
    check((await page.locator('.tray-sub').innerText()).includes('·') && (await page.locator('.tray-actions').innerText()).includes('AI 解牌'), '底部牌义条显示翻开的牌义关键词与 AI 解牌入口');
    await shot(page, 'v3-07-flipped-one.png');

    await page.locator('.slot-anchor[data-slot-index="1"] .slot-card .tc').click();
    await page.waitForTimeout(260);
    await page.locator('.slot-anchor[data-slot-index="2"] .slot-card .tc').click();
    await waitPhase(page, 'complete');
    await page.waitForTimeout(800);
    check((await page.locator('.slot-anchor.is-faceup').count()) === 3, '三张牌全部翻开并进入完整状态');
    check((await page.locator('.slot-card .tc .tc-name-zh').count()) === 3, '内置牌组用矢量占位牌面显示三张牌的牌名');
    check((await page.locator('[data-testid="show-all-btn"]').isVisible()) && (await page.locator('[data-testid="store-btn"]').isVisible()), '牌阵完整后出现「全部牌意」「收纳并保存」');
    await shot(page, 'v3-08-complete.png');
    const cardNames = await page.locator('.slot-card .tc .tc-name-zh').allInnerTexts();

    // 全部牌意
    await page.locator('[data-testid="show-all-btn"]').click();
    await page.waitForSelector('[data-testid="meanings-modal"]');
    check((await page.locator('.meaning-row').count()) === 3, '全部牌意浮窗列出 3 条');
    const meanText = await page.locator('[data-testid="meanings-modal"]').innerText();
    check(meanText.includes('过去') && meanText.includes('现在') && meanText.includes('未来'), '全部牌意含三个牌位名');
    check(cardNames.every((n) => meanText.includes(n.trim())), '全部牌意引用了三张真实抽到的牌');
    check(meanText.includes('原型整理版'), '全部牌意标注了原型整理版来源');
    await page.waitForTimeout(300);
    await shot(page, 'v3-09-meanings.png');
    await page.locator('[data-testid="meanings-modal"] button[aria-label="关闭全部牌意"]').click();
    await page.waitForSelector('[data-testid="meanings-modal"]', { state: 'detached' });

    // AI 解读（明确是本地演示）
    await page.locator('[data-testid="open-ai-btn"]').click();
    await page.waitForSelector('.tray--open');
    check((await page.locator('[data-testid="ai-demo-badge"]').innerText()).includes('本地演示'), 'AI 窗口明确标注「本地演示解读」');
    check((await page.locator('.chat-disclaimer').innerText()).includes('并不是真实 AI 模型'), 'AI 窗口声明不是真实模型回答');
    check((await page.locator('.chat-empty').count()) === 1, '首次打开显示引路人开场白');
    await page.locator('.quick-chip', { hasText: '为我整体解读这次牌阵' }).click();
    await page.waitForSelector('[data-testid="chat-thinking"]');
    await page.waitForSelector('[data-testid="chat-thinking"]', { state: 'detached', timeout: 6000 });
    const reply1 = (await page.locator('.chat-msg.is-assistant .bubble').last().innerText()).replace(/\s+/g, '');
    check((await page.locator('.chat-msg.is-assistant .bubble').count()) === 1, '发送后收到一条本地解读回答');
    check(cardNames.every((n) => reply1.includes(n.trim())), '解读回答引用了三张真实牌名');
    check(['过去', '现在', '未来'].every((n) => reply1.includes(n)) && /正位|逆位/.test(reply1), '解读覆盖三个牌位并说明正逆位');
    check(reply1.includes(QUESTION.slice(0, 8)) || reply1.includes('工作'), '解读回应了玩家写下的问题');
    await page.waitForTimeout(250);
    await shot(page, 'v3-10-ai-reading.png');

    await page.locator('[data-testid="chat-input"]').fill('我接下来可以怎么做？');
    await page.locator('[data-testid="chat-send"]').click();
    await page.waitForSelector('[data-testid="chat-thinking"]');
    await page.waitForSelector('[data-testid="chat-thinking"]', { state: 'detached', timeout: 6000 });
    const reply2 = (await page.locator('.chat-msg.is-assistant .bubble').last().innerText()).replace(/\s+/g, '');
    check((await page.locator('.chat-msg.is-assistant .bubble').count()) === 2, '追问后收到第二条回答');
    check(/一步|小练习|试试|行动/.test(reply2), '「怎么做」的追问得到行动型建议');
    await page.locator('[data-testid="close-ai-btn"]').click();
    await page.waitForSelector('.tray--closed');

    // 完整牌局刷新恢复
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="cover-resume"]');
    const coverResume = (await page.locator('[data-testid="cover-resume"]').innerText()).replace(/\s+/g, ' ');
    check(coverResume.includes('已翻开 3/3') && coverResume.includes(QUESTION), '完整牌局刷新后封面提供续玩入口（3/3 与问题都在）');
    await page.locator('[data-testid="cover-resume"]').click();
    await page.waitForSelector('[data-testid="table-screen"]');
    await page.waitForTimeout(350);
    check((await phaseOf(page)) === 'complete' && (await page.locator('.slot-anchor.is-faceup').count()) === 3, '续玩后三张牌仍然正面朝上、牌局完整');
    check(JSON.stringify((await readActive(page)).drawn.map((c) => c.cardId)) === JSON.stringify(dealtIds), '续玩后牌序与抽到的三张牌没有变化');

    // 收纳并保存
    await page.locator('[data-testid="store-btn"]').click();
    await waitPhase(page, 'returning');
    await waitPhase(page, 'closed', 5000);
    await page.waitForTimeout(250);
    check((await phaseOf(page)) === 'closed' && (await page.locator('[data-testid="empty-table"]').isVisible()) && (await page.locator('.slot-card').count()) === 0, '收纳后回到空牌桌');
    check((await readActive(page)) === null, '收纳完成后不再占用进行中存档');
    const histAfter = await readHistory(page);
    check(histAfter.length === 1, '收纳后历史记录新增 1 条');
    const rec = histAfter[0] ?? {};
    check(rec.question === QUESTION && rec.theme === '事业前程' && rec.spreadId === 'three', '历史记录保存问题、主题、牌阵');
    check((rec.cards ?? []).length === 3 && rec.cards.map((c) => c.cardId).join(',') === dealtIds.join(','), '历史记录保存抽到的三张牌及顺序');
    check((rec.cards ?? []).every((c) => c.meaning && c.positionName && c.keywords?.length === 3), '历史记录保存每张牌的牌位与牌义快照');
    check((rec.chat ?? []).length >= 4, '历史记录保留本地解读对话');
    check(page._errors.length === 0, `主流程无控制台/页面错误 (${page._errors.join(' | ')})`);

    /* ============================================================
       2. 历史 / 牌库 / 设置 / 牌组切换
       ============================================================ */
    section('2. 历史记录、牌库、设置、牌组切换');
    await page.locator('[data-testid="nav-history"]').click();
    await page.waitForSelector('[data-testid="history-modal"]');
    check((await page.locator('.history-item').count()) === 1, '历史面板列出 1 条记录');
    check((await page.locator('.history-card-row').count()) === 3, '历史详情展示 3 张牌');
    check((await page.locator('.history-detail h3').innerText()) === QUESTION, '历史详情显示原问题');
    check((await page.locator('.history-chat').count()) === 1, '历史详情保留对话记录折叠区');
    await page.locator('[data-testid="history-note"]').fill('这是一条端到端测试笔记：先稳住节奏，再谈变化。');
    await page.locator('[data-testid="history-save-note"]').click();
    await page.locator('.history-detail-actions .fav-btn').click();
    await page.waitForTimeout(180);
    const histEdited = await readHistory(page);
    check(histEdited[0].note.includes('端到端测试笔记') && histEdited[0].favorite === true, '历史笔记与收藏已保存到本地');
    await shot(page, 'v3-11-history.png');
    await page.locator('[data-testid="history-close"]').click();
    await page.waitForSelector('[data-testid="history-modal"]', { state: 'detached' });

    await page.locator('[data-testid="nav-library"]').click();
    await page.waitForSelector('[data-testid="library-modal"]');
    await waitCount(page, '.lib-tile', 78);
    check((await page.locator('.lib-tile').count()) === 78, '牌库显示完整 78 张韦特塔罗');
    await page.locator('[data-testid="library-search"]').fill('希望');
    const searchCount = await page.locator('.lib-tile').count();
    check(searchCount > 0 && searchCount < 78, '牌库关键词搜索生效');
    await page.locator('[data-testid="library-search"]').fill('');
    await page.locator('.library-filters .chip', { hasText: '权杖' }).click();
    await waitCount(page, '.lib-tile', 14);
    check((await page.locator('.lib-tile').count()) === 14, '牌库按权杖筛选显示 14 张');
    await page.locator('.library-filters .chip', { hasText: '全部' }).click();
    await page.locator('[data-testid="library-search"]').fill('愚者');
    await waitCount(page, '.lib-tile', 1);
    await page.locator('[data-testid="lib-card-major-00"]').click();
    check((await page.locator('.library-detail h3').innerText()) === '愚者', '点击牌面后右侧详情更新为愚者');
    const libDetail = await page.locator('.library-detail').innerText();
    check(libDetail.includes('正位牌义') && libDetail.includes('逆位牌义'), '牌库详情同时给出正位与逆位牌义');
    await page.locator('.library-detail .fav-btn').click();
    await page.waitForTimeout(160);
    const favs = await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.favorites.v1') || '[]'));
    check(favs.includes('major-00'), '牌库收藏已写入本地');
    await page.locator('[data-testid="library-search"]').fill('');
    await waitCount(page, '.lib-tile', 78);
    await shot(page, 'v3-12-library.png');
    await page.locator('[data-testid="library-close"]').click();
    await page.waitForSelector('[data-testid="library-modal"]', { state: 'detached' });

    await page.locator('[data-testid="nav-settings"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    const settingsText = await page.locator('.settings-modal').innerText();
    check(settingsText.includes('A. E. Waite') && settingsText.includes('原型整理版'), '设置页写明牌义资料来源与版本');
    check(settingsText.includes('本地规则') && settingsText.includes('不是真实大模型'), '设置页如实说明 AI 为本地演示');
    check((await page.locator('[data-testid="motion-switch"]').getAttribute('aria-checked')) === 'false', '自动化存档中画面动效为关闭（便于无显卡稳定运行）');
    await page.locator('[data-testid="motion-switch"]').click();
    check((await page.locator('.app').getAttribute('data-motion')) === 'on', '点击动效开关后根节点切换为 on');
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.motion === true, '动效设置已保存');
    // 无显卡的无头 Edge 在动效全开时一帧要几百毫秒，按钮位置永远过不了 Playwright 的“稳定”检查；这里用 force 直接派发真实点击。
    await page.locator('[data-testid="motion-switch"]').evaluate((el) => el.click());
    await page.waitForFunction(() => document.querySelector('.app')?.getAttribute('data-motion') === 'off');
    check((await page.locator('.app').getAttribute('data-motion')) === 'off', '再次点击关闭动效');
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.motion === false, '关闭动效同样写入设置');
    check((await page.locator('[data-testid="sound-switch"]').getAttribute('aria-checked')) === 'true', '音效默认开启（CC0 音效包）');
    await page.locator('[data-testid="sound-switch"]').click();
    check((await page.locator('[data-testid="sound-switch"]').getAttribute('aria-checked')) === 'false' && (await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.sound === false, '音效开关可关闭并保存');
    await page.locator('[data-testid="sound-switch"]').click();
    check((await page.locator('[data-testid="sound-switch"]').getAttribute('aria-checked')) === 'true' && (await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.sound === true, '音效开关可重新开启并保存');
    check((await page.locator('[data-testid="music-switch"]').getAttribute('aria-checked')) === 'false', '背景音乐在自动化存档中默认关闭（避免无头环境占用音频流）');
    await page.locator('[data-testid="music-switch"]').click();
    check((await page.locator('[data-testid="music-switch"]').getAttribute('aria-checked')) === 'true' && (await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.music === true, '背景音乐开关可开启并保存（CC0 循环曲目）');
    await page.locator('[data-testid="music-switch"]').click();
    check((await page.locator('[data-testid="music-switch"]').getAttribute('aria-checked')) === 'false' && (await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.settings.v1') || '{}')))?.music === false, '背景音乐开关可关闭并保存');
    await page.locator('[data-testid="settings-close"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]', { state: 'detached' });

    // 牌组弹窗：两张用户提供的牌背都是默认内置项
    await page.locator('[data-testid="nav-decks"]').click();
    await page.waitForSelector('[data-testid="decks-modal"]');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid^="deck-option-"]').length === 2);
    const deckRowsText = await page.locator('.decks-modal').innerText();
    check(deckRowsText.includes('星夜织机 · 鎏金月') && deckRowsText.includes('星夜织机 · 银月'), '牌组库默认列出两张牌背对应的两套内置牌组');
    check((await page.locator('[data-testid="deck-option-builtin-loom-i"]').getAttribute('data-active')) === 'true', '默认使用内置牌组 I');
    await page.locator('[data-testid="deck-use-builtin-loom-ii"]').click();
    await page.waitForSelector('[data-testid="deck-option-builtin-loom-ii"][data-active="true"]');
    check((await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'))) === 'builtin-loom-ii', '切换到牌背 II 后当前牌组已保存');
    await shot(page, 'v3-13-decks-modal.png');
    await page.locator('[data-testid="decks-modal"] .sheet-head .icon-btn').click();
    await page.waitForSelector('[data-testid="decks-modal"]', { state: 'detached' });

    // 用牌背 II 开一局单张，不跳过动画，等真实自动发牌自然完成
    await openPrep(page);
    await page.locator('[data-testid="prep-question"]').fill('牌背切换验证：今天最适合做哪件小事？');
    await page.locator('[data-testid="spread-single"]').click();
    await page.locator('[data-testid="prep-confirm"]').click();
    await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
    await page.waitForTimeout(150);
    await page.locator('[data-testid="card-box"]').click();
    await waitPhase(page, 'drawer');
    await page.waitForTimeout(500);
    await page.locator('[data-testid="card-box"]').click();
    await waitPhase(page, 'deckOut');
    await page.locator('[data-testid="deck-stack"]').click();
    await waitPhase(page, 'dealing', 5000);
    await waitPhase(page, 'flip', 7000);
    check((await page.locator('.slot-card').count()) === 1, '单张牌阵不跳过动画也能自动洗牌、发牌、回盒，自然进入翻牌');
    const singleBack = await page.locator('.slot-card .tc-back-img').first().getAttribute('src');
    check(singleBack === '/assets/backs/back-loom-ii.png', '切到牌组 II 后，牌桌上的牌背立即换成第二张图');
    check((await page.locator('.slot-ghost').count()) === 0 && (await phaseOf(page)) === 'flip', '单张牌发完后牌堆已回盒、牌位上是 1 张牌背');
    await page.waitForTimeout(500);
    await shot(page, 'v3-14-deck-ii-single.png');
    await page.locator('.slot-anchor[data-slot-index="0"] .slot-card .tc').click();
    await waitPhase(page, 'complete');
    await page.locator('[data-testid="store-btn"]').click();
    await waitPhase(page, 'closed', 6000);
    await page.waitForTimeout(200);
    check((await readHistory(page)).length === 2, '第二次单张占卜收纳后历史累计 2 条');

    // 切回牌背 I
    await page.locator('[data-testid="nav-decks"]').click();
    await page.waitForSelector('[data-testid="decks-modal"]');
    await page.locator('[data-testid="deck-use-builtin-loom-i"]').click();
    await page.waitForSelector('[data-testid="deck-option-builtin-loom-i"][data-active="true"]');
    check((await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'))) === 'builtin-loom-i', '可随时切回内置牌背 I');
    await shot(page, 'v3-15-decks-back-to-i.png');
    await page.locator('[data-testid="decks-modal"] .sheet-head .icon-btn').click();
    await page.waitForSelector('[data-testid="decks-modal"]', { state: 'detached' });

    /* ============================================================
       3. 桌面布置（旧编辑器，保留并回归）
       ============================================================ */
    section('3. 桌面布置编辑器');
    await page.locator('[data-testid="nav-editor"]').click();
    await page.waitForSelector('[data-testid="editor-screen"]');
    await page.waitForTimeout(420);
    check((await page.locator('.editor-ghost-slot').count()) === 3, '桌面布置编辑器显示当前牌阵（3 张）的虚影牌位');
    check((await page.locator('.editor-deco').count()) === 2, '默认桌面方案带有 2 个可编辑装饰');
    check(((await page.locator('[data-testid="overlap-note"]').getAttribute('class')) || '').includes('is-safe'), '默认桌面方案与三张牌阵不冲突');
    check((await page.locator('[data-testid="bg-file-input"]').count()) === 1 && (await page.locator('[data-testid="custom-file-input"]').count()) === 1, '桌面布置编辑器提供桌布与自定义装饰上传入口');

    await page.locator('[data-testid="tray-item-deco_candle"]').click();
    await waitCount(page, '.editor-deco', 3);
    check((await page.locator('.editor-deco.is-selected').count()) === 1, '点击烛台后新增装饰实例并自动选中');
    const selectedDecoId = await page.locator('.editor-deco.is-selected').getAttribute('data-testid');
    const beforeDrag = await page.locator('.editor-deco.is-selected').evaluate((el) => ({ left: el.style.left, top: el.style.top }));
    const selBox = await page.locator('.editor-deco.is-selected').boundingBox();
    if (selBox) {
      await page.mouse.move(selBox.x + selBox.width / 2, selBox.y + selBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(selBox.x + selBox.width / 2 + 26, selBox.y + selBox.height / 2 + 14, { steps: 6 });
      await page.mouse.up();
    }
    const afterDrag = await page.locator('.editor-deco.is-selected').evaluate((el) => ({ left: el.style.left, top: el.style.top }));
    check(beforeDrag.left !== afterDrag.left && beforeDrag.top !== afterDrag.top, '装饰实例可以用鼠标真实拖动');

    const scaleInput = page.locator('[data-testid="deco-scale"]');
    const scaleBefore = Number(await scaleInput.inputValue());
    await scaleInput.focus();
    await page.keyboard.press('ArrowRight');
    check(Number(await scaleInput.inputValue()) > scaleBefore, '缩放滑块可调大装饰');
    const rotateInput = page.locator('[data-testid="deco-rotate"]');
    await rotateInput.focus();
    await page.keyboard.press('ArrowRight');
    check(Number(await rotateInput.inputValue()) !== 0, '旋转滑块可调整角度');
    const opacityInput = page.locator('[data-testid="deco-opacity"]');
    await opacityInput.focus();
    await page.keyboard.press('ArrowLeft');
    check(Number(await opacityInput.inputValue()) < 1, '透明度滑块可调低透明度');
    await page.locator('[data-testid="deco-visible"]').click();
    check((await page.locator('.editor-deco.is-selected.is-hidden').count()) === 1, '隐藏按钮让装饰变为隐藏状态');
    await page.locator('[data-testid="deco-visible"]').click();
    check((await page.locator('.editor-deco.is-selected.is-hidden').count()) === 0, '再次点击恢复显示');

    // 拖到牌位上 → 实时遮挡警告 → 删除
    const ghostBox = await page.locator('.editor-ghost-slot').nth(1).boundingBox();
    const curBox = await page.locator('.editor-deco.is-selected').boundingBox();
    if (ghostBox && curBox) {
      await page.mouse.move(curBox.x + curBox.width / 2, curBox.y + curBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(ghostBox.x + ghostBox.width / 2, ghostBox.y + ghostBox.height / 2, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(280);
    }
    const noteClass1 = (await page.locator('[data-testid="overlap-note"]').getAttribute('class')) || '';
    check(noteClass1.includes('has-warning') && (await page.locator('[data-testid="overlap-note"]').innerText()).includes('可能遮挡'), '装饰拖到牌位上后出现实时遮挡警告');
    check((await page.locator('.editor-ghost-slot.is-blocked').count()) >= 1, '被遮挡的虚影牌位变为红色警告');
    await page.locator('[data-testid="deco-delete"]').click();
    await waitCount(page, '.editor-deco', 2);
    check(((await page.locator('[data-testid="overlap-note"]').getAttribute('class')) || '').includes('is-safe'), '删除遮挡装饰后警告解除');
    check((await page.locator(`[data-testid="${selectedDecoId}"]`).count()) === 0, '删除只移除了选中的实例');

    // 桌布切换 + 自定义桌布上传
    await page.locator('.tray-tab', { hasText: '桌布' }).click();
    await page.locator('[data-testid="bg-option-velvet-dusk"]').click();
    check((await page.locator('.editor-scene .table-scene--velvet-dusk').count()) === 1, '切换到暮红绒桌后画布实时更新');
    await page.locator('[data-testid="bg-option-night-table"]').click();
    check((await page.locator('.editor-scene .table-scene--night-table').count()) === 1, '切回星夜织桌成功');
    await page.locator('[data-testid="bg-file-input"]').setInputFiles(UPLOAD_IMAGE);
    await page.locator('.editor-scene .table-scene--custom img').waitFor({ timeout: 9000 });
    check(/自定义桌布已导入/.test(await textOf(page, 'toast')), '上传自定义桌布成功（真实解码/压缩）');
    await page.locator('[data-testid="bg-option-night-table"]').click();

    // 自定义装饰上传 + 删除素材
    await page.locator('.tray-tab', { hasText: '我的装饰' }).click();
    await page.locator('[data-testid="custom-file-input"]').setInputFiles(UPLOAD_IMAGE);
    await page.locator('.tray-custom-wrap').first().waitFor({ timeout: 9000 });
    await waitCount(page, '.editor-deco', 3);
    check((await page.locator('.tray-custom-wrap').count()) === 1, '自定义装饰素材出现在「我的装饰」里');
    const dialogsBefore = page._dialogs.length;
    await page.locator('.tray-item-del').click();
    await page.waitForFunction(() => document.querySelectorAll('.tray-custom-wrap').length === 0 && document.querySelectorAll('.editor-deco').length === 2);
    check(page._dialogs.length === dialogsBefore + 1 && /仍被 1 个桌面装饰实例使用/.test(page._dialogs.at(-1) ?? ''), '删除被引用的自定义素材前提示影响范围');
    check(((await page.locator('[data-testid="overlap-note"]').getAttribute('class')) || '').includes('is-safe'), '删除自定义素材后桌面恢复无遮挡');

    // 方案复制 / 改名 / 删除
    await page.getByRole('button', { name: /复制方案/ }).click();
    await waitCount(page, '.editor-scheme-select option', 2);
    check((await page.locator('.editor-scheme-select option').count()) === 2, '复制方案后方案列表变为 2 套');
    const copiedName = await page.locator('[data-testid="editor-scheme-name"]').inputValue();
    check(copiedName.endsWith('副本'), '复制出的桌面方案名称带「副本」');
    await page.locator('[data-testid="editor-scheme-name"]').fill('我的星夜桌');
    await page.locator('.inspector-section').first().getByRole('button', { name: /^删除$/ }).click();
    await waitCount(page, '.editor-scheme-select option', 1);
    check((await page.locator('[data-testid="editor-scheme-name"]').inputValue()) === '星夜织桌', '删除副本后回到原方案并恢复名称');

    // 安全位置加回烛台并保存退出
    await page.locator('.tray-tab', { hasText: '内置装饰' }).click();
    await page.locator('[data-testid="tray-item-deco_candle"]').click();
    await waitCount(page, '.editor-deco', 3);
    check(((await page.locator('[data-testid="overlap-note"]').getAttribute('class')) || '').includes('is-safe'), '在安全位置新增烛台后仍无遮挡警告');
    await page.waitForTimeout(250);
    await shot(page, 'v3-16-table-editor.png');
    await page.locator('[data-testid="editor-save-exit"]').click();
    await page.waitForSelector('[data-testid="editor-screen"]', { state: 'detached' });
    await page.waitForTimeout(320);
    check((await page.locator('.table-deco').count()) === 3, '保存退出后牌桌应用了 3 个装饰实例');
    const savedLayouts = await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.layouts.v1') || 'null'));
    check(savedLayouts?.schemes?.length === 1 && savedLayouts.schemes[0].decorations.length === 3, '桌面布置方案已保存到本地');
    check(savedLayouts.schemes[0].decorations.some((d) => d.assetId === 'deco_candle'), '新增的烛台实例被持久化');
    check(page._errors.length === 0, `历史/牌库/设置/牌组/桌面布置无控制台/页面错误 (${page._errors.join(' | ')})`);
    await context.close();
  }

  /* ============================================================
     4. 全部 8 个牌阵：真实洗牌、快速发牌、落位适配、翻牌、放弃重开
     ============================================================ */
  section('4. 全部 8 个牌阵适配（1280×720）');
  {
    const { context, page } = await openPage(1280, 720);
    await resetStorage(page);
    await startTable(page);
    for (let i = 0; i < SPREADS.length; i += 1) {
      const [spreadId, count, name] = SPREADS[i];
      if (i > 0) await abandonReading(page);
      await openPrep(page);
      await page.locator('[data-testid="prep-question"]').fill(`请用${name}为我看一看最近的节奏。`);
      await page.locator(`[data-testid="spread-${spreadId}"]`).click();
      await page.waitForTimeout(120);
      await shot(page, `v3-prep-${spreadId}.png`);
      await page.locator('[data-testid="prep-confirm"]').click();
      await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
      await page.waitForTimeout(160);
      check((await page.locator('.spread-stage').getAttribute('data-spread')) === spreadId, `[${name}] 使用对应牌阵数据`);
      check((await page.locator('.slot-ghost').count()) === count, `[${name}] 生成 ${count} 个真实牌位`);
      checkSpreadFit(await layoutMetrics(page), `1280×720 ${name} 空牌位`);

      await toDeckOut(page);
      await dealNaturally(page);
      await page.waitForTimeout(200);
      check((await page.locator('.slot-card').count()) === count, `[${name}] ${count} 张牌全部发到牌位`);
      const active = await readActive(page);
      check(active.drawn.length === count && active.drawn.every((c, idx) => c.cardId === active.deckOrder[idx] && c.slotIndex === idx), `[${name}] 牌位上的牌与真实牌序一致`);
      checkSpreadFit(await layoutMetrics(page), `1280×720 ${name} 发牌后`, { withCards: true });
      if (spreadId === 'celtic') {
        const rot = await page.evaluate(() =>
          [...document.querySelectorAll('.slot-anchor.is-rotated .slot-spin.is-rotated')].map((el) => getComputedStyle(el).transform),
        );
        check(rot.length === 1 && rot[0] !== 'none', '[凯尔特十字] 交叉牌真实旋转 90 度');
      }
      // 真点最后一张牌位翻开
      const lastIdx = count - 1;
      await page.locator(`.slot-anchor[data-slot-index="${lastIdx}"] .slot-card .tc`).click();
      await page.waitForFunction(
        (idx) => document.querySelector(`.slot-anchor[data-slot-index="${idx}"] .tc`)?.getAttribute('data-face') === 'up',
        lastIdx,
      );
      check(((await textOf(page, 'tray')).length) > 0, `[${name}] 点牌背后可真实翻开并显示牌义`);
      if (spreadId === 'single' || spreadId === 'celtic' || spreadId === 'year') {
        await page.waitForTimeout(250);
        await shot(page, `v3-spread-${spreadId}.png`);
      }
      check(page._errors.length === 0, `[${name}] 无控制台/页面错误 (${page._errors.join(' | ')})`);
    }
    await context.close();
  }

  /* ============================================================
     5. 多视口：封面 / 空牌桌 / 问卜浮窗 / 三张牌阵
     ============================================================ */
  section('5. 多视口适配（电脑横屏 + 小屏横屏）');
  for (const [w, h] of VIEWPORTS) {
    const { context, page } = await openPage(w, h);
    await resetStorage(page);
    const label = `${w}×${h}`;
    const coverRect = await page.evaluate(() => {
      const g = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
      };
      return {
        button: g('.fate-button'),
        copy: g('.cover-copy'),
        foot: g('.cover-foot'),
        mascot: g('.cover-mascot'),
        vw: innerWidth,
        vh: innerHeight,
        sw: document.documentElement.scrollWidth,
        sh: document.documentElement.scrollHeight,
      };
    });
    check(coverRect.sw <= w + 1 && coverRect.sh <= h + 1, `${label} 封面无页面滚动条`);
    check(Boolean(coverRect.button && coverRect.button.l >= 0 && coverRect.button.r <= w + 1 && coverRect.button.b <= h - 12 && coverRect.button.w >= 110), `${label} 封面主按钮完整可见`);
    if (coverRect.copy) check(coverRect.copy.l >= -1 && coverRect.copy.r <= w + 1 && coverRect.copy.t >= -1 && coverRect.copy.b <= h + 2, `${label} 封面文案在屏幕内`);
    check(Boolean(coverRect.foot && coverRect.foot.l >= -1 && coverRect.foot.r <= w + 1 && coverRect.foot.b <= h + 1), `${label} 封面底部信息在屏幕内`);
    check(Boolean(coverRect.mascot && coverRect.mascot.l >= -1 && coverRect.mascot.r <= w + 1 && coverRect.mascot.t >= -1 && coverRect.mascot.b <= h + 1), `${label} 封面大号引路人在屏幕内`);
    await shot(page, `v3-vp-${w}x${h}-cover.png`);

    await startTable(page);
    check((await page.locator('.modal-backdrop').count()) === 0 && (await phaseOf(page)) === 'closed', `${label} 进入后是空牌桌且无弹窗`);
    checkBaseFit(await layoutMetrics(page), `${label} 空牌桌`);

    await openPrep(page);
    const prepRect = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="prep-modal"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    });
    check(Boolean(prepRect && prepRect.l >= -1 && prepRect.t >= -1 && prepRect.r <= w + 1 && prepRect.b <= h + 1), `${label} 问卜浮窗完整在屏幕内`);
    if (prepRect) {
      check(Math.abs((prepRect.l + prepRect.r) / 2 - w / 2) < 2 && Math.abs((prepRect.t + prepRect.b) / 2 - h / 2) < 2, `${label} 问卜浮窗居中`);
    }
    await page.locator('[data-testid="prep-question"]').fill('在现在的屏幕比例下，我该如何稳住自己的节奏？');
    await page.locator('[data-testid="prep-confirm"]').click();
    await page.waitForSelector('[data-testid="prep-modal"]', { state: 'detached' });
    await page.waitForTimeout(160);
    checkSpreadFit(await layoutMetrics(page), `${label} 三张牌阵空牌位`);

    await toDeckOut(page);
    await dealNaturally(page);
    await page.waitForTimeout(200);
    check((await page.locator('.slot-card').count()) === 3, `${label} 三张牌都发到牌位`);
    checkSpreadFit(await layoutMetrics(page), `${label} 三张牌阵发牌后`, { withCards: true });
    if (w === 1024 || w === 844 || w === 915) await shot(page, `v3-vp-${w}x${h}-table.png`);

    // 小屏横屏下打开 AI 对话也不应把操作区撑出屏幕
    await page.locator('[data-testid="open-ai-btn"]').click();
    await page.waitForSelector('.tray--open');
    const chatFit = await page.evaluate(() => {
      const el = document.querySelector('.tray--open');
      const input = document.querySelector('[data-testid="chat-input"]');
      const send = document.querySelector('[data-testid="chat-send"]');
      const r = el.getBoundingClientRect();
      const ri = input.getBoundingClientRect();
      const rs = send.getBoundingClientRect();
      return {
        vw: innerWidth,
        vh: innerHeight,
        sw: document.documentElement.scrollWidth,
        sh: document.documentElement.scrollHeight,
        tray: { l: r.left, t: r.top, r: r.right, b: r.bottom },
        input: { l: ri.left, t: ri.top, r: ri.right, b: ri.bottom, w: ri.width },
        send: { l: rs.left, t: rs.top, r: rs.right, b: rs.bottom },
        headSW: document.querySelector('.chat-head')?.scrollWidth ?? 0,
        headCW: document.querySelector('.chat-head')?.clientWidth ?? 0,
      };
    });
    check(chatFit.sw <= w + 1 && chatFit.sh <= h + 1, `${label} 打开 AI 对话后页面无滚动条`);
    check(chatFit.tray.l >= -1 && chatFit.tray.r <= w + 1 && chatFit.tray.b <= h + 1, `${label} AI 对话窗口在屏幕内`);
    check(chatFit.input.l >= 0 && chatFit.input.r <= w + 1 && chatFit.input.b <= h + 1 && chatFit.input.w >= 40, `${label} AI 输入框可见且在屏幕内`);
    check(chatFit.send.l >= 0 && chatFit.send.r <= w + 1 && chatFit.send.b <= h + 1, `${label} AI 发送按钮在屏幕内`);
    check(chatFit.headSW <= chatFit.headCW + 2, `${label} AI 标题栏不横向溢出 (${chatFit.headSW}/${chatFit.headCW})`);
    if (w === 1024 || w === 844) await shot(page, `v3-vp-${w}x${h}-ai.png`);
    await page.locator('[data-testid="close-ai-btn"]').click();
    check(page._errors.length === 0, `${label} 无控制台/页面错误 (${page._errors.join(' | ')})`);
    await context.close();
  }

  /* ============================================================
     6. 开发专用页面布局编辑器（?dev=layout）
     ============================================================ */
  section('6. 页面布局编辑器（?dev=layout，仅开发用）');
  {
    const { context, page } = await openPage(1440, 900);
    await page.goto(`${URL}/?dev=layout`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="le-app"]');
    await page.waitForTimeout(500);
    check((await page.locator('[data-testid="table-screen"]').count()) === 0 && (await page.locator('[data-testid="cover"]').count()) === 0, '布局编辑器是独立开发入口，不与正式游戏界面混在一起');
    check((await page.locator('.le-brand small').innerText()).includes('DEV ONLY'), '顶部明确标注 DEV ONLY 开发专用');
    check((await page.locator('[data-testid="le-frame"]').getAttribute('data-scene')) === 'table', '默认进入主牌桌场景');
    check((await page.locator('.le-el').count()) >= 9, '主牌桌场景渲染了可编辑元素');

    // 三个场景都存在并可切换
    await page.locator('[data-testid="le-scene-cover"]').click();
    await page.waitForTimeout(250);
    check((await page.locator('[data-testid="le-frame"]').getAttribute('data-scene')) === 'cover' && (await page.locator('.le-el').count()) > 0, '封面场景可切换且渲染元素');
    await page.locator('[data-testid="le-scene-ai"]').click();
    await page.waitForTimeout(250);
    check((await page.locator('[data-testid="le-frame"]').getAttribute('data-scene')) === 'ai' && (await page.locator('.le-el').count()) > 0, 'AI 打开场景可切换且渲染元素');
    await page.locator('[data-testid="le-scene-table"]').click();
    await page.waitForTimeout(250);

    // 安全区检查：默认三个场景都应通过
    for (const scene of ['table', 'cover', 'ai']) {
      await page.locator(`[data-testid="le-scene-${scene}"]`).click();
      await page.waitForTimeout(180);
      await page.locator('[data-testid="le-safe-btn"]').click();
      await page.waitForSelector('[data-testid="le-safe-report"]');
      const issues = Number(await page.locator('[data-testid="le-safe-report"]').getAttribute('data-issues'));
      check(issues === 0, `默认方案「${scene}」场景比例安全区检查通过（0 处问题）`);
    }
    await shot(page, 'v3-17-layout-safe-report.png');
    await page.locator('[data-testid="le-scene-table"]').click();
    await page.waitForTimeout(180);

    // 拖动文字 + Ctrl+Z 撤销
    const textEl = page.locator('.le-el--text').first();
    const textBefore = await textEl.evaluate((el) => ({ id: el.getAttribute('data-le-el'), left: el.style.left, top: el.style.top }));
    const tb = await textEl.boundingBox();
    if (tb) {
      await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
      await page.mouse.down();
      await page.mouse.move(tb.x + tb.width / 2 + 70, tb.y + tb.height / 2 + 42, { steps: 6 });
      await page.mouse.up();
    }
    await page.waitForTimeout(220);
    const textMoved = await page.locator(`[data-testid="le-el-${textBefore.id}"]`).evaluate((el) => ({ left: el.style.left, top: el.style.top }));
    check(textMoved.left !== textBefore.left || textMoved.top !== textBefore.top, '文字元素可以用鼠标真实拖动');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(200);
    const textUndone = await page.locator(`[data-testid="le-el-${textBefore.id}"]`).evaluate((el) => ({ left: el.style.left, top: el.style.top }));
    check(textUndone.left === textBefore.left && textUndone.top === textBefore.top, 'Ctrl+Z 撤销把文字位置精确还原');

    // 牌阵整组 → 拆成单张 → 多选 → 合回整组
    await page.locator('[data-testid="le-layer-tb-spread"]').click();
    await page.waitForTimeout(160);
    const spreadInspector = await page.locator('[data-testid="le-inspector"]').innerText();
    check(
      (await page.locator('[data-testid="le-overlay"]').count()) === 1 &&
        (await page.locator('[data-testid="le-overlay-group"]').count()) === 0 &&
        spreadInspector.includes('整组牌阵') &&
        (await page.locator('[data-testid="le-explode"]').count()) === 1,
      '牌阵可整组当一块选中变换（单个包围框 + 整组模式说明）',
    );
    await page.locator('[data-testid="le-explode"]').click();
    await waitCount(page, '.le-el--card', 3);
    check((await page.locator('.le-el--spread').count()) === 0 && (await page.locator('.le-el--card').count()) === 3, '点拆分后整组牌阵变成 3 个可单独变换的牌元素');
    check(
      (await page.locator('[data-testid="le-overlay-group"]').count()) === 1 &&
        (await page.locator('[data-testid="le-inspector"]').innerText()).includes('已选 3 个元素'),
      '拆开后 3 张单牌自动多选成一个可整组变换的包围框',
    );
    const cardElIds = await page.locator('.le-el--card').evaluateAll((els) => els.map((e) => e.getAttribute('data-le-el')));
    await page.locator(`[data-testid="le-layer-${cardElIds[0]}"]`).click();
    await page.locator(`[data-testid="le-layer-${cardElIds[1]}"]`).click({ modifiers: ['Shift'] });
    await page.waitForTimeout(180);
    const inspectorText = await page.locator('[data-testid="le-inspector"]').innerText();
    check(inspectorText.includes('已选 2 个元素') && (await page.locator('[data-testid="le-overlay-group"]').count()) === 1, 'Shift 多选两张单牌后可同时变换');
    await page.locator('[data-testid="le-merge"]').first().click();
    await waitCount(page, '.le-el--spread', 1);
    check((await page.locator('.le-el--card').count()) === 0, '多选单牌后可一键合并回整组牌阵');
    await page.keyboard.press('Control+z');
    await waitCount(page, '.le-el--card', 3);
    check(true, 'Ctrl+Z 可撤销合并、恢复拆开的单牌');

    // 方案复制为副本 → 导出 JSON → 再导入（重复 ID 不覆盖，生成副本）
    await page.locator('[data-testid="le-fork-scheme"]').click();
    await waitCount(page, '[data-testid="le-scheme-list"] .le-scheme-row', 2);
    check((await page.locator('[data-testid="le-scheme-list"] .le-scheme-row').count()) === 2, '可复制为第二套布局方案');
    await page.waitForTimeout(200);
    const dlPromise = page.waitForEvent('download', { timeout: 12000 });
    await page.locator('[data-testid="le-export"]').click();
    const dl = await dlPromise;
    const exportedJson = path.join(TMP, 'layout-export.layout.json');
    await dl.saveAs(exportedJson);
    const exported = JSON.parse(fs.readFileSync(exportedJson, 'utf8'));
    check(exported.format === 'fateloom-page-layout' && exported.scheme?.scenes?.table?.elements?.length > 0, '导出 JSON 含 format、版本与三场景元素');
    await page.locator('[data-testid="le-import-input"]').setInputFiles(exportedJson);
    await waitCount(page, '[data-testid="le-scheme-list"] .le-scheme-row', 3, 10000);
    check((await page.locator('[data-testid="le-scheme-list"] .le-scheme-row').count()) === 3, '再次导入同一 JSON 不会覆盖，自动新增第 3 套方案');
    // 手动保存并检查 localStorage
    await page.locator('[data-testid="le-save"]').click();
    await page.waitForTimeout(200);
    const savedPageLayouts = await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.pagelayouts.v1') || 'null'));
    check(savedPageLayouts?.schemes?.length === 3 && savedPageLayouts.schemes.every((s) => s.scenes?.cover && s.scenes?.table && s.scenes?.ai), '页面布局方案保存到 localStorage（三场景俱全）');
    const activePageSchemeId = await page.evaluate(() => localStorage.getItem('fateloom.pagelayout.active.v1'));
    check(Boolean(activePageSchemeId), '当前页面布局方案 ID 已保存');
    // 删除导入的方案，保留原始方案
    await page.locator(`[data-testid="le-scheme-del-${activePageSchemeId}"]`).click();
    await waitCount(page, '[data-testid="le-scheme-list"] .le-scheme-row', 2);
    check((await page.locator('[data-testid="le-scheme-list"] .le-scheme-row').count()) === 2, '可删除其中一套方案（不会删掉全部）');
    await page.locator('[data-testid="le-save"]').click();
    await page.waitForTimeout(200);
    await shot(page, 'v3-18-layout-editor.png');

    // 刷新后方案仍在
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="le-app"]');
    await page.waitForTimeout(450);
    check((await page.locator('[data-testid="le-scheme-list"] .le-scheme-row').count()) === 2, '刷新布局编辑器后已保存的方案仍在');
    check(page._errors.length === 0, `页面布局编辑器无控制台/页面错误 (${page._errors.join(' | ')})`);
    await context.close();
  }
  /* ============================================================
     7. 真实大模型 API 入口（page.route 模拟接口，不联网）
     ============================================================ */
  section('7. 真实大模型 API 入口（模拟接口）');
  {
    const { context, page } = await openPage(1440, 900);
    await resetStorage(page);
    const secret = 'sk-e2e-fake-secret-9f3a7c';

    await page.locator('[data-testid="cover-settings"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    const baseInput = page.locator('[data-testid="api-base-url"]');
    const modelInput = page.locator('[data-testid="api-model"]');
    const keyInput = page.locator('[data-testid="api-key"]');
    check((await baseInput.inputValue()) === 'http://62.84.174.118:41729/v1', 'API 设置默认填入公共配置的 Base URL');
    check((await modelInput.inputValue()) === 'opencode-zen-free/deepseek-v4.1-flash-free', 'API 设置默认填入公共配置的模型名');
    check((await keyInput.getAttribute('type')) === 'password' && (await keyInput.inputValue()) === '', '密钥输入框为密码类型且默认空白');
    check((await page.locator('[data-testid="api-state"]').innerText()).includes('未填密钥'), '未填密钥时状态标注「本地演示」');

    // Base URL 校验
    await keyInput.fill(secret);
    await baseInput.fill('ftp://example.com/v1');
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForSelector('[data-testid="api-message"]');
    check((await page.locator('[data-testid="api-message"]').innerText()).includes('只支持 http 或 https'), 'Base URL 非 http/https 被拒绝');
    check((await page.evaluate(() => localStorage.getItem('fateloom.ai.v1'))) === null, '校验失败时不会保存配置');
    await baseInput.fill('http://user:pass@example.com/v1');
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="api-message"]')?.textContent?.includes('用户名或密码'));
    check(true, 'Base URL 带用户名密码被拒绝');
    await baseInput.fill('http://example.com/v1?foo=1');
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="api-message"]')?.textContent?.includes('查询参数'));
    check(true, 'Base URL 带查询参数被拒绝');

    // 保存默认配置：配置进 localStorage，密钥只进 sessionStorage
    await baseInput.fill('http://62.84.174.118:41729/v1');
    await modelInput.fill('mock/model-a');
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="api-message"]')?.textContent?.includes('已保存'));
    const storedAi = await page.evaluate(() => JSON.parse(localStorage.getItem('fateloom.ai.v1') || 'null'));
    check(
      storedAi?.baseUrl === 'http://62.84.174.118:41729/v1' &&
        storedAi?.model === 'mock/model-a' &&
        storedAi?.stream === true &&
        storedAi?.temperature === 0.8 &&
        storedAi?.timeoutMs === 60000,
      '接口配置保存 Base URL / 模型 / 流式 / 温度 / 超时',
    );
    check(Boolean(storedAi) && !JSON.stringify(storedAi).includes(secret), '接口配置文件不包含密钥');
    check(!(await page.evaluate(() => JSON.stringify(localStorage))).includes(secret), 'API 密钥没有写入 localStorage');
    check((await page.evaluate(() => sessionStorage.getItem('fateloom.aiKey.v1'))) === secret, 'API 密钥只保存在 sessionStorage');
    check((await keyInput.inputValue()) === '', '保存后密钥输入框立即清空、不回显密钥');
    await shot(page, 'v3-19-settings-api.png');

    // 模型列表：Bearer 头、解析去重排序、选择并保存
    let modelsAuth = '';
    await page.route('**/models', async (route) => {
      modelsAuth = route.request().headers()['authorization'] || '';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            { id: 'zeta-model', name: 'Zeta' },
            { id: 'alpha-model', name: 'Alpha' },
            { id: 'alpha-model', name: 'Alpha 重复项' },
            { name: '缺少 id 的项' },
          ],
        }),
      });
    });
    await page.locator('[data-testid="api-test"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="api-message"]')?.textContent?.includes('连接成功'), null, { timeout: 8000 });
    check(modelsAuth === `Bearer ${secret}`, '拉取模型列表时携带 Authorization: Bearer 密钥');
    check((await page.locator('[data-testid="api-message"]').innerText()).includes('2 个模型'), '模型列表解析 id/name 并去重');
    const modelOpts = await page.locator('[data-testid="api-model-select"] option').allInnerTexts();
    check(modelOpts.length === 3 && modelOpts[1].includes('alpha-model') && modelOpts[2].includes('zeta-model'), '模型列表按名称排序供选择');
    await page.locator('[data-testid="api-model-select"]').selectOption('zeta-model');
    await page.waitForTimeout(120);
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('fateloom.ai.v1') || '{}').model === 'zeta-model');
    check(true, '选择模型后可以保存新模型');
    await page.unroute('**/models');

    // 重新打开设置：不回显密钥，只提示已保存
    await page.locator('[data-testid="settings-close"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]', { state: 'detached' });
    await page.locator('[data-testid="cover-settings"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    check((await page.locator('[data-testid="api-key"]').inputValue()) === '', '重新打开设置页不会回显已保存的密钥');
    check((await page.locator('[data-testid="api-key"]').getAttribute('placeholder')).includes('已保存'), '密钥框只提示已保存，不显示内容');
    check((await page.locator('[data-testid="api-state"]').innerText()).includes('已填写密钥'), '状态标签显示已填写密钥');
    await page.locator('[data-testid="settings-close"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]', { state: 'detached' });

    // 流式 SSE 回复
    await startTable(page);
    await page.waitForTimeout(250);
    const sseBody = [
      'data: {"choices":[{"delta":{"content":"星夜"}}]}',
      '',
      'data: {"choices":[{"delta":{"content":"正在回应你的问题。"},"finish_reason":"stop"}]}',
      '',
      'data: [DONE]',
      '',
      '',
    ].join('\n');
    let chatReq = null;
    await page.route('**/chat/completions', async (route) => {
      chatReq = { headers: route.request().headers(), body: route.request().postDataJSON() };
      await route.fulfill({
        status: 200,
        headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' },
        body: sseBody,
      });
    });
    await page.locator('[data-testid="open-ai-btn"]').click();
    await page.waitForSelector('.tray--open');
    check((await page.locator('[data-testid="ai-demo-badge"]').innerText()).includes('真实模型'), '填好密钥后 AI 窗口显示真实模型徽标');
    check((await page.locator('.chat-disclaimer').innerText()).includes('真实大模型接口'), '真实模式显示对应的密钥与提示说明');
    await page.locator('[data-testid="chat-input"]').fill('这次占卜最关键的是什么？');
    await page.locator('[data-testid="chat-send"]').click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('.chat-msg.is-assistant .bubble')].some((el) => el.textContent?.includes('星夜正在回应你的问题。')),
      null,
      { timeout: 8000 },
    );
    const streamReply = await page.locator('.chat-msg.is-assistant .bubble').last().innerText();
    check(streamReply.includes('星夜正在回应你的问题。'), 'SSE 流式分块（含 [DONE]）正确拼接显示');
    check(chatReq?.headers['authorization'] === `Bearer ${secret}`, '聊天请求携带 Bearer 密钥');
    check(chatReq?.body?.model === 'zeta-model' && chatReq?.body?.stream === true && chatReq?.body?.temperature === 0.8, '聊天请求体包含 model / stream / temperature');
    check(
      Array.isArray(chatReq?.body?.messages) &&
        chatReq.body.messages[0]?.role === 'system' &&
        chatReq.body.messages.some((m) => m.role === 'user' && m.content.includes('这次占卜最关键的是什么')),
      '聊天请求包含系统提示与用户问题',
    );
    check((await page.locator('.chat-source-tag').count()) === 1, '真实模型回答带有「真实模型」来源标记');
    check(page._errors.length === 0, `真实模式流式对话无页面脚本错误 (${page._errors.join(' | ')})`);

    // 关闭流式 → 非流式 JSON
    await page.locator('[data-testid="close-ai-btn"]').click();
    await page.waitForSelector('.tray--closed');
    await page.locator('[data-testid="nav-settings"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    await page.locator('[data-testid="api-stream"]').uncheck();
    await page.locator('[data-testid="api-save"]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('fateloom.ai.v1') || '{}').stream === false);
    check((await page.locator('[data-testid="api-state"]').innerText()).includes('已填写密钥'), '仅修改流式开关后原密钥仍然保留');
    await page.locator('[data-testid="settings-close"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]', { state: 'detached' });

    await page.unroute('**/chat/completions');
    let nonStreamBody = null;
    await page.route('**/chat/completions', async (route) => {
      nonStreamBody = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { role: 'assistant', content: '这是非流式 JSON 回复。' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 12, completion_tokens: 6 },
        }),
      });
    });
    await page.locator('[data-testid="open-ai-btn"]').click();
    await page.waitForSelector('.tray--open');
    await page.locator('[data-testid="chat-input"]').fill('第二问');
    await page.locator('[data-testid="chat-send"]').click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('.chat-msg.is-assistant .bubble')].some((el) => el.textContent?.includes('这是非流式 JSON 回复。')),
      null,
      { timeout: 8000 },
    );
    check(nonStreamBody?.stream === false, '非流式请求体 stream=false');
    check(true, '非流式 JSON 回复（choices[0].message.content）正确显示');

    // 401 错误：自动回退本地解读，错误信息脱敏
    await page.unroute('**/chat/completions');
    await page.route('**/chat/completions', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: { message: `Incorrect API key provided: ${secret}` } }),
      });
    });
    await page.locator('[data-testid="chat-input"]').fill('第三问：接口失败时怎么办？');
    await page.locator('[data-testid="chat-send"]').click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('.chat-msg.is-assistant .bubble')].some((el) => el.textContent?.includes('已自动改用本地演示解读')),
      null,
      { timeout: 8000 },
    );
    const fallbackText = await page.locator('.chat-msg.is-assistant .bubble').last().innerText();
    check(fallbackText.includes('已自动改用本地演示解读') && fallbackText.includes('不是真实 AI 模型的回答'), '真实接口失败时自动回退本地演示并明确标注');
    check(!fallbackText.includes(secret), '回退回答中没有泄露密钥');
    const errorDisclaimer = await page.locator('.chat-disclaimer').innerText();
    check(errorDisclaimer.includes('上一次真实模型请求没有成功') && errorDisclaimer.includes('HTTP 401'), '失败原因显示在说明条中');
    check(!(await page.locator('.tray--open').innerText()).includes(secret), '整个对话窗口里都没有出现密钥');
    check(!(await page.evaluate(() => JSON.stringify(localStorage))).includes(secret), '失败后 localStorage 仍不含密钥');

    // 生成中停止
    await page.unroute('**/chat/completions');
    await page.route('**/chat/completions', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2400));
      await route
        .fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ choices: [{ message: { content: '迟到的回答' }, finish_reason: 'stop' }] }),
        })
        .catch(() => {});
    });
    await page.locator('[data-testid="chat-input"]').fill('第四问：测试停止');
    await page.locator('[data-testid="chat-send"]').click();
    await page.waitForSelector('[data-testid="chat-stop"]');
    check((await page.locator('[data-testid="chat-send"]').count()) === 0, '生成过程中发送按钮变成停止按钮');
    await page.locator('[data-testid="chat-stop"]').click();
    await page.waitForSelector('[data-testid="chat-send"]', { timeout: 5000 });
    check((await page.locator('[data-testid="chat-stop"]').count()) === 0, '点击停止后结束生成并恢复发送按钮');
    check(!(await page.locator('.tray--open').innerText()).includes('迟到的回答'), '停止后不会写入迟到的回答');
    await page.waitForTimeout(2500);
    await page.unroute('**/chat/completions');

    // 清除密钥 → 回到本地演示
    await page.locator('[data-testid="nav-settings"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]');
    await page.locator('[data-testid="api-clear-key"]').click();
    check((await page.evaluate(() => sessionStorage.getItem('fateloom.aiKey.v1'))) === null, '清除密钥后 sessionStorage 里不再有密钥');
    check((await page.locator('[data-testid="api-state"]').innerText()).includes('未填密钥'), '清除密钥后状态标签回到未填密钥');
    await page.locator('[data-testid="settings-close"]').click();
    await page.waitForSelector('[data-testid="settings-modal"]', { state: 'detached' });
    check((await page.locator('[data-testid="ai-demo-badge"]').innerText()).includes('本地演示'), '清除密钥后 AI 窗口回到本地演示徽标');
    check((await page.locator('.chat-disclaimer').innerText()).includes('并不是真实 AI 模型'), '清除密钥后恢复本地演示说明');
    await context.close();
  }
} catch (error) {
  failed += 1;
  failures.push(`脚本异常：${error instanceof Error ? error.stack || error.message : String(error)}`);
  console.error('E2E 脚本异常:', error);
}

await browser.close();
console.log(`\n===== 结果：${passed} 通过 / ${failed} 失败 =====`);
if (failures.length) {
  console.log('失败项：');
  failures.forEach((f, i) => console.log(`${i + 1}. ${f}`));
}
fs.writeFileSync(
  path.join(OUT, 'e2e-report.json'),
  JSON.stringify({ ok: failed === 0, passed, failed, failures, finishedAt: new Date().toISOString() }, null, 2),
);
process.exitCode = failed === 0 ? 0 : 1;
