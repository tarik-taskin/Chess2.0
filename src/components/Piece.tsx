import type { Color, PieceSymbol } from 'chess.js'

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

function PieceShape({ type }: { type: PieceSymbol }) {
  switch (type) {
    case 'p':
      return (
        <>
          <circle className="piece-base" cx="50" cy="28" r="15" />
          <path className="piece-base" d="M36 46h28l7 34H29z" />
          <path className="piece-base" d="M24 80h52v10H24z" />
        </>
      )
    case 'r':
      return (
        <>
          <path className="piece-base" d="M25 20h12v10h10V20h10v10h10V20h12v24H25z" />
          <path className="piece-base" d="M32 44h36l5 36H27z" />
          <path className="piece-base" d="M22 80h56v10H22z" />
        </>
      )
    case 'n':
      return (
        <>
          <path
            className="piece-base"
            d="M28 82h50v8H22c2-16 8-28 21-36-8-7-7-19 2-31 9-2 18 1 27 10 5 11 4 22-4 34l10 15z"
          />
          <path className="piece-detail" d="M45 25l-3 11M58 38h1M43 55h22" />
        </>
      )
    case 'b':
      return (
        <>
          <path className="piece-base" d="M50 14c15 12 20 25 6 43h-12C30 39 35 26 50 14z" />
          <path className="piece-base" d="M36 57h28l8 23H28z" />
          <path className="piece-base" d="M23 80h54v10H23z" />
          <path className="piece-detail" d="M57 25L43 43" />
        </>
      )
    case 'q':
      return (
        <>
          <path className="piece-base" d="M22 30l14 28 14-34 14 34 14-28-8 50H30z" />
          <circle className="piece-base" cx="22" cy="28" r="6" />
          <circle className="piece-base" cx="50" cy="20" r="6" />
          <circle className="piece-base" cx="78" cy="28" r="6" />
          <path className="piece-base" d="M24 80h52v10H24z" />
        </>
      )
    case 'k':
      return (
        <>
          <path className="piece-detail" d="M50 12v20M41 22h18" />
          <path className="piece-base" d="M34 39c0-12 32-12 32 0 0 8-6 12-10 18h-12c-4-6-10-10-10-18z" />
          <path className="piece-base" d="M35 57h30l8 23H27z" />
          <path className="piece-base" d="M23 80h54v10H23z" />
        </>
      )
  }
}

export function Piece({ color, type }: PieceProps) {
  const colorName = color === 'w' ? 'white' : 'black'
  const pieceName = pieceNames[type]

  return (
    <svg
      className={`piece piece-${colorName}`}
      role="img"
      aria-label={`${colorName} ${pieceName}`}
      viewBox="0 0 100 100"
    >
      <PieceShape type={type} />
    </svg>
  )
}
