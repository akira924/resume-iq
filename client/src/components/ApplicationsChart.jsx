import { useLayoutEffect, useRef, useState } from 'react'
import { addDays, daysBetween, parseISODate, toISODate } from '../dates'

const HEIGHT = 180
const MARGIN = { top: 12, right: 8, bottom: 26, left: 36 }
const MAX_BAR = 24
const GAP = 2
const RADIUS = 4
// Up to this many days a bar is one day; longer ranges group into weeks so bars stay readable.
const MAX_DAILY_BUCKETS = 92

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

// Sparse [{ date, count }] -> one bucket per day (or per week from `from`), zeros included.
function toBuckets(days, from, to) {
  const counts = new Map(days.map((d) => [d.date, d.count]))
  const start = parseISODate(from)
  const n = daysBetween(from, to) + 1
  const size = n > MAX_DAILY_BUCKETS ? 7 : 1
  const buckets = []
  for (let i = 0; i < n; i += size) {
    const first = addDays(start, i)
    const last = addDays(start, Math.min(i + size, n) - 1)
    let count = 0
    for (let d = first; d <= last; d = addDays(d, 1)) count += counts.get(toISODate(d)) ?? 0
    buckets.push({ first, last, count })
  }
  return { buckets, weekly: size > 1 }
}

// A clean integer step giving at most 4 intervals up to at least `max`.
function yScale(max) {
  const steps = [1, 2, 5]
  for (let mag = 1; ; mag *= 10) {
    for (const s of steps) {
      const step = s * mag
      if (Math.ceil(Math.max(max, 1) / step) <= 4) {
        const top = Math.max(step, Math.ceil(max / step) * step)
        return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) }
      }
    }
  }
}

// A column with a 4px rounded top and a square base.
function barPath(x, y, w, h) {
  const r = Math.min(RADIUS, h, w / 2)
  const base = y + h
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`
}

const bucketLabel = (b) =>
  +b.first === +b.last ? longDate.format(b.first) : `${shortDate.format(b.first)} – ${longDate.format(b.last)}`

const plural = (n) => `${n} application${n === 1 ? '' : 's'}`

// Applications per day (or week) for one user, as a column chart in `color`.
export default function ApplicationsChart({ days, from, to, color, label }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null)

  useLayoutEffect(() => {
    const el = wrapRef.current
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { buckets, weekly } = toBuckets(days, from, to)
  const max = Math.max(0, ...buckets.map((b) => b.count))
  const { top, ticks } = yScale(max)

  const plotW = Math.max(0, width - MARGIN.left - MARGIN.right)
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom
  const band = buckets.length ? plotW / buckets.length : 0
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP))
  const y = (v) => MARGIN.top + plotH - (v / top) * plotH

  // About one date label per 90px, always including the first bucket.
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(1, Math.floor(plotW / 90))))

  const peak = buckets.reduce((best, b) => (b.count > (best?.count ?? 0) ? b : best), null)
  const summary =
    `${label}: ${plural(buckets.reduce((s, b) => s + b.count, 0))} ${weekly ? 'per week' : 'per day'} ` +
    `from ${longDate.format(parseISODate(from))} to ${longDate.format(parseISODate(to))}` +
    (peak ? `, peak ${plural(peak.count)} on ${bucketLabel(peak)}` : '')

  const hovered = hover != null ? buckets[hover] : null

  return (
    <div className="chart" ref={wrapRef} style={{ '--series': color }} onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={summary}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="chart-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} />
              <text className="chart-tick" x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {t}
              </text>
            </g>
          ))}

          {hovered && (
            <rect
              className="chart-hover-band"
              x={MARGIN.left + hover * band}
              y={MARGIN.top}
              width={band}
              height={plotH}
            />
          )}

          {buckets.map((b, i) => {
            const x = MARGIN.left + i * band + (band - barW) / 2
            return (
              <g key={i}>
                {b.count > 0 && (
                  <path className="chart-bar" d={barPath(x, y(b.count), barW, y(0) - y(b.count))} />
                )}
                {i % labelEvery === 0 && (
                  <text
                    className="chart-tick"
                    x={MARGIN.left + i * band + band / 2}
                    y={HEIGHT - 8}
                    textAnchor={i === 0 ? 'start' : 'middle'}
                    dx={i === 0 ? -band / 2 : 0}
                  >
                    {shortDate.format(b.first)}
                  </text>
                )}
                {/* Hit target: the whole column, not just the bar. */}
                <rect
                  className="chart-hit"
                  x={MARGIN.left + i * band}
                  y={MARGIN.top}
                  width={band}
                  height={plotH}
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            )
          })}
        </svg>
      )}

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: Math.min(Math.max(MARGIN.left + hover * band + band / 2, 70), width - 70),
            top: Math.max(y(hovered.count) - 8, 0),
          }}
        >
          <div className="chart-tooltip-date">{bucketLabel(hovered)}</div>
          <div className="chart-tooltip-value">
            <span className="chart-swatch" aria-hidden="true" />
            {plural(hovered.count)}
          </div>
        </div>
      )}

      <details className="chart-data">
        <summary>Data</summary>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{weekly ? 'Week' : 'Date'}</th>
              <th scope="col">Applications</th>
            </tr>
          </thead>
          <tbody>
            {buckets.filter((b) => b.count > 0).length === 0 && (
              <tr>
                <td colSpan={2} className="muted">
                  No applications in this range
                </td>
              </tr>
            )}
            {buckets
              .filter((b) => b.count > 0)
              .map((b) => (
                <tr key={+b.first}>
                  <td>{bucketLabel(b)}</td>
                  <td>{b.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
