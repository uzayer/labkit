import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { readFeaturesForRequest } from '../globals/Features/features'
import { serverUrl } from '../utilities/serverUrl'
import { AdminPage } from './AdminPage'
import { ConnectAgent } from './ConnectAgent'
import { CONNECT_PATH } from './paths'
import './pages.scss'

export async function ConnectView(props: AdminViewServerProps) {
  const features = await readFeaturesForRequest(props.initPageResult.req)
  return (
    <AdminPage {...props} path={CONNECT_PATH}>
      <ConnectAgent features={features} url={`${serverUrl}/api/mcp`} />
    </AdminPage>
  )
}
