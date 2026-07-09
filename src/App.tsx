import { useMemo, useRef, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import './App.css'
import { ChessBoard } from './components/ChessBoard'
import { createBoardSquares, getGameStatus, getLegalTargets } from './chess/game'

type GameSnapshot = {
  fen: string
  history: Move[]
  lastMove: { from: Square; to: Square } | null
}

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
  const [snapshot, setSnapshot] = useState(() => createSnapshot(chessRef.current))
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null)

  const chess = useMemo(() => new Chess(snapshot.fen), [snapshot.fen])
  const squares = useMemo(() => createBoardSquares(chess), [chess])
  const status = useMemo(() => getGameStatus(chess), [chess])
  const legalTargets = useMemo(
    () => (selectedSquare ? getLegalTargets(chess, selectedSquare) : []),
    [chess, selectedSquare],
  )

  function syncGame() {
    setSnapshot(createSnapshot(chessRef.current))
  }

  function handleSquareClick(square: Square) {
    const activeGame = chessRef.current
    const clickedPiece = activeGame.get(square)

    if (selectedSquare && legalTargets.includes(square)) {
      activeGame.move({ from: selectedSquare, to: square, promotion: 'q' })
      setSelectedSquare(null)
      syncGame()
      return
    }

    if (clickedPiece?.color === activeGame.turn()) {
      setSelectedSquare(square)
      return
    }

    setSelectedSquare(null)
  }

  function resetGame() {
    chessRef.current.reset()
    setSelectedSquare(null)
    syncGame()
  }

  function undoMove() {
    chessRef.current.undo()
    setSelectedSquare(null)
    syncGame()
  }

  return (
    <main className="app-shell">
      <section className="game-header" aria-labelledby="game-title">
        <div>
          <p className="eyebrow">Chess2.0</p>
          <h1 id="game-title">Play Chess</h1>
        </div>
        <div className="game-status" data-over={status.isOver}>
          {status.label}
        </div>
      </section>

      <section className="game-layout" aria-label="Chess game">
        <ChessBoard
          squares={squares}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          lastMove={snapshot.lastMove}
          onSquareClick={handleSquareClick}
        />

        <aside className="game-panel" aria-label="Game controls and history">
          <div className="panel-section">
            <h2>Controls</h2>
            <div className="button-row">
              <button type="button" onClick={resetGame}>
                Reset
              </button>
              <button type="button" onClick={undoMove} disabled={snapshot.history.length === 0}>
                Undo
              </button>
            </div>
          </div>

          <div className="panel-section">
            <h2>Moves</h2>
            <ol className="move-list" aria-label="Move history">
              {snapshot.history.length === 0 ? (
                <li className="empty-history">No moves yet</li>
              ) : (
                snapshot.history.map((move, index) => (
                  <li key={`${move.san}-${index}`}>
                    <span>{Math.floor(index / 2) + 1}.</span>
                    <strong>{move.san}</strong>
                  </li>
                ))
              )}
            </ol>
          </div>
        </aside>
      </section>
    </main>
  )
}

export default App
