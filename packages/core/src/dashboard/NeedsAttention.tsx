import { ChevronRight } from 'lucide-react'
import type { WidgetServerProps } from 'payload'
import React from 'react'

import { getAttentionItems } from './attention'
import './index.scss'

export async function NeedsAttention({ req }: WidgetServerProps) {
  const items = await getAttentionItems(req)

  return (
    <section className="card labkit-widget">
      <h2>Needs attention</h2>
      {items.length === 0 ? (
        <p>Nothing right now.</p>
      ) : (
        <ul className="labkit-widget__rows">
          {items.map((item) => (
            <li key={item.key}>
              <a href={item.href}>
                <span>{item.label}</span>
                <ChevronRight aria-hidden size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
