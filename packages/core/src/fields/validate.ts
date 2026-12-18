import { isValidExternalHttpUrl } from '../utilities/validation'

/**
 * Field checks. They belong on the field, not in a collection hook: Payload shows a
 * field's message beside it, and replaces an error thrown in a hook with "Something went
 * wrong". Setting `validate` drops Payload's own required check, hence `required`.
 */
const REQUIRED = 'This field is required.'
const MIN_YEAR = 1900
const MAX_FUTURE_OFFSET = 5

export const webAddress =
  ({ required = false } = {}) =>
  (value: unknown): string | true => {
    if (!value) return required ? REQUIRED : true
    return (
      (typeof value === 'string' && isValidExternalHttpUrl(value)) ||
      'Enter a full web address, starting with https://'
    )
  }

export const year =
  ({ required = false } = {}) =>
  (value: unknown): string | true => {
    if (value === null || value === undefined || value === '') return required ? REQUIRED : true
    const max = new Date().getFullYear() + MAX_FUTURE_OFFSET
    return (
      (Number.isInteger(value) && Number(value) >= MIN_YEAR && Number(value) <= max) ||
      `Enter a year between ${MIN_YEAR} and ${max}.`
    )
  }
