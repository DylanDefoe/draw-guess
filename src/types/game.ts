export type BrushMode = 'pen' | 'eraser'

export type GuessStatus = 'ok' | 'error'

export interface GameGuess {
  id: number
  text: string
  createdAt: number
  status: GuessStatus
}

export interface GameSettings {
  apiKey: string
  model: string
  guessIntervalMs: number
}
