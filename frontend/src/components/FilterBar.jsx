export const emptyFilters = {
  search: '',
  mfa: 'all',
  onlyStalePassword: false,
  onlyStaleAccess: false,
}

export function isFiltered(filters) {
  return (
    filters.search.trim() !== '' ||
    filters.mfa !== 'all' ||
    filters.onlyStalePassword ||
    filters.onlyStaleAccess
  )
}

const checkboxClass =
  'h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800'

export default function FilterBar({ filters, onChange, shown, total }) {
  const update = (patch) => onChange({ ...filters, ...patch })

  return (
    <section
      aria-label="Filters"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-search"
              className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Search
            </label>
            <input
              id="filter-search"
              type="search"
              placeholder="Filter by name…"
              value={filters.search}
              onChange={(e) => update({ search: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 sm:w-64"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-mfa"
              className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              MFA
            </label>
            <select
              id="filter-mfa"
              value={filters.mfa}
              onChange={(e) => update({ mfa: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All users</option>
              <option value="enabled">MFA enabled</option>
              <option value="disabled">MFA disabled</option>
            </select>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={filters.onlyStalePassword}
                onChange={(e) => update({ onlyStalePassword: e.target.checked })}
              />
              Stale password only
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={filters.onlyStaleAccess}
                onChange={(e) => update({ onlyStaleAccess: e.target.checked })}
              />
              Dormant only
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold tabular-nums">{shown}</span> of{' '}
            <span className="tabular-nums">{total}</span>
          </p>
          <button
            type="button"
            onClick={() => onChange(emptyFilters)}
            disabled={!isFiltered(filters)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Reset
          </button>
        </div>
      </div>
    </section>
  )
}
