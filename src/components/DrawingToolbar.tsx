import type { BrushMode } from '../types/game'

interface DrawingToolbarProps {
  colors: string[]
  activeColor: string
  brushSize: number
  mode: BrushMode
  onColorChange: (color: string) => void
  onBrushSizeChange: (size: number) => void
  onModeChange: (mode: BrushMode) => void
  onClear: () => void
}

export function DrawingToolbar({
  colors,
  activeColor,
  brushSize,
  mode,
  onColorChange,
  onBrushSizeChange,
  onModeChange,
  onClear,
}: DrawingToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar-block">
        <p className="toolbar-label">颜色</p>
        <div className="color-palette">
          {colors.map((color) => (
            <button
              key={color}
              className={color === activeColor ? 'color-dot active' : 'color-dot'}
              type="button"
              style={{ backgroundColor: color }}
              onClick={() => {
                onModeChange('pen')
                onColorChange(color)
              }}
              aria-label={`选择颜色 ${color}`}
            />
          ))}
        </div>
      </div>

      <div className="toolbar-block range-block">
        <p className="toolbar-label">画笔粗细：{brushSize}px</p>
        <input
          type="range"
          min={2}
          max={28}
          step={1}
          value={brushSize}
          onChange={(event) => onBrushSizeChange(Number(event.target.value))}
        />
      </div>

      <div className="toolbar-block inline">
        <button
          className={mode === 'pen' ? 'btn mini solid' : 'btn mini ghost'}
          type="button"
          onClick={() => onModeChange('pen')}
        >
          画笔
        </button>
        <button
          className={mode === 'eraser' ? 'btn mini solid' : 'btn mini ghost'}
          type="button"
          onClick={() => onModeChange('eraser')}
        >
          橡皮擦
        </button>
        <button className="btn mini ghost" type="button" onClick={onClear}>
          清空画布
        </button>
      </div>

      <p className="toolbar-tip">提示：每次停笔约 1 秒后，AI 会自动更新一次猜测。</p>
    </div>
  )
}
