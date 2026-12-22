function Tile({ label, value, hint, tone = 'neutral' }) {
  const tones = {
    neutral: 'border-slate-200 dark:border-slate-800',
    good: 'border-emerald-300 dark:border-emerald-900',
    warn: 'border-amber-300 dark:border-amber-900',
    bad: 'border-rose-300 dark:border-rose-900',
  }
  const valueTones = {
    neutral: 'text-slate-900 dark:text-slate-100',
    good: 'text-emerald-600 dark:text-emerald-400',
    warn: 'text-amber-600 dark:text-amber-400',
    bad: 'text-rose-600 dark:text-rose-400',
  }

  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-sm dark:bg-slate-900 ${tones[tone]}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${valueTones[tone]}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
    </div>
  )
}

export default function StatsBar({ users, stalePasswordDays, staleAccessDays }) {
  const total = users.length
  const withMfa = users.filter((u) => u.mfaEnabled).length
  const stalePasswords = users.filter((u) => u.passwordStale).length
  const dormant = users.filter((u) => u.accessStale).length
  const mfaCoverage = total === 0 ? 0 : Math.round((withMfa / total) * 100)

  return (
    <section
      aria-label="Summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Tile label="Users" value={total} hint="Human accounts in scope" />
      <Tile
        label="MFA enabled"
        value={`${withMfa}/${total}`}
        hint={`${mfaCoverage}% coverage`}
        tone={withMfa === total ? 'good' : 'warn'}
      />
      <Tile
        label="Stale passwords"
        value={stalePasswords}
        hint={`Unchanged for over ${stalePasswordDays} days`}
        tone={stalePasswords > 0 ? 'bad' : 'good'}
      />
      <Tile
        label="Dormant accounts"
        value={dormant}
        hint={`No access in ${staleAccessDays}+ days`}
        tone={dormant > 0 ? 'bad' : 'good'}
      />
    </section>
  )
}
