import { addDataAndFileToRequest, type Endpoint } from 'payload'

import { hasPermission } from '../utilities/checkPermission'
import { addPublicationByDoi } from './add-by-doi'

/** Backs the DOI box on a new Publication (admin/AddByDoi.tsx). */
const addByDoi: Endpoint = {
  path: '/labkit/publications/from-doi',
  method: 'post',
  handler: async (req) => {
    if (!hasPermission('canManageContent')({ req })) {
      return Response.json({ error: 'You can’t add publications.' }, { status: 403 })
    }
    await addDataAndFileToRequest(req)
    const result = await addPublicationByDoi(req.payload, String(req.data?.doi ?? ''))
    if (result.status === 'invalid') {
      return Response.json(
        { error: 'That isn’t a DOI. It looks like 10.1145/3313831.3376778.' },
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

export const ingestionEndpoints: Endpoint[] = [addByDoi]
