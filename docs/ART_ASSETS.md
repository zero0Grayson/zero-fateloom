# 美术素材说明与替换清单（v0.4，2026-12-25）

## 1. 当前策略：正式素材逐步替换 + 牌组可整套替换

本项目是「zero · 命运织机」的**横版电脑原型**。本次制作时，内置 AI 生图工具因账户余额为空不可用，因此除了你提供的两张牌背、牌盒、牌盒抽屉和织线引路人外，其余美术采用程序矢量占位：

- 牌背：使用你提供的两张图（原图也在项目 `美术素材/` 目录里）——`public/assets/backs/back-loom-i.png`（罗马数字 I · 鎏金月）与 `back-loom-ii.png`（罗马数字 II · 银月），已做成两套内置牌组，程序默认可选。
- 正式美术已接入：你提供的 `美术素材/牌盒.png` → `public/assets/art/box-closed.png`（牌盒关闭态）、`美术素材/牌盒抽屉.png` → `public/assets/art/box-drawer.png`（牌盒打开/抽屉内部）、`美术素材/织线引路人.png` → `public/assets/art/mascot-guide.png`（封面、牌桌、AI 对话里的织线引路人）。
- 以后你上传的新美术素材仍然放到项目根目录的 `美术素材/`；接入时把实际用到的图复制到 `public/assets/art/` 并更新对应组件即可。
- 78 张牌面：默认是程序矢量占位（按牌名、数字、花色绘制）；**现在就能在「牌组」里上传整套 78 张自己的牌面替换**，并保存成多套牌组随时切换；多张牌阵里自定义牌面按原始比例完整显示（不裁切、不拉伸拉糊）。
- 自定义牌组支持新建、编辑、改名保存、删除（二次确认；删除当前牌组自动回到内置牌组 I）以及导出/导入 ZIP 牌组包。
- 封面、桌布、图标、面板边框等仍是程序矢量（SVG / CSS）；桌布和装饰可以在「桌面布置」里导入替换，AI 解牌和翻牌界面共用这一套桌面背景与装饰（不再叠加场景专属的固定烛火/罗盘）。
- 占位美术与业务逻辑分离：卡牌、牌阵、牌义、存档、历史快照都不依赖具体图片，换牌面不会改变已保存的历史记录。
- 操作音效采用 Kenney.nl 的 CC0 音效包（可商用、无需署名），存放在 `public/assets/audio/`，来源与许可证见该目录 `LICENSE-CC0.txt`。

> 美术方向（占位与正式素材都建议遵守）：深午夜蓝 / 酒红丝绒 / 古铜金线，烛光与月光从左上到右下，古典神秘、成熟二次元游戏场景感；不使用紫蓝科技渐变、玻璃拟态、Emoji 或系统图标。

## 2. 现在就能替换的素材（已做成真实功能）

| 类型 | 入口 | 支持格式 | 限制 | 存放位置 |
|---|---|---|---|---|
| 自定义牌背 | 牌组 → 新建/编辑自定义牌组 → 上传牌背 | PNG / JPEG / WebP / GIF | ≤ 1000 KB（超过 4 倍直接拒绝）；最长边 ≤ 1400px，静态超限自动压缩；最短边 ≥ 8px | IndexedDB `fateloom-decks` |
| 整套 78 张牌面 | 牌组 → 新建/编辑自定义牌组 → 选择 78 张牌面图片 | PNG / JPEG / WebP / GIF | 单张 ≤ 1100 KB；静态超限自动压缩为 WebP/JPEG；GIF 须本身 ≤ 1100 KB 且边长 ≤ 1400px；必须完整 78 张且不重复；最短边 ≥ 8px | IndexedDB `fateloom-decks`（压缩后的 dataURL） |
| 自定义牌组（整体） | 牌组 → 新建自定义牌组 / 编辑 / 删除 | 同上 | 新建时自动生成 `custom-<uuid>`；可改名称（最长 32 字）并保留已上传的牌背/牌面；删除需二次确认，不覆盖已有牌组 | IndexedDB `fateloom-decks` |
| ZIP 牌组包 | 牌组 → 导出 / 导入 ZIP 牌组 | ZIP（内含 `manifest.json` + 图片，导出文件名 `<牌组名>.fateloom-deck.zip`） | ≤ 180 MB；导入逐项校验，见第 5 节 | 导入后存 IndexedDB |
| 自定义桌布 | 桌面布置 → 导入桌布 / 桌布标签页 | PNG / JPEG / WebP / GIF | 静态图自动压缩到 ≤ 2560px；GIF ≤ 4.5 MB 且边长 ≤ 2560px，保留动画帧 | 本地存储（桌面方案） |
| 自定义装饰 | 桌面布置 → 我的装饰 → 自定义 | PNG / WebP / GIF（透明底最佳） | ≤ 2.5 MB、边长 ≤ 1024px；GIF 保留动画帧 | 本地存储（自定义素材 + 方案引用） |

内置牌背：`builtin-loom-i`（牌背 I）、`builtin-loom-ii`（牌背 II）。
内置桌布 ID：`night-table`（星夜织桌）、`velvet-dusk`（暮红绒桌）、`moss-oracle`（苔绿秘桌）。
内置装饰 ID：`deco_compass`、`deco_feather`、`deco_candle`、`deco_crystal`、`deco_moon`、`deco_rose`、`deco_key`、`deco_hourglass`。

## 3. 牌组图片的命名与顺序

- 文件名里包含牌 ID、中文牌名或英文牌名即可自动识别（忽略大小写、空格、符号，按最长中文名优先匹配）。示例：`愚者.png`、`major-00.png`、`wands-01.png`、`wands-page.png`、`wands-knight.png`、`wands-queen.png`、`wands-king.png`。
- 自动识别不齐时，可在导入界面勾选「按选择顺序回退」，再按牌表顺序一次选齐 78 张：`major-00`～`major-21` → 权杖 14 张 → 圣杯 14 张 → 宝剑 14 张 → 星币 14 张；每个花色依次为 01～10、侍从、骑士、王后、国王。
- 同一张牌被两个文件指向会被拒绝；缺少任意一张也会被拒绝。
- 逆位不需要单独出图，程序把同一张牌面旋转 180° 显示。
- 文件名建议直接用牌 ID（如 `major-00.png`），最稳妥。

### 3.1 牌 ID 一览（共 78 张）

- 大阿卡纳：`major-00` ～ `major-21`（`major-00` 愚者、`major-21` 世界）。
- 权杖：`wands-01` ～ `wands-10`、`wands-page`、`wands-knight`、`wands-queen`、`wands-king`。
- 圣杯：`cups-01` ～ `cups-10`、`cups-page`、`cups-knight`、`cups-queen`、`cups-king`。
- 宝剑：`swords-01` ～ `swords-10`、`swords-page`、`swords-knight`、`swords-queen`、`swords-king`。
- 星币：`pentacles-01` ～ `pentacles-10`、`pentacles-page`、`pentacles-knight`、`pentacles-queen`、`pentacles-king`。

编号规则：数字牌两位补零（`01` 是王牌 Ace，`02` 是二……`10` 是十）；侍从/骑士/王后/国王用英文小写。

## 4. 正式美术需求清单（据此向绘制者要图）

### 4.1 P0：画面主体，建议第一批给

| 资源键 / 建议文件名 | 用途 | 建议规格 | 格式 / 要求 | 现状 |
|---|---|---|---|---|
| `cover_bg` / `cover_bg.png` | 封面场景底图（命运织机、星月、金线、留出左侧标题区） | 3840×2160（16:9；重要内容放中央 16:9 安全区，方便 4:3～21:9 裁切） | PNG 或高质量 WebP；**不要把标题/按钮文字画进图里** | 矢量占位 |
| `table_bg_<背景ID>` / `table_bg_night.webp` 等 | 塔罗桌面底图（木桌 + 桌布 + 边角烛台/装饰，中央保持低对比、可放卡牌） | 3840×2160 或 3200×1800 | PNG / WebP；内置 3 套可分别给 | 矢量占位；可先用自己的桌布图代替 |
| 牌背 ×2 | 两套内置牌背（罗马数字 I / II） | 700×1200（严格 7:12） | PNG / WebP | **已提供并使用**（`public/assets/backs/`） |
| `card_<牌ID>` / `cards/major-00.png` 等 | 78 张牌面（正面，含正位文字；逆位由程序旋转 180°） | 每张 700×1200（严格 7:12） | PNG / WebP；78 张独立文件，不裁切不拉伸 | **可直接上传整套替换**；当前默认矢量占位 |
| `box_closed` / `box_closed.png` | 关闭的木盒（右侧俯视） | 1024×1024 左右 | 透明底 PNG / WebP；光从左上，底部有柔和投影更佳 | **已替换**：`public/assets/art/box-closed.png`（827×1417，来自 `美术素材/牌盒.png`） |
| `box_open` / `box_open.png` 或 `box_lid.png` + `box_drawer.png` | 打开的盒盖、下方滑出的抽屉（可拆分更好做动画） | 1024×1024 左右 | 透明底 PNG / WebP；抽屉与牌堆分开 | **已替换抽屉背景**：`public/assets/art/box-drawer.png`（来自 `美术素材/牌盒抽屉.png`） |
| `deck_stack_top` | 牌堆顶面（可与牌背相同） | 700×1200 | 透明底 PNG / WebP | 复用当前牌背 |
| `ui_icons` / `icons/icon_*.png` | 顶栏功能图标：问卜、牌库、牌组、历史、桌面、设置、音乐、AI 解牌等 | 256×256（显示 20–24px，2x–4x 足够） | 透明底 PNG / WebP；统一线宽与材质；可另给高亮态 | 矢量占位 |
| `mascot_guide` / `mascot_guide.png` | 织线引路人（右下角小人） | 512×512 | 透明底 PNG / WebP；正面半身或全身，友好闭眼笑、兜帽星月、抱金线团 | **已替换**：`public/assets/art/mascot-guide.png`（799×806，来自 `美术素材/织线引路人.png`） |

### 4.2 P1：氛围与界面细节

| 资源键 / 建议文件名 | 用途 | 建议规格 | 备注 | 现状 |
|---|---|---|---|---|
| `panel_frame` / `panel_frame.png` | 问卜浮窗、AI 对话窗、牌义条的外框/花纹（可用九宫格延展） | 1600×900 或四角+边条切片 | 透明底 PNG；不要写死文字 | 矢量占位 |
| `parchment_page` / `parchment_bg.webp` | 卡片/手册/历史的纸张底纹 | 1600×1000 | JPEG / WebP；可平铺 | 矢量占位 |
| `deco_*` / `deco/deco_compass.png` 等 | 8 个内置装饰：星盘、羽毛、烛台、水晶、弦月、干玫瑰、钥匙、沙漏 | 各 1024×1024 | 透明底 PNG / WebP；可带轻微动效的 GIF/动态 WebP 版本 | 矢量占位；「桌面布置」可上传自定义装饰 |
| `cover_logo` / `cover_logo.png` | 标题字标（若希望用专门字形） | 2000×600 透明底 | 可选；当前标题用系统字体排版，清晰且易改文案 | 文字排版 |
| `spread_mini_frame` | 牌阵缩略图 / 空牌位底 | 128×220 | 可选；当前由程序画虚线牌位 | 矢量占位 |
| `bgm / sfx`（音频，另行准备） | 背景音乐与洗牌/发牌/翻牌/确认音效 | MP3 / OGG / WAV | 首版尚未接入背景音乐；**操作音效已接入 CC0 音效包**（`public/assets/audio/`：click / confirm / open-box / take-deck / shuffle / deal / flip / complete / error） | 操作音效已接入；BGM 未接入 |

## 5. ZIP 牌组包格式（`fateloom-deck` v1）

导出的压缩包文件名为 `<牌组名>.fateloom-deck.zip`（如 `星夜牌组 · 测试.fateloom-deck.zip`），包内结构示例：

```text
fateloom-deck/
  manifest.json
  images/
    back.png
    faces/
      major-00.png
      major-01.png
      ...（78 张，扩展名随实际格式 png/jpg/webp/gif）
```

`manifest.json` 示例（没有自定义牌面时 `faces` 为 `{}`）：

```json
{
  "format": "fateloom-deck",
  "version": 1,
  "id": "custom-3f0c2a1e-...",
  "name": "我的韦特牌组",
  "system": "rider-waite",
  "back": "images/back.png",
  "faces": {
    "major-00": "images/faces/major-00.png",
    "major-01": "images/faces/major-01.png"
  },
  "exportedAt": 1798000000000
}
```

导入校验（任一不通过都会拒绝，且不改动已有牌组列表）：

- ZIP 能正常解压，且存在 `manifest.json`（允许在压缩包内一层目录下）。
- `manifest.json` 是有效 JSON 对象；`format` 必须为 `fateloom-deck`，`version` 必须为 `1`，`system` 只支持 `rider-waite`。
- `name` 必须是非空字符串（最长 32 字）；`back` 与 `faces` 里的路径必须是压缩包内存在的相对路径，不能跳出包外。
- `id` 必填；已存在（包括 `builtin-loom-i` / `builtin-loom-ii` 或已有自定义牌组）会直接拒绝并提示「牌组 ID 已存在，不能覆盖已有牌组，请修改 manifest.json 里的 id 后重试」，**绝不覆盖**。新 `id` 建议用 `custom-` 开头；不是 `custom-` 开头的新牌组会自动换成随机 `custom-<uuid>`。
- 导入成功后自动切换为当前牌组；编辑改名保存不会丢失已有的 78 张自定义牌面；删除当前自定义牌组（二次确认）后自动回退到内置牌组 I。
- `faces` 必须是「卡牌 ID → 路径」的对象；只允许 78 个合法牌 ID；有牌面时必须 78 张齐全、不能多张牌共用同一个文件、每个图片真实可解码且尺寸有效；`faces` 为空对象时用内置占位牌面。
- 图片按真实内容（MIME + Magic Bytes + 实际解码）校验；静态超限自动压缩，GIF 不能超限。

## 6. 仍在用矢量占位的素材怎么接入

1. 先按第 4 节表格准备图片；牌背和牌面现在就能通过「牌组」导入，不需要改代码。
2. 其余素材（封面、桌布、木盒、图标、小人、面板）目前仍是 `src/components/` 里的独立矢量组件，按组件逐个替换即可；`public/assets/art/` 与 `manifest.example.json` 是给下一阶段正式资源映射预留的位置。
3. 换牌面不会改变历史记录：历史保存的是抽牌时的牌名、位置、正逆位和牌义快照（`src/lib/ritual.ts` 的 `buildRecord`），不依赖图片。

## 7. 验收建议（美术）

- 单张牌面 700×1200、比例 7:12；牌位内不拉伸、不裁切（程序按 7:12 容器显示）。
- 牌背与牌面用同一版本尺寸；导出 ZIP 前建议检查 78 张顺序与牌名一致。
- 牌背两张（I / II）风格统一、易区分。
- 桌面背景中心区域别放高对比细节，避免影响卡牌与文字阅读。
- 所有独立物件（木盒、抽屉、牌堆、牌背、烛台、水晶、图标、小人）必须是**分开的透明素材**，不能是一张合成整图。
- 光源方向、透视、材质保持统一；图标不使用 Emoji 或系统自带图标。
- 带文字的 UI（标题、按钮、牌义、牌名）由程序排版，避免把重要文字直接画死在图片里。
- 透明底 PNG/WebP 边缘注意黑边/白边；GIF/动态 WebP 注意帧数与体积。

## 8. 正式牌义资料的边界

牌义文本与美术分开管理：`src/data/tarot.ts` 中当前是原型整理版（v0.3），依据 A. E. Waite《The Pictorial Key to the Tarot》（1911，公有领域）归纳整理，已在牌库、全部牌意、设置和本说明中标注来源与「待逐条复核」状态。正式发布前需要建立逐条资料来源与页码记录表，未核实条目不得伪造成传统牌义。
