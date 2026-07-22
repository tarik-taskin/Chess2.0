import { Chess } from 'chess.js'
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
    const botMove = chooseBotMove(chess.fen())

    expect(botMove).not.toBeNull()
    expect(chess.move(botMove!)).toBeTruthy()
  })
})
