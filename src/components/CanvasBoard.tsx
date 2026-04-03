import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { BrushMode } from '../types/game'

const BACKGROUND_COLOR = '#fffdf8'

interface CanvasBoardProps {
  brushColor: string
  brushSize: number
  mode: BrushMode
  disabled?: boolean
  onStrokeEnd?: () => void
}

export interface CanvasBoardHandle {
  clear: () => void
  exportPngDataUrl: () => string | null
}

function getCanvasPoint(canvas: HTMLCanvasElement, event: ReactPointerEvent<HTMLCanvasElement>) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  }
}

export const CanvasBoard = forwardRef<CanvasBoardHandle, CanvasBoardProps>(function CanvasBoard(
  { brushColor, brushSize, mode, disabled = false, onStrokeEnd },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)

  const paintBackground = useCallback((context: CanvasRenderingContext2D, width: number, height: number) => {
    context.save()
    context.globalCompositeOperation = 'source-over'
    context.fillStyle = BACKGROUND_COLOR
    context.fillRect(0, 0, width, height)
    context.restore()
  }, [])

  const resetCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }
    paintBackground(context, canvas.width, canvas.height)
  }, [paintBackground])

  const setupCanvasSize = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const ratio = window.devicePixelRatio || 1
    const width = canvas.clientWidth
    const height = canvas.clientHeight

    if (canvas.width === Math.floor(width * ratio) && canvas.height === Math.floor(height * ratio)) {
      return
    }

    canvas.width = Math.floor(width * ratio)
    canvas.height = Math.floor(height * ratio)
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.imageSmoothingEnabled = true
    paintBackground(context, width, height)
  }, [paintBackground])

  useEffect(() => {
    setupCanvasSize()
    const observer = new ResizeObserver(() => {
      setupCanvasSize()
    })

    if (canvasRef.current) {
      observer.observe(canvasRef.current)
    }

    return () => {
      observer.disconnect()
    }
  }, [setupCanvasSize])

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled) {
      return
    }

    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }

    drawingRef.current = true
    canvas.setPointerCapture(event.pointerId)
    const point = getCanvasPoint(canvas, event)
    context.beginPath()
    context.moveTo(point.x, point.y)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled || !drawingRef.current) {
      return
    }

    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }

    const point = getCanvasPoint(canvas, event)
    context.globalCompositeOperation = 'source-over'
    context.strokeStyle = mode === 'eraser' ? BACKGROUND_COLOR : brushColor
    context.lineWidth = brushSize
    context.lineTo(point.x, point.y)
    context.stroke()
  }

  const finishStroke = () => {
    if (!drawingRef.current) {
      return
    }
    drawingRef.current = false
    onStrokeEnd?.()
  }

  useImperativeHandle(ref, () => ({
    clear: resetCanvas,
    exportPngDataUrl: () => {
      const canvas = canvasRef.current
      if (!canvas) {
        return null
      }
      return canvas.toDataURL('image/png')
    },
  }))

  return (
    <div className="canvas-wrap">
      <canvas
        ref={canvasRef}
        className="drawing-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerLeave={finishStroke}
        onPointerCancel={finishStroke}
      />
      {disabled ? <div className="canvas-overlay">本回合已结束，点击“开始新回合”继续。</div> : null}
    </div>
  )
})
