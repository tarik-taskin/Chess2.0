import { Chess } from 'chess.js'
import { addPawnNearKing, applyAugmentMove, getAugmentTargets, isShieldedQueenCapture } from './augments'
import { chooseBotMove } from './bot'
import { createBoardSquares, getCheckedKingSquare, getLegalTargets } from './game'

describe('chess helpers', () => {
  it('creates a normal white-oriented board and reversed black-oriented board', () => {
    const chess = new Chess()

    expect(createBoardSquares(chess).at(0)?.square).toBe('a8')
    expect(createBoardSquares(chess, 'black').at(0)?.square).toBe('h1')
  })

  it('returns legal targets for a selected square', () => {
    const chess = new Chess()

    expect(getLegalTargets(chess, 'e2')).toEqual(expect.arrayContaining(['e3', 'e4']))
  })

  it('finds the checked king square', () => {
    const chess = new Chess('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1')

    expect(getCheckedKingSquare(chess)).toBe('e8')
  })

  it('chooses a legal bot move from the current position', () => {
    const chess = new Chess()

    for (const level of ['easy', 'normal', 'hard'] as const) {
      const botMove = chooseBotMove(chess.fen(), null, level)

      expect(botMove).not.toBeNull()
      expect(new Chess().move(botMove!)).toBeTruthy()
    }
  })

  it('adds augment targets and applies a pawn diagonal move', () => {
    const chess = new Chess()
    const activeAugment = { id: 'pawn-diagonal' as const, color: 'w' as const }

    expect(getAugmentTargets(chess, 'b2', activeAugment)).toEqual(expect.arrayContaining(['a3', 'c3']))
    expect(applyAugmentMove(chess, 'b2', 'c3', activeAugment)).toBe('P+ b2-c3')
    expect(chess.get('c3')?.type).toBe('p')
    expect(chess.turn()).toBe('b')
  })

  it('adds a pawn near the matching king', () => {
    const chess = new Chess()
    const target = addPawnNearKing(chess, 'w')

    expect(target).toBe('e3')
    expect(chess.get('e3')).toEqual({ type: 'p', color: 'w' })
  })

  it('detects shielded queen captures', () => {
    const chess = new Chess('7k/8/8/8/4Q3/8/8/K3q3 b - - 0 1')

    expect(isShieldedQueenCapture(chess, 'e4', 'w')).toBe(true)
    expect(chooseBotMove(chess.fen(), 'w')?.to).not.toBe('e4')
  })
})
