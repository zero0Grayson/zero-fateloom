export type SpreadCategory = '基础' | '爱情' | '事业' | '决策' | '深度' | '特殊' | '自定义';
export type SpreadDifficulty = '入门' | '进阶' | '深入' | '自定';

export interface SpreadSlot {
  id: string;
  index: number;
  name: string;
  meaning: string;
  /** 横向偏移，1 = 一张牌的宽度 */
  x: number;
  /** 纵向偏移，1 = 一张牌的高度 */
  y: number;
  /** 仅支持 90 度横放（用于凯尔特十字的交叉牌） */
  rotate?: 90;
  labelPos?: 'top' | 'bottom';
}

export interface Spread {
  id: string;
  name: string;
  subtitle: string;
  category: SpreadCategory;
  difficulty: SpreadDifficulty;
  count: number;
  description: string;
  guidance: string;
  slots: SpreadSlot[];
}

function slots(list: Array<Omit<SpreadSlot, 'id' | 'index'>>): SpreadSlot[] {
  return list.map((slot, index) => ({ ...slot, index, id: `slot-${index}` }));
}

export const SPREADS: Spread[] = [
  {
    id: 'single',
    name: '单张指引',
    subtitle: '此刻最需要听见的一句话',
    category: '基础',
    difficulty: '入门',
    count: 1,
    description: '只抽一张牌，适合每日运势、当下提醒，或一个非常具体的小问题。',
    guidance: '把注意力放在当下，让一张牌成为今日的锚点。',
    slots: slots([
      { name: '核心指引', meaning: '此刻最需要被看见的能量与提醒。', x: 0, y: 0 },
    ]),
  },
  {
    id: 'three',
    name: '时间之流',
    subtitle: '过去 · 现在 · 未来',
    category: '基础',
    difficulty: '入门',
    count: 3,
    description: '最经典的三张牌阵，沿着时间线看清一件事的来路、当下与可能走向。',
    guidance: '先看三张牌各自的能量，再把它们连成一条流动的线。',
    slots: slots([
      { name: '过去', meaning: '促成当下局面的旧因与已经沉淀的经验。', x: -1.22, y: 0 },
      { name: '现在', meaning: '此刻正在发生的核心状态与你的真实位置。', x: 0, y: 0 },
      { name: '未来', meaning: '若保持当前方向，事情可能走向的趋势。', x: 1.22, y: 0 },
    ]),
  },
  {
    id: 'heart',
    name: '心之回响',
    subtitle: '看见关系里的两个人',
    category: '爱情',
    difficulty: '入门',
    count: 4,
    description: '四张牌对照双方的心意与关系走向，适合梳理一段亲密关系或重要连接。',
    guidance: '牌面不是判决书，它只是帮你看清彼此的站位与真实感受。',
    slots: slots([
      { name: '你的心', meaning: '你在这段关系里的真实期待与感受。', x: -0.82, y: -0.62 },
      { name: '对方的心', meaning: '对方当前的态度、感受或顾虑。', x: 0.82, y: -0.62 },
      { name: '关系现状', meaning: '两人之间正在发生的互动模式。', x: -0.82, y: 0.62 },
      { name: '未来走向', meaning: '关系在当下轨迹上可能迎来的方向。', x: 0.82, y: 0.62 },
    ]),
  },
  {
    id: 'career',
    name: '事业阶梯',
    subtitle: '从根基到远景',
    category: '事业',
    difficulty: '进阶',
    count: 5,
    description: '五张牌像一级一级的台阶，梳理工作或事业从根基、能力到远景的路径。',
    guidance: '先站稳根基，再看机会与挑战，最后抬头望向远景。',
    slots: slots([
      { name: '根基', meaning: '你目前可依靠的资源、能力与起点。', x: -1.42, y: 0.62 },
      { name: '能力', meaning: '你已经具备、值得继续打磨的优势。', x: -0.71, y: 0.31 },
      { name: '机遇', meaning: '眼前值得抓住的窗口或助力。', x: 0, y: 0 },
      { name: '挑战', meaning: '需要正视的阻力、代价或盲点。', x: 0.71, y: -0.31 },
      { name: '远景', meaning: '继续走下去可能抵达的图景。', x: 1.42, y: -0.62 },
    ]),
  },
  {
    id: 'choice',
    name: '二择之衡',
    subtitle: '两条路，各见其果',
    category: '决策',
    difficulty: '进阶',
    count: 5,
    description: '分别看见两个选择的过程与结果，再由中央牌给出内心的衡量线索。',
    guidance: '不要只问哪条路更轻松，也问问哪条路更接近你想成为的人。',
    slots: slots([
      { name: '选择 A', meaning: '选择 A 的起点、过程与主要能量。', x: -1.42, y: -0.56 },
      { name: 'A 的结果', meaning: '选择 A 可能带来的发展与代价。', x: -1.42, y: 0.56 },
      { name: '内心指引', meaning: '做选择时最需要听见的内在尺度。', x: 0, y: 0 },
      { name: '选择 B', meaning: '选择 B 的起点、过程与主要能量。', x: 1.42, y: -0.56 },
      { name: 'B 的结果', meaning: '选择 B 可能带来的发展与代价。', x: 1.42, y: 0.56 },
    ]),
  },
  {
    id: 'moon',
    name: '月相周期',
    subtitle: '一件事从萌念到放下',
    category: '特殊',
    difficulty: '进阶',
    count: 6,
    description: '六张牌排成一道月弧，对应一件事从萌念、行动、考验到收束的六个节律。',
    guidance: '顺着月相从左到右阅读，留意哪一张牌的能量最牵动你。',
    slots: slots([
      { name: '新月 · 萌念', meaning: '事情最初的念头与尚未说出口的愿望。', x: -2.65, y: 0.16 },
      { name: '蛾眉月 · 行动', meaning: '你开始采取的第一步与最初的投入。', x: -1.6, y: -0.34 },
      { name: '上弦月 · 考验', meaning: '推进过程中遇到的选择与阻力。', x: -0.55, y: -0.62 },
      { name: '盈凸月 · 调整', meaning: '接近成形时需要做的修整与学习。', x: 0.55, y: -0.62 },
      { name: '满月 · 收获', meaning: '事情开花结果、被看见的部分。', x: 1.6, y: -0.34 },
      { name: '亏凸月 · 放下', meaning: '需要释放的执念，以及留给未来的余韵。', x: 2.65, y: 0.16 },
    ]),
  },
  {
    id: 'celtic',
    name: '凯尔特十字',
    subtitle: '十个角度，完整俯看一件事',
    category: '深度',
    difficulty: '深入',
    count: 10,
    description: '横屏改良版凯尔特十字：中央十字呈现核心与时间线，右侧四张权杖牌补充内在与结果。',
    guidance: '先读十字中心的现状与交叉力量，再依次读下方、左右、上方和右侧四张牌。',
    slots: slots([
      { name: '现状', meaning: '事情此刻的核心状态。', x: 0, y: 0, labelPos: 'top' },
      { name: '交叉力量', meaning: '横在现状之上的阻力、助力或需要整合的对立力量。', x: 0, y: 0, rotate: 90, labelPos: 'bottom' },
      { name: '根源', meaning: '事情更深层的起因与基础。', x: 0, y: 1.24, labelPos: 'bottom' },
      { name: '过去', meaning: '刚刚过去、仍在影响当下的能量。', x: -1.22, y: 0, labelPos: 'top' },
      { name: '目标', meaning: '你希望抵达的方向，或意识层面的追求。', x: 1.22, y: 0, labelPos: 'top' },
      { name: '近期', meaning: '接下来不远处即将出现的进展。', x: 0, y: -1.24, labelPos: 'top' },
      { name: '自我', meaning: '你面对这件事时的态度与位置。', x: 3.15, y: 0, labelPos: 'top' },
      { name: '环境', meaning: '周围人事与时势对这件事的影响。', x: 4.18, y: 0, labelPos: 'top' },
      { name: '希望与恐惧', meaning: '你内心既期待又害怕的部分。', x: 5.21, y: 0, labelPos: 'top' },
      { name: '结果', meaning: '在当前轨迹上，事情可能收束成的样貌。', x: 6.24, y: 0, labelPos: 'top' },
    ]),
  },
  {
    id: 'year',
    name: '年度十二宫',
    subtitle: '十二个月的命运织线',
    category: '特殊',
    difficulty: '深入',
    count: 12,
    description: '十二张牌对应一年十二个月，分两行排开，用来观察一整年的节律与重点。',
    guidance: '按月份顺序逐张翻开，先记下直觉，再寻找重复出现的牌组与主题。',
    slots: slots(
      Array.from({ length: 12 }, (_, i) => {
        const month = i + 1;
        const col = i % 6;
        const row = Math.floor(i / 6);
        return {
          name: `${month} 月`,
          meaning: `这一年在第 ${month} 个月份里值得留意的主题与能量。`,
          // 六列两行，相邻牌位留出一小段空隙；原来的 0.568 间距会让牌面互相压住近一半。
          x: Number((-2.78 + col * 1.112).toFixed(3)),
          y: row === 0 ? -0.62 : 0.62,
          labelPos: row === 0 ? 'top' : 'bottom',
        };
      }),
    ),
  },
];

export const SPREAD_BY_ID: Record<string, Spread> = Object.fromEntries(
  SPREADS.map((spread) => [spread.id, spread]),
);

export const THEMES = ['综合指引', '感情关系', '事业前程', '抉择方向', '自我成长'] as const;
export type Theme = (typeof THEMES)[number];

export const CARD_ASPECT = 12 / 7;
