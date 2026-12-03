import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { addDays, daysBetween, parseISODate, toISODate, today } from '../dates'
import { COLOR_THEMES, DEFAULT_SETTINGS } from '../resume/options'
import ApplicationsChart from '../components/ApplicationsChart'
import Pagination from '../components/Pagination'

const MAX_RANGE_DAYS = 366 // same limit as the server
const PRESETS = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
]
const DEFAULT_DAYS = 30
// Even sizes, so the two-column grid ends on a full row.
const PAGE_SIZES = [4, 8, 16, 32]
const DEFAULT_LIMIT = 8

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

const themeColor = (theme) =>
  (COLOR_THEMES.find((t) => t.value === theme) ?? COLOR_THEMES.find((t) => t.value === DEFAULT_SETTINGS.theme))
    .color

// The last `days` days, ending today.
function presetRange(days) {
  const end = today()
  return { from: toISODate(addDays(parseISODate(end), -(days - 1))), to: end }
}

// Error message for a date range, or '' when it's usable.
function rangeError(from, to) {
  if (!parseISODate(from) || !parseISODate(to)) return 'Enter both dates.'
  if (from > to) return 'The start date must be on or before the end date.'
  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) return `The range can be at most ${MAX_RANGE_DAYS} days.`
  return ''
}

function positiveInt(value, fallback) {
  const n = Number.parseInt(value, 10)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

// Preset buttons and a custom from/to. Keyed by the applied range, so the draft resets
// whenever the range changes from outside (a preset, back/forward).
function DateRange({ from, to, onChange }) {
  const [draft, setDraft] = useState({ from, to })
  const error = rangeError(draft.from, draft.to)
  const activePreset = PRESETS.find((p) => {
    const r = presetRange(p.days)
    return r.from === from && r.to === to
  })

  function edit(field, value) {
    const next = { ...draft, [field]: value }
    setDraft(next)
    if (!rangeError(next.from, next.to)) onChange(next)
  }

  return (
    <div className="analytics-filters">
      <div className="segmented" role="group" aria-label="Date range presets">
        {PRESETS.map((p) => (
          <button
            key={p.days}
            type="button"
            className="segmented-item"
            aria-pressed={activePreset === p}
            onClick={() => onChange(presetRange(p.days))}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="analytics-dates">
        <label>
          From
          <input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => edit('from', e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => edit('to', e.target.value)} />
        </label>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export default function Analytics() {
  const [params, setParams] = useSearchParams()

  // Range and paging live in the URL so they survive refresh and back/forward.
  const fallback = presetRange(DEFAULT_DAYS)
  const urlRangeOk = !rangeError(params.get('from'), params.get('to'))
  const from = urlRangeOk ? params.get('from') : fallback.from
  const to = urlRangeOk ? params.get('to') : fallback.to
  const page = positiveInt(params.get('page'), 1)
  const limitParam = positiveInt(params.get('limit'), DEFAULT_LIMIT)
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : DEFAULT_LIMIT
  const query = new URLSearchParams({ from, to, tz: TIME_ZONE, page, limit }).toString()

  // `query` records which request `data` belongs to; a mismatch means a fetch is in flight.
  const [result, setResult] = useState({ query: null, data: null, error: '' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    api(`/analytics/applications?${query}`)
      .then((data) => !cancelled && setResult({ query, data, error: '', fetchedAt: new Date() }))
      .catch((err) => !cancelled && setResult((r) => ({ query, data: r.data, error: err.message })))
    return () => {
      cancelled = true
    }
  }, [query, reloadKey])

  const loading = result.query !== query
  const data = result.data

  function update(next) {
    const merged = { from, to, page, limit, ...next }
    setParams(Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, String(v)])))
  }

  function reload() {
    setResult((r) => ({ ...r, query: null }))
    setReloadKey((k) => k + 1)
  }

  return (
    <section className="content content-wide">
      <header className="content-header analytics-header">
        <h1>Analytics</h1>
        <span className="muted">Job applications per user</span>
        <div className="analytics-refresh">
          {result.fetchedAt && (
            <span className="muted" aria-live="polite">
              Updated {timeFormat.format(result.fetchedAt)}
            </span>
          )}
          <button type="button" className="secondary small" onClick={reload} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <DateRange key={`${from}|${to}`} from={from} to={to} onChange={(r) => update({ ...r, page: 1 })} />

      {result.error && (
        <div className="alert alert-error" role="alert">
          {result.error}{' '}
          <button type="button" className="link-button" onClick={reload}>
            Retry
          </button>
        </div>
      )}

      {!data && loading && <p className="muted">Loading analytics…</p>}

      {data && (
        <>
          <div className={`chart-list${loading ? ' is-loading' : ''}`} aria-busy={loading}>
            {data.users.length === 0 && <p className="muted">No users yet</p>}
            {data.users.map((u) => (
              <article key={u.id} className="chart-card">
                <header className="chart-card-header">
                  <div className="chart-card-title">
                    <h2>{u.name}</h2>
                    <span className="muted">{u.email}</span>
                  </div>
                  <div className="chart-card-total">
                    <strong>{u.total}</strong>
                    <span className="muted">application{u.total === 1 ? '' : 's'}</span>
                  </div>
                </header>
                <ApplicationsChart
                  days={u.days}
                  from={data.from}
                  to={data.to}
                  color={themeColor(u.theme)}
                  label={u.name}
                />
              </article>
            ))}
          </div>

          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            limit={data.limit}
            onPageChange={(p) => update({ page: p })}
            onLimitChange={(l) => update({ page: 1, limit: l })}
            pageSizes={PAGE_SIZES}
          />
        </>
      )}
    </section>
  )
}
