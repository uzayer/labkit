import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from './AdminPage'
import { TO_DO_PATH } from './paths'
import { ToDo } from './ToDo'
import { getToDo } from './todoData'
import './pages.scss'

export async function ToDoView(props: AdminViewServerProps) {
  const { permissions, req } = props.initPageResult
  return (
    <AdminPage {...props} path={TO_DO_PATH}>
      {req.user && <ToDo data={await getToDo(req, permissions)} />}
    </AdminPage>
  )
}
