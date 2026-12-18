import type { CollectionBeforeOperationHook } from 'payload'

/** A list loads only the columns it shows, and PreciseDateCell can't print a date without this. */
export const selectDatePrecision: CollectionBeforeOperationHook = ({ args }) => {
  const select = (args as { select?: Record<string, unknown> }).select
  if (select?.date || select?.startDate || select?.endDate) select.datePrecision = true
  return args
}
