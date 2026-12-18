import React from 'react'

import { serverUrl } from '../utilities/serverUrl'
import { CopyLink } from './CopyLink'
import './index.scss'

/** How to connect Claude to this site's MCP server (mcp.ts), the quickest way to edit it. */
export function EditWithClaude() {
  const url = `${serverUrl}/api/mcp`

  return (
    <section className="card labkit-widget">
      <h2>Edit by asking Claude</h2>
      <p>
        Connect it once, then ask in your own words, on the web or your phone: “Add a news item: our
        team won best poster at the winter school yesterday.”
      </p>
      <ol>
        <li>
          Open{' '}
          <a href="https://claude.ai/customize/connectors" rel="noreferrer" target="_blank">
            Claude’s connectors
          </a>{' '}
          and add a custom connector.
        </li>
        <li>Paste this link, then sign in with the account you use here.</li>
      </ol>
      <div className="labkit-widget__copy">
        <code>{url}</code>
        <CopyLink url={url} />
      </div>
    </section>
  )
}
