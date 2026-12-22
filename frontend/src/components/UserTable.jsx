import { useMemo, useState } from 'react'

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(iso) {
  const parsed = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(parsed.getTime()) ? iso : dateFormatter.format(parsed)
}

const columns = [
  { key: 'name', label: 'Human User', align: 'text-left' },
  { key: 'createDate', label: 'Create Date', align: 'text-left' },
  { key: 'passwordChangedDate', label: 'Password Changed', align: 'text-left' },
  { key: 'daysSincePasswordChange', label: 'Days Since Change', align: 'text-right' },
  { key: 'lastAccessDate', label: 'Last Access', align: 'text-left' },
  { key: 'daysSinceLastAccess', label: 'Days Since Access', align: 'text-right' },
  { key: 'mfaEnabled', label: 'MFA', align: 'text-center' },
]

function compare(a, b, key) {
  const left = a[key]
  const right = b[key]
  if (typeof left === 'number' && typeof right === 'number') return left - right
  if (typeof left === 'boolean' && typeof right === 'boolean') {
    return Number(left) - Number(right)
  }
  return String(left).localeCompare(String(right))
}

function DayCount({ days, stale, title }) {
  return (
    <span
      title={stale ? title : undefined}
      className={
        stale
          ? 'inline-block rounded-md bg-rose-100 px-2 py-0.5 font-semibold tabular-nums text-rose-700 dark:bg-rose-950 dark:text-rose-300'
          : 'tabular-nums text-slate-700 dark:text-slate-300'
      }
    >
      {days}
    </span>
  )
}

function MfaBadge({ enabled }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        enabled
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {enabled ? 'Yes' : 'No'}
    </span>
  )
}

export default function UserTable({ users, stalePasswordDays, staleAccessDays }) {
  const [sort, setSort] = useState(null)

  const rows = useMemo(() => {
    if (!sort) return users
    const sorted = [...users].sort((a, b) => compare(a, b, sort.key))
    return sort.direction === 'desc' ? sorted.reverse() : sorted
  }, [users, sort])

  const toggleSort = (key) => {
    setSort((current) =>
      current && current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  const ariaSort = (key) => {
    if (!sort || sort.key !== key) return 'none'
    return sort.direction === 'asc' ? 'ascending' : 'descending'
  }

  if (users.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
        No users match the current filters.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full min-w-[56rem] table-auto text-sm">
        <caption className="sr-only">
          Users with password age, last access age and MFA status
        </caption>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={ariaSort(column.key)}
                className={`px-4 py-3 ${column.align}`}
              >
                <button
                  type="button"
                  onClick={() => toggleSort(column.key)}
                  className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  {column.label}
                  <span aria-hidden="true" className="text-[10px]">
                    {sort?.key === column.key
                      ? sort.direction === 'asc'
                        ? '▲'
                        : '▼'
                      : '↕'}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((user) => {
            const atRisk = user.passwordStale || user.accessStale
            return (
              <tr
                key={user.id}
                data-testid={`user-row-${user.id}`}
                data-at-risk={atRisk ? 'true' : 'false'}
                className={`border-b border-slate-100 last:border-0 dark:border-slate-800 ${
                  atRisk
                    ? 'bg-rose-50/60 dark:bg-rose-950/20'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <th
                  scope="row"
                  className="px-4 py-3 text-left font-medium text-slate-900 dark:text-slate-100"
                >
                  {user.name}
                </th>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {formatDate(user.createDate)}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {formatDate(user.passwordChangedDate)}
                </td>
                <td className="px-4 py-3 text-right">
                  <DayCount
                    days={user.daysSincePasswordChange}
                    stale={user.passwordStale}
                    title={`Password unchanged for more than ${stalePasswordDays} days`}
                  />
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {formatDate(user.lastAccessDate)}
                </td>
                <td className="px-4 py-3 text-right">
                  <DayCount
                    days={user.daysSinceLastAccess}
                    stale={user.accessStale}
                    title={`No access in ${staleAccessDays} or more days`}
                  />
                </td>
                <td className="px-4 py-3 text-center">
                  <MfaBadge enabled={user.mfaEnabled} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
