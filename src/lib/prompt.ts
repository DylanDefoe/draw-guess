const GUESS_PROMPT = [
  '你是一个你画我猜游戏的猜词助手。',
  '你会看到一张玩家刚画完的简笔画，请根据画面内容做出一个猜测。',
  '必须只输出中文，且只输出一句短句，不要解释原因，不要输出英文。',
  '如果不确定，用“可能是xxx”这样的格式。',
].join('')

export function buildGuessPrompt(): string {
  return GUESS_PROMPT
}

export function sanitizeGuessText(value: string): string {
  const compact = value.replace(/\s+/g, ' ').trim()
  if (!compact) {
    return '可能是一个物体。'
  }
  return compact.slice(0, 40)
}
