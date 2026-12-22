import type { FieldAccess } from 'payload'
import type { Team } from '../../types'

/**
 * An alum's address is for people who are signed in: they have left, and the
 * API would otherwise hand it to anyone. Without a role to go by (a query on the
 * field, or a `select` that leaves the role out) the answer is no.
 */
export const readEmail: FieldAccess<Team> = ({ doc, req }) =>
  Boolean(req.user) || Boolean(doc?.role && doc.role !== 'alumni')
