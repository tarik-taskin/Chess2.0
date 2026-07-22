import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

type ShieldedQueenColor = Color | readonly Color[] | null

export type AugmentId = 'pawn-diagonal' | 'bishop-knight' | 'summon-pawn' | 'queen-shield'

export type Augment = {
  id: AugmentId
  title: string
  description: string
}

export type ActiveAugment = {
  id: Exclude<AugmentId, 'summon-pawn' | 'queen-shield'>
  color: Color
}

export const augments: Augment[] = [
  {
    id: 'pawn-diagonal',
    title: 'Diagonal March',
    description: 'Pawns may move one empty diagonal square this turn.',
  },
  {
    id: 'bishop-knight',
    title: 'Crooked Bishop',
    description: 'A bishop may move like a knight this turn.',
  },
  {
    id: 'summon-pawn',
    title: 'Royal Squire',
    description: 'Add a new pawn to the nearest empty square around your king.',
  },
  {
    id: 'queen-shield',
    title: 'Crowned Guard',
    description: 'Your queen is shielded next turn and cannot be captured.',
  },
]

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const

function toSquare(fileIndex: number, rank: number): Square | null {
  if (fileIndex < 0 || fileIndex > 7 || rank < 1 || rank > 8) {
    return null
  }

  return `${files[fileIndex]}${rank}` as Square
}

function squareParts(square: Square) {
  return {
    fileIndex: files.indexOf(square[0] as (typeof files)[number]),
    rank: Number(square[1]),
  }
}

function switchTurn(chess: Chess, movingColor: Color, didResetHalfmoveClock: boolean) {
  const fenParts = chess.fen().split(' ')
  const halfmoveClock = didResetHalfmoveClock ? 0 : Number(fenParts[4]) + 1
  const fullmoveNumber = movingColor === 'b' ? Number(fenParts[5]) + 1 : Number(fenParts[5])

  fenParts[1] = movingColor === 'w' ? 'b' : 'w'
  fenParts[3] = '-'
  fenParts[4] = String(halfmoveClock)
  fenParts[5] = String(fullmoveNumber)
  chess.load(fenParts.join(' '))
}

export function isShieldedQueenCapture(chess: Chess, to: Square, shieldedQueenColor: ShieldedQueenColor) {
  const targetPiece = chess.get(to)

  if (!shieldedQueenColor || targetPiece?.type !== 'q') {
    return false
  }

  return Array.isArray(shieldedQueenColor)
    ? shieldedQueenColor.includes(targetPiece.color)
    : targetPiece.color === shieldedQueenColor
}

export function getAugmentTargets(
  chess: Chess,
  square: Square,
  activeAugment: ActiveAugment | null,
  shieldedQueenColor: ShieldedQueenColor = null,
): Square[] {
  if (!activeAugment) {
    return []
  }

  const piece = chess.get(square)

  if (!piece || piece.color !== activeAugment.color || piece.color !== chess.turn()) {
    return []
  }

  if (activeAugment.id === 'pawn-diagonal') {
    if (piece.type !== 'p') {
      return []
    }

    const { fileIndex, rank } = squareParts(square)
    const nextRank = piece.color === 'w' ? rank + 1 : rank - 1

    return [-1, 1]
      .map((fileDelta) => toSquare(fileIndex + fileDelta, nextRank))
      .filter((target): target is Square => Boolean(target && !chess.get(target)))
  }

  if (activeAugment.id === 'bishop-knight') {
    if (piece.type !== 'b') {
      return []
    }

    const { fileIndex, rank } = squareParts(square)
    const knightDeltas = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]

    return knightDeltas
      .map(([fileDelta, rankDelta]) => toSquare(fileIndex + fileDelta, rank + rankDelta))
      .filter((target): target is Square => {
        const targetPiece = target ? chess.get(target) : null

        return Boolean(target && targetPiece?.color !== piece.color && !isShieldedQueenCapture(chess, target, shieldedQueenColor))
      })
  }

  return []
}

export function isAugmentMove(
  chess: Chess,
  from: Square,
  to: Square,
  activeAugment: ActiveAugment | null,
  shieldedQueenColor: ShieldedQueenColor = null,
) {
  return getAugmentTargets(chess, from, activeAugment, shieldedQueenColor).includes(to)
}

export function applyAugmentMove(
  chess: Chess,
  from: Square,
  to: Square,
  activeAugment: ActiveAugment,
  shieldedQueenColor: ShieldedQueenColor = null,
): string | null {
  const piece = chess.get(from)
  const targetPiece = chess.get(to)

  if (!piece || piece.color !== activeAugment.color || !isAugmentMove(chess, from, to, activeAugment, shieldedQueenColor)) {
    return null
  }

  chess.remove(from)
  if (targetPiece) {
    chess.remove(to)
  }

  chess.put(piece, to)
  switchTurn(chess, piece.color, piece.type === 'p' || Boolean(targetPiece))

  const labelPrefix = activeAugment.id === 'pawn-diagonal' ? 'P+' : 'B+N'

  return `${labelPrefix} ${from}-${to}`
}

export function addPawnNearKing(chess: Chess, color: Color): Square | null {
  const kingSquare = findKingSquare(chess, color)

  if (!kingSquare) {
    return null
  }

  const kingParts = squareParts(kingSquare)
  const candidates = files.flatMap((_, fileIndex) =>
    [2, 3, 4, 5, 6, 7].map((rank) => {
      const square = toSquare(fileIndex, rank)!

      return {
        square,
        distance: Math.max(Math.abs(fileIndex - kingParts.fileIndex), Math.abs(rank - kingParts.rank)),
        tieBreaker: Math.abs(fileIndex - kingParts.fileIndex) + Math.abs(rank - kingParts.rank),
      }
    }),
  )

  const target = candidates
    .filter(({ square }) => !chess.get(square))
    .sort((left, right) => left.distance - right.distance || left.tieBreaker - right.tieBreaker)[0]?.square

  if (!target || !chess.put({ type: 'p' as PieceSymbol, color }, target)) {
    return null
  }

  return target
}

function findKingSquare(chess: Chess, color: Color): Square | null {
  for (const rank of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const file of files) {
      const square = `${file}${rank}` as Square
      const piece = chess.get(square)

      if (piece?.type === 'k' && piece.color === color) {
        return square
      }
    }
  }

  return null
}
