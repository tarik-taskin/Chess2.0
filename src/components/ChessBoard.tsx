import type { Square } from 'chess.js'
import type { BoardSquare } from '../chess/game'
import { isDarkSquare } from '../chess/game'
import { Piece } from './Piece'

type ChessBoardProps = {
  squares: BoardSquare[]
  selectedSquare: Square | null
  legalTargets: Square[]
  lastMove: { from: Square; to: Square } | null
  checkedKingSquare: Square | null
  onSquareClick: (square: Square) => void
}

export function ChessBoard({
  squares,
  selectedSquare,
  legalTargets,
  lastMove,
  checkedKingSquare,
  onSquareClick,
}: ChessBoardProps) {
  return (
    <div className="board" role="grid" aria-label="Chess board">
      {squares.map(({ square, piece }) => {
        const isSelected = selectedSquare === square
        const isTarget = legalTargets.includes(square)
        const isLastMove = lastMove?.from === square || lastMove?.to === square
        const isCheck = checkedKingSquare === square
        const squareClasses = [
          'square',
          isDarkSquare(square) ? 'square-dark' : 'square-light',
          isSelected ? 'square-selected' : '',
          isTarget ? 'square-target' : '',
          isLastMove ? 'square-last-move' : '',
          isCheck ? 'square-check' : '',
        ]
          .filter(Boolean)
          .join(' ')

        return (
          <button
            className={squareClasses}
            key={square}
            onClick={() => onSquareClick(square)}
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
    </div>
  )
}
