'use client'
import { SelectInput, TextField, useField } from '@payloadcms/ui'
import type { OptionObject, SelectFieldClientProps, TextFieldClientProps } from 'payload'
import React, { useEffect, useState } from 'react'

import { useApi } from '../QuickStart'
import { ChoiceField } from './ChoiceField'

type Role = { group: string; key: string; name: string }

const GROUPS = ['lead', 'faculty-staff', 'graduate', 'undergraduate', 'collaborators', 'alumni']

/** The Lab's roles as options, in the order a site lists them. */
function useRoles(): OptionObject[] | 'failed' | null {
  const { find } = useApi()
  const [roles, setRoles] = useState<OptionObject[] | 'failed' | null>(null)

  useEffect(() => {
    let current = true
    void find<Role>('team-roles', { pagination: 'false', sort: 'order' }, 'failed').then(
      ({ data }) => {
        if (!current) return
        setRoles(
          data
            ? [...data.docs]
                .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))
                .map(({ key, name }) => ({ label: name, value: key }))
            : 'failed',
        )
      },
    )
    return () => {
      current = false
    }
    // `find` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [])
  return roles
}

/** A person's role, laid out as buttons like a select with fixed options. */
export function RoleField(props: TextFieldClientProps) {
  const roles = useRoles()
  if (roles === 'failed') return <TextField {...props} />
  const field = { ...props.field, options: roles ?? [], type: 'select' }
  return <ChoiceField {...(props as unknown as SelectFieldClientProps)} field={field as never} />
}

/** What an alum was in the lab: every role but `alumni`, as a dropdown. */
export function FormerRoleField(props: TextFieldClientProps) {
  const { field, path: pathFromProps, readOnly } = props
  const roles = useRoles()
  const { disabled, path, setValue, showError, value } = useField<string | null>({
    potentiallyStalePath: pathFromProps,
  })
  if (roles === 'failed') return <TextField {...props} />
  return (
    <SelectInput
      label={field.label}
      name={field.name}
      onChange={(option) => setValue(option && !Array.isArray(option) ? option.value : null)}
      options={(roles ?? []).filter((role) => role.value !== 'alumni')}
      path={path}
      readOnly={readOnly || disabled}
      showError={showError}
      style={{ '--field-width': field.admin?.width } as React.CSSProperties}
      value={value ?? undefined}
    />
  )
}
