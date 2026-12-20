import type { TextFieldSingleValidation } from 'payload'

import { readTeamRoles } from './roles'

/** `role` holds a Lab role's key. Someone who has left keeps `alumni`, so that isn't a former role. */
export const validateRole =
  ({ former = false } = {}): TextFieldSingleValidation =>
  async (value, { req }) => {
    if (!value) return former || 'Choose a role.'
    const keys = (await readTeamRoles(req)).flatMap(({ key }) =>
      key && !(former && key === 'alumni') ? key : [],
    )
    return keys.includes(value) || `No role has the key "${value}". Use one of: ${keys.join(', ')}.`
  }
