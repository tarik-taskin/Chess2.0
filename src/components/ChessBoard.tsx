import { useRef, useState, type PointerEvent } from 'react'
import type { Color, Square } from 'chess.js'
import type { BoardPiece, BoardSquare } from '../chess/game'
import { isDarkSquare } from '../chess/game'
import { Piece } from './Piece'

type ChessBoardProps = {
  squares: BoardSquare[]
  selectedSquare: Square | null
  legalTargets: Square[]
  lastMove: { from: Square; to: Square } | null
  checkedKingSquare: Square | null
  activeColor: Color | null
  onSquareClick: (square: Square) => void
  onMoveAttempt: (from: Square, to: Square) => void
}

type DragState = {
  from: Square
  piece: BoardPiece
  pointerId: number
  startX: number
  startY: number
  x: number
  y: number
  isDragging: boolean
}

export function ChessBoard({
  squares,
  selectedSquare,
  legalTargets,
  lastMove,
  checkedKingSquare,
  activeColor,
  onSquareClick,
  onMoveAttempt,
}: ChessBoardProps) {
  const [dragState, setDragState] = useState<DragState | null>(null)
  const suppressClickRef = useRef(false)

  function getSquareFromPoint(x: number, y: number): Square | null {
    const element = document.elementFromPoint(x, y)
    const squareElement = element?.closest<HTMLElement>('[data-square]')

    return (squareElement?.dataset.square as Square | undefined) ?? null
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>, square: Square, piece: BoardPiece | null) {
    if (!activeColor || !piece || piece.color !== activeColor || event.button !== 0) {
      return
    }

    event.currentTarget.setPointerCapture?.(event.pointerId)
    onSquareClick(square)
    setDragState({
      from: square,
      piece,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      isDragging: false,
    })
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    setDragState((current) => {
      if (!current || current.pointerId !== event.pointerId) {
        return current
      }

      const distance = Math.hypot(event.clientX - current.startX, event.clientY - current.startY)

      return {
        ...current,
        x: event.clientX,
        y: event.clientY,
        isDragging: current.isDragging || distance > 6,
      }
    })
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (!dragState || dragState.pointerId !== event.pointerId) {
      return
    }

    if (dragState.isDragging) {
      const targetSquare = getSquareFromPoint(event.clientX, event.clientY)

      suppressClickRef.current = true
      if (targetSquare && targetSquare !== dragState.from) {
        onMoveAttempt(dragState.from, targetSquare)
      }
    }

    setDragState(null)
  }

  function handlePointerCancel() {
    setDragState(null)
  }

  function handleClick(square: Square) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }

    onSquareClick(square)
  }

  return (
    <div className="board" role="grid" aria-label="Chess board">
      {squares.map(({ square, piece }) => {
        const isSelected = selectedSquare === square
        const isTarget = legalTargets.includes(square)
        const isLastMove = lastMove?.from === square || lastMove?.to === square
        const isCheck = checkedKingSquare === square
        const isDragSource = dragState?.from === square && dragState.isDragging
        const squareClasses = [
          'square',
          isDarkSquare(square) ? 'square-dark' : 'square-light',
          isSelected ? 'square-selected' : '',
          isTarget ? 'square-target' : '',
          isLastMove ? 'square-last-move' : '',
          isCheck ? 'square-check' : '',
          isDragSource ? 'square-dragging-source' : '',
        ]
          .filter(Boolean)
          .join(' ')

        return (
          <button
            className={squareClasses}
            key={square}
            data-square={square}
            onClick={() => handleClick(square)}
            onPointerCancel={handlePointerCancel}
            onPointerDown={(event) => handlePointerDown(event, square, piece)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            role="gridcell"
            type="button"
            aria-label={piece ? `${square} occupied` : `${square} empty`}
          >
            <span className="square-coordinate">{square}</span>
            {piece ? <Piece color={piece.color} type={piece.type} /> : null}
            {isTarget ? <span className="target-dot" /> : null}
          </button>
        )
      })}
      {dragState?.isDragging ? (
        <div className="drag-piece" style={{ left: dragState.x, top: dragState.y }}>
          <Piece color={dragState.piece.color} type={dragState.piece.type} />
        </div>
      ) : null}
    </div>
  )
}
