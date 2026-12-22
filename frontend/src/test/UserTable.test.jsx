import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import UserTable, { formatDate } from '../components/UserTable.jsx'

const users = [
  {
    id: 1,
    name: 'Foo Bar1',
    createDate: '2020-10-01',
    passwordChangedDate: '2021-10-01',
    daysSincePasswordChange: 1325,
    lastAccessDate: '2025-01-04',
    daysSinceLastAccess: 134,
    mfaEnabled: true,
    passwordStale: true,
    accessStale: true,
  },
  {
    id: 2,
    name: 'Alice Fresh',
    createDate: '2024-01-15',
    passwordChangedDate: '2025-04-01',
    daysSincePasswordChange: 47,
    lastAccessDate: '2025-05-17',
    daysSinceLastAccess: 1,
    mfaEnabled: false,
    passwordStale: false,
    accessStale: false,
  },
  {
    id: 3,
    name: 'Bob Dormant',
    createDate: '2019-03-03',
    passwordChangedDate: '2025-05-01',
    daysSincePasswordChange: 17,
    lastAccessDate: '2024-06-01',
    daysSinceLastAccess: 351,
    mfaEnabled: true,
    passwordStale: false,
    accessStale: true,
  },
]

function renderTable(rows = users) {
  return render(
    <UserTable users={rows} stalePasswordDays={365} staleAccessDays={90} />,
  )
}

function rowNames() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('rowheader')[0].textContent)
}

describe('formatDate', () => {
  it('renders an ISO date in the table format regardless of local timezone', () => {
    expect(formatDate('2020-10-01')).toBe('Oct 1, 2020')
  })

  it('passes through anything it cannot parse', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date')
  })
})

describe('UserTable', () => {
  it('renders every user with its live-computed day counts', () => {
    renderTable()

    expect(screen.getByText('Foo Bar1')).toBeInTheDocument()
    expect(screen.getByText('1325')).toBeInTheDocument()
    expect(screen.getByText('134')).toBeInTheDocument()
    expect(screen.getByText('Oct 1, 2020')).toBeInTheDocument()
  })

  it('shows MFA status as a Yes/No badge', () => {
    renderTable()

    const row = screen.getByTestId('user-row-2')
    expect(within(row).getByText('No')).toBeInTheDocument()
  })

  it('flags rows whose password or access is stale', () => {
    renderTable()

    expect(screen.getByTestId('user-row-1')).toHaveAttribute('data-at-risk', 'true')
    expect(screen.getByTestId('user-row-3')).toHaveAttribute('data-at-risk', 'true')
    expect(screen.getByTestId('user-row-2')).toHaveAttribute('data-at-risk', 'false')
  })

  it('preserves the order the API returned until a header is clicked', () => {
    renderTable()

    expect(rowNames()).toEqual(['Foo Bar1', 'Alice Fresh', 'Bob Dormant'])
  })

  it('sorts by name ascending then descending', async () => {
    renderTable()
    const header = screen.getByRole('button', { name: /Human User/ })

    await userEvent.click(header)
    expect(rowNames()).toEqual(['Alice Fresh', 'Bob Dormant', 'Foo Bar1'])

    await userEvent.click(header)
    expect(rowNames()).toEqual(['Foo Bar1', 'Bob Dormant', 'Alice Fresh'])
  })

  it('sorts numeric columns numerically, not lexicographically', async () => {
    renderTable()

    await userEvent.click(screen.getByRole('button', { name: /Days Since Access/ }))

    expect(rowNames()).toEqual(['Alice Fresh', 'Foo Bar1', 'Bob Dormant'])
  })

  it('marks the sorted column for assistive technology', async () => {
    renderTable()

    await userEvent.click(screen.getByRole('button', { name: /Human User/ }))

    expect(
      screen.getByRole('columnheader', { name: /Human User/ }),
    ).toHaveAttribute('aria-sort', 'ascending')
  })

  it('explains an empty result instead of rendering a bare table', () => {
    renderTable([])

    expect(
      screen.getByText('No users match the current filters.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
