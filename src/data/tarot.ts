export type SuitKey = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles';

export interface TarotCard {
  id: string;
  nameZh: string;
  nameEn: string;
  suit: SuitKey;
  suitName: string;
  numeral: string;
  rank: number | 'page' | 'knight' | 'queen' | 'king' | null;
  emblem: string;
  keywords: string[];
  upright: string;
  reversed: string;
}

interface CardInput {
  nameZh: string;
  nameEn: string;
  emblem: string;
  keywords: string;
  upright: string;
  reversed: string;
}

const SUIT_NAME: Record<SuitKey, string> = {
  major: '大阿卡纳',
  wands: '权杖',
  cups: '圣杯',
  swords: '宝剑',
  pentacles: '星币',
};

function make(
  id: string,
  suit: SuitKey,
  numeral: string,
  rank: TarotCard['rank'],
  emblem: string,
  input: CardInput,
): TarotCard {
  return {
    id,
    nameZh: input.nameZh,
    nameEn: input.nameEn,
    suit,
    suitName: SUIT_NAME[suit],
    numeral,
    rank,
    emblem,
    keywords: input.keywords.split(' · '),
    upright: input.upright,
    reversed: input.reversed,
  };
}

const MAJOR_RAW: Array<[string, string, string, CardInput]> = [
  ['0', '愚者', 'feather', { nameZh: '愚者', nameEn: 'The Fool', emblem: 'feather', keywords: '启程 · 纯真 · 冒险', upright: '带着轻盈与好奇迈出第一步，不被经验束缚，新的旅程正在召唤。', reversed: '鲁莽或踌躇不前，准备不足；看清风险之后，再决定往哪里落脚。' }],
  ['I', '魔术师', 'wand', { nameZh: '魔术师', nameEn: 'The Magician', emblem: 'wand', keywords: '创造 · 行动 · 资源', upright: '你已握有所需的工具与意志，专注地把想法化为现实。', reversed: '精力分散、空有想法或误用才能；先校准目标与诚意。' }],
  ['II', '女祭司', 'moon', { nameZh: '女祭司', nameEn: 'The High Priestess', emblem: 'moon', keywords: '直觉 · 静默 · 潜意识', upright: '答案在静处浮现，倾听直觉与梦境，不必急于言明。', reversed: '忽视内心的声音，或信息不够透明；需要面对被压抑的感受。' }],
  ['III', '皇后', 'rose', { nameZh: '皇后', nameEn: 'The Empress', emblem: 'rose', keywords: '丰饶 · 滋养 · 感受', upright: '生命力与创造力旺盛，关系或计划得到滋养而成长。', reversed: '过度付出或灵感停滞，先照顾好自己的身心节奏。' }],
  ['IV', '皇帝', 'crown', { nameZh: '皇帝', nameEn: 'The Emperor', emblem: 'crown', keywords: '秩序 · 责任 · 结构', upright: '以规则与担当建立稳固根基，理性规划带来掌控力。', reversed: '僵化的控制或缺乏纪律，需要在权威与弹性之间取得平衡。' }],
  ['V', '教皇', 'key', { nameZh: '教皇', nameEn: 'The Hierophant', emblem: 'key', keywords: '传统 · 指引 · 信念', upright: '向传统、导师或成熟的体系学习，在共同信念中找到归属。', reversed: '对教条产生质疑，或感到形式束缚；可以尝试走出既定框架。' }],
  ['VI', '恋人', 'heart', { nameZh: '恋人', nameEn: 'The Lovers', emblem: 'heart', keywords: '结合 · 选择 · 价值', upright: '真诚的连接与重要的选择，追随内心真正珍视的价值。', reversed: '关系失衡、犹豫不决或价值冲突，需要坦诚面对选择。' }],
  ['VII', '战车', 'compass', { nameZh: '战车', nameEn: 'The Chariot', emblem: 'compass', keywords: '意志 · 前进 · 掌控', upright: '集中意志驾驭对立的力量，坚定向前便能突破阻碍。', reversed: '方向失控或急于求成，先重整内心，再决定往哪里发力。' }],
  ['VIII', '力量', 'flame', { nameZh: '力量', nameEn: 'Strength', emblem: 'flame', keywords: '勇气 · 柔韧 · 自制', upright: '以温柔与耐心驯服野性，真正的力量来自内在的稳定。', reversed: '自我怀疑、冲动或过度勉强，先安顿情绪再行动。' }],
  ['IX', '隐士', 'lantern', { nameZh: '隐士', nameEn: 'The Hermit', emblem: 'lantern', keywords: '省思 · 独处 · 明灯', upright: '暂时退后独处，整理经验，内在的灯会照亮下一步。', reversed: '过度封闭或逃避人群；适度独处之后，也要重新与外界连接。' }],
  ['X', '命运之轮', 'wheel', { nameZh: '命运之轮', nameEn: 'Wheel of Fortune', emblem: 'wheel', keywords: '转机 · 循环 · 时机', upright: '局势进入转折，顺势而为，把握周期带来的机会。', reversed: '抗拒变化或时机未到；接受起伏，不执着于一时的得失。' }],
  ['XI', '正义', 'scales', { nameZh: '正义', nameEn: 'Justice', emblem: 'scales', keywords: '公正 · 因果 · 抉择', upright: '以事实与原则权衡，并为自己的选择承担相应的结果。', reversed: '偏见、推诿或失衡，需要重新检视责任与判断。' }],
  ['XII', '倒吊人', 'hourglass', { nameZh: '倒吊人', nameEn: 'The Hanged Man', emblem: 'hourglass', keywords: '暂停 · 换位 · 甘愿', upright: '暂停行动，换一个角度看事情；主动放下会带来新的领悟。', reversed: '无谓的拖延或不愿放手，困局需要新的视角来解开。' }],
  ['XIII', '死神', 'scythe', { nameZh: '死神', nameEn: 'Death', emblem: 'scythe', keywords: '结束 · 蜕变 · 重生', upright: '旧的阶段正在收束，允许告别，新的形态才会出现。', reversed: '抗拒结束或拖泥带水，转型虽然迟滞，但并未停止。' }],
  ['XIV', '节制', 'cup', { nameZh: '节制', nameEn: 'Temperance', emblem: 'cup', keywords: '调和 · 适度 · 融合', upright: '耐心地调和差异，在对立之间找到恰到好处的平衡。', reversed: '失衡、急躁或过度，需要回到更稳妥的节奏。' }],
  ['XV', '恶魔', 'mirror', { nameZh: '恶魔', nameEn: 'The Devil', emblem: 'mirror', keywords: '束缚 · 欲望 · 阴影', upright: '看见欲望与依赖的锁链，承认阴影，才能重新选择自由。', reversed: '开始松绑、戒断或觉醒，勇气会让你逐步走出控制。' }],
  ['XVI', '高塔', 'tower', { nameZh: '高塔', nameEn: 'The Tower', emblem: 'tower', keywords: '突变 · 瓦解 · 真相', upright: '旧结构被突然击破，虽然令人震动，却为真实与重建清场。', reversed: '危机延迟或勉强维持，害怕改变只会延长不安。' }],
  ['XVII', '星星', 'star', { nameZh: '星星', nameEn: 'The Star', emblem: 'star', keywords: '希望 · 疗愈 · 灵感', upright: '风暴之后出现清明的希望，慢慢疗愈，保持真实与信念。', reversed: '信心低落或理想受阻，从小处重新找回微光。' }],
  ['XVIII', '月亮', 'moon', { nameZh: '月亮', nameEn: 'The Moon', emblem: 'moon', keywords: '迷雾 · 梦境 · 不安', upright: '前路模糊，情绪与想象会放大恐惧；慢下来辨认真伪。', reversed: '迷雾渐散，隐藏的情绪或真相浮出水面，焦虑开始缓解。' }],
  ['XIX', '太阳', 'sun', { nameZh: '太阳', nameEn: 'The Sun', emblem: 'sun', keywords: '喜悦 · 清晰 · 成功', upright: '坦诚与活力照亮一切，努力得到回报，关系温暖明亮。', reversed: '暂时的低落或过度乐观；喜悦仍在，只需拨开云层。' }],
  ['XX', '审判', 'eye', { nameZh: '审判', nameEn: 'Judgement', emblem: 'eye', keywords: '觉醒 · 清算 · 召唤', upright: '回顾过往并回应内心的召唤，宽恕之后迎来新的开始。', reversed: '自责、逃避或不敢面对召唤，先诚实地与自己和解。' }],
  ['XXI', '世界', 'world', { nameZh: '世界', nameEn: 'The World', emblem: 'world', keywords: '完成 · 整合 · 圆满', upright: '一个周期圆满完成，经验被整合，你已准备好进入更广阔的阶段。', reversed: '收尾未竟或缺少最后一环，耐心完成未了之事。' }],
];

const MAJOR: TarotCard[] = MAJOR_RAW.map(([numeral, , , input], index) =>
  make(`major-${String(index).padStart(2, '0')}`, 'major', numeral, null, input.emblem, input),
);

const WANDS_RAW: Array<[string, TarotCard['rank'], string, CardInput]> = [
  ['A', 1, 'wand', { nameZh: '权杖王牌', nameEn: 'Ace of Wands', emblem: 'wand', keywords: '灵感 · 新芽 · 行动力', upright: '新的热情与创造冲动萌发，这是行动与开启的良机。', reversed: '时机未熟、热情受阻或计划延迟，先找到真正想做的事。' }],
  ['II', 2, 'wand', { nameZh: '权杖二', nameEn: 'Two of Wands', emblem: 'wand', keywords: '远见 · 选择 · 规划', upright: '站在已有的基础上眺望远方，制定计划并准备走出舒适圈。', reversed: '犹豫不决或害怕未知，计划停留在想象里。' }],
  ['III', 3, 'wand', { nameZh: '权杖三', nameEn: 'Three of Wands', emblem: 'wand', keywords: '扩展 · 等待 · 远航', upright: '前期的努力开始显现成果，视野打开，等待合作或远方的回应。', reversed: '进展延迟或视野受限，需要检查计划是否过于理想。' }],
  ['IV', 4, 'wand', { nameZh: '权杖四', nameEn: 'Four of Wands', emblem: 'wand', keywords: '稳定 · 庆祝 · 归属', upright: '阶段性的安稳与庆祝，家庭或团队带来踏实的归属感。', reversed: '根基尚未稳固或庆祝被推迟，先处理内在的不安。' }],
  ['V', 5, 'wand', { nameZh: '权杖五', nameEn: 'Five of Wands', emblem: 'wand', keywords: '竞争 · 摩擦 · 活力', upright: '立场碰撞与竞争带来张力，也可能激发成长与磨合。', reversed: '冲突缓和或转入内耗，避免无谓争执，寻找共同目标。' }],
  ['VI', 6, 'wand', { nameZh: '权杖六', nameEn: 'Six of Wands', emblem: 'wand', keywords: '胜利 · 认可 · 信心', upright: '努力获得肯定与支持，带着信心继续向前。', reversed: '认可延迟或信心受挫，别把自我价值完全交给外界评价。' }],
  ['VII', 7, 'wand', { nameZh: '权杖七', nameEn: 'Seven of Wands', emblem: 'wand', keywords: '坚守 · 防卫 · 立场', upright: '面对质疑仍守住立场，你有能力应对眼前的挑战。', reversed: '疲于防备或信心动摇，评估哪些仗值得打，必要时求助。' }],
  ['VIII', 8, 'wand', { nameZh: '权杖八', nameEn: 'Eight of Wands', emblem: 'wand', keywords: '速度 · 讯息 · 进展', upright: '事情加速推进，讯息与机会快速到来，及时回应。', reversed: '延误、误会或节奏混乱，先厘清沟通再行动。' }],
  ['IX', 9, 'wand', { nameZh: '权杖九', nameEn: 'Nine of Wands', emblem: 'wand', keywords: '韧性 · 戒备 · 坚持', upright: '历经考验仍屹立不倒，最后一段路需要谨慎与坚持。', reversed: '疲惫过度或防备太深，允许自己休息并接受支援。' }],
  ['X', 10, 'wand', { nameZh: '权杖十', nameEn: 'Ten of Wands', emblem: 'wand', keywords: '重担 · 责任 · 极限', upright: '承担过多责任而感到沉重，需要分工、放下或重新排序。', reversed: '开始卸下负担，或已接近极限；学会说不并寻求协助。' }],
  ['侍从', 'page', 'wand', { nameZh: '权杖侍从', nameEn: 'Page of Wands', emblem: 'wand', keywords: '热忱 · 探索 · 消息', upright: '带着好奇探索新领域，可能收到令人振奋的消息。', reversed: '三分钟热度、方向不清或消息延迟，先稳定兴趣与步调。' }],
  ['骑士', 'knight', 'wand', { nameZh: '权杖骑士', nameEn: 'Knight of Wands', emblem: 'wand', keywords: '冒险 · 冲劲 · 变动', upright: '充满行动力与魅力，敢于冒险，迅速推进目标。', reversed: '冲动、急躁或半途转向，行动前先想清后果。' }],
  ['王后', 'queen', 'wand', { nameZh: '权杖王后', nameEn: 'Queen of Wands', emblem: 'wand', keywords: '自信 · 热情 · 感染力', upright: '温暖而独立，以自信与创造力影响他人，忠于自己的光。', reversed: '嫉妒、自我怀疑或精力透支，先收回对外界的过度关注。' }],
  ['国王', 'king', 'wand', { nameZh: '权杖国王', nameEn: 'King of Wands', emblem: 'wand', keywords: '远见 · 领导 · 魄力', upright: '有愿景与决断力，能够带领他人把想法落地。', reversed: '专断、急躁或好大喜功，听取意见并收敛控制欲。' }],
];

const CUPS_RAW: Array<[string, TarotCard['rank'], string, CardInput]> = [
  ['A', 1, 'cup', { nameZh: '圣杯王牌', nameEn: 'Ace of Cups', emblem: 'cup', keywords: '新感情 · 敞开 · 直觉', upright: '情感之杯满溢，新的爱、友谊或灵感开启，心变得柔软。', reversed: '情感堵塞、失望或自我封闭，先允许自己感受与疗愈。' }],
  ['II', 2, 'cup', { nameZh: '圣杯二', nameEn: 'Two of Cups', emblem: 'cup', keywords: '结盟 · 相互吸引 · 和解', upright: '彼此吸引与理解，关系在平等的交流中加深。', reversed: '关系失衡、沟通隔阂或分离感，需要重新倾听彼此。' }],
  ['III', 3, 'cup', { nameZh: '圣杯三', nameEn: 'Three of Cups', emblem: 'cup', keywords: '友谊 · 庆祝 · 社群', upright: '相聚、庆祝与互相支持，享受群体带来的喜悦。', reversed: '过度社交、流言或圈子疏离，辨别真假并照顾自己的节奏。' }],
  ['IV', 4, 'cup', { nameZh: '圣杯四', nameEn: 'Four of Cups', emblem: 'cup', keywords: '倦怠 · 内省 · 错失', upright: '对现状感到倦怠，忽略了眼前的可能；先整理内在情绪。', reversed: '走出低迷，重新看见机会并愿意尝试新事物。' }],
  ['V', 5, 'cup', { nameZh: '圣杯五', nameEn: 'Five of Cups', emblem: 'cup', keywords: '失落 · 遗憾 · 哀悼', upright: '注意力停留在失去之物，悲伤需要被承认，但仍有未被看见的资源。', reversed: '逐渐走出遗憾，学会接受与原谅，把目光转向尚存之物。' }],
  ['VI', 6, 'cup', { nameZh: '圣杯六', nameEn: 'Six of Cups', emblem: 'cup', keywords: '怀旧 · 纯真 · 善意', upright: '旧友、童年或甜美的回忆带来温暖，简单的善意正在流动。', reversed: '沉溺过去或美化记忆，带着经验向前，而非退回旧日。' }],
  ['VII', 7, 'cup', { nameZh: '圣杯七', nameEn: 'Seven of Cups', emblem: 'cup', keywords: '幻想 · 选择 · 迷惘', upright: '选项繁多却真假难辨，先辨认真正渴望的，而非被幻象牵引。', reversed: '从幻想中清醒，聚焦现实可行的选择。' }],
  ['VIII', 8, 'cup', { nameZh: '圣杯八', nameEn: 'Eight of Cups', emblem: 'cup', keywords: '离开 · 寻找 · 转身', upright: '现有事物已无法满足内心，选择离开熟悉之地，寻找更真实的意义。', reversed: '留恋或徘徊，害怕离开；先确认自己究竟在寻找什么。' }],
  ['IX', 9, 'cup', { nameZh: '圣杯九', nameEn: 'Nine of Cups', emblem: 'cup', keywords: '满足 · 愿望 · 享受', upright: '心愿达成、情感满足，可以安心享受此刻的丰盛。', reversed: '表面满足而内在空虚，或愿望落空；检视真正想要的是什么。' }],
  ['X', 10, 'cup', { nameZh: '圣杯十', nameEn: 'Ten of Cups', emblem: 'cup', keywords: '圆满 · 家庭 · 和谐', upright: '情感与关系圆满和谐，共享安稳幸福的归属。', reversed: '理想化的家庭或关系失和，先处理被忽略的真实感受。' }],
  ['侍从', 'page', 'cup', { nameZh: '圣杯侍从', nameEn: 'Page of Cups', emblem: 'cup', keywords: '感性 · 灵感 · 温柔讯息', upright: '敏感而富有想象力，新的情感、创意或温柔的邀约悄然出现。', reversed: '情绪化、逃避或创意受阻，给感受找到健康的出口。' }],
  ['骑士', 'knight', 'cup', { nameZh: '圣杯骑士', nameEn: 'Knight of Cups', emblem: 'cup', keywords: '浪漫 · 邀请 · 追随内心', upright: '带着真诚与浪漫靠近，追随内心发出或接受邀请。', reversed: '情绪不定、空头承诺或过度理想化，需分辨行动与言语。' }],
  ['王后', 'queen', 'cup', { nameZh: '圣杯王后', nameEn: 'Queen of Cups', emblem: 'cup', keywords: '共情 · 直觉 · 抚慰', upright: '以深厚的共情与直觉滋养他人，也懂得照顾自己的情绪。', reversed: '过度牺牲或情绪泛滥，先设好界限，再关爱他人。' }],
  ['国王', 'king', 'cup', { nameZh: '圣杯国王', nameEn: 'King of Cups', emblem: 'cup', keywords: '沉稳 · 包容 · 情商', upright: '情绪成熟、宽厚有度，能在风浪中保持平静与公正。', reversed: '情感压抑、操控或逃避冲突，需要更诚实地表达感受。' }],
];

const SWORDS_RAW: Array<[string, TarotCard['rank'], string, CardInput]> = [
  ['A', 1, 'sword', { nameZh: '宝剑王牌', nameEn: 'Ace of Swords', emblem: 'sword', keywords: '清晰 · 真相 · 突破', upright: '思绪豁然清晰，真相与决心像利刃一样切开迷雾。', reversed: '混乱、误判或真相被遮掩，先收集事实再下判断。' }],
  ['II', 2, 'sword', { nameZh: '宝剑二', nameEn: 'Two of Swords', emblem: 'sword', keywords: '回避 · 僵局 · 权衡', upright: '面对两难而暂时封闭感受，需要平静下来后做出选择。', reversed: '打破僵局，直面被回避的问题，信息开始流动。' }],
  ['III', 3, 'sword', { nameZh: '宝剑三', nameEn: 'Three of Swords', emblem: 'sword', keywords: '心碎 · 分离 · 伤痛', upright: '悲伤、背叛或分离带来刺痛，承认痛苦是疗愈的开始。', reversed: '伤口渐渐愈合，或仍在压抑悲伤；允许支持进入。' }],
  ['IV', 4, 'sword', { nameZh: '宝剑四', nameEn: 'Four of Swords', emblem: 'sword', keywords: '休整 · 静养 · 暂停', upright: '暂时退下战场，让身心休息，在安静中恢复清明。', reversed: '休息不足，或被迫停摆后重新启动；注意别透支自己。' }],
  ['V', 5, 'sword', { nameZh: '宝剑五', nameEn: 'Five of Swords', emblem: 'sword', keywords: '冲突 · 得失 · 自我', upright: '争执中有人获胜却留下裂痕，思考这场胜利的代价。', reversed: '愿意和解或懊悔旧日冲突，放下争执，修复关系。' }],
  ['VI', 6, 'sword', { nameZh: '宝剑六', nameEn: 'Six of Swords', emblem: 'sword', keywords: '过渡 · 离岸 · 疗愈之旅', upright: '带着过往经验驶向较平静的水域，改变环境带来疗愈。', reversed: '滞留原地或过渡受阻，旧问题仍需要被处理。' }],
  ['VII', 7, 'sword', { nameZh: '宝剑七', nameEn: 'Seven of Swords', emblem: 'sword', keywords: '策略 · 隐瞒 · 独行', upright: '以巧计行事，但需留意欺骗、逃避责任或不透明的信息。', reversed: '秘密曝光、良心不安或停止自欺，坦白会更有利。' }],
  ['VIII', 8, 'sword', { nameZh: '宝剑八', nameEn: 'Eight of Swords', emblem: 'sword', keywords: '限制 · 自困 · 无力感', upright: '感觉被束缚，许多限制来自恐惧与惯性；你仍有选择。', reversed: '松绑、重获视角，开始一步步走出自设的牢笼。' }],
  ['IX', 9, 'sword', { nameZh: '宝剑九', nameEn: 'Nine of Swords', emblem: 'sword', keywords: '焦虑 · 失眠 · 恐惧', upright: '担忧与自责在夜里放大，焦虑需要被面对，并与现实核对。', reversed: '噩梦渐退，或终于愿意求助；别独自承受所有恐惧。' }],
  ['X', 10, 'sword', { nameZh: '宝剑十', nameEn: 'Ten of Swords', emblem: 'sword', keywords: '终点 · 重创 · 黎明前', upright: '事情走到痛苦的尽头，最坏已经发生，接下来是缓慢复原。', reversed: '开始复原，或拒绝接受结束；别让旧伤反复折磨自己。' }],
  ['侍从', 'page', 'sword', { nameZh: '宝剑侍从', nameEn: 'Page of Swords', emblem: 'sword', keywords: '好奇 · 观察 · 直言', upright: '思维敏捷、渴望求知，留意消息与细节，表达要顾及分寸。', reversed: '言语鲁莽、多疑或信息不实，先核实再发言。' }],
  ['骑士', 'knight', 'sword', { nameZh: '宝剑骑士', nameEn: 'Knight of Swords', emblem: 'sword', keywords: '迅捷 · 果决 · 直进', upright: '行动迅速、目标明确，敢于迎向挑战，但别忽略他人的感受。', reversed: '鲁莽、攻击性或方向混乱，先放慢速度再决定。' }],
  ['王后', 'queen', 'sword', { nameZh: '宝剑王后', nameEn: 'Queen of Swords', emblem: 'sword', keywords: '明辨 · 独立 · 坦诚', upright: '以清醒的头脑与正直的判断看事，诚实而有界限。', reversed: '过于苛刻、冷漠或言辞伤人，理性之外也要留出温度。' }],
  ['国王', 'king', 'sword', { nameZh: '宝剑国王', nameEn: 'King of Swords', emblem: 'sword', keywords: '理智 · 权威 · 原则', upright: '思维严谨、公正有原则，适合制定策略与作出裁决。', reversed: '专断、冷酷或滥用理性，警惕以逻辑之名行控制之实。' }],
];

const PENTACLES_RAW: Array<[string, TarotCard['rank'], string, CardInput]> = [
  ['A', 1, 'pentacle', { nameZh: '星币王牌', nameEn: 'Ace of Pentacles', emblem: 'pentacle', keywords: '机会 · 根基 · 丰盛', upright: '现实的种子已经到手，是开始理财、工作或建立稳固基础的好时机。', reversed: '机会流失、计划不切实际或财务压力，先把基础补齐。' }],
  ['II', 2, 'pentacle', { nameZh: '星币二', nameEn: 'Two of Pentacles', emblem: 'pentacle', keywords: '平衡 · 调度 · 灵活', upright: '同时处理多件事，灵活调整优先顺序，保持收支与节奏的平衡。', reversed: '顾此失彼、混乱或超负荷，该做减法并重新排序。' }],
  ['III', 3, 'pentacle', { nameZh: '星币三', nameEn: 'Three of Pentacles', emblem: 'pentacle', keywords: '协作 · 技艺 · 认可', upright: '凭专业与手艺获得合作机会，团队分工让成果更扎实。', reversed: '配合不佳、质量不足或被忽视，先沟通标准与分工。' }],
  ['IV', 4, 'pentacle', { nameZh: '星币四', nameEn: 'Four of Pentacles', emblem: 'pentacle', keywords: '保守 · 掌控 · 安全感', upright: '重视稳定与积蓄，但过度紧握可能让你错失流动的机会。', reversed: '开始松手、花费或财务不稳，检视安全感是否只靠占有。' }],
  ['V', 5, 'pentacle', { nameZh: '星币五', nameEn: 'Five of Pentacles', emblem: 'pentacle', keywords: '匮乏 · 困顿 · 求助', upright: '感到物质或情感上的匮乏，别独自硬撑，留意身边的援手。', reversed: '困境开始好转，愿意接受帮助并重新寻找出路。' }],
  ['VI', 6, 'pentacle', { nameZh: '星币六', nameEn: 'Six of Pentacles', emblem: 'pentacle', keywords: '给予 · 分享 · 互惠', upright: '资源在施与受之间流动，慷慨而不失分寸，关系需要公平。', reversed: '给予失衡、附带条件或债务压力，重新协商彼此的界限。' }],
  ['VII', 7, 'pentacle', { nameZh: '星币七', nameEn: 'Seven of Pentacles', emblem: 'pentacle', keywords: '耐心 · 评估 · 等待收成', upright: '阶段性检视投入与成果，给长期的努力一点时间生长。', reversed: '进展缓慢或方向不对，避免无效投入，调整方法。' }],
  ['VIII', 8, 'pentacle', { nameZh: '星币八', nameEn: 'Eight of Pentacles', emblem: 'pentacle', keywords: '专注 · 练习 · 精进', upright: '脚踏实地反复练习，专注打磨技艺，积累会带来回报。', reversed: '敷衍、倦怠或完美主义拖慢进度，回到行动本身。' }],
  ['IX', 9, 'pentacle', { nameZh: '星币九', nameEn: 'Nine of Pentacles', emblem: 'pentacle', keywords: '自足 · 品味 · 成果', upright: '独立享受努力换来的成果，从容自信，懂得生活的质感。', reversed: '过度工作、虚荣或依赖他人，检视成果是否真正让你安心。' }],
  ['X', 10, 'pentacle', { nameZh: '星币十', nameEn: 'Ten of Pentacles', emblem: 'pentacle', keywords: '传承 · 家族 · 稳固财富', upright: '长期积累带来稳固的家庭与财务基础，重视传统与传承。', reversed: '家庭财务纠纷、责任沉重或只顾物质，重新平衡关系与资源。' }],
  ['侍从', 'page', 'pentacle', { nameZh: '星币侍从', nameEn: 'Page of Pentacles', emblem: 'pentacle', keywords: '学习 · 务实 · 新计划', upright: '认真规划并开始学习新技能，把想法落实为具体步骤。', reversed: '拖延、分心或眼高手低，先完成最小的一步。' }],
  ['骑士', 'knight', 'pentacle', { nameZh: '星币骑士', nameEn: 'Knight of Pentacles', emblem: 'pentacle', keywords: '稳健 · 可靠 · 坚持', upright: '不疾不徐、踏实可靠，以耐力和纪律完成长期任务。', reversed: '停滞、固执或枯燥的重复，适当调整节奏与方法。' }],
  ['王后', 'queen', 'pentacle', { nameZh: '星币王后', nameEn: 'Queen of Pentacles', emblem: 'pentacle', keywords: '丰盛 · 照料 · 务实', upright: '把生活与资源照顾得井井有条，务实而温暖，给人安全感。', reversed: '过度操劳、包办一切或忽略自己，分担责任并照顾自身需求。' }],
  ['国王', 'king', 'pentacle', { nameZh: '星币国王', nameEn: 'King of Pentacles', emblem: 'pentacle', keywords: '成就 · 稳重 · 管理', upright: '善于经营资源与长期规划，以成熟与可靠创造丰盛成果。', reversed: '固执、物质主义或过度控制，检视成功是否牺牲了更重要的东西。' }],
];

function buildSuit(suit: Exclude<SuitKey, 'major'>, raw: Array<[string, TarotCard['rank'], string, CardInput]>): TarotCard[] {
  return raw.map(([numeral, rank, emblem, input]) => {
    const slug = typeof rank === 'number' ? String(rank).padStart(2, '0') : String(rank);
    return make(`${suit}-${slug}`, suit, numeral, rank, emblem, input);
  });
}

export const TAROT_CARDS: TarotCard[] = [
  ...MAJOR,
  ...buildSuit('wands', WANDS_RAW),
  ...buildSuit('cups', CUPS_RAW),
  ...buildSuit('swords', SWORDS_RAW),
  ...buildSuit('pentacles', PENTACLES_RAW),
];

export const TAROT_BY_ID: Record<string, TarotCard> = Object.fromEntries(
  TAROT_CARDS.map((card) => [card.id, card]),
);

export const ALL_CARD_IDS: string[] = TAROT_CARDS.map((card) => card.id);

export const SUIT_LABEL: Record<SuitKey, string> = SUIT_NAME;

export const MEANING_SOURCE =
  '牌义依据：A. E. Waite《The Pictorial Key to the Tarot》(1911，公有领域) 整理；中文为归纳性转述，不等同于逐字翻译。当前为原型整理版（v0.1），正式发布前仍需逐条对照原始资料复核。';
