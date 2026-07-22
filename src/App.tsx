import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { RotateCcw, Undo2 } from 'lucide-react'
import './App.css'
import { ChessBoard } from './components/ChessBoard'
import {
  type BoardOrientation,
  createBoardSquares,
  getCheckedKingSquare,
  getGameStatus,
  getLegalTargets,
} from './chess/game'
import { chooseBotMove } from './chess/bot'

type GameSnapshot = {
  fen: string
  history: Move[]
  lastMove: { from: Square; to: Square } | null
}

type PendingPromotion = {
  from: Square
  to: Square
  color: 'w' | 'b'
}

type PendingAnimation = {
  to: Square
  fromRect: DOMRect
}

type GameMode = 'local' | 'bot'
type PlayerColor = 'white' | 'black'

const promotionPieces: PieceSymbol[] = ['q', 'r', 'b', 'n']

function createSnapshot(chess: Chess): GameSnapshot {
  const history = chess.history({ verbose: true })
  const lastMove = history.at(-1)

  return {
    fen: chess.fen(),
    history,
    lastMove: lastMove ? { from: lastMove.from, to: lastMove.to } : null,
  }
}

function App() {
  const chessRef = useRef(new Chess())
  const pendingAnimationRef = useRef<PendingAnimation | null>(null)
  const botSearchIdRef = useRef(0)
  const [snapshot, setSnapshot] = useState(() => createSnapshot(chessRef.current))
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null)
  const [gameMode, setGameMode] = useState<GameMode>('local')
  const [playerColor, setPlayerColor] = useState<PlayerColor>('white')

  const chess = useMemo(() => new Chess(snapshot.fen), [snapshot.fen])
  const boardOrientation: BoardOrientation = gameMode === 'bot' ? playerColor : 'white'
  const playerTurn: Color = playerColor === 'white' ? 'w' : 'b'
  const isBotTurn = gameMode === 'bot' && chess.turn() !== playerTurn && !chess.isGameOver()
  const activeColor = gameMode === 'local' ? chess.turn() : isBotTurn ? null : playerTurn
  const squares = useMemo(() => createBoardSquares(chess, boardOrientation), [chess, boardOrientation])
  const status = useMemo(() => getGameStatus(chess), [chess])
  const checkedKingSquare = useMemo(() => getCheckedKingSquare(chess), [chess])
  const legalTargets = useMemo(
    () => (selectedSquare && !isBotTurn ? getLegalTargets(chess, selectedSquare) : []),
    [chess, isBotTurn, selectedSquare],
  )
  const modeStatus = isBotTurn ? 'Bot thinking' : status.label

  function syncGame() {
    setSnapshot(createSnapshot(chessRef.current))
  }

  function captureMoveAnimation(from: Square, to: Square) {
    const movingPiece = document.querySelector(`[data-square="${from}"] .piece`)
    const fromRect = movingPiece?.getBoundingClientRect()

    pendingAnimationRef.current = fromRect ? { to, fromRect } : null
  }

  function playMove(from: Square, to: Square, promotion?: PieceSymbol) {
    const activeGame = chessRef.current
    const piece = activeGame.get(from)

    if (!piece) {
      return
    }

    if (!promotion && isPromotionMove(from, to)) {
      setPendingPromotion({ from, to, color: piece.color })
      setSelectedSquare(null)
      return
    }

    try {
      captureMoveAnimation(from, to)
      activeGame.move({ from, to, promotion })
      setSelectedSquare(null)
      setPendingPromotion(null)
      syncGame()
    } catch {
      pendingAnimationRef.current = null
    }
  }

  function isPromotionMove(from: Square, to: Square) {
    const piece = chessRef.current.get(from)
    const promotionRank = piece?.color === 'w' ? '8' : '1'

    return piece?.type === 'p' && to[1] === promotionRank
  }

  function handleMoveAttempt(from: Square, to: Square) {
    if (isBotTurn) {
      return
    }

    const legalMoves = chessRef.current.moves({ square: from, verbose: true })

    if (!legalMoves.some((move) => move.to === to)) {
      setSelectedSquare(null)
      return
    }

    playMove(from, to)
  }

  function handleSquareClick(square: Square) {
    if (isBotTurn) {
      return
    }

    const activeGame = chessRef.current
    const clickedPiece = activeGame.get(square)

    if (selectedSquare && legalTargets.includes(square)) {
      playMove(selectedSquare, square)
      return
    }

    if (clickedPiece?.color === activeGame.turn()) {
      setSelectedSquare(square)
      return
    }

    setSelectedSquare(null)
  }

  function resetGame() {
    botSearchIdRef.current += 1
    chessRef.current.reset()
    setSelectedSquare(null)
    setPendingPromotion(null)
    pendingAnimationRef.current = null
    syncGame()
  }

  function resetForModeChange(nextMode: GameMode, nextColor = playerColor) {
    botSearchIdRef.current += 1
    chessRef.current.reset()
    pendingAnimationRef.current = null
    setSelectedSquare(null)
    setPendingPromotion(null)
    setGameMode(nextMode)
    setPlayerColor(nextColor)
    syncGame()
  }

  function undoMove() {
    botSearchIdRef.current += 1
    chessRef.current.undo()
    setSelectedSquare(null)
    setPendingPromotion(null)
    pendingAnimationRef.current = null
    syncGame()
  }

  useLayoutEffect(() => {
    const pendingAnimation = pendingAnimationRef.current

    if (!pendingAnimation) {
      return
    }

    pendingAnimationRef.current = null

    const movedPiece = document.querySelector(`[data-square="${pendingAnimation.to}"] .piece`)
    const toRect = movedPiece?.getBoundingClientRect()

    if (!movedPiece || !toRect) {
      return
    }

    const deltaX = pendingAnimation.fromRect.left - toRect.left
    const deltaY = pendingAnimation.fromRect.top - toRect.top

    movedPiece.animate(
      [
        { transform: `translate(${deltaX}px, ${deltaY}px) scale(1.04)`, offset: 0 },
        { transform: 'translate(0, 0) scale(1.04)', offset: 0.78 },
        { transform: 'translate(0, 0) scale(1)', offset: 1 },
      ],
      {
        duration: 260,
        easing: 'cubic-bezier(0.18, 0.86, 0.28, 1)',
      },
    )
  }, [snapshot.fen])

  useEffect(() => {
    if (!isBotTurn || pendingPromotion || status.isOver) {
      return
    }

    const searchId = botSearchIdRef.current + 1
    botSearchIdRef.current = searchId
    const fenAtSearchStart = snapshot.fen

    const timeoutId = window.setTimeout(() => {
      if (botSearchIdRef.current !== searchId || chessRef.current.fen() !== fenAtSearchStart) {
        return
      }

      const botMove = chooseBotMove(fenAtSearchStart)

      if (!botMove) {
        return
      }

      playMove(botMove.from, botMove.to, botMove.promotion)
    }, 450)

    return () => window.clearTimeout(timeoutId)
  }, [isBotTurn, pendingPromotion, snapshot.fen, status.isOver])

  return (
    <main className="app-shell">
      <section className="game-topbar" aria-labelledby="game-title">
        <div>
          <p className="eyebrow">Chess2.0</p>
          <h1 id="game-title">Play Chess</h1>
        </div>

        <div className="topbar-actions" aria-label="Game controls">
          <div className="game-status" data-over={status.isOver}>
            {modeStatus}
          </div>
          <button type="button" className="icon-button" onClick={resetGame}>
            <RotateCcw size={18} aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={undoMove}
            disabled={snapshot.history.length === 0}
          >
            <Undo2 size={18} aria-hidden="true" />
            Undo
          </button>
        </div>
      </section>

      <section className="mode-strip" aria-label="Game mode">
        <div className="segmented-control">
          <button
            type="button"
            aria-pressed={gameMode === 'local'}
            onClick={() => resetForModeChange('local')}
          >
            Local 2P
          </button>
          <button type="button" aria-pressed={gameMode === 'bot'} onClick={() => resetForModeChange('bot')}>
            Vs Bot
          </button>
        </div>

        {gameMode === 'bot' ? (
          <div className="color-picker" aria-label="Player color">
            <span>Play as</span>
            <div className="segmented-control">
              <button
                type="button"
                aria-pressed={playerColor === 'white'}
                onClick={() => resetForModeChange('bot', 'white')}
              >
                White
              </button>
              <button
                type="button"
                aria-pressed={playerColor === 'black'}
                onClick={() => resetForModeChange('bot', 'black')}
              >
                Black
              </button>
            </div>
          </div>
        ) : (
          <div className="mode-note">Local two-player alternates both sides on this board.</div>
        )}
      </section>

      <section className="game-layout" aria-label="Chess game">
        <div className="board-frame">
          <ChessBoard
            squares={squares}
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={snapshot.lastMove}
            checkedKingSquare={checkedKingSquare}
            activeColor={activeColor}
            onSquareClick={handleSquareClick}
            onMoveAttempt={handleMoveAttempt}
          />
        </div>
      </section>

      <section className="move-timeline" aria-labelledby="moves-title">
        <div className="timeline-heading">
          <h2 id="moves-title">Moves</h2>
          <span>{snapshot.history.length} plies</span>
        </div>
        <ol className="move-list" aria-label="Move history">
          {snapshot.history.length === 0 ? (
            <li className="empty-history">No moves yet</li>
          ) : (
            snapshot.history.map((move, index) => (
              <li key={`${move.san}-${index}`}>
                <span>{index + 1}</span>
                <strong>{move.san}</strong>
              </li>
            ))
          )}
        </ol>
      </section>

      {pendingPromotion ? (
        <div className="promotion-backdrop" role="presentation">
          <div className="promotion-modal" role="dialog" aria-modal="true" aria-labelledby="promotion-title">
            <h2 id="promotion-title">Promote pawn</h2>
            <div className="promotion-options">
              {promotionPieces.map((piece) => (
                <button
                  key={piece}
                  type="button"
                  className="promotion-option"
                  onClick={() => playMove(pendingPromotion.from, pendingPromotion.to, piece)}
                >
                  {piece.toUpperCase()}
                </button>
              ))}
            </div>
            <button type="button" className="promotion-cancel" onClick={() => setPendingPromotion(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </main>
  )
}

export default App
