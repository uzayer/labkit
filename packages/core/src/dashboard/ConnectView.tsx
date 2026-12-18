import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { serverUrl } from '../utilities/serverUrl'
import { AdminPage } from './AdminPage'
import { ConnectAgent } from './ConnectAgent'
import { CONNECT_PATH } from './paths'
import './pages.scss'

export function ConnectView(props: AdminViewServerProps) {
  return (
    <AdminPage {...props} path={CONNECT_PATH}>
      <ConnectAgent url={`${serverUrl}/api/mcp`} />
    </AdminPage>
  )
}
