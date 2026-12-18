'use client'
import { Button, SetStepNav, toast } from '@payloadcms/ui'
import React, { useState } from 'react'

type Step = { code?: string; text: React.ReactNode }
type Client = { label: string; note?: string; steps: Step[]; web?: boolean }

const out = (href: string, text: string) => (
  <a href={href} rel="noreferrer" target="_blank">
    {text}
  </a>
)
const ALLOW = 'Sign in with the account you use here, then press Allow.'

/** The server signs people in through the browser, so no step ever handles a token. */
const clients = (url: string): Client[] => [
  {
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
    label: 'Codex',
    steps: [
      { code: `codex mcp add labkit --url ${url}`, text: 'Run this in your terminal.' },
      { code: 'codex mcp login labkit', text: `Then this. ${ALLOW}` },
    ],
  },
  {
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

const ASKS = [
  'What’s the latest news on our site?',
  'Add a news item: our team won best poster at the winter school yesterday.',
  'Undo that.',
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
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  )
}

/** How to connect an AI agent to this site's MCP server (mcp.ts). */
export function ConnectAgent({ url }: { url: string }) {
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
        account can, and it can’t delete anything. Admins and editors can connect.
      </p>

      <section className="card labkit-widget">
        <h2>1. Add LabKit to your agent</h2>
        <div aria-label="Your agent" className="labkit-connect__tabs" role="group">
          {all.map((c, i) => (
            <button aria-pressed={i === at} key={c.label} onClick={() => setAt(i)} type="button">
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
        <div className="labkit-connect__asks">
          {ASKS.map((a) => (
            <Copy code={a} key={a} prose />
          ))}
        </div>
      </section>

      <section className="card labkit-widget">
        <h2>What it can change</h2>
        <p>
          News, publications, people, projects, awards, grants, research themes, and the words on
          your home, About and Join Us pages.
        </p>
      </section>
    </div>
  )
}
