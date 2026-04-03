import { buildGuessPrompt, sanitizeGuessText } from './prompt'

interface GuessRequest {
  apiKey: string
  model: string
  imageDataUrl: string
  signal?: AbortSignal
}

interface ListModelsRequest {
  apiKey: string
  signal?: AbortSignal
}

interface GeminiTextPart {
  text?: string
}

interface GeminiCandidate {
  content?: {
    parts?: GeminiTextPart[]
  }
}

interface GeminiResponse {
  candidates?: GeminiCandidate[]
  error?: {
    message?: string
    code?: number
  }
}

interface GeminiModelInfo {
  name?: string
  supportedGenerationMethods?: string[]
}

interface GeminiModelsResponse {
  models?: GeminiModelInfo[]
}

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta'
const FALLBACK_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-flash-latest']
const modelResolutionCache = new Map<string, string>()

function dataUrlToBase64(imageDataUrl: string): string {
  const parts = imageDataUrl.split(',')
  if (parts.length < 2 || !parts[1]) {
    throw new Error('画布截图无效，请重试。')
  }
  return parts[1]
}

function withTimeout(signal?: AbortSignal, timeoutMs = 12000): AbortSignal {
  const controller = new AbortController()
  const timer = window.setTimeout(() => {
    controller.abort(new DOMException('Request timeout', 'TimeoutError'))
  }, timeoutMs)

  if (signal) {
    signal.addEventListener(
      'abort',
      () => {
        controller.abort(signal.reason)
      },
      { once: true },
    )
  }

  controller.signal.addEventListener(
    'abort',
    () => {
      window.clearTimeout(timer)
    },
    { once: true },
  )

  return controller.signal
}

export async function guessFromDrawing({
  apiKey,
  model,
  imageDataUrl,
  signal,
}: GuessRequest): Promise<string> {
  if (!apiKey) {
    throw new Error('请先填写 Gemini API Key。')
  }

  const base64Data = dataUrlToBase64(imageDataUrl)
  const requestSignal = withTimeout(signal)
  const cacheKey = `${apiKey}:${model}`
  const cachedModel = modelResolutionCache.get(cacheKey)
  const preferredModel = cachedModel ?? model

  const tryGenerate = async (activeModel: string) => {
    const endpoint = `${API_BASE}/models/${encodeURIComponent(activeModel)}:generateContent`
    const response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: requestSignal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: buildGuessPrompt() },
              {
                inline_data: {
                  mime_type: 'image/png',
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          maxOutputTokens: 36,
          temperature: 0.2,
        },
      }),
    })
    const result = (await response.json()) as GeminiResponse
    return { response, result, activeModel }
  }

  let attempt = await tryGenerate(preferredModel)

  if (isModelNotFoundError(attempt.response.status, attempt.result.error?.message)) {
    const resolved = await resolveAvailableModel(apiKey, preferredModel, requestSignal)
    if (resolved && resolved !== preferredModel) {
      modelResolutionCache.set(cacheKey, resolved)
      attempt = await tryGenerate(resolved)
    }
  }

  const { response, result } = attempt

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('API Key 无效或没有权限访问该模型。')
    }
    if (response.status === 429) {
      throw new Error('请求过于频繁或额度不足，请稍后再试。')
    }
    if (isModelNotFoundError(response.status, result.error?.message)) {
      throw new Error('当前模型不可用，请在设置里改为 gemini-2.0-flash 或 gemini-2.5-flash。')
    }
    throw new Error(result.error?.message ?? 'Gemini 请求失败，请检查网络或配置。')
  }

  const text = result.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text
  if (!text) {
    throw new Error('模型未返回可用猜测，请继续作画后重试。')
  }
  return sanitizeGuessText(text)
}

function isModelNotFoundError(status: number, message?: string): boolean {
  if (status === 404) {
    return true
  }
  if (!message) {
    return false
  }
  const normalized = message.toLowerCase()
  return normalized.includes('not found') || normalized.includes('not supported for generatecontent')
}

function normalizeModelName(name: string): string {
  return name.replace(/^models\//, '')
}

async function resolveAvailableModel(
  apiKey: string,
  preferredModel: string,
  signal: AbortSignal,
): Promise<string | null> {
  const candidates = await listAvailableModels({ apiKey, signal })

  const preferredNormalized = normalizeModelName(preferredModel)
  if (candidates.includes(preferredNormalized)) {
    return preferredNormalized
  }

  for (const fallback of FALLBACK_MODELS) {
    if (candidates.includes(fallback)) {
      return fallback
    }
  }

  const flashModel = candidates.find((name) => name.includes('flash'))
  if (flashModel) {
    return flashModel
  }

  return candidates[0] ?? null
}

export async function listAvailableModels({ apiKey, signal }: ListModelsRequest): Promise<string[]> {
  if (!apiKey) {
    return []
  }

  const response = await fetch(`${API_BASE}/models?key=${encodeURIComponent(apiKey)}`, {
    method: 'GET',
    signal,
  })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('API Key 无效或没有权限读取模型列表。')
    }
    throw new Error('获取模型列表失败，请稍后重试。')
  }

  const payload = (await response.json()) as GeminiModelsResponse
  const allModels = payload.models ?? []
  const candidates = allModels
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => normalizeModelName(model.name ?? ''))
    .filter(Boolean)

  const preferredOrder = new Map(FALLBACK_MODELS.map((name, index) => [name, index]))
  const unique = [...new Set(candidates)]
  unique.sort((a, b) => {
    const rankA = preferredOrder.get(a)
    const rankB = preferredOrder.get(b)
    if (rankA !== undefined && rankB !== undefined) {
      return rankA - rankB
    }
    if (rankA !== undefined) {
      return -1
    }
    if (rankB !== undefined) {
      return 1
    }
    return a.localeCompare(b)
  })

  return unique
}
