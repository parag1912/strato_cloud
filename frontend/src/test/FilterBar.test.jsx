import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import FilterBar, { emptyFilters } from '../components/FilterBar.jsx'

function renderBar(overrides = {}) {
  const onChange = vi.fn()
  const filters = { ...emptyFilters, ...(overrides.filters ?? {}) }

  render(
    <FilterBar
      filters={filters}
      onChange={onChange}
      shown={overrides.shown ?? 8}
      total={overrides.total ?? 8}
    />,
  )

  return { onChange, filters }
}

describe('FilterBar', () => {
  it('reports typed search text to the parent', async () => {
    const { onChange } = renderBar()

    await userEvent.type(screen.getByLabelText('Search'), 'H')

    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters, search: 'H' })
  })

  it('reports the selected MFA option', async () => {
    const { onChange } = renderBar()

    await userEvent.selectOptions(screen.getByLabelText('MFA'), 'disabled')

    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters, mfa: 'disabled' })
  })

  it('keeps existing filters when a risk checkbox is toggled', async () => {
    const { onChange } = renderBar({ filters: { mfa: 'enabled' } })

    await userEvent.click(screen.getByLabelText('Dormant only'))

    expect(onChange).toHaveBeenCalledWith({
      ...emptyFilters,
      mfa: 'enabled',
      onlyStaleAccess: true,
    })
  })

  it('shows how many rows survived the filters', () => {
    renderBar({ shown: 3, total: 8 })

    const summary = screen.getByText(/Showing/)
    expect(summary).toHaveTextContent('Showing 3 of 8')
  })

  it('disables reset until something is filtered', async () => {
    const { onChange } = renderBar()

    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('clears every filter when reset is pressed', async () => {
    const { onChange } = renderBar({
      filters: { search: 'human', onlyStalePassword: true },
      shown: 1,
    })

    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))

    expect(onChange).toHaveBeenCalledWith(emptyFilters)
  })
})
