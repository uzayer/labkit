import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { mapCrossrefToPublicationFields } from '../../src/ingestion/crossref'

const FIXTURES = path.join(import.meta.dirname, '../../../../scripts/ingestion/fixtures')

export function readFixture<T>(source: string, name: string): T {
  return JSON.parse(readFileSync(path.join(FIXTURES, source, `${name}.json`), 'utf8')) as T
}

export function fixtureNames(source: string): string[] {
  return readdirSync(path.join(FIXTURES, source))
    .map((file) => path.basename(file, '.json'))
    .sort()
}

/** The Publication fields mapped from a recorded Crossref response. */
export function crossrefFields(name: string) {
  return mapCrossrefToPublicationFields(readFixture<{ body: unknown }>('crossref', name).body)
}
