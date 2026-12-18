import { mcpPlugin } from '@payloadcms/plugin-mcp'
import type { Config } from 'payload'

import {
  FEATURE_COLLECTIONS,
  type FeatureName,
  readFeaturesForRequest,
} from './globals/Features/features'
import { checkRole } from './utilities/checkRole'
import { serverUrl } from './utilities/serverUrl'

type McpOptions = NonNullable<Parameters<typeof mcpPlugin>[0]>
type CollectionTools = NonNullable<NonNullable<McpOptions['collections']>['publications']>['tools']
type ToolAccess = Extract<NonNullable<CollectionTools>['find'], object>['access']

/** What a Lab member can add to and edit by talking to Claude. */
const EDITABLE = ['publications', 'team', 'news', 'projects', 'awards', 'grants', 'research-themes']

/** The site's own words: home page, About and Join Us. */
const EDITABLE_GLOBAL = 'lab-info'

/** Records an editable one refers to by ID: Claude can look them up, not change them. */
const LOOKUP = ['venues', 'organizations', 'media']

/**
 * Every tool the MCP plugin would otherwise give each collection and global. It exposes
 * whatever isn't switched off, so check this list against its built-in tools on every
 * Payload bump.
 */
const NO_COLLECTION_TOOLS = {
  count: false,
  countVersions: false,
  create: false,
  delete: false,
  duplicate: false,
  find: false,
  findDistinct: false,
  findVersionByID: false,
  findVersions: false,
  getCollectionSchema: false,
  getUploadInstructions: false,
  restoreVersion: false,
  update: false,
} as const

const NO_GLOBAL_TOOLS = {
  countGlobalVersions: false,
  find: false,
  findGlobalVersionByID: false,
  findGlobalVersions: false,
  getGlobalSchema: false,
  restoreGlobalVersion: false,
  update: false,
} as const

const featureOf = (slug: string) =>
  (Object.keys(FEATURE_COLLECTIONS) as FeatureName[]).find(
    (name) => FEATURE_COLLECTIONS[name] === slug,
  )

/** The user's own permission on the collection, and only while its Feature is switched on. */
const allow =
  (operation: 'create' | 'read' | 'update'): ToolAccess =>
  async ({ permissions, req, slug }) => {
    if (!permissions?.collections?.[slug]?.[operation]) return false
    const feature = featureOf(slug)
    return !feature || (await readFeaturesForRequest(req))[feature]
  }

const collectionTools = (slug: string): CollectionTools => {
  if (EDITABLE.includes(slug)) {
    return {
      ...NO_COLLECTION_TOOLS,
      count: { access: allow('read') },
      create: { access: allow('create') },
      find: { access: allow('read') },
      // "Undo that": find the version before, and put it back.
      findVersions: { access: allow('update') },
      getCollectionSchema: { access: allow('update') },
      restoreVersion: { access: allow('update') },
      update: { access: allow('update') },
    }
  }
  if (LOOKUP.includes(slug)) return { ...NO_COLLECTION_TOOLS, find: { access: allow('read') } }
  return NO_COLLECTION_TOOLS
}

/**
 * The MCP server at `/api/mcp`, for admins and editors who sign in with their dashboard
 * account from Claude. It acts as that user under Payload's access control and can't delete
 * anything. Runs last, so it sees (and closes) every collection and global core adds.
 */
export const applyMcp = async (config: Config): Promise<Config> => {
  const plugin = mcpPlugin({
    access: ({ req }) => checkRole(['admin', 'editor'], req.user),
    collections: Object.fromEntries(
      (config.collections ?? []).map(({ slug }) => [slug, { tools: collectionTools(slug) }]),
    ),
    globals: Object.fromEntries(
      (config.globals ?? []).map(({ slug }) => [
        slug,
        {
          tools:
            slug === EDITABLE_GLOBAL
              ? {
                  ...NO_GLOBAL_TOOLS,
                  find: true,
                  findGlobalVersions: true,
                  getGlobalSchema: true,
                  restoreGlobalVersion: true,
                  update: true,
                }
              : NO_GLOBAL_TOOLS,
        },
      ]),
    ),
    // The sign-in addresses come from here, not from each request's Host header.
    oauth: { type: 'builtin', resource: `${serverUrl}/api/mcp` },
  })
  // The plugin finds its own options again through `config.plugins`.
  return plugin({ ...config, plugins: [...(config.plugins ?? []), plugin] })
}
