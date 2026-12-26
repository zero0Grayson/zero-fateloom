import { SPREAD_BY_ID } from '../data/spreads';
import { resolveSpread } from './customSpreads';
import { TAROT_BY_ID, type SuitKey } from '../data/tarot';
import type { DrawnCard, ReadingSession } from '../types';

interface RevealedCard {
  drawn: DrawnCard;
  slotName: string;
  slotMeaning: string;
  nameZh: string;
  numeral: string;
  suit: SuitKey;
  suitName: string;
  reversed: boolean;
  keywords: string[];
  meaning: string;
}

function revealedCards(session: ReadingSession): RevealedCard[] {
  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  return session.drawn
    .filter((drawn) => drawn.flipped)
    .map((drawn) => {
      const card = TAROT_BY_ID[drawn.cardId];
      const slot = spread.slots[drawn.slotIndex];
      return {
        drawn,
        slotName: slot.name,
        slotMeaning: slot.meaning,
        nameZh: card.nameZh,
        numeral: card.numeral,
        suit: card.suit,
        suitName: card.suitName,
        reversed: drawn.reversed,
        keywords: card.keywords,
        meaning: drawn.reversed ? card.reversed : card.upright,
      };
    });
}

function pick<T>(list: T[], index: number): T {
  return list[((index % list.length) + list.length) % list.length];
}

function answerNeedsCards(session: ReadingSession): string {
  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  if (session.drawn.length === 0) {
    return '牌阵还空着，命运的线还没有落下。先点右侧牌盒，弹出抽屉后取出牌堆；点牌堆洗牌，洗好会自动把牌一张张发到牌位。等牌面翻开，我才能为你解读。';
  }
  if (revealedCards(session).length === 0) {
    return `牌阵上已经落下 ${session.drawn.length} 张牌，但它们还背面朝上。点一下牌背，把牌翻开，我才能读到其中的线索。`;
  }
  if (session.drawn.length < spread.count) {
    return `牌阵还有 ${spread.count - session.drawn.length} 个位置空着。等「${spread.name}」的牌自动发完并翻开，我再为你把整幅图景连起来。`;
  }
  const hidden = session.drawn.filter((card) => !card.flipped).length;
  if (hidden > 0) {
    return `还有 ${hidden} 张牌没有翻开。等所有牌都露出正面，我们再看完整的脉络；现在也可以先聊聊已经翻开的这几张。`;
  }
  return '';
}

function focusParagraph(card: RevealedCard, index: number): string {
  const orientation = card.reversed ? '逆位' : '正位';
  return `「${card.slotName}」是${orientation}的${card.nameZh}（${card.keywords.join('、')}）。${card.meaning}放在这个位置，它对应的是：${card.slotMeaning}`;
}

function themeParagraph(cards: RevealedCard[], question: string): string {
  const text = question;
  const has = (pattern: RegExp) => pattern.test(text);
  const names = (predicate: (card: RevealedCard) => boolean) =>
    cards.filter(predicate).map((card) => `「${card.slotName}」的${card.nameZh}`);

  if (has(/感情|爱|喜欢|复合|对方|对象|男友|女友|伴侣|关系|婚姻|暗恋/)) {
    const heartCards = names((card) => card.suit === 'cups');
    const relationSlots = names((card) => /对方|心|关系|走向/.test(card.slotName));
    const mention = [...new Set([...heartCards, ...relationSlots])].slice(0, 3);
    return mention.length > 0
      ? `你问的是关系与心意，牌阵里与情感最相关的位置落在${mention.join('、')}。看感情时，除了“对方怎么想”，也请留意牌面里反复出现的需要：是被理解、被尊重，还是给彼此留出空间。`
      : '你问的是关系与心意，这次牌阵里没有圣杯牌直接出现，说明眼下的重点也许不在“谁更在乎”，而在现实条件、沟通方式或各自步调的磨合。';
  }
  if (has(/工作|事业|职业|上班|跳槽|创业|老板|同事|项目|考试|学业|学习/)) {
    const careerCards = names((card) => card.suit === 'wands' || card.suit === 'pentacles');
    const mention = careerCards.slice(0, 3);
    return mention.length > 0
      ? `你问的是工作与发展，${mention.join('、')}与行动、资源或长期积累有关。比起追求一步到位，牌面更鼓励你把注意力放在能持续打磨的能力和可验证的计划上。`
      : '你问的是工作与发展，这组牌里权杖与星币没有直接出现，提示眼下的关键也许在心态调整、信息判断或人际沟通：先把方向想清楚，再决定怎么用力。';
  }
  if (has(/选择|要不要|该不该|还是|哪个|选哪|决定|犹豫/)) {
    const center = cards.find((card) => /内心|核心|现状|指引/.test(card.slotName)) ?? cards[Math.floor(cards.length / 2)];
    if (center) {
      return `你正在衡量一个选择。牌阵中央的「${center.slotName}」给出${center.reversed ? '逆位' : '正位'}的${center.nameZh}，关键词是“${center.keywords.join('、')}”。它不替你拍板，而是提醒你：做决定时，别只看哪条路更省力，也看看哪条路更符合你愿意承担的代价。`;
    }
  }
  if (has(/自己|成长|内心|迷茫|焦虑|状态|情绪/)) {
    const introspective = names((card) => /自己|内心|根源|希望|恐惧|自我|核心/.test(card.slotName));
    return introspective.length > 0
      ? `你正在回看自己。${introspective.slice(0, 3).join('、')}更直接地映照内在状态：先承认此刻真实的感受，再决定下一步；你不需要急着把自己“修好”。`
      : '你正在回看自己。牌面更像一面镜子：留意哪一张牌让你第一眼就不舒服，那往往比“好牌”更有线索。';
  }
  return '这次的提问比较开放，牌阵给的不是单一答案，而是一张地图：先分辨哪些位置的能量已经顺畅，哪些位置还在受阻，再把两者放在一起看，方向通常会清楚很多。';
}

function synthesis(cards: RevealedCard[], variant: number): string {
  const upright = cards.filter((card) => !card.reversed).length;
  const reversed = cards.length - upright;
  const suitCount: Record<SuitKey, number> = { major: 0, wands: 0, cups: 0, swords: 0, pentacles: 0 };
  cards.forEach((card) => {
    suitCount[card.suit] += 1;
  });

  const parts: string[] = [];
  if (suitCount.major * 2 >= cards.length) {
    parts.push('大阿卡纳占了不少比重，说明这件事不只关乎眼前得失，也牵动着一个更深的成长课题。');
  }
  const minor: Array<[SuitKey, string]> = [
    ['wands', '权杖偏多，行动力、热情与主动性是主线；注意别让冲劲盖过节奏。'],
    ['cups', '圣杯偏多，感受、关系与直觉是主线；先照顾情绪，再谈道理。'],
    ['swords', '宝剑偏多，思考、沟通与判断是主线；把事实和想象分开，会轻松很多。'],
    ['pentacles', '星币偏多，现实资源、时间与稳定积累是主线；把计划落到可执行的小步骤上。'],
  ];
  const dominant = [...minor].sort((a, b) => suitCount[b[0]] - suitCount[a[0]])[0];
  if (suitCount[dominant[0]] > 0) parts.push(dominant[1]);

  if (reversed > upright) {
    parts.push(`逆位牌有 ${reversed} 张，多于正位，提示能量目前偏内收或受阻。这不是“坏兆头”，而是提醒你先放慢，看看哪里卡住了、哪里需要换一种方式。`);
  } else if (reversed === 0) {
    parts.push('所有牌都是正位，整体能量比较顺畅。机会与支持都在，但仍需要你把牌面提醒化为真实行动。');
  } else if (upright === reversed) {
    parts.push('正逆位各占一半，事情同时有顺畅与受阻的两面，像在提醒你：别只看一面，找到两边之间的平衡点。');
  } else {
    parts.push(`正位牌有 ${upright} 张，整体能量偏向流动与可用；少数逆位牌则标出了需要放慢、修补的角落。`);
  }

  const openers = [
    '把这些线索放在一起看，',
    '把整幅牌阵连起来读，',
    '如果让这些牌彼此对话，',
  ];
  const closers = [
    '牌面给的是视角，不是定论。真正做决定的，仍然是你自己。',
    '不用急着一次想通，挑一张最有触动的牌，带着它过完今天。',
    '答案不会只停在牌里，它会在你接下来的选择里慢慢长出来。',
  ];
  return `${pick(openers, variant)}${parts.join('')}${pick(closers, variant)}`;
}

function overallReading(session: ReadingSession, cards: RevealedCard[], variant: number): string {
  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  const question = session.question.trim() || '此刻的方向';
  const introTemplates = [
    `关于「${question}」，我按「${spread.name}」的 ${cards.length} 个位置，把牌面一张张读给你听。`,
    `你的问题是「${question}」。现在展开的是「${spread.name}」，我们顺着牌位慢慢看。`,
    `来，一起看「${question}」这件事。下面顺着「${spread.name}」的脉络，把每张牌放回它的位置。`,
  ];
  const lines: string[] = [pick(introTemplates, variant)];
  cards.forEach((card, index) => {
    lines.push(`${index + 1}. ${focusParagraph(card, index)}`);
  });
  lines.push(themeParagraph(cards, session.question));
  lines.push(synthesis(cards, variant));
  return lines.join('\n\n');
}

function suggestionReading(session: ReadingSession, cards: RevealedCard[], variant: number): string {
  const uprights = cards.filter((card) => !card.reversed);
  const pool = uprights.length > 0 ? uprights : cards;
  const chosen = pool.slice(0, Math.min(3, pool.length));
  const steps = chosen.map((card, index) => {
    const action = card.keywords[0] ?? card.slotName;
    const advice = card.reversed
      ? `先别急着用力，给「${action}」留出修复和调整的空间`
      : `把「${action}」当作一个小练习：从今天能完成的一步开始`;
    return `${index + 1}. 借「${card.nameZh}」的力量：${advice}。`;
  });
  const openings = [
    '如果要把这次牌阵变成可以落地的下一步，我会建议你从小处开始：',
    '牌面不只是说明现状，也可以变成行动线索。试试这三步：',
    '与其一次解决全部，不如挑一件今天就能做的事：',
  ];
  return `${pick(openings, variant)}\n\n${steps.join('\n')}\n\n做完之后再回来看牌，你的感受可能会不一样。牌义是参照，不是命令。`;
}

function followUpReading(session: ReadingSession, cards: RevealedCard[], text: string, variant: number): string {
  const focus =
    cards.find((card) => /内心|核心|现状|指引/.test(card.slotName)) ??
    cards.find((card) => card.suit === 'major') ??
    cards[Math.floor(cards.length / 2)] ??
    cards[0];
  const other = pick(cards, cards.indexOf(focus) + 1 + variant);
  const quote = text.length > 26 ? `${text.slice(0, 26)}…` : text;
  const openers = [
    `你追问的是「${quote}」。我把牌阵再往这个问题上收一收：`,
    `你在意的是「${quote}」。先不急着找结论，看看牌面给的两个支点：`,
    `关于「${quote}」，最值得再读一遍的是这两张牌：`,
  ];
  return `${pick(openers, variant)}\n\n「${focus.slotName}」上的${focus.reversed ? '逆位' : '正位'}${focus.nameZh}提醒你：${focus.meaning}它落在“${focus.keywords.join('、')}”这个主题上，说明你反复想到的，可能正是这部分。\n\n「${other.slotName}」上的${other.reversed ? '逆位' : '正位'}${other.nameZh}则补上另一面：${other.meaning}\n\n把这两句放在一起，不是让你预测一个确定的结果，而是帮你看清：哪一部分是你能调整的，哪一部分需要交给时间。`;
}

export function composeLocalReading(session: ReadingSession, userText: string): string {
  const variant = session.composeVariant;
  const blocked = answerNeedsCards(session);
  const cards = revealedCards(session);
  if (blocked) return blocked;

  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  const allReady = session.drawn.length === spread.count && session.drawn.every((card) => card.flipped);
  const text = userText.trim();

  if (!allReady) {
    if (/整体|全部|牌阵|牌面|解读|开始/.test(text)) {
      return `现在先看已经翻开的 ${cards.length} 张牌：\n\n${cards
        .map((card, index) => focusParagraph(card, index))
        .join('\n\n')}\n\n还有 ${spread.count - cards.length} 个位置未完成。等全部翻开，我再为你做完整的综合解读；现在继续抽牌或翻牌就好。`;
    }
    return followUpReading(session, cards, text || '目前的牌面', variant);
  }

  if (/建议|怎么做|如何|行动|下一步|应该|怎么办|改善|改变/.test(text)) {
    return suggestionReading(session, cards, variant);
  }
  if (/关键|核心|重点|最重要|一句话|总结|整体|全部|牌阵|解读|开始/.test(text)) {
    return overallReading(session, cards, variant);
  }
  return followUpReading(session, cards, text || '这次占卜', variant);
}

export function aiGreeting(session: ReadingSession): string {
  const spread = resolveSpread(session.spreadId) ?? SPREAD_BY_ID.three;
  if (session.phase === 'complete') {
    return '牌阵已经完整展开。你可以点下面的「开始解读」，也可以直接问我关于这次占卜的任何问题。';
  }
  if (session.drawn.length > 0) {
    return `牌阵上已经落下 ${session.drawn.length} / ${spread.count} 张牌。点牌背翻开后，点一张牌可以看它的牌义；等所有牌都翻开，我再为你把线索织在一起。`;
  }
  return '我是织线的引路人。想好问题之后，到右侧点一下牌盒：抽屉弹出后取出牌堆，点牌堆洗牌，牌会自动逐张发到牌阵上。每翻开一张牌，我都会在这里等你。';
}
