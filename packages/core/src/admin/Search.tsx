'use client'
import { getTranslation } from '@payloadcms/translations'
import {
  Link,
  SearchIcon,
  useAuth,
  useConfig,
  useDebounce,
  useEntityVisibility,
  useModal,
  useTranslation,
} from '@payloadcms/ui'
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { CONNECT_PATH, IMPORT_PATH, TO_DO_PATH } from '../dashboard/paths'
import type { FoundRecord } from '../search'
import { useApi } from './QuickStart'
import './index.scss'

// Payload's own test, so this answers exactly the keys its palette would. On a Mac, Ctrl+K is
// a text field's "delete to the end of the line" and stays that.
const isMac = () => navigator.userAgent.includes('Mac OS X')
const never = () => () => {}

type Option = { href: string; id: string; label: string; detail?: string; newTab?: boolean }
type Group = { label: string; options: Option[] }

/** The header's search button, and the palette that it and ⌘K open. */
export function Search() {
  const { modalState } = useModal()
  const [open, setOpen] = useState(false)
  const mac = useSyncExternalStore(never, isMac, () => true)
  const modalOpen = Object.values(modalState).some((modal) => modal?.isOpen)

  // Choosing something with unsaved changes makes Payload ask first, in a modal this would cover.
  if (open && modalOpen) setOpen(false)

  // Payload always mounts a palette of its own on ⌘K, which lists no records and can't be
  // extended or switched off. Its `useHotkey` listens on document, so catching the key on
  // window first, and stopping it there, leaves this as the only one. If a Payload bump opens
  // both, or theirs alone, look at how `useHotkey` listens.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || event.altKey || event.shiftKey) return
      if (!(isMac() ? event.metaKey : event.ctrlKey)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      // Over a drawer or a question it does nothing, as Payload's does: leaving from there
      // would lose what is typed in it.
      if (!event.repeat && !modalOpen) setOpen((isOpen) => !isOpen)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [modalOpen])

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
        aria-label="Search"
        className="labkit-search-button"
        onClick={() => setOpen(true)}
        type="button"
      >
        <SearchIcon />
        <span>Search</span>
        <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      {open && <Palette onClose={() => setOpen(false)} />}
    </>
  )
}

/** What the user can do here: the same collections and globals as the sidebar, and no others. */
function useActions(): Group[] {
  const { config } = useConfig()
  const { permissions } = useAuth()
  const { isEntityVisible } = useEntityVisibility()
  const { i18n } = useTranslation()
  const { admin } = config.routes

  const collections = config.collections.filter(
    ({ slug, admin: { group } }) =>
      group !== false &&
      permissions?.collections?.[slug]?.read &&
      isEntityVisible({ collectionSlug: slug }),
  )
  const globals = config.globals.filter(
    ({ slug, admin: { group } }) =>
      group !== false &&
      permissions?.globals?.[slug]?.read &&
      isEntityVisible({ globalSlug: slug }),
  )

  return [
    {
      label: 'Add',
      options: [
        ...collections
          // Anyone may create a form submission, but only the website's forms should.
          .filter(
            ({ slug }) => permissions?.collections?.[slug]?.create && slug !== 'form-submissions',
          )
          .map(({ slug, labels }) => ({
            href: `${admin}/collections/${slug}/create`,
            id: `add-${slug}`,
            label: `Add ${getTranslation(labels.singular, i18n)}`,
          })),
        // Only admins may import, as only they may open an Import Run.
        ...(permissions?.collections?.['import-runs']?.read
          ? [
              {
                href: `${admin}${IMPORT_PATH}`,
                id: 'add-orcid-papers',
                label: 'Import publications from ORCID',
              },
            ]
          : []),
      ],
    },
    {
      label: 'Go to',
      options: [
        { href: admin, id: 'go-home', label: 'Dashboard' },
        { href: `${admin}${TO_DO_PATH}`, id: 'go-to-do', label: 'To do' },
        { href: `${admin}${CONNECT_PATH}`, id: 'go-connect', label: 'Connect your agent' },
        ...collections.map(({ slug, labels }) => ({
          href: `${admin}/collections/${slug}`,
          id: `go-${slug}`,
          label: getTranslation(labels.plural, i18n),
        })),
        ...globals.map(({ slug, label }) => ({
          href: `${admin}/globals/${slug}`,
          id: `go-global-${slug}`,
          label: getTranslation(label, i18n),
        })),
        { href: `${admin}${config.admin.routes.account}`, id: 'go-account', label: 'Account' },
        { href: '/', id: 'go-website', label: 'Website', detail: 'opens a new tab', newTab: true },
      ],
    },
  ]
}

/** Each typed word starts a word of the label or of the id, so "team" finds People too. */
const matches = ({ id, label }: Option, text: string) => {
  const words = `${label} ${id}`.toLowerCase().split(/[\s-]+/)
  return text
    .toLowerCase()
    .split(/\s+/)
    .every((typed) => words.some((word) => word.startsWith(typed)))
}

// A single letter is in nearly every title.
const MIN_LETTERS = 2

/**
 * Looks like Payload's palette by using its classes, which load with the palette this replaces.
 * A native dialog keeps the focus inside, and gives it back when it closes.
 */
function Palette({ onClose }: { onClose: () => void }) {
  const { config, getEntityConfig } = useConfig()
  const { i18n } = useTranslation()
  const { post } = useApi()
  const actions = useActions()
  const dialog = useRef<HTMLDialogElement>(null)
  const listId = useId()
  const [typed, setTyped] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [found, setFound] = useState<{
    error?: string
    records: FoundRecord[]
    text: string
  } | null>(null)

  const text = typed.trim()
  const search = useDebounce(text, 200)
  const searches = text.length >= MIN_LETTERS
  // Results for an earlier search are never shown: a quick Enter would open the wrong record.
  const current = searches && found?.text === text ? found : null

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => {
    if (search.length < MIN_LETTERS) return
    let latest = true
    void post<{ records: FoundRecord[] }>(
      '/labkit/search',
      { text: search },
      'Records could not be searched. Check your connection, then type again.',
    ).then(({ data, error }) => {
      if (latest) setFound({ error, records: data?.records ?? [], text: search })
    })
    return () => {
      latest = false
    }
    // `post` is a new function on every render, and does the same thing.
    // oxlint-disable-next-line react-hooks-js/exhaustive-deps
  }, [search])

  // Actions come first: they are there at once, so records arriving below never move them.
  const groups: Group[] = [
    ...actions.map(({ label, options }) => ({
      label,
      options: options.filter((option) => !text || matches(option, text)),
    })),
    {
      label: 'Records',
      options: (current?.records ?? []).map(({ id, collection, detail, title }) => {
        const { singular } = getEntityConfig({ collectionSlug: collection }).labels
        return {
          detail: [getTranslation(singular, i18n), detail].filter(Boolean).join(' · '),
          href: `${config.routes.admin}/collections/${collection}/${id}`,
          id: `${collection}-${id}`,
          label: title,
        }
      }),
    },
  ].filter(({ options }) => options.length)

  const options = groups.flatMap((group) => group.options)
  const active = options.find(({ id }) => id === activeId) ?? options[0]
  const optionId = (id: string) => `${listId}-${id}`

  const move = (step: number) => {
    const next = options[options.indexOf(active) + step]
    if (!next) return
    setActiveId(next.id)
    document.getElementById(optionId(next.id))?.scrollIntoView({ block: 'nearest' })
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      move(event.key === 'ArrowDown' ? 1 : -1)
    }
    if (event.key === 'Enter' && active) {
      event.preventDefault()
      // A real click, because Payload's "Leave without saving?" only watches clicks on links.
      document.getElementById(optionId(active.id))?.click()
    }
  }

  const count = `${options.length} ${options.length === 1 ? 'result' : 'results'}`
  const status = current?.error
    ? current.error
    : searches && !current
      ? 'Searching…'
      : options.length
        ? count
        : text.length < MIN_LETTERS
          ? 'Keep typing to search records.'
          : `Nothing matches “${text}”.`

  return (
    // The keyboard closes it with Escape, which the dialog handles itself.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      aria-label="Search"
      className="labkit-search"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      // React's development double mount closes and reopens it; that close doesn't count.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose()
      }}
      ref={dialog}
    >
      <div className="cmd-palette__inner">
        <input
          aria-activedescendant={active && optionId(active.id)}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={options.length > 0}
          aria-label="Search records and actions"
          autoComplete="off"
          className="cmd-palette__input"
          onChange={(event) => {
            setTyped(event.target.value)
            setActiveId(null)
          }}
          onKeyDown={onKeyDown}
          placeholder="Search records and actions"
          role="combobox"
          spellCheck={false}
          type="text"
          value={typed}
        />
        {/* Catches the links' clicks, so that choosing one by mouse or by Enter closes this. */}
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus */}
        <div
          aria-label="Results"
          className="cmd-palette__results"
          id={listId}
          key={text}
          onClick={(event) => {
            if ((event.target as Element).closest('a')) onClose()
          }}
          role="listbox"
          tabIndex={-1}
        >
          {groups.map((group) => (
            <div aria-label={group.label} key={group.label} role="group">
              <div aria-hidden className="cmd-palette__group-label">
                {group.label}
              </div>
              {group.options.map((option) => (
                <Link
                  aria-selected={option === active}
                  className={`cmd-palette__option${option === active ? ' cmd-palette__option--active' : ''}`}
                  href={option.href}
                  id={optionId(option.id)}
                  key={option.id}
                  onMouseMove={() => setActiveId(option.id)}
                  prefetch={false}
                  role="option"
                  tabIndex={-1}
                  {...(option.newTab && { rel: 'noreferrer', target: '_blank' })}
                >
                  <span className="cmd-palette__option-label">{option.label}</span>
                  {option.detail && <small>{option.detail}</small>}
                </Link>
              ))}
            </div>
          ))}
        </div>
        {/* Always present, so a screen reader announces what changes inside it. */}
        <div className="cmd-palette__footer">
          <span role="status">{status}</span>
          {active && (
            <span aria-hidden className="cmd-palette__hint">
              Open <kbd className="cmd-palette__key">↵</kbd>
            </span>
          )}
        </div>
      </div>
    </dialog>
  )
}
