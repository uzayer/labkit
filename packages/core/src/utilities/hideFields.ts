import type { Config, Field, Tab } from 'payload'

/**
 * Fields a Lab's site doesn't use, by collection or global slug, as dotted paths
 * (`authors.isCoFirst`). The schema is the same in every Lab, so an unused field is hidden
 * in the admin, never removed: its data, the API and imports are untouched.
 */
export type HiddenFields = Record<string, string[]>

const hide = (fields: Field[], paths: Set<string>, prefix = ''): Field[] =>
  fields.map((field) => {
    if (field.type === 'tabs') {
      return {
        ...field,
        tabs: field.tabs.map((tab): Tab => {
          const path = 'name' in tab && tab.name ? `${prefix}${tab.name}.` : prefix
          return { ...tab, fields: hide(tab.fields, paths, path) } as Tab
        }),
      }
    }
    const path = 'name' in field && field.name ? `${prefix}${field.name}` : undefined
    if (path && paths.delete(path)) {
      return { ...field, admin: { ...field.admin, hidden: true } } as Field
    }
    if ('fields' in field) {
      return { ...field, fields: hide(field.fields, paths, path ? `${path}.` : prefix) } as Field
    }
    return field
  })

export function hideFields(config: Config, hidden: HiddenFields): Config {
  const left = new Map(Object.entries(hidden).map(([slug, paths]) => [slug, new Set(paths)]))
  const apply = <T extends { fields: Field[]; slug: string }>(entity: T): T => {
    const paths = left.get(entity.slug)
    return paths ? { ...entity, fields: hide(entity.fields, paths) } : entity
  }
  const result = {
    ...config,
    collections: config.collections?.map(apply),
    globals: config.globals?.map(apply),
  }
  // A misspelt or renamed field would otherwise quietly stay on screen.
  const unknown = [...left].flatMap(([slug, paths]) => [...paths].map((path) => `${slug}.${path}`))
  if (unknown.length) throw new Error(`hiddenFields: no such field: ${unknown.join(', ')}`)
  return result
}
