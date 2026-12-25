import { addDataAndFileToRequest, type Endpoint, type PayloadRequest } from 'payload'

import { hasPermission } from '../utilities/checkPermission'
import { addPublicationByDoi } from './add-by-doi'
import {
  lookupOrcid,
  lookupRor,
  searchOrganizations,
  searchPapers,
  unlinkedVenueNames,
} from './lookups'

/** A lookup for a box on a new record, open to whoever may create that record. */
const lookup = (path: string, handler: (req: PayloadRequest) => Promise<Response>): Endpoint => ({
  path,
  method: 'post',
  handler: async (req) => {
    if (!hasPermission('canManageContent')({ req })) {
      return Response.json({ error: 'You can’t add records here.' }, { status: 403 })
    }
    await addDataAndFileToRequest(req)
    return handler(req)
  },
})

const refuse = (error: string, status: 400 | 404 | 502) => Response.json({ error }, { status })

const boundInput = (value: unknown, max = 500) => String(value ?? '').slice(0, max)

/** Backs the ORCID box on a new person (admin/AddByOrcid.tsx). */
const fromOrcid = lookup('/labkit/team/from-orcid', async (req) => {
  const result = await lookupOrcid(req, boundInput(req.data?.orcid))
  if (result === 'invalid') {
    return refuse(
      'That isn’t an ORCID iD. Check the digits. It looks like 0000-0002-1825-0097.',
      400,
    )
  }
  if (result === 'not-found') {
    return refuse(
      'ORCID didn’t return a record for that iD. Try again, or fill in the form below.',
      404,
    )
  }
  return Response.json(result)
})

/** Backs the DOI box on a new Publication (admin/AddByDoi.tsx). */
const addByDoi: Endpoint = {
  path: '/labkit/publications/from-doi',
  method: 'post',
  handler: async (req) => {
    if (!hasPermission('canManageContent')({ req })) {
      return Response.json({ error: 'You can’t add publications.' }, { status: 403 })
    }
    await addDataAndFileToRequest(req)
    const result = await addPublicationByDoi(req.payload, boundInput(req.data?.doi))
    if (result.status === 'invalid') {
      return Response.json(
        { error: 'That isn’t a DOI. It looks like 10.1145/3313831.3376778. Or type the title.' },
        { status: 400 },
      )
    }
    if (result.status === 'not-found') {
      return Response.json(
        { error: 'No paper was found for that DOI. Fill in the form below instead.' },
        { status: 404 },
      )
    }
    return Response.json(result)
  },
}

/** Backs the box on a new Organization once ROR's record is known (admin/AddByRor.tsx). */
const fromRor = lookup('/labkit/organizations/from-ror', async (req) => {
  const result = await lookupRor(req, boundInput(req.data?.ror))
  if (result === 'invalid') {
    return refuse('That isn’t a ROR link. It looks like https://ror.org/05wdbfp45.', 400)
  }
  if (result === 'not-found') {
    return refuse(
      'ROR didn’t return a record for that link. Try again, or fill in the form below.',
      404,
    )
  }
  return Response.json(result)
})

/** Backs the box on a new Organization when a name is typed (admin/AddByRor.tsx). */
const searchByName = lookup('/labkit/organizations/search', async (req) => {
  const name = boundInput(req.data?.name, 200).trim()
  if (!name) return refuse('Type the organization’s name.', 400)
  const organizations = await searchOrganizations(req, name)
  if (organizations === 'unreachable') {
    return refuse('ROR could not be reached. Try again, or fill in the form below.', 502)
  }
  return Response.json({ organizations })
})

/** Backs the DOI box when there is no DOI to paste (admin/AddByDoi.tsx). */
const searchByTitle = lookup('/labkit/publications/search', async (req) => {
  const title = boundInput(req.data?.title, 300).trim()
  if (!title) return refuse('Type the paper’s title.', 400)
  return Response.json({ papers: await searchPapers(title) })
})

/** Backs the box on a new Venue (admin/StartVenue.tsx). */
const venueNames = lookup('/labkit/venues/unlinked-names', async (req) =>
  Response.json({ names: await unlinkedVenueNames(req) }),
)

export const ingestionEndpoints: Endpoint[] = [
  addByDoi,
  searchByTitle,
  fromOrcid,
  fromRor,
  searchByName,
  venueNames,
]
