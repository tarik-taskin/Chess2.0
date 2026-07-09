import type { Color, PieceSymbol } from 'chess.js'
import piecesSprite from '../assets/pieces.svg'

type PieceProps = {
  color: Color
  type: PieceSymbol
}

const pieceNames: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export function Piece({ color, type }: PieceProps) {
  const colorName = color === 'w' ? 'white' : 'black'
  const pieceName = pieceNames[type]

  return (
    <svg className="piece" role="img" aria-label={`${colorName} ${pieceName}`}>
      <use href={`${piecesSprite}#${colorName}-${pieceName}`} />
    </svg>
  )
}
