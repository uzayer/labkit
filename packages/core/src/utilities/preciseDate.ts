/** A stored date, printed only as exactly as its `datePrecision` says it is known. */
export const formatPreciseDate = (date: string, precision?: string | null) =>
  new Date(date).toLocaleDateString('en', {
    day: precision === 'day' ? 'numeric' : undefined,
    month: precision === 'day' || precision === 'month' ? 'short' : undefined,
    timeZone: 'UTC',
    year: 'numeric',
  })
