import type { WidgetServerProps } from 'payload'
import React from 'react'

import { getSetupChecklist } from '../onboarding/status'
import './index.scss'

/** Gaps a visitor would notice. Each is derived from data, so it goes once it's fixed. */
export async function NeedsAttention({ req }: WidgetServerProps) {
  const items = await getSetupChecklist(req.payload, req.payload.config.routes.admin)

  return (
    <section className="card labkit-widget">
      <h2>Needs attention</h2>
      {items.length === 0 ? (
        <p>Nothing right now.</p>
      ) : (
        <ul className="labkit-widget__list">
          {items.map((item) => (
            <li key={item.key}>
              <a href={item.href}>{item.label}</a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
