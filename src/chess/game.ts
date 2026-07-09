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

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'] as const

export function createBoardSquares(chess: Chess): BoardSquare[] {
  const board = chess.board()

  return board.flatMap((rank, rankIndex) =>
    rank.map((piece, fileIndex) => {
      const square = `${files[fileIndex]}${ranks[rankIndex]}` as Square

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
