import type { GameGuess } from '../types/game'

interface GuessFeedProps {
  guesses: GameGuess[]
  isThinking: boolean
  errorText: string | null
  hasApiKey: boolean
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function GuessFeed({ guesses, isThinking, errorText, hasApiKey }: GuessFeedProps) {
  return (
    <section className="panel guess-panel">
      <div className="guess-panel-head">
        <h2>AI 猜测流</h2>
        {isThinking ? <span className="thinking-dot">思考中</span> : null}
      </div>

      <p className="subtle small">输出固定中文，按照时间顺序记录每一次猜测。</p>

      {!hasApiKey ? <p className="hint error">先填写 API Key，AI 才能开始猜测。</p> : null}
      {errorText ? <p className="hint error">{errorText}</p> : null}

      {guesses.length === 0 ? (
        <p className="hint">开始画画吧，AI 会在你停笔后自动猜测。</p>
      ) : (
        <ul className="guess-list">
          {guesses.map((guess) => (
            <li key={guess.id} className={guess.status === 'error' ? 'guess-item error' : 'guess-item'}>
              <p>{guess.text}</p>
              <time>{formatTime(guess.createdAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
