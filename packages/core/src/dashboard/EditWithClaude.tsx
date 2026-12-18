import { Bot } from 'lucide-react'
import type { WidgetServerProps } from 'payload'
import React from 'react'

import { CONNECT_PATH } from './paths'
import './index.scss'

/** The way to the page that connects an AI agent to this site's MCP server (mcp.ts). */
export function EditWithClaude({ req }: WidgetServerProps) {
  return (
    <section className="card labkit-widget labkit-widget--strip">
      <Bot aria-hidden size={24} />
      <div>
        <h2>Edit by asking your AI agent</h2>
        <p>“Add a news item: our team won best poster at the winter school yesterday.”</p>
      </div>
      <a
        className="labkit-widget__button"
        href={`${req.payload.config.routes.admin}${CONNECT_PATH}`}
      >
        Connect your agent
      </a>
    </section>
  )
}
