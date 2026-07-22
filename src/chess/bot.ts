import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { isShieldedQueenCapture } from './augments'

export type BotLevel = 'easy' | 'normal' | 'hard'

export type BotMove = {
  from: Square
  to: Square
  promotion?: PieceSymbol
}

const pieceValues: Partial<Record<PieceSymbol, number>> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20_000,
}

function scoreMove(move: Move) {
  let score = 0

  if (move.captured) {
    score += (pieceValues[move.captured] ?? 0) / 10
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

function boardEvaluation(chess: Chess, color: Color) {
  return chess
    .board()
    .flat()
    .reduce((score, piece) => {
      if (!piece) {
        return score
      }

      const value = pieceValues[piece.type] ?? 0
      const direction = piece.color === color ? 1 : -1

      return score + value * direction
    }, 0)
}

function legalMoves(chess: Chess, shieldedQueenColor: Color | readonly Color[] | null) {
  return chess.moves({ verbose: true }).filter((move) => !isShieldedQueenCapture(chess, move.to, shieldedQueenColor))
}

function stableMoveIndex(fen: string, moves: Move[]) {
  const hash = [...fen].reduce((total, char) => total + char.charCodeAt(0), 0)

  return hash % moves.length
}

function chooseEasyMove(fen: string, moves: Move[]) {
  const quietMoves = moves.filter((move) => !move.captured && !move.san.includes('+') && !move.san.includes('#'))

  return quietMoves[stableMoveIndex(fen, quietMoves)] ?? moves[stableMoveIndex(fen, moves)]
}

function chooseNormalMove(moves: Move[]) {
  return [...moves].sort((left, right) => {
    const scoreDifference = scoreMove(right) - scoreMove(left)

    if (scoreDifference !== 0) {
      return scoreDifference
    }

    return left.san.localeCompare(right.san)
  })[0]
}

function minimax(chess: Chess, depth: number, botColor: Color, shieldedQueenColor: Color | readonly Color[] | null, maximizing: boolean): number {
  if (depth === 0 || chess.isGameOver()) {
    return boardEvaluation(chess, botColor)
  }

  const moves = legalMoves(chess, shieldedQueenColor)

  if (moves.length === 0) {
    return boardEvaluation(chess, botColor)
  }

  const scores = moves.map((move) => {
    chess.move({ from: move.from, to: move.to, promotion: move.promotion })
    const score = minimax(chess, depth - 1, botColor, shieldedQueenColor, !maximizing)
    chess.undo()

    return score
  })

  return maximizing ? Math.max(...scores) : Math.min(...scores)
}

function chooseHardMove(chess: Chess, moves: Move[], shieldedQueenColor: Color | readonly Color[] | null) {
  const botColor = chess.turn()

  return [...moves].sort((left, right) => {
    chess.move({ from: right.from, to: right.to, promotion: right.promotion })
    const rightScore = minimax(chess, 1, botColor, shieldedQueenColor, false) + scoreMove(right)
    chess.undo()

    chess.move({ from: left.from, to: left.to, promotion: left.promotion })
    const leftScore = minimax(chess, 1, botColor, shieldedQueenColor, false) + scoreMove(left)
    chess.undo()

    if (rightScore !== leftScore) {
      return rightScore - leftScore
    }

    return left.san.localeCompare(right.san)
  })[0]
}

export function chooseBotMove(
  fen: string,
  shieldedQueenColor: Color | readonly Color[] | null = null,
  level: BotLevel = 'normal',
): BotMove | null {
  const chess = new Chess(fen)
  const moves = legalMoves(chess, shieldedQueenColor)

  if (moves.length === 0) {
    return null
  }

  const bestMove = level === 'easy' ? chooseEasyMove(fen, moves) : level === 'hard' ? chooseHardMove(chess, moves, shieldedQueenColor) : chooseNormalMove(moves)

  return {
    from: bestMove.from,
    to: bestMove.to,
    promotion: bestMove.promotion,
  }
}
