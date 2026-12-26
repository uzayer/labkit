'use client'
import { Button, SetStepNav, toast } from '@payloadcms/ui'
import {
  Check,
  ChevronRight,
  Copy as CopyIcon,
  Images,
  type LucideIcon,
  PencilLine,
  Plus,
  Search,
  TriangleAlert,
  X,
} from 'lucide-react'
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { IconType } from 'react-icons'
import { RiClaudeFill, RiCursorAiFill, RiOpenaiFill } from 'react-icons/ri'
import { SiClaudecode } from 'react-icons/si'

import type { FeatureName, LabFeatures } from '../globals/Features/features'

type Step = { code?: string; text: React.ReactNode }
type Client = {
  Icon: IconType
  color?: string
  label: string
  note?: string
  steps: Step[]
  web?: boolean
}

const out = (href: string, text: string) => (
  <a href={href} rel="noreferrer" target="_blank">
    {text}
  </a>
)
const CLAUDE = '#d97757'
const ALLOW = 'Sign in with the account you use here, then press Allow.'

/** The server signs people in through the browser, so no step ever handles a token. */
const clients = (url: string): Client[] => [
  {
    Icon: RiClaudeFill,
    color: CLAUDE,
    label: 'Claude',
    note: 'Works on the web, desktop and phone once connected. On a Team or Enterprise plan, an owner has to add it first.',
    web: true,
    steps: [
      {
        text: (
          <>
            Open {out('https://claude.ai/customize/connectors', 'Claude’s connectors')}, press Add,
            then Add custom connector.
          </>
        ),
      },
      { code: url, text: 'Paste this link.' },
      { text: ALLOW },
    ],
  },
  {
    Icon: RiOpenaiFill,
    label: 'ChatGPT',
    note: 'Needs ChatGPT Business, Enterprise or Edu, on the web. An admin may have to add it.',
    web: true,
    steps: [
      { text: 'In ChatGPT, open Plugins, press the plus button, then Add custom MCP server.' },
      { code: url, text: 'Name it LabKit, paste this as the server URL, and choose OAuth.' },
      { text: ALLOW },
    ],
  },
  {
    Icon: SiClaudecode,
    color: CLAUDE,
    label: 'Claude Code',
    steps: [
      {
        code: `claude mcp add --transport http --scope user labkit ${url}`,
        text: 'Run this in your terminal.',
      },
      { code: 'claude mcp login labkit', text: `Then this. ${ALLOW}` },
    ],
  },
  {
    Icon: RiOpenaiFill,
    label: 'Codex',
    steps: [
      { code: `codex mcp add labkit --url ${url}`, text: 'Run this in your terminal.' },
      { code: 'codex mcp login labkit', text: `Then this. ${ALLOW}` },
    ],
  },
  {
    Icon: RiCursorAiFill,
    label: 'Cursor',
    steps: [
      {
        code: JSON.stringify({ mcpServers: { labkit: { url } } }, null, 2),
        text: (
          <>
            Add this to <code>~/.cursor/mcp.json</code>.
          </>
        ),
      },
      { text: `When Cursor asks you to connect: ${ALLOW.toLowerCase()}` },
    ],
  },
]

const STEP_NAV = [{ label: 'Connect your agent' }]

type Ask = { Icon: LucideIcon; feature?: FeatureName; text: string }

/** One per kind of job, using only what mcp.ts allows. `feature` hides it while that Feature is off. */
const ASKS: Ask[] = [
  { Icon: Search, text: 'Which people on our team page don’t have a photo?' },
  {
    Icon: Plus,
    feature: 'newsItems',
    text: 'Add a news item: our team won best poster at the winter school yesterday.',
  },
  {
    Icon: PencilLine,
    text: 'Check our About page for typos, and show me the fixes before you save them.',
  },
  {
    Icon: Images,
    text: 'Find the photos we don’t use anywhere, and ask me before you delete any.',
  },
]

/** What mcp.ts allows, in an editor's words. Change all three together. */
const SURPRISES = [
  'Bring back something it deleted.',
  'See or change users and roles, or switch features on and off.',
]
const CAN = [
  'Find, add and edit news, publications, people, projects, awards, grants, research themes, venues and organizations.',
  'Edit the words on your home, About and Join Us pages.',
  'Add photos, and find the ones no record uses.',
  'Change many records in one step, so ask it to show you the list first.',
  'Undo an edit, except to venues, organizations and photos.',
  'Delete records, one at a time.',
  'Keep a project as a draft. Everything else goes live when it’s saved.',
]
const CANNOT = ['Delete a photo that’s still in use.', 'Do anything your own account can’t.']

const AGENT_KEY = 'labkit-agent'
const neverChanges = () => () => {}
const lastAgent = () => {
  try {
    return localStorage.getItem(AGENT_KEY)
  } catch {
    return null
  }
}

function useCopy(code: string) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      toast.error('Your browser blocked copying. Select the text and copy it.')
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2000)
  }
  return { copied, copy }
}

/** Both words share one cell, so the button keeps its width as they swap. */
const CopyLabel = ({ copied }: { copied: boolean }) => (
  <span aria-hidden className="labkit-connect__copy" data-copied={copied || undefined}>
    <span>
      <CopyIcon size={14} />
      Copy
    </span>
    <span>
      <Check size={14} />
      Copied
    </span>
  </span>
)

/** The buttons are named by what they copy, so the word “Copied” has to be said separately. */
const CopyStatus = ({ copied }: { copied: boolean }) => (
  <span className="labkit-connect__status" role="status">
    {copied && 'Copied'}
  </span>
)

function Code({ code }: { code: string }) {
  const { copied, copy } = useCopy(code)
  return (
    <div className="labkit-connect__code">
      <pre>{code}</pre>
      <Button aria-label="Copy command" buttonStyle="secondary" margin={false} onClick={copy}>
        <CopyLabel copied={copied} />
      </Button>
      <CopyStatus copied={copied} />
    </div>
  )
}

function Prompt({ Icon, text }: Ask) {
  const { copied, copy } = useCopy(text)
  return (
    <li>
      <button aria-label={`Copy: ${text}`} onClick={copy} type="button">
        <Icon aria-hidden size={16} />
        <span>{text}</span>
        <CopyLabel copied={copied} />
      </button>
      <CopyStatus copied={copied} />
    </li>
  )
}

const Limits = ({ can, items }: { can?: boolean; items: string[] }) => (
  <ul>
    {items.map((text) => (
      <li key={text}>
        {can ? <Check aria-hidden size={16} /> : <X aria-hidden size={16} />}
        {text}
      </li>
    ))}
  </ul>
)

/** How to connect an AI agent to this site's MCP server (mcp.ts). */
export function ConnectAgent({ features, url }: { features: LabFeatures; url: string }) {
  const all = clients(url)
  let hostname = ''
  try {
    hostname = new URL(url).hostname
  } catch {
    hostname = ''
  }
  const local = /^(localhost|127\.0\.0\.1)$/.test(hostname)
  // Start on one that works: a web agent can't reach a copy running on this computer.
  const works = (c: Client) => !local || !c.web
  const [chosen, setChosen] = useState<string>()
  const last = useSyncExternalStore(neverChanges, lastAgent, () => null)
  const client =
    all.find((c) => c.label === chosen) ??
    all.find((c) => c.label === last && works(c)) ??
    all.find(works)!

  const choose = (label: string) => {
    setChosen(label)
    try {
      localStorage.setItem(AGENT_KEY, label)
    } catch {
      // Not remembered, then.
    }
  }

  return (
    <div className="labkit-connect">
      <SetStepNav nav={STEP_NAV} />
      <h1>Connect your agent</h1>
      <p>
        Connect it once, then change the site by asking in your own words. It can only do what your
        account can. Admins and editors can connect.
      </p>
      <p className="labkit-connect__warning">
        <TriangleAlert aria-hidden size={16} />
        Its changes go live as soon as they’re saved, and a delete can’t be undone.
      </p>

      <section className="card labkit-widget">
        <h2>1. Add LabKit to your agent</h2>
        <div aria-label="Your agent" className="labkit-connect__tabs" role="group">
          {all.map((c) => (
            <button
              aria-pressed={c === client}
              key={c.label}
              onClick={() => choose(c.label)}
              type="button"
            >
              <c.Icon aria-hidden color={c.color} size={18} />
              {c.label}
              {local && c.web && <small>Live site only</small>}
            </button>
          ))}
        </div>
        {local && client.web && (
          <p>
            This copy of LabKit runs on your computer, so {client.label} can’t reach it. Do this on
            your live site, or pick another agent here.
          </p>
        )}
        <ol className="labkit-connect__steps" key={client.label}>
          {client.steps.map((s, i) => (
            <li key={i}>
              {s.text}
              {s.code && <Code code={s.code} />}
            </li>
          ))}
        </ol>
        {client.note && <p>{client.note}</p>}
      </section>

      <section className="card labkit-widget">
        <h2>2. Try it</h2>
        <p>Press one to copy it into your agent, or ask in your own words.</p>
        <ul className="labkit-connect__asks">
          {ASKS.filter(({ feature }) => !feature || features[feature]).map((ask) => (
            <Prompt key={ask.text} {...ask} />
          ))}
        </ul>
      </section>

      <section className="card labkit-widget labkit-connect__limits">
        <h2>What it can’t do</h2>
        <Limits items={SURPRISES} />
        <details>
          <summary>
            <ChevronRight aria-hidden size={16} />
            Everything it can and can’t do
          </summary>
          <div>
            <h3>It can</h3>
            <Limits can items={CAN} />
            <h3>It also can’t</h3>
            <Limits items={CANNOT} />
          </div>
        </details>
      </section>
    </div>
  )
}
