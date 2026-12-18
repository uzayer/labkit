import type { PayloadRequest } from 'payload'

import { fetchOrcidProfile, parseOrcidId } from '../onboarding/orcidProfile'
import type { Organization } from '../types'
import { resolveCrossrefSearch } from './crossref-search'
import { fetchRorOrganization, searchRorOrganizations } from './fetch'
import { cleanText } from './normalize'
import { mapRorTypes } from './organizations'
import { matchVenueByName } from './publications'

/**
 * What the boxes on a new record look up (admin/QuickStart.tsx). They read and never write:
 * the answer goes into the open form. Reads run as the editor, so they find only what that
 * editor may see.
 */

export type OrcidLookup =
  | { status: 'exists'; id: string; name?: string | null }
  | {
      status: 'found'
      orcid: string
      firstName?: string
      lastName?: string
      /** The Organization with the same ROR ID, if there is one… */
      affiliation?: string
      /** …or else the name ORCID gives. A name alone never links to an Organization. */
      affiliationLabel?: string
    }

export async function lookupOrcid(
  req: PayloadRequest,
  text: string,
): Promise<OrcidLookup | 'invalid' | 'not-found'> {
  // The iD on its own, or inside any form of its link.
  const [id = ''] = text.match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX](?!\d)/i) ?? []
  const orcid = parseOrcidId(id)
  if (!orcid) return 'invalid'

  const existing = await req.payload.find({
    collection: 'team',
    where: { orcid: { in: [orcid, `https://orcid.org/${orcid}`] } },
    depth: 0,
    limit: 1,
    overrideAccess: false,
    req,
  })
  const person = existing.docs[0]
  if (person) return { status: 'exists', id: person.id, name: person.name }

  const profile = await fetchOrcidProfile(orcid)
  if (!profile) return 'not-found'

  const job = profile.employments.find(({ current }) => current)
  const organization = job?.ror
    ? await req.payload.find({
        collection: 'organizations',
        where: { ror_id: { equals: job.ror } },
        depth: 0,
        limit: 1,
        overrideAccess: false,
        req,
      })
    : undefined
  const affiliation = organization?.docs[0]?.id
  return {
    status: 'found',
    orcid,
    firstName: profile.givenNames,
    lastName: profile.familyName,
    affiliation,
    affiliationLabel: affiliation ? undefined : job?.organization,
  }
}

export type RorLookup =
  | { status: 'exists'; id: string; name: string }
  | {
      status: 'found'
      name: string
      shortName?: string
      type?: Organization['type']
      country?: string
      url?: string
      ror_id: string
    }

interface RorRecord {
  id?: string
  names?: Array<{ types?: string[]; value?: string }>
  types?: unknown
  locations?: Array<{ geonames_details?: { country_name?: string } }>
  links?: Array<{ type?: string; value?: string }>
}

const rorName = ({ names }: RorRecord, type: string) =>
  names?.find(({ types }) => types?.includes(type))?.value

/** The name ROR itself shows for an organization. */
const rorDisplayName = (ror: RorRecord) => rorName(ror, 'ror_display') ?? rorName(ror, 'label')

const rorCountry = ({ locations }: RorRecord) => locations?.[0]?.geonames_details?.country_name

export async function lookupRor(
  req: PayloadRequest,
  text: string,
): Promise<RorLookup | 'invalid' | 'not-found'> {
  // ROR's own pattern: a 0, six characters without the ambiguous i, l, o and u, two digits.
  const [, id] =
    text
      .trim()
      .match(/^(?:(?:https?:\/\/)?(?:www\.)?ror\.org\/)?(0[a-hj-km-np-tv-z0-9]{6}\d{2})\/?$/i) ?? []
  if (!id) return 'invalid'
  const bare = id.toLowerCase()
  const rorId = `https://ror.org/${bare}`

  const existing = await req.payload.find({
    collection: 'organizations',
    where: { ror_id: { in: [rorId, bare] } },
    depth: 0,
    limit: 1,
    overrideAccess: false,
    req,
  })
  const organization = existing.docs[0]
  if (organization) return { status: 'exists', id: organization.id, name: organization.name }

  const ror = (await fetchRorOrganization(rorId)) as RorRecord | null
  const name = ror && rorDisplayName(ror)
  if (!ror || !name) return 'not-found'
  return {
    status: 'found',
    name,
    shortName: rorName(ror, 'acronym'),
    type: mapRorTypes(ror.types),
    country: rorCountry(ror),
    url: ror.links?.find(({ type }) => type === 'website')?.value,
    ror_id: rorId,
  }
}

export interface OrganizationCandidate {
  ror: string
  name: string
  type?: Organization['type']
  country?: string
  /** An Organization with this ROR ID is already here. */
  here: boolean
}

const MOST_ORGANIZATIONS = 5

/** Organizations ROR finds for a name, best match first. A person picks; nothing is applied. */
export async function searchOrganizations(
  req: PayloadRequest,
  name: string,
): Promise<OrganizationCandidate[] | 'unreachable'> {
  const items = (await searchRorOrganizations(name.slice(0, 200))) as RorRecord[] | null
  if (!items) return 'unreachable'

  const found = items
    .flatMap((ror) => {
      const display = rorDisplayName(ror)
      return ror.id && display
        ? { ror: ror.id, name: display, type: mapRorTypes(ror.types), country: rorCountry(ror) }
        : []
    })
    .slice(0, MOST_ORGANIZATIONS)
  if (!found.length) return []

  const bare = (ror: string) => ror.replace('https://ror.org/', '')
  const existing = await req.payload.find({
    collection: 'organizations',
    where: { ror_id: { in: found.flatMap(({ ror }) => [ror, bare(ror)]) } },
    depth: 0,
    pagination: false,
    select: { ror_id: true },
    overrideAccess: false,
    req,
  })
  const here = new Set(existing.docs.map(({ ror_id }) => ror_id && bare(ror_id)))
  return found.map((organization) => ({ ...organization, here: here.has(bare(organization.ror)) }))
}

export interface PaperCandidate {
  doi: string
  title: string
  year?: number
  venue?: string
}

/** Papers Crossref finds for a title, best match first. A person picks; nothing is applied. */
export async function searchPapers(title: string): Promise<PaperCandidate[]> {
  const { candidates } = await resolveCrossrefSearch({ title: title.slice(0, 500) })
  return candidates
    .filter(({ similarity }) => similarity >= MIN_TITLE_SIMILARITY)
    .map(({ doi, title: found, venue, year }) => ({ doi, title: cleanText(found), venue, year }))
}

// Below this a result shares only a few words with what was typed.
const MIN_TITLE_SIMILARITY = 0.4

export interface UnlinkedVenueName {
  name: string
  papers: number
  /** A Venue that already goes by this name, by the same exact match an import uses. */
  venue?: { id: string; name: string }
}

/** The venue names printed on papers that point to no Venue, most used first. */
export async function unlinkedVenueNames(req: PayloadRequest): Promise<UnlinkedVenueName[]> {
  const asEditor = { depth: 0, overrideAccess: false, pagination: false, req } as const
  const [publications, venues] = await Promise.all([
    req.payload.find({
      ...asEditor,
      collection: 'publications',
      where: { and: [{ venue: { exists: false } }, { venueLabel: { exists: true } }] },
      select: { venueLabel: true },
    }),
    req.payload.find({
      ...asEditor,
      collection: 'venues',
      select: { alternateNames: true, name: true },
    }),
  ])

  const entries = venues.docs.map(({ alternateNames, id, name }) => ({
    id,
    name,
    alternateNames: alternateNames ?? undefined,
  }))

  const counts = new Map<string, number>()
  for (const { venueLabel } of publications.docs) {
    const name = venueLabel?.trim()
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts]
    .map(([name, papers]) => {
      const match = matchVenueByName(name, entries)
      const venue = entries.find(({ id }) => id === match)
      return { name, papers, venue: venue && { id: venue.id, name: venue.name } }
    })
    .sort((a, b) => b.papers - a.papers || a.name.localeCompare(b.name))
}
