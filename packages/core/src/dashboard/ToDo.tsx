'use client'
import { SetStepNav } from '@payloadcms/ui'
import { ArrowRight, Check } from 'lucide-react'
import React from 'react'

import type { ToDoData } from './todoData'
import { ToDoDetails } from './ToDoDetails'
import { ToDoGrants } from './ToDoGrants'
import { ToDoNews } from './ToDoNews'

const STEP_NAV = [{ label: 'To do' }]

/** Where the Lab fixes what the dashboard's To do card lists, without opening each record. */
export function ToDo({ data }: { data: ToDoData }) {
  const { grants, news, other, papers, people } = data
  const gaps = [...papers, ...people].some((detail) => !detail.ok && !detail.excused)

  return (
    <div className="labkit-todo">
      <SetStepNav nav={STEP_NAV} />
      <h1>To do</h1>
      {!other.length && !grants.length && !news && !gaps && (
        <p className="labkit-todo__done">
          <Check aria-hidden size={16} />
          Nothing right now.
        </p>
      )}
      {other.length > 0 && (
        <section className="card labkit-widget">
          <ul className="labkit-widget__rows labkit-widget__rows--tight">
            {other.map((item) => (
              <li key={item.key}>
                <a href={item.href}>
                  <span>{item.label}</span>
                  <ArrowRight aria-hidden size={14} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {grants.length > 0 && <ToDoGrants grants={grants} />}
      {news && <ToDoNews news={news} />}
      {gaps && <ToDoDetails papers={papers} people={people} />}
    </div>
  )
}
