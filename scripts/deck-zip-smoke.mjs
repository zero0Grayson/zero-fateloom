import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { strToU8, zipSync } from 'fflate';
import { CARD_IDS, faceFileNames, makeBackPng, makeFacePng, makePng, writeFixtures } from './lib-fixtures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUT = path.join(ROOT, 'preview');
const TMP = path.join(os.tmpdir(), 'fateloom-deck-zip-smoke');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

const report = { checks: [], errors: [] };
const check = (ok, label) => {
  report.checks.push(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) throw new Error(`CHECK FAILED: ${label}`);
};

/* ---------------- build real ZIP fixtures ---------------- */
const root = 'fateloom-deck/';
const backBytes = new Uint8Array(makeBackPng(350, 600, [52, 32, 96]));
const faceBytes = CARD_IDS.map((_, i) => new Uint8Array(makeFacePng(i)));
const facePaths = Object.fromEntries(CARD_IDS.map((id) => [id, `images/faces/${id}.png`]));
const faceFiles = Object.fromEntries(CARD_IDS.map((id, i) => [root + facePaths[id], faceBytes[i]]));
const goodManifest = {
  format: 'fateloom-deck',
  version: 1,
  id: 'custom-imported-001',
  name: '导入验证牌组',
  system: 'rider-waite',
  back: 'images/back.png',
  faces: facePaths,
  exportedAt: Date.now(),
};

let zipSeq = 0;
function writeZip(label, manifest, extra = {}, opts = {}) {
  zipSeq += 1;
  const entries = {
    [root + 'images/back.png']: backBytes,
    ...faceFiles,
    ...extra,
  };
  for (const key of opts.omit ?? []) delete entries[key];
  if (manifest !== undefined) {
    entries[root + 'manifest.json'] =
      typeof manifest === 'string' ? strToU8(manifest) : strToU8(JSON.stringify(manifest));
  }
  const file = path.join(TMP, `${String(zipSeq).padStart(2, '0')}-${label}.zip`);
  fs.writeFileSync(file, zipSync(entries, { level: 0 }));
  return file;
}
const lastId = CARD_IDS[CARD_IDS.length - 1];
const firstId = CARD_IDS[0];

const corruptZip = path.join(TMP, 'corrupt.zip');
fs.writeFileSync(corruptZip, Buffer.from('PK\u0003\u0004 this is not really a zip archive'));

// Real files for UI bad-image checks
const fx = writeFixtures(path.join(TMP, 'ui'), {});
const dirUnrecognized = path.join(TMP, 'ui', 'mystery');
fs.mkdirSync(dirUnrecognized, { recursive: true });
const unrecognizedFiles = [];
for (let i = 0; i < 78; i += 1) {
  const f = path.join(dirUnrecognized, `mystery-${String(i + 1).padStart(3, '0')}.png`);
  fs.writeFileSync(f, makeFacePng((i * 7 + 3) % 78));
  unrecognizedFiles.push(f);
}
const dupDirA = path.join(TMP, 'ui', 'dupA');
const dupDirB = path.join(TMP, 'ui', 'dupB');
fs.mkdirSync(dupDirA, { recursive: true });
fs.mkdirSync(dupDirB, { recursive: true });
fs.writeFileSync(path.join(dupDirA, 'wands-01.png'), makeFacePng(22));
fs.writeFileSync(path.join(dupDirB, 'wands-01.png'), makeFacePng(23));
const duplicateNameFiles = [
  path.join(dupDirA, 'wands-01.png'),
  path.join(dupDirB, 'wands-01.png'),
  ...fx.faces.slice(23),
];

/* ---------------- browser ---------------- */
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(20000);
page.on('pageerror', (e) => report.errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') report.errors.push(`console: ${m.text()}`);
});
page.on('dialog', async (d) => d.accept());

const text = async (testId) => (await page.locator(`[data-testid="${testId}"]`).innerText()).replace(/\s+/g, ' ').trim();
const waitText = (testId, sub, timeout = 20000) =>
  page.waitForFunction(
    ({ testId: id, sub: expected }) => (document.querySelector(`[data-testid="${id}"]`)?.textContent || '').includes(expected),
    { testId, sub },
    { timeout },
  );

try {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('fateloom.settings.v1', JSON.stringify({ motion: false }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-testid="cover-start"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.locator('[data-testid="nav-decks"]').click();
  await page.waitForSelector('[data-testid="decks-modal"]');

  /* ---------- A. 图片校验（真实上传） ---------- */
  await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.notImage);
  const mimeErr = await (await page.waitForSelector('[data-testid="deck-back-error"]')).innerText();
  check(mimeErr.includes('只支持 PNG') || mimeErr.includes('只支持'), 'UI：TXT（MIME 不对）牌背被拒：' + mimeErr);

  await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.bad);
  await waitText('deck-back-error', '未通过格式校验');
  check(true, 'UI：伪装成 .png 的文字（Magic Bytes 校验）被拒');

  await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.tiny);
  await waitText('deck-back-error', '尺寸太小');
  check(true, 'UI：4×4 过小牌背被拒');

  await page.locator('[data-testid="deck-back-input"]').setInputFiles(fx.back);
  await waitText('deck-back-info', '350×600');
  check(true, 'UI：正常牌背通过校验：' + (await text('deck-back-info')));

  // 77 faces → 缺 1 张
  await page.locator('[data-testid="deck-face-input"]').setInputFiles(fx.faces.slice(0, 77));
  await waitText('deck-face-error', '还缺 1 张牌面', 40000);
  check(true, 'UI：77 张牌面被拒：' + (await text('deck-face-error')).slice(0, 70));

  // 同名两张 → 同牌重复
  await page.locator('[data-testid="deck-face-input"]').setInputFiles(duplicateNameFiles);
  await waitText('deck-face-error', '指向同一张牌', 40000);
  check(true, 'UI：重复指向同一张牌被拒');

  // 乱名 78 张 → 先失败，勾选顺序回退后成功
  await page.locator('[data-testid="deck-face-input"]').setInputFiles(unrecognizedFiles);
  await waitText('deck-face-error', '无法从文件名识别牌名', 40000);
  check(true, 'UI：不识别文件名时明确报错并提示按顺序回退');
  await page.locator('[data-testid="deck-order-fallback"]').check();
  await waitText('deck-face-info', '78 / 78', 45000);
  check(true, 'UI：勾选按选择顺序回退后 78 张校验通过');

  // 构建并保存自定义牌组（内置牌背 II + 顺序回退的 78 张牌面）
  await page.locator('[data-testid="deck-name"]').fill('整理测试牌组');
  await page.locator('[data-testid="deck-back-loom-ii"]').click();
  await page.locator('[data-testid="deck-save"]').click();
  await page.waitForFunction(() => (localStorage.getItem('fateloom.activeDeckId.v1') || '').startsWith('custom-'));
  const ownId = await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'));
  await page.waitForSelector(`[data-testid="deck-option-${ownId}"][data-active="true"]`);
  const ownRow = (await page.locator(`[data-testid="deck-option-${ownId}"]`).innerText()).replace(/\s+/g, ' ');
  check(ownRow.includes('整理测试牌组') && ownRow.includes('78 张自定义牌面'), 'UI：新建自定义牌组保存并设为使用中：' + ownRow);

  // 编辑：改名不改图，牌面仍保留
  await page.locator(`[data-testid="deck-edit-${ownId}"]`).click();
  check((await page.locator('[data-testid="deck-name"]').inputValue()) === '整理测试牌组', 'UI：编辑时回填名称');
  const editInfo = await page.locator('.deck-builder').innerText();
  check(editInfo.includes('当前牌组已保存 78 张自定义牌面'), 'UI：编辑时提示已保存 78 张牌面');
  await page.locator('[data-testid="deck-name"]').fill('整理测试牌组·改');
  await page.locator('[data-testid="deck-save"]').click();
  await page.waitForFunction(
    (id) => (document.querySelector(`[data-testid="deck-option-${id}"]`)?.textContent || '').includes('整理测试牌组·改'),
    ownId,
  );
  check(true, 'UI：编辑改名保存成功且未丢失自定义牌面');

  /* ---------- B. ZIP 导入错误用例 ---------- */
  const countCustom = () => page.locator('[data-testid^="deck-option-"][data-testid^="deck-option-custom-"]').count();
  const baseCustomCount = await countCustom();
  const customOptionIds = () =>
    page.locator('[data-testid^="deck-option-custom-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')));

  async function expectZipError(label, file, expected) {
    const before = await customOptionIds();
    await page.locator('[data-testid="deck-import-input"]').setInputFiles(file);
    await waitText('deck-zip-error', expected, 30000);
    const msg = await text('deck-zip-error');
    const after = await customOptionIds();
    check(JSON.stringify(before) === JSON.stringify(after), `ZIP「${label}」被拒，牌组列表未变`);
    return msg;
  }

  const badZipCases = [
    ['损坏的ZIP', corruptZip, 'ZIP 文件已损坏'],
    ['无manifest', writeZip('no-manifest', undefined), '没有找到 manifest.json'],
    ['manifest坏JSON', (() => { const f = path.join(TMP, 'bad-json.zip'); fs.writeFileSync(f, zipSync({ [root + 'manifest.json']: strToU8('{bad json') })); return f; })(), '不是有效的 JSON'],
    ['format不对', writeZip('bad-format', { ...goodManifest, id: 'x1', format: 'other-app' }), 'format 不匹配'],
    ['version不对', writeZip('bad-version', { ...goodManifest, id: 'x2', version: 2 }), '不支持的牌组版本'],
    ['体系不兼容', writeZip('bad-system', { ...goodManifest, id: 'x3', system: 'thoth' }), '牌组体系不兼容'],
    ['缺名称', writeZip('no-name', { ...goodManifest, id: 'x4', name: '   ' }), '缺少牌组名称'],
    ['牌背文件缺失', writeZip('back-missing', { ...goodManifest, id: 'x5', back: 'images/nope.png' }), '牌背图片不存在'],
    ['牌背路径越界', writeZip('back-traversal', { ...goodManifest, id: 'x6', back: '../outside.png' }), '牌背图片不存在'],
    ['牌背坏图', writeZip('back-bad', { ...goodManifest, id: 'x7' }, { [root + 'images/back.png']: strToU8('not an image') }), '牌背图片校验失败'],
    ['faces类型错', writeZip('faces-array', { ...goodManifest, id: 'x8', faces: [] }), 'faces 字段格式无效'],
    ['只有77张', writeZip('face-count', { ...goodManifest, id: 'x9', faces: { ...facePaths, [lastId]: undefined } }), '牌面数量不完整：需要 78 张，压缩包里是 77 张'],
    ['未知卡牌ID', writeZip('face-unknown', { ...goodManifest, id: 'x10', faces: { ...Object.fromEntries(Object.entries(facePaths).slice(0, 77)), 'major-99': facePaths[lastId] } }), '未知的卡牌 ID：major-99'],
    ['牌面文件缺失', writeZip('face-file-missing', { ...goodManifest, id: 'x11' }, {}, { omit: [root + facePaths[lastId]] }), '图片文件不存在'],
    ['两牌共用一图', writeZip('face-shared', { ...goodManifest, id: 'x12', faces: { ...facePaths, [lastId]: facePaths[firstId] } }), '指向了同一张牌面文件'],
    ['牌面坏图', writeZip('face-bad', { ...goodManifest, id: 'x13' }, { [root + facePaths[lastId]]: strToU8('not an image') }), '无法读取'],
    ['重复内置ID', writeZip('dup-builtin-id', { ...goodManifest, id: 'builtin-loom-i' }), '已存在，不能覆盖已有牌组'],
  ];
  const zipMessages = {};
  for (const [label, file, expected] of badZipCases) {
    zipMessages[label] = await expectZipError(label, file, expected);
  }
  check((await countCustom()) === baseCustomCount, `ZIP 错误用例全部被拒后自定义牌组仍是 ${baseCustomCount} 套`);

  /* ---------- C. 正常导入一个新 ID 的整套牌组 ---------- */
  const goodZip = writeZip('good-import', goodManifest);
  await page.locator('[data-testid="deck-import-input"]').setInputFiles(goodZip);
  await page.waitForSelector('[data-testid="deck-option-custom-imported-001"][data-active="true"]', { timeout: 30000 });
  const toastText = await text('toast');
  check(toastText.includes('已导入牌组') && toastText.includes('导入验证牌组'), 'ZIP：整套 78 张 + 牌背成功导入并自动切换：' + toastText);
  check((await countCustom()) === baseCustomCount + 1, 'ZIP：成功导入后自定义牌组数量 +1');
  const importedRow = (await page.locator('[data-testid="deck-option-custom-imported-001"]').innerText()).replace(/\s+/g, ' ');
  check(importedRow.includes('78 张自定义牌面'), 'ZIP：导入的牌组详情显示 78 张自定义牌面');

  // 校验 IndexedDB 里真实存了 78 张、牌背是 data URL
  const storedInfo = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open('fateloom-decks', 1);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('decks', 'readonly');
          const get = tx.objectStore('decks').get('custom-imported-001');
          get.onsuccess = () => {
            const d = get.result;
            resolve({ name: d?.name, faceCount: d?.faces ? Object.keys(d.faces).length : 0, backPrefix: String(d?.backSrc || '').slice(0, 22) });
            db.close();
          };
        };
        req.onerror = () => resolve(null);
      }),
  );
  check(storedInfo && storedInfo.faceCount === 78 && storedInfo.backPrefix === 'data:image/png;base64,', 'IndexedDB：真实持久化 78 张牌面与牌背图片');

  // 同样的 ZIP 再导一次 → 重复 ID 被拒
  const dupMsg = await expectZipError('重复导入同ID', goodZip, '已存在，不能覆盖已有牌组');
  check(dupMsg.includes('custom-imported-001'), 'ZIP：重复导入被拒且提示具体 ID');

  /* ---------- D. 再导入一个无牌面（占位牌面）+ 非 custom 前缀 ID ---------- */
  const emptyFacesZip = writeZip('good-empty-faces', {
    ...goodManifest,
    id: 'my-own-id-777',
    name: '只换牌背的导入组',
    faces: {},
  });
  const countBeforeEmpty = await countCustom();
  await page.locator('[data-testid="deck-import-input"]').setInputFiles(emptyFacesZip);
  await page.waitForFunction(
    (before) => document.querySelectorAll('[data-testid^="deck-option-custom-"]').length === before + 1,
    countBeforeEmpty,
    { timeout: 30000 },
  );
  const generatedActive = await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'));
  check(generatedActive.startsWith('custom-') && generatedActive !== 'custom-imported-001', 'ZIP：非 custom 前缀 ID 自动生成新 ID，不覆盖：' + generatedActive);
  const emptyRow = (await page.locator(`[data-testid="deck-option-${generatedActive}"]`).innerText()).replace(/\s+/g, ' ');
  check(emptyRow.includes('只换牌背的导入组') && emptyRow.includes('内置矢量占位牌面'), 'ZIP：无牌面牌组导入为占位牌面牌组');

  // 切回导入的全套牌组，检查牌局界面真的用新牌背
  await page.locator('[data-testid="deck-use-custom-imported-001"]').click();
  await page.waitForSelector('[data-testid="deck-option-custom-imported-001"][data-active="true"]');
  const importedBackPrefix = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open('fateloom-decks', 1);
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction('decks', 'readonly').objectStore('decks').get('custom-imported-001');
          get.onsuccess = () => {
            resolve(String(get.result?.backSrc || '').slice(0, 80));
            db.close();
          };
        };
      }),
  );
  await page.locator('[data-testid="decks-modal"] .sheet-head .icon-btn').click();
  await page.waitForTimeout(250);
  await page.locator('[data-testid="nav-ask"]').click();
  await page.waitForSelector('.prep-modal');
  await page.locator('[data-testid="prep-question"]').fill('导入牌组后，牌背是否真的换新了？');
  await page.locator('[data-testid="prep-confirm"]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid="card-box"]').click();
  await page.waitForTimeout(700);
  const miniSrcs = await page.locator('.box-mini-deck img').evaluateAll((els) => els.map((e) => (e.getAttribute('src') || '').slice(0, 80)));
  check(miniSrcs.length > 0 && miniSrcs.every((s) => s === importedBackPrefix && s.startsWith('data:image/png;base64,')), '牌局：抽屉里的牌堆使用导入的自定义牌背');
  await page.screenshot({ path: path.join(OUT, 'deck-zip-01-imported-drawer.png') });

  /* ---------- E. 刷新后 IndexedDB 牌组仍在，自定义牌组可删除 ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="cover-resume"]');
  await page.locator('[data-testid="cover-resume"]').click();
  await page.waitForSelector('[data-testid="table-screen"]');
  await page.waitForTimeout(450);
  await page.locator('[data-testid="nav-decks"]').click();
  await page.waitForSelector('[data-testid="decks-modal"]');
  await page.waitForSelector('[data-testid="deck-option-custom-imported-001"][data-active="true"]');
  check(true, '刷新后：导入的牌组仍在，并保持为当前使用牌组');

  await page.locator('[data-testid="deck-delete-custom-imported-001"]').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="deck-option-custom-imported-001"]'));
  const fallbackActive = await page.evaluate(() => localStorage.getItem('fateloom.activeDeckId.v1'));
  check(fallbackActive === 'builtin-loom-i', '删除当前自定义牌组后自动回到内置牌组 I');
  await page.screenshot({ path: path.join(OUT, 'deck-zip-02-after-delete.png'), timeout: 30000 });

  report.zipMessages = zipMessages;
  report.storedInfo = storedInfo;
  report.customCount = await countCustom();
  report.errors = report.errors;
  check(report.errors.length === 0, '全程无 console/page 错误');
  report.ok = true;
} catch (error) {
  report.ok = false;
  report.failure = error instanceof Error ? error.message : String(error);
  report.errors = report.errors;
  try {
    await page.screenshot({ path: path.join(OUT, 'deck-zip-FAIL.png'), timeout: 15000 });
  } catch {
    // ignore
  }
} finally {
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'deck-zip-report.json'), JSON.stringify(report, null, 2));
}
if (!report.ok) {
  console.error('DECK ZIP SMOKE FAILED:', report.failure);
  console.error(report.checks.slice(-4).join('\n'));
  process.exitCode = 1;
} else {
  console.log('DECK ZIP SMOKE OK:', report.checks.length, 'checks');
}
