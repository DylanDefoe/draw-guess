import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CanvasBoard, type CanvasBoardHandle } from './components/CanvasBoard'
import { DrawingToolbar } from './components/DrawingToolbar'
import { GuessFeed } from './components/GuessFeed'
import { SettingsPanel } from './components/SettingsPanel'
import { guessFromDrawing, listAvailableModels } from './lib/geminiClient'
import type { BrushMode, GameGuess, GameSettings } from './types/game'

const SETTINGS_KEY = 'draw-guess:settings'
const DEFAULT_SETTINGS: GameSettings = {
  apiKey: '',
  model: 'gemini-2.0-flash',
  guessIntervalMs: 1000,
}

const COLORS = ['#201a17', '#d35400', '#f1c40f', '#1f8a70', '#2c3e50', '#8e44ad']
const DEFAULT_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-flash-latest']

function getDefaultSettings(): GameSettings {
  return {
    ...DEFAULT_SETTINGS,
    model: import.meta.env.VITE_GEMINI_MODEL ?? DEFAULT_SETTINGS.model,
  }
}

function readStoredSettings(): GameSettings {
  const fallback = getDefaultSettings()
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) {
      return fallback
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>
    const interval = Number(parsed.guessIntervalMs)
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : fallback.apiKey,
      model: typeof parsed.model === 'string' ? parsed.model : fallback.model,
      guessIntervalMs:
        Number.isFinite(interval) && interval >= 300 && interval <= 5000
          ? Math.floor(interval)
          : fallback.guessIntervalMs,
    }
  } catch {
    return fallback
  }
}

function App() {
  const boardRef = useRef<CanvasBoardHandle>(null)
  const [settings, setSettings] = useState<GameSettings>(readStoredSettings)
  const [brushColor, setBrushColor] = useState<string>(COLORS[0])
  const [brushSize, setBrushSize] = useState<number>(8)
  const [brushMode, setBrushMode] = useState<BrushMode>('pen')
  const [isRoundActive, setIsRoundActive] = useState(true)
  const [isThinking, setIsThinking] = useState(false)
  const [modelsLoading, setModelsLoading] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)
  const [guesses, setGuesses] = useState<GameGuess[]>([])
  const [availableModels, setAvailableModels] = useState<string[]>(DEFAULT_MODELS)
  const [strokeVersion, setStrokeVersion] = useState(0)
  const lastAttemptVersionRef = useRef(0)
  const nextGuessIdRef = useRef(1)
  const requestAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    return () => {
      requestAbortRef.current?.abort()
    }
  }, [])

  const missingKey = useMemo(() => settings.apiKey.trim().length === 0, [settings.apiKey])
  const statusLabel = isRoundActive ? '回合进行中' : '回合已结束'

  const refreshModelList = useCallback(async () => {
    const apiKey = settings.apiKey.trim()
    if (!apiKey) {
      setAvailableModels(DEFAULT_MODELS)
      return
    }

    setModelsLoading(true)
    try {
      const models = await listAvailableModels({ apiKey })
      if (models.length === 0) {
        setAvailableModels(DEFAULT_MODELS)
        return
      }
      setAvailableModels(models)
      if (!models.includes(settings.model)) {
        setSettings((current) => ({ ...current, model: models[0] }))
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '刷新模型列表失败。'
      setErrorText(message)
      setAvailableModels(DEFAULT_MODELS)
    } finally {
      setModelsLoading(false)
    }
  }, [settings.apiKey, settings.model])

  useEffect(() => {
    void refreshModelList()
  }, [refreshModelList])

  const addGuess = useCallback((text: string, status: GameGuess['status']) => {
    setGuesses((current) => [
      ...current,
      {
        id: nextGuessIdRef.current++,
        text,
        createdAt: Date.now(),
        status,
      },
    ])
  }, [])

  const handleClearBoard = useCallback(() => {
    boardRef.current?.clear()
    setStrokeVersion(0)
    lastAttemptVersionRef.current = 0
    setIsThinking(false)
    requestAbortRef.current?.abort()
    requestAbortRef.current = null
    setErrorText(null)
  }, [])

  const handleNewRound = useCallback(() => {
    handleClearBoard()
    setGuesses([])
    setIsRoundActive(true)
  }, [handleClearBoard])

  const handleEndRound = useCallback(() => {
    setIsRoundActive(false)
    requestAbortRef.current?.abort()
    requestAbortRef.current = null
    setIsThinking(false)
  }, [])

  useEffect(() => {
    if (!isRoundActive || missingKey) {
      return
    }
    if (strokeVersion === 0 || strokeVersion <= lastAttemptVersionRef.current || isThinking) {
      return
    }

    const timer = window.setTimeout(async () => {
      if (!boardRef.current) {
        return
      }

      const snapshot = boardRef.current.exportPngDataUrl()
      if (!snapshot) {
        return
      }

      const controller = new AbortController()
      requestAbortRef.current = controller
      const currentVersion = strokeVersion
      lastAttemptVersionRef.current = currentVersion
      setIsThinking(true)
      setErrorText(null)

      try {
        const guess = await guessFromDrawing({
          apiKey: settings.apiKey.trim(),
          model: settings.model,
          imageDataUrl: snapshot,
          signal: controller.signal,
        })
        addGuess(guess, 'ok')
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return
        }
        const message = error instanceof Error ? error.message : 'AI 猜测失败，请稍后重试。'
        setErrorText(message)
        addGuess(message, 'error')
      } finally {
        if (requestAbortRef.current === controller) {
          requestAbortRef.current = null
        }
        setIsThinking(false)
      }
    }, settings.guessIntervalMs)

    return () => {
      window.clearTimeout(timer)
    }
  }, [
    addGuess,
    isRoundActive,
    isThinking,
    missingKey,
    settings.apiKey,
    settings.guessIntervalMs,
    settings.model,
    strokeVersion,
  ])

  return (
    <div className="app-shell">
      <div className="grain" aria-hidden="true"></div>
      <header className="game-header panel">
        <div className="header-title-wrap">
          <p className="eyebrow">DRAW · GUESS · LOOP</p>
          <h1>你画我猜 · 速写实验室</h1>
          <p className="subtle">停笔后，Gemini 会读取你的线条并给出中文猜测。</p>
        </div>
        <div className="header-meta">
          <p className="meta-line">状态：{statusLabel}</p>
          <p className="meta-line">模型：{settings.model}</p>
          <div className="header-actions">
            <button className="btn ghost" type="button" onClick={handleNewRound}>
              开始新回合
            </button>
            <button className="btn solid" type="button" onClick={handleEndRound}>
              结束回合
            </button>
          </div>
        </div>
      </header>

      <main className="game-layout">
        <section className="board-zone panel">
          <div className="board-heading">
            <h2>草图画布</h2>
            <p>建议先用轮廓，再补关键细节，AI 更容易猜中。</p>
          </div>
          <CanvasBoard
            ref={boardRef}
            brushColor={brushColor}
            brushSize={brushSize}
            mode={brushMode}
            disabled={!isRoundActive}
            onStrokeEnd={() => {
              setStrokeVersion((value) => value + 1)
            }}
          />
          <DrawingToolbar
            colors={COLORS}
            activeColor={brushColor}
            brushSize={brushSize}
            mode={brushMode}
            onColorChange={setBrushColor}
            onBrushSizeChange={setBrushSize}
            onModeChange={setBrushMode}
            onClear={handleClearBoard}
          />
        </section>

        <aside className="side-zone">
          <SettingsPanel
            settings={settings}
            onChange={setSettings}
            availableModels={availableModels}
            modelsLoading={modelsLoading}
            onRefreshModels={() => {
              void refreshModelList()
            }}
          />
          <GuessFeed
            guesses={guesses}
            isThinking={isThinking}
            errorText={errorText}
            hasApiKey={!missingKey}
          />
        </aside>
      </main>
    </div>
  )
}

export default App
