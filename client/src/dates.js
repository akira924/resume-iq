// Calendar-date helpers working in the browser's local time zone.
// Dates are passed around as 'YYYY-MM-DD' strings and local-midnight Date objects.

const pad = (n) => String(n).padStart(2, '0')

export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// 'YYYY-MM-DD' -> local midnight Date, or null when it isn't a real date.
export function parseISODate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return toISODate(d) === value ? d : null
}

export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

// Whole days from one 'YYYY-MM-DD' to another (DST-safe: counted in UTC).
export function daysBetween(from, to) {
  const utc = (s) => Date.UTC(...s.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0)))
  return Math.round((utc(to) - utc(from)) / 86400000)
}

export const today = () => toISODate(new Date())
