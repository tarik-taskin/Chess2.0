import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

export type BoardPiece = {
  square: Square
  type: PieceSymbol
  color: Color
}

export type BoardSquare = {
  square: Square
  piece: BoardPiece | null
}

export type GameStatus = {
  label: string
  isOver: boolean
}

export type BoardOrientation = 'white' | 'black'

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'] as const

export function createBoardSquares(chess: Chess, orientation: BoardOrientation = 'white'): BoardSquare[] {
  const orientedRanks = orientation === 'white' ? ranks : [...ranks].reverse()
  const orientedFiles = orientation === 'white' ? files : [...files].reverse()

  return orientedRanks.flatMap((rank) =>
    orientedFiles.map((file) => {
      const square = `${file}${rank}` as Square
      const piece = chess.get(square)

      return {
        square,
        piece: piece ? { square, type: piece.type, color: piece.color } : null,
      }
    }),
  )
}

export function getLegalTargets(chess: Chess, square: Square): Square[] {
  return chess
    .moves({ square, verbose: true })
    .map((move) => move.to as Square)
}

export function getGameStatus(chess: Chess): GameStatus {
  if (chess.isCheckmate()) {
    return {
      label: `${chess.turn() === 'w' ? 'Black' : 'White'} wins by checkmate`,
      isOver: true,
    }
  }

  if (chess.isStalemate()) {
    return { label: 'Draw by stalemate', isOver: true }
  }

  if (chess.isDraw()) {
    return { label: 'Draw', isOver: true }
  }

  if (chess.inCheck()) {
    return { label: `${chess.turn() === 'w' ? 'White' : 'Black'} is in check`, isOver: false }
  }

  return {
    label: `${chess.turn() === 'w' ? 'White' : 'Black'} to move`,
    isOver: false,
  }
}

export function getCheckedKingSquare(chess: Chess): Square | null {
  if (!chess.inCheck()) {
    return null
  }

  const kingColor = chess.turn()

  for (const square of createBoardSquares(chess)) {
    if (square.piece?.type === 'k' && square.piece.color === kingColor) {
      return square.square
    }
  }

  return null
}

export function isDarkSquare(square: Square): boolean {
  const fileIndex = files.indexOf(square[0] as (typeof files)[number])
  const rankNumber = Number(square[1])

  return (fileIndex + rankNumber) % 2 !== 0
}
