import { ArrowRight } from 'lucide-react'
import type { WidgetServerProps } from 'payload'
import React from 'react'

import { getAttentionItems } from './attention'
import { TO_DO_PATH } from './paths'
import './index.scss'

/** A longer list stops being read. The rest are on the To do page. */
const SHOWN = 4

export async function NeedsAttention({ permissions, req }: WidgetServerProps) {
  const items = await getAttentionItems(req, permissions)

  return (
    <section className="card labkit-widget">
      <header>
        <h2>To do</h2>
        {items.length > SHOWN && (
          <a href={`${req.payload.config.routes.admin}${TO_DO_PATH}`}>See all {items.length}</a>
        )}
      </header>
      {items.length === 0 ? (
        <p>Nothing right now.</p>
      ) : (
        <ul className="labkit-widget__rows labkit-widget__rows--tight">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.key}>
              <a href={item.href}>
                <span>{item.label}</span>
                <ArrowRight aria-hidden size={14} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
