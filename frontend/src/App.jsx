import { useCallback, useEffect, useMemo, useState } from 'react'
import StatsBar from './components/StatsBar.jsx'
import FilterBar, { emptyFilters } from './components/FilterBar.jsx'
import UserTable from './components/UserTable.jsx'

const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

export function applyFilters(users, filters) {
  const needle = filters.search.trim().toLowerCase()

  return users.filter((user) => {
    if (needle && !user.name.toLowerCase().includes(needle)) return false
    if (filters.mfa === 'enabled' && !user.mfaEnabled) return false
    if (filters.mfa === 'disabled' && user.mfaEnabled) return false
    if (filters.onlyStalePassword && !user.passwordStale) return false
    if (filters.onlyStaleAccess && !user.accessStale) return false
    return true
  })
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState(emptyFilters)

  const load = useCallback(async (signal) => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`${API_BASE}/users`, { signal })
      if (!response.ok) {
        throw new Error(`API responded with ${response.status}`)
      }
      setData(await response.json())
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const users = data?.users ?? []
  const visible = useMemo(() => applyFilters(users, filters), [users, filters])

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-10">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              User Access Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Password age, dormancy and MFA coverage, computed at request time.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            {data && (
              <span>
                As of{' '}
                <time dateTime={data.generatedAt}>
                  {new Date(data.generatedAt).toLocaleString()}
                </time>
              </span>
            )}
            <button
              type="button"
              onClick={() => load()}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <p className="font-semibold">Could not load users</p>
            <p className="mt-1">{error}</p>
            <p className="mt-1">
              Is the Go API running on <code>http://localhost:8080</code>?
            </p>
          </div>
        )}

        {loading && !data && (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading users…</p>
        )}

        {data && (
          <>
            <StatsBar
              users={users}
              stalePasswordDays={data.stalePasswordDays}
              staleAccessDays={data.staleAccessDays}
            />
            <FilterBar
              filters={filters}
              onChange={setFilters}
              shown={visible.length}
              total={users.length}
            />
            <UserTable
              users={visible}
              stalePasswordDays={data.stalePasswordDays}
              staleAccessDays={data.staleAccessDays}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rows highlighted in red have a password older than{' '}
              {data.stalePasswordDays} days or no access in{' '}
              {data.staleAccessDays}+ days.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
