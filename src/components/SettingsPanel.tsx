import type { GameSettings } from '../types/game'

interface SettingsPanelProps {
  settings: GameSettings
  onChange: (next: GameSettings) => void
  availableModels: string[]
  modelsLoading: boolean
  onRefreshModels: () => void
}

export function SettingsPanel({
  settings,
  onChange,
  availableModels,
  modelsLoading,
  onRefreshModels,
}: SettingsPanelProps) {
  return (
    <section className="panel settings-panel">
      <div>
        <h2>模型设置</h2>
        <p className="subtle small">前端直连仅适合测试，API Key 会暴露在浏览器环境。</p>
      </div>

      <label className="field">
        <span>Gemini API Key</span>
        <input
          type="password"
          value={settings.apiKey}
          placeholder="AIza..."
          onChange={(event) => {
            onChange({ ...settings, apiKey: event.target.value })
          }}
        />
        <p className="field-tip">Key 仅保存在当前浏览器本地，不会上传到你的仓库。</p>
      </label>

      <label className="field">
        <span>可用模型</span>
        <select
          value={settings.model}
          onChange={(event) => {
            onChange({ ...settings, model: event.target.value })
          }}
          disabled={modelsLoading || availableModels.length === 0}
        >
          {availableModels.length === 0 ? (
            <option value={settings.model}>{settings.model || '暂无可用模型'}</option>
          ) : null}
          {availableModels.map((modelName) => (
            <option key={modelName} value={modelName}>
              {modelName}
            </option>
          ))}
        </select>
        <button className="btn mini ghost" type="button" onClick={onRefreshModels}>
          {modelsLoading ? '正在刷新...' : '刷新模型列表'}
        </button>
      </label>

      <label className="field">
        <span>猜测间隔（毫秒）</span>
        <input
          type="number"
          min={300}
          max={5000}
          step={100}
          value={settings.guessIntervalMs}
          onChange={(event) => {
            const nextValue = Number(event.target.value)
            onChange({
              ...settings,
              guessIntervalMs: Number.isFinite(nextValue)
                ? Math.min(5000, Math.max(300, nextValue))
                : settings.guessIntervalMs,
            })
          }}
        />
      </label>
    </section>
  )
}
