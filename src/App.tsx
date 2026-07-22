import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { RotateCcw, Undo2 } from 'lucide-react'
import './App.css'
import { ChessBoard } from './components/ChessBoard'
import {
  type ActiveAugment,
  type Augment,
  addPawnNearKing,
  applyAugmentMove,
  augments,
  getAugmentTargets,
  isAugmentMove,
  isShieldedQueenCapture,
} from './chess/augments'
import {
  type BoardOrientation,
  createBoardSquares,
  getCheckedKingSquare,
  getGameStatus,
  getLegalTargets,
} from './chess/game'
import { type BotLevel, chooseBotMove } from './chess/bot'

type MoveRecord = {
  label: string
}

type GameSnapshot = {
  fen: string
  history: MoveRecord[]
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
type TimeControlId = 'none' | 'blitz' | 'rapid' | 'classic'

type AugmentOffer = {
  ply: number
  colors: Color[]
}

type ActiveAugments = Partial<Record<Color, ActiveAugment>>

const promotionPieces: PieceSymbol[] = ['q', 'r', 'b', 'n']

const timeControls: { id: TimeControlId; label: string; seconds: number }[] = [
  { id: 'none', label: 'No clock', seconds: 0 },
  { id: 'blitz', label: '3 min', seconds: 180 },
  { id: 'rapid', label: '5 min', seconds: 300 },
  { id: 'classic', label: '10 min', seconds: 600 },
]

const botLevels: { id: BotLevel; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
]

function createClockSeconds(timeControlId: TimeControlId) {
  const seconds = timeControls.find((control) => control.id === timeControlId)?.seconds ?? 0

  return { w: seconds, b: seconds }
}

function formatClock(seconds: number) {
  const safeSeconds = Math.max(0, seconds)
  const minutes = Math.floor(safeSeconds / 60)
  const remainder = safeSeconds % 60

  return `${minutes}:${remainder.toString().padStart(2, '0')}`
}

function createSnapshot(
  chess: Chess,
  history: MoveRecord[],
  lastMove: { from: Square; to: Square } | null,
): GameSnapshot {
  return {
    fen: chess.fen(),
    history,
    lastMove,
  }
}

function App() {
  const chessRef = useRef(new Chess())
  const pendingAnimationRef = useRef<PendingAnimation | null>(null)
  const botSearchIdRef = useRef(0)
  const positionHistoryRef = useRef<GameSnapshot[]>([])
  const [snapshot, setSnapshot] = useState(() => createSnapshot(chessRef.current, [], null))
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null)
  const [gameMode, setGameMode] = useState<GameMode>('local')
  const [playerColor, setPlayerColor] = useState<PlayerColor>('white')
  const [botLevel, setBotLevel] = useState<BotLevel>('normal')
  const [timeControlId, setTimeControlId] = useState<TimeControlId>('none')
  const [clockSeconds, setClockSeconds] = useState(() => createClockSeconds('none'))
  const [activeAugments, setActiveAugments] = useState<ActiveAugments>({})
  const [augmentOffer, setAugmentOffer] = useState<AugmentOffer | null>(null)
  const [shieldedQueenColors, setShieldedQueenColors] = useState<Color[]>([])
  const [lastAugmentOfferPly, setLastAugmentOfferPly] = useState(0)

  const chess = useMemo(() => new Chess(snapshot.fen), [snapshot.fen])
  const timeControl = timeControls.find((control) => control.id === timeControlId) ?? timeControls[0]
  const timeoutColor: Color | null =
    timeControl.seconds > 0 ? (clockSeconds.w <= 0 ? 'w' : clockSeconds.b <= 0 ? 'b' : null) : null
  const boardOrientation: BoardOrientation = gameMode === 'bot' ? playerColor : 'white'
  const playerTurn: Color = playerColor === 'white' ? 'w' : 'b'
  const isBotTurn = gameMode === 'bot' && chess.turn() !== playerTurn && !chess.isGameOver() && !timeoutColor
  const activeAugment = activeAugments[chess.turn()] ?? null
  const currentTurn = chess.turn()
  const currentOfferColor = augmentOffer?.colors.includes(currentTurn) ? currentTurn : null
  const activeColor = timeoutColor ? null : gameMode === 'local' ? chess.turn() : isBotTurn ? null : playerTurn
  const squares = useMemo(() => createBoardSquares(chess, boardOrientation), [chess, boardOrientation])
  const status = useMemo(() => getGameStatus(chess), [chess])
  const checkedKingSquare = useMemo(() => getCheckedKingSquare(chess), [chess])
  const legalTargets = useMemo(
    () =>
      selectedSquare && !isBotTurn && !timeoutColor
        ? [
            ...new Set([
              ...getLegalTargets(chess, selectedSquare).filter((target) => !isShieldedQueenCapture(chess, target, shieldedQueenColors)),
              ...getAugmentTargets(chess, selectedSquare, activeAugment, shieldedQueenColors),
            ]),
          ]
        : [],
    [activeAugment, chess, isBotTurn, selectedSquare, shieldedQueenColors, timeoutColor],
  )
  const modeStatus = timeoutColor ? `${timeoutColor === 'w' ? 'Black' : 'White'} wins on time` : isBotTurn ? 'Bot thinking' : status.label
  const canUndo = positionHistoryRef.current.length > 0

  function syncGame(history = snapshot.history, lastMove = snapshot.lastMove) {
    setSnapshot(createSnapshot(chessRef.current, history, lastMove))
  }

  function pushUndoSnapshot() {
    positionHistoryRef.current.push(snapshot)
  }

  function clearOfferColor(color: Color) {
    setAugmentOffer((offer) => {
      if (!offer) {
        return null
      }

      const remainingColors = offer.colors.filter((offerColor) => offerColor !== color)

      return remainingColors.length > 0 ? { ...offer, colors: remainingColors } : null
    })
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
      const nextShieldedQueenColors = shieldedQueenColors.filter((color) => color === piece.color)
      const move = activeGame.move({ from, to, promotion })
      const nextHistory = [...snapshot.history, { label: move.san }]

      pushUndoSnapshot()
      setSelectedSquare(null)
      setPendingPromotion(null)
      setActiveAugments(({ [piece.color]: _usedAugment, ...remainingAugments }) => remainingAugments)
      clearOfferColor(piece.color)
      setShieldedQueenColors(nextShieldedQueenColors)
      syncGame(nextHistory, { from: move.from, to: move.to })
    } catch {
      pendingAnimationRef.current = null
    }
  }

  function playAugmentMove(from: Square, to: Square) {
    const activeAugmentForMove = activeAugments[chessRef.current.turn()]

    if (!activeAugmentForMove) {
      return
    }

    captureMoveAnimation(from, to)
    const piece = chessRef.current.get(from)
    const nextShieldedQueenColors = piece ? shieldedQueenColors.filter((color) => color === piece.color) : shieldedQueenColors
    const label = applyAugmentMove(chessRef.current, from, to, activeAugmentForMove, shieldedQueenColors)

    if (!label) {
      pendingAnimationRef.current = null
      return
    }

    const nextHistory = [...snapshot.history, { label }]

    pushUndoSnapshot()
    setSelectedSquare(null)
    setPendingPromotion(null)
    setActiveAugments(({ [activeAugmentForMove.color]: _usedAugment, ...remainingAugments }) => remainingAugments)
    clearOfferColor(activeAugmentForMove.color)
    setShieldedQueenColors(nextShieldedQueenColors)
    syncGame(nextHistory, { from, to })
  }

  function isPromotionMove(from: Square, to: Square) {
    const piece = chessRef.current.get(from)
    const promotionRank = piece?.color === 'w' ? '8' : '1'

    return piece?.type === 'p' && to[1] === promotionRank
  }

  function handleMoveAttempt(from: Square, to: Square) {
    if (isBotTurn || timeoutColor) {
      return
    }

    const legalMoves = chessRef.current
      .moves({ square: from, verbose: true })
      .filter((move) => !isShieldedQueenCapture(chessRef.current, move.to, shieldedQueenColors))

    if (legalMoves.some((move) => move.to === to)) {
      playMove(from, to)
      return
    }

    if (isAugmentMove(chessRef.current, from, to, activeAugment, shieldedQueenColors)) {
      playAugmentMove(from, to)
      return
    }

    if (!legalMoves.some((move) => move.to === to)) {
      setSelectedSquare(null)
      return
    }
  }

  function handleSquareClick(square: Square) {
    if (isBotTurn || timeoutColor) {
      return
    }

    const activeGame = chessRef.current
    const clickedPiece = activeGame.get(square)

    if (selectedSquare && legalTargets.includes(square)) {
      handleMoveAttempt(selectedSquare, square)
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
    positionHistoryRef.current = []
    chessRef.current.reset()
    setSelectedSquare(null)
    setPendingPromotion(null)
    setActiveAugments({})
    setAugmentOffer(null)
    setShieldedQueenColors([])
    setLastAugmentOfferPly(0)
    setClockSeconds(createClockSeconds(timeControlId))
    pendingAnimationRef.current = null
    setSnapshot(createSnapshot(chessRef.current, [], null))
  }

  function resetForModeChange(nextMode: GameMode, nextColor = playerColor) {
    botSearchIdRef.current += 1
    positionHistoryRef.current = []
    chessRef.current.reset()
    pendingAnimationRef.current = null
    setSelectedSquare(null)
    setPendingPromotion(null)
    setActiveAugments({})
    setAugmentOffer(null)
    setShieldedQueenColors([])
    setLastAugmentOfferPly(0)
    setClockSeconds(createClockSeconds(timeControlId))
    setGameMode(nextMode)
    setPlayerColor(nextColor)
    setSnapshot(createSnapshot(chessRef.current, [], null))
  }

  function changeTimeControl(nextTimeControlId: TimeControlId) {
    botSearchIdRef.current += 1
    positionHistoryRef.current = []
    chessRef.current.reset()
    pendingAnimationRef.current = null
    setSelectedSquare(null)
    setPendingPromotion(null)
    setActiveAugments({})
    setAugmentOffer(null)
    setShieldedQueenColors([])
    setLastAugmentOfferPly(0)
    setTimeControlId(nextTimeControlId)
    setClockSeconds(createClockSeconds(nextTimeControlId))
    setSnapshot(createSnapshot(chessRef.current, [], null))
  }

  function changeBotLevel(nextBotLevel: BotLevel) {
    botSearchIdRef.current += 1
    setBotLevel(nextBotLevel)
  }

  function undoMove() {
    botSearchIdRef.current += 1
    const previousSnapshot = positionHistoryRef.current.pop()

    if (!previousSnapshot) {
      return
    }

    chessRef.current.load(previousSnapshot.fen)
    setSelectedSquare(null)
    setPendingPromotion(null)
    setActiveAugments({})
    setAugmentOffer(null)
    setShieldedQueenColors([])
    pendingAnimationRef.current = null
    setSnapshot(previousSnapshot)
  }

  function chooseAugment(augment: Augment) {
    botSearchIdRef.current += 1
    const offerColor = currentOfferColor

    if (!offerColor) {
      return
    }

    if (augment.id === 'summon-pawn') {
      pushUndoSnapshot()
      const target = addPawnNearKing(chessRef.current, offerColor)

      if (target) {
        setActiveAugments(({ [offerColor]: _usedAugment, ...remainingAugments }) => remainingAugments)
        syncGame(snapshot.history, snapshot.lastMove)
      } else {
        positionHistoryRef.current.pop()
      }
    } else if (augment.id === 'queen-shield') {
      setShieldedQueenColors((colors) => (colors.includes(offerColor) ? colors : [...colors, offerColor]))
      setActiveAugments(({ [offerColor]: _usedAugment, ...remainingAugments }) => remainingAugments)
    } else {
      setActiveAugments((augmentsByColor) => ({
        ...augmentsByColor,
        [offerColor]: { id: augment.id, color: offerColor },
      }))
    }

    clearOfferColor(offerColor)
  }

  function skipAugmentOffer() {
    if (currentOfferColor) {
      clearOfferColor(currentOfferColor)
    }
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
    if (!isBotTurn || pendingPromotion || status.isOver || timeoutColor) {
      return
    }

    const searchId = botSearchIdRef.current + 1
    botSearchIdRef.current = searchId
    const fenAtSearchStart = snapshot.fen

    const timeoutId = window.setTimeout(() => {
      if (botSearchIdRef.current !== searchId || chessRef.current.fen() !== fenAtSearchStart) {
        return
      }

      const botMove = chooseBotMove(fenAtSearchStart, shieldedQueenColors, botLevel)

      if (!botMove) {
        return
      }

      playMove(botMove.from, botMove.to, botMove.promotion)
    }, 450)

    return () => window.clearTimeout(timeoutId)
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [botLevel, isBotTurn, pendingPromotion, shieldedQueenColors, snapshot.fen, status.isOver, timeoutColor])

  useEffect(() => {
    if (timeControl.seconds === 0 || status.isOver || timeoutColor || pendingPromotion) {
      return
    }

    const intervalId = window.setInterval(() => {
      const tickingColor = chessRef.current.turn()

      setClockSeconds((seconds) => ({
        ...seconds,
        [tickingColor]: Math.max(0, seconds[tickingColor] - 1),
      }))
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [pendingPromotion, snapshot.fen, status.isOver, timeControl.seconds, timeoutColor])

  useEffect(() => {
    const plyCount = snapshot.history.length

    if (
      plyCount === 0 ||
      plyCount % 6 !== 0 ||
      lastAugmentOfferPly === plyCount ||
      pendingPromotion ||
      augmentOffer ||
      status.isOver ||
      isBotTurn
    ) {
      return
    }

    botSearchIdRef.current += 1
    setLastAugmentOfferPly(plyCount)
    setAugmentOffer({ ply: plyCount, colors: gameMode === 'local' ? ['w', 'b'] : [playerTurn] })
  }, [augmentOffer, gameMode, isBotTurn, lastAugmentOfferPly, pendingPromotion, playerTurn, snapshot.history.length, status.isOver])

  return (
    <main className="app-shell">
      <section className="game-topbar" aria-labelledby="game-title">
        <div>
          <p className="eyebrow">Chess2.0</p>
          <h1 id="game-title">Play Chess</h1>
        </div>

        <div className="topbar-actions" aria-label="Game controls">
          <div className="clock-pair" aria-label="Game clocks">
            <div className="clock-card" data-active={currentTurn === 'w' && !timeoutColor && timeControl.seconds > 0}>
              <span>White</span>
              <strong>{timeControl.seconds > 0 ? formatClock(clockSeconds.w) : '--:--'}</strong>
            </div>
            <div className="clock-card" data-active={currentTurn === 'b' && !timeoutColor && timeControl.seconds > 0}>
              <span>Black</span>
              <strong>{timeControl.seconds > 0 ? formatClock(clockSeconds.b) : '--:--'}</strong>
            </div>
          </div>
          <div className="game-status" data-over={status.isOver || Boolean(timeoutColor)}>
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
            disabled={!canUndo}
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

      <section className="settings-strip" aria-label="Match settings">
        <div className="setting-group" aria-label="Time control">
          <span>Clock</span>
          <div className="segmented-control compact-control">
            {timeControls.map((control) => (
              <button
                key={control.id}
                type="button"
                aria-pressed={timeControlId === control.id}
                onClick={() => changeTimeControl(control.id)}
              >
                {control.label}
              </button>
            ))}
          </div>
        </div>

        {gameMode === 'bot' ? (
          <div className="setting-group" aria-label="Bot level">
            <span>Bot</span>
            <div className="segmented-control compact-control">
              {botLevels.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  aria-pressed={botLevel === level.id}
                  onClick={() => changeBotLevel(level.id)}
                >
                  {level.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {activeAugment ? (
        <section className="augment-status" aria-label="Active augment">
          <strong>{augments.find((augment) => augment.id === activeAugment.id)?.title}</strong>
          <span>Active for {activeAugment.color === 'w' ? 'White' : 'Black'} this turn</span>
        </section>
      ) : null}

      {shieldedQueenColors.map((color) => (
        <section key={color} className="augment-status shield-status" aria-label="Shielded queen">
          <strong>Crowned Guard</strong>
          <span>{color === 'w' ? 'White' : 'Black'} queen cannot be captured this turn</span>
        </section>
      ))}

      <section className="game-layout" aria-label="Chess game">
        <div className="play-area">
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

          <aside className="augment-side-panel" aria-label="Augment offer">
            {augmentOffer && currentOfferColor ? (
              <>
                <div className="augment-panel-heading">
                  <p className="eyebrow">Augment offer</p>
                  <h2>{currentOfferColor === 'w' ? 'White' : 'Black'}: choose or ignore</h2>
                  <span>
                    Available after {augmentOffer.ply} plies
                    {augmentOffer.colors.length > 1
                      ? `, ${augmentOffer.colors.length - 1} player${augmentOffer.colors.length > 2 ? 's' : ''} waiting`
                      : ''}
                  </span>
                </div>
                <div className="augment-card-grid">
                  {augments.map((augment, index) => (
                    <button
                      key={augment.id}
                      type="button"
                      className="augment-card"
                      style={{ animationDelay: `${index * 70}ms` }}
                      onClick={() => chooseAugment(augment)}
                    >
                      <span>0{index + 1}</span>
                      <strong>{augment.title}</strong>
                      <p>{augment.description}</p>
                    </button>
                  ))}
                </div>
                <button type="button" className="augment-skip" onClick={skipAugmentOffer}>
                  Skip
                </button>
              </>
            ) : augmentOffer ? (
              <div className="augment-empty">
                <p className="eyebrow">Augments</p>
                <h2>{augmentOffer.colors.map((color) => (color === 'w' ? 'White' : 'Black')).join(', ')} offer waiting</h2>
              </div>
            ) : (
              <div className="augment-empty">
                <p className="eyebrow">Augments</p>
                <h2>Next offer at {Math.max(6, Math.ceil((snapshot.history.length + 1) / 6) * 6)} plies</h2>
              </div>
            )}
          </aside>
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
                <li key={`${move.label}-${index}`}>
                <span>{index + 1}</span>
                <strong>{move.label}</strong>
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
