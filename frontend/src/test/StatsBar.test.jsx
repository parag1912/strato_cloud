import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StatsBar from '../components/StatsBar.jsx'

function user(overrides) {
  return {
    id: 1,
    name: 'Foo Bar',
    createDate: '2020-01-01',
    passwordChangedDate: '2024-01-01',
    daysSincePasswordChange: 100,
    lastAccessDate: '2025-01-01',
    daysSinceLastAccess: 10,
    mfaEnabled: true,
    passwordStale: false,
    accessStale: false,
    ...overrides,
  }
}

function renderBar(users) {
  return render(
    <StatsBar users={users} stalePasswordDays={365} staleAccessDays={90} />,
  )
}

describe('StatsBar', () => {
  it('counts users, MFA coverage and both risk categories', () => {
    renderBar([
      user({ id: 1, mfaEnabled: true }),
      user({ id: 2, mfaEnabled: false, passwordStale: true }),
      user({ id: 3, mfaEnabled: false, accessStale: true }),
      user({ id: 4, mfaEnabled: false, passwordStale: true, accessStale: true }),
    ])

    expect(screen.getByText('Users').nextSibling).toHaveTextContent('4')
    expect(screen.getByText('MFA enabled').nextSibling).toHaveTextContent('1/4')
    expect(screen.getByText('25% coverage')).toBeInTheDocument()
    expect(screen.getByText('Stale passwords').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Dormant accounts').nextSibling).toHaveTextContent('2')
  })

  it('reports the configured thresholds so the tiles explain themselves', () => {
    renderBar([user({})])

    expect(
      screen.getByText('Unchanged for over 365 days'),
    ).toBeInTheDocument()
    expect(screen.getByText('No access in 90+ days')).toBeInTheDocument()
  })

  it('handles an empty dataset without dividing by zero', () => {
    renderBar([])

    expect(screen.getByText('MFA enabled').nextSibling).toHaveTextContent('0/0')
    expect(screen.getByText('0% coverage')).toBeInTheDocument()
  })
})
