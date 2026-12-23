import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { and, eq, lt } from '@payloadcms/db-sqlite/drizzle'
import path from 'path'
import { fileURLToPath } from 'url'

/** Core owns every migration. A Lab's app never creates its own. */
export const migrationDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

/**
 * The SQLite/Turso adapter with the settings core's migrations assume: UUID text IDs and
 * core's migrationDir. `TURSO_DATABASE_URL` picks the database (`file:` locally,
 * `libsql://` in production); `PAYLOAD_DB_PUSH=false` keeps a local file migration-only.
 */
export const labkitDb = ({
  url = process.env.TURSO_DATABASE_URL || 'file:./labkit.db',
  authToken = process.env.TURSO_AUTH_TOKEN,
}: { url?: string; authToken?: string } = {}) => {
  // Scoped to Vercel, where a file: database is ephemeral. A local `next build`
  // also runs with NODE_ENV=production and should keep using the local file.
  if (process.env.VERCEL && (!url.startsWith('libsql://') || !authToken)) {
    throw new Error('Production requires TURSO_DATABASE_URL=libsql://... and TURSO_AUTH_TOKEN')
  }

  const sqlite = sqliteAdapter({
    client: { url, authToken },
    idType: 'uuid',
    allowIDOnCreate: true,
    migrationDir,
    // PAYLOAD_DB_PUSH=false keeps a local database migration-only, so it can be
    // uploaded to Turso without a dev-push marker.
    push: process.env.NODE_ENV !== 'production' && process.env.PAYLOAD_DB_PUSH !== 'false',
    busyTimeout: url.startsWith('file:') ? 10_000 : 0,
    wal: url.startsWith('file:'),
  })
  return {
    ...sqlite,
    init: (args: Parameters<typeof sqlite.init>[0]) => addSessionsOneByOne(sqlite.init(args)),
  }
}

type Adapter = ReturnType<ReturnType<typeof sqliteAdapter>['init']>
interface Session {
  id: string
  createdAt: Date | string
}

/**
 * Payload signs someone in by reading all their sessions, adding one, and writing the whole
 * list back. Two sign-ins at once each wrote a list without the other's, so one person was
 * signed out again, and a sign-out during a sign-in was undone. This adds the one new row.
 *
 * A session just made still has a Date; one read from the database has a string. If a Payload
 * bump changes that, sign-in falls back to Payload's own write.
 */
function addSessionsOneByOne(db: Adapter): Adapter {
  const updateOne = db.updateOne
  db.updateOne = async function (args) {
    const { collection, data, id } = args
    const sessions: Session[] =
      collection === 'users' && id && Array.isArray(data.sessions) ? data.sessions : []
    const added = sessions.filter(({ createdAt }) => createdAt instanceof Date)
    if (!added.length) return updateOne.call(db, args)

    const rows = db.tables.users_sessions as any
    await db.drizzle
      .delete(rows)
      .where(and(eq(rows._parentID, id), lt(rows.expiresAt, new Date().toISOString())))
    const { sessions: _sessions, ...rest } = data
    return updateOne.call(db, {
      ...args,
      data: { ...rest, sessions: { $push: added }, updatedAt: null },
    })
  }
  return db
}
