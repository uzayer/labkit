/**
 * Every save is kept, so an editor (or Claude, see mcp.ts) can put a record back. Saving
 * still publishes at once: only Projects have drafts.
 *
 * Give the collection `access.readVersions` too. Payload otherwise lets anyone who can read a
 * record read its old versions, including what was taken off the site.
 */
export const HISTORY_LIMIT = 25
export const keepHistory = { drafts: false, maxPerDoc: HISTORY_LIMIT } as const
