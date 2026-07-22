import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { isShieldedQueenCapture } from './augments'

export type BotMove = {
  from: Square
  to: Square
  promotion?: PieceSymbol
}

const pieceValues: Partial<Record<PieceSymbol, number>> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
}

function scoreMove(move: Move) {
  let score = 0

  if (move.captured) {
    score += (pieceValues[move.captured] ?? 0) * 10
  }

  if (move.promotion) {
    score += 80 + (pieceValues[move.promotion] ?? 0)
  }

  if (move.san.includes('+')) {
    score += 4
  }

  if (move.san.includes('#')) {
    score += 1000
  }

  if (['d4', 'd5', 'e4', 'e5'].includes(move.to)) {
    score += 2
  }

  return score
}

export function chooseBotMove(fen: string, shieldedQueenColor: Color | readonly Color[] | null = null): BotMove | null {
  const chess = new Chess(fen)
  const moves = chess.moves({ verbose: true }).filter((move) => !isShieldedQueenCapture(chess, move.to, shieldedQueenColor))

  if (moves.length === 0) {
    return null
  }

  const bestMove = [...moves].sort((left, right) => {
    const scoreDifference = scoreMove(right) - scoreMove(left)

    if (scoreDifference !== 0) {
      return scoreDifference
    }

    return left.san.localeCompare(right.san)
  })[0]

  return {
    from: bestMove.from,
    to: bestMove.to,
    promotion: bestMove.promotion,
  }
}
