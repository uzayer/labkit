'use client'
import { Button, SetStepNav, toast } from '@payloadcms/ui'
import {
  Check,
  Copy as CopyIcon,
  Images,
  type LucideIcon,
  PencilLine,
  Plus,
  Search,
  X,
} from 'lucide-react'
import React, { useState } from 'react'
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

type Ask = { feature?: FeatureName; text: string }

/** Each one uses only what mcp.ts allows. `feature` hides it while that Feature is off. */
const ASKS: { Icon: LucideIcon; asks: Ask[]; title: string }[] = [
  {
    Icon: Search,
    asks: [
      { feature: 'newsItems', text: 'What’s the latest news on our site?' },
      { text: 'Which people on our team page don’t have a photo?' },
    ],
    title: 'Look something up',
  },
  {
    Icon: Plus,
    asks: [
      {
        feature: 'newsItems',
        text: 'Add a news item: our team won best poster at the winter school yesterday.',
      },
      { text: 'Add this paper to our publications: [paste the title, authors, venue and year]' },
    ],
    title: 'Add something new',
  },
  {
    Icon: PencilLine,
    asks: [
      { text: 'Check our About page for typos, and show me the fixes before you save them.' },
      { text: 'Undo that.' },
    ],
    title: 'Fix what’s there',
  },
  {
    Icon: Images,
    asks: [
      { text: 'Find the photos we don’t use anywhere, and ask me before you delete any.' },
      { text: 'Which photos have no alt text? Suggest some for each.' },
    ],
    title: 'Tidy up photos',
  },
]

/** What mcp.ts allows, in an editor's words. Change both together. */
const CAN = [
  'Find, add and edit news, publications, people, projects, awards, grants, research themes, venues and organizations.',
  'Edit the words on your home, About and Join Us pages.',
  'Add photos, and find the ones no record uses.',
  'Undo an edit, except to venues, organizations and photos.',
  'Delete records, one at a time.',
]
const CANNOT = [
  'Bring back something it deleted.',
  'Delete a photo that’s still in use.',
  'Change many records in one step. It goes through them one by one.',
  'See or change users and roles, or switch features on and off.',
  'Do anything your own account can’t.',
]

function Copy({ code, prose }: { code: string; prose?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="labkit-connect__code" data-prose={prose || undefined}>
      <pre>{code}</pre>
      <Button
        aria-label={`Copy: ${code}`}
        buttonStyle="secondary"
        margin={false}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code)
          } catch {
            toast.error('Your browser blocked copying. Select the text and copy it.')
            return
          }
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        <span className="labkit-connect__copy">
          {copied ? <Check aria-hidden size={14} /> : <CopyIcon aria-hidden size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </span>
      </Button>
    </div>
  )
}

/** How to connect an AI agent to this site's MCP server (mcp.ts). */
export function ConnectAgent({ features, url }: { features: LabFeatures; url: string }) {
  const all = clients(url)
  const [at, setAt] = useState(0)
  const client = all[at]!
  const local = /^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname)

  return (
    <div className="labkit-connect">
      <SetStepNav nav={STEP_NAV} />
      <h1>Connect your agent</h1>
      <p>
        Connect it once, then change the site by asking in your own words. It can only do what your
        account can, and a delete can’t be undone. Admins and editors can connect.
      </p>

      <section className="card labkit-widget">
        <h2>1. Add LabKit to your agent</h2>
        <div aria-label="Your agent" className="labkit-connect__tabs" role="group">
          {all.map((c, i) => (
            <button aria-pressed={i === at} key={c.label} onClick={() => setAt(i)} type="button">
              <c.Icon aria-hidden color={c.color} size={18} />
              {c.label}
            </button>
          ))}
        </div>
        {local && client.web && (
          <p>
            This copy of LabKit runs on your computer, so {client.label} can’t reach it. Do this on
            your live site, or use Claude Code here.
          </p>
        )}
        <ol className="labkit-connect__steps" key={client.label}>
          {client.steps.map((s, i) => (
            <li key={i}>
              {s.text}
              {s.code && <Copy code={s.code} />}
            </li>
          ))}
        </ol>
        {client.note && <p>{client.note}</p>}
      </section>

      <section className="card labkit-widget">
        <h2>2. Try it</h2>
        <p>Copy one of these into your agent, or ask in your own words.</p>
        {ASKS.map(({ Icon, asks, title }) => (
          <div className="labkit-connect__asks" key={title}>
            <h3>
              <Icon aria-hidden size={16} />
              {title}
            </h3>
            {asks
              .filter(({ feature }) => !feature || features[feature])
              .map(({ text }) => (
                <Copy code={text} key={text} prose />
              ))}
          </div>
        ))}
      </section>

      <section className="card labkit-widget">
        <h2>What it can and can’t do</h2>
        <div className="labkit-connect__limits">
          <div>
            <h3>It can</h3>
            <ul>
              {CAN.map((text) => (
                <li key={text}>
                  <Check aria-hidden size={16} />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>It can’t</h3>
            <ul>
              {CANNOT.map((text) => (
                <li key={text}>
                  <X aria-hidden size={16} />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p>Changes go live as soon as they’re saved. Only projects can be kept as drafts.</p>
      </section>
    </div>
  )
}
