import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

describe('App chess flows', () => {
  it('plays a local click-to-move turn and supports undo', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('gridcell', { name: 'e2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'e4 empty' }))

    expect(within(screen.getByRole('list', { name: 'Move history' })).getByText('e4')).toBeInTheDocument()
    expect(screen.getByText('Black to move')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(within(screen.getByRole('list', { name: 'Move history' })).queryByText('e4')).not.toBeInTheDocument()
    expect(screen.getByText('White to move')).toBeInTheDocument()
  })

  it('resets when switching modes', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('gridcell', { name: 'e2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'e4 empty' }))
    await user.click(screen.getByRole('button', { name: 'Vs Bot' }))

    expect(within(screen.getByRole('list', { name: 'Move history' })).queryByText('e4')).not.toBeInTheDocument()
    expect(screen.getByText('White to move')).toBeInTheDocument()
  })

  it('lets the bot answer after the player moves', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Vs Bot' }))
    await user.click(screen.getByRole('gridcell', { name: 'e2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'e4 empty' }))

    expect(screen.getByText('Bot thinking')).toBeInTheDocument()

    await waitFor(
      () => {
        expect(screen.getByText('White to move')).toBeInTheDocument()
        expect(screen.getByText('2')).toBeInTheDocument()
      },
      { timeout: 1200 },
    )
  })

  it('shows black perspective and starts with a bot move when playing black', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Vs Bot' }))
    await user.click(screen.getByRole('button', { name: 'Black' }))

    expect(screen.getByRole('gridcell', { name: 'h1 occupied' })).toBeInTheDocument()
    expect(screen.getByText('Bot thinking')).toBeInTheDocument()

    await waitFor(
      () => {
        expect(screen.getByText('Black to move')).toBeInTheDocument()
        expect(screen.getByText('1')).toBeInTheDocument()
      },
      { timeout: 1200 },
    )
  })

  async function reachAugmentOffer(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('gridcell', { name: 'e2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'e4 empty' }))
    await user.click(screen.getByRole('gridcell', { name: 'd7 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'd5 empty' }))
    await user.click(screen.getByRole('gridcell', { name: 'e4 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'd5 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'd8 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'd5 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'b1 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'c3 empty' }))
    await user.click(screen.getByRole('gridcell', { name: 'd5 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'd8 empty' }))
  }

  it('offers augments every six plies and applies a temporary pawn diagonal move', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('White: choose or ignore')

    await user.click(screen.getByRole('button', { name: /Diagonal March/ }))

    expect(screen.getByText('Active for White this turn')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black offer waiting')

    await user.click(screen.getByRole('gridcell', { name: 'b2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'a3 empty' }))

    expect(within(screen.getByRole('list', { name: 'Move history' })).getByText('P+ b2-a3')).toBeInTheDocument()
    expect(screen.queryByText('Active for White this turn')).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black: choose or ignore')
  })

  it('can choose the pawn summon augment without advancing the turn', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)

    await user.click(screen.getByRole('button', { name: /Royal Squire/ }))

    expect(screen.getByRole('gridcell', { name: 'e2 occupied' })).toBeInTheDocument()
    expect(screen.getByText('White to move')).toBeInTheDocument()
  })

  it('can skip an augment offer and keep playing', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)
    await user.click(screen.getByRole('button', { name: 'Skip' }))

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black offer waiting')

    await user.click(screen.getByRole('gridcell', { name: 'g1 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'f3 empty' }))

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black: choose or ignore')
    await user.click(screen.getByRole('button', { name: 'Skip' }))
    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Next offer at 12 plies')
    expect(screen.getByText('Black to move')).toBeInTheDocument()
  })

  it('treats moving without choosing an augment as skipping that player offer', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)
    await user.click(screen.getByRole('gridcell', { name: 'g1 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'f3 empty' }))

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black: choose or ignore')

    await user.click(screen.getByRole('gridcell', { name: 'g8 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'f6 empty' }))

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Next offer at 12 plies')
    expect(screen.queryByText(/Active for/)).not.toBeInTheDocument()
  })

  it('lets both local players choose augments from the same offer window', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)
    await user.click(screen.getByRole('button', { name: /Diagonal March/ }))

    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Black offer waiting')

    await user.click(screen.getByRole('gridcell', { name: 'b2 occupied' }))
    await user.click(screen.getByRole('gridcell', { name: 'a3 empty' }))
    await user.click(screen.getByRole('button', { name: /Crooked Bishop/ }))

    expect(screen.getByText('Active for Black this turn')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Augment offer' })).toHaveTextContent('Next offer at 12 plies')
  })

  it('can shield the queen from capture for the opponent turn', async () => {
    const user = userEvent.setup()
    render(<App />)

    await reachAugmentOffer(user)
    await user.click(screen.getByRole('button', { name: /Crowned Guard/ }))

    expect(screen.getByText('White queen cannot be captured this turn')).toBeInTheDocument()
  })

  it('shows selectable clocks and ticks the active player clock', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: '3 min' }))

    expect(screen.getAllByText('3:00')).toHaveLength(2)

    await waitFor(() => expect(screen.getByText('2:59')).toBeInTheDocument(), { timeout: 1600 })
  })

  it('lets the player choose a bot level', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Vs Bot' }))
    await user.click(screen.getByRole('button', { name: 'Hard' }))

    expect(screen.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true')
  })
})
