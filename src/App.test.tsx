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
})
