import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { APIError, type CollectionBeforeOperationHook, type Config } from 'payload'

import {
  FEATURE_COLLECTIONS,
  type FeatureName,
  readFeaturesForRequest,
} from './globals/Features/features'
import { findMediaUses, findUnusedMediaTool } from './mcpMedia'
import { checkRole } from './utilities/checkRole'
import { serverUrl } from './utilities/serverUrl'

type McpOptions = NonNullable<Parameters<typeof mcpPlugin>[0]>
type CollectionTools = NonNullable<NonNullable<McpOptions['collections']>['publications']>['tools']
type ToolAccess = Extract<NonNullable<CollectionTools>['find'], object>['access']

/** The Lab's content: everything Claude can add, edit and delete. */
const EDITABLE = [
  'publications',
  'team',
  'team-roles',
  'news',
  'projects',
  'awards',
  'grants',
  'research-themes',
  'venues',
  'organizations',
  'media',
]

/** The site's own words: home page, About and Join Us. */
const EDITABLE_GLOBAL = 'lab-info'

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
  (operation: 'create' | 'delete' | 'read' | 'update'): ToolAccess =>
  async ({ permissions, req, slug }) => {
    if (!permissions?.collections?.[slug]?.[operation]) return false
    const feature = featureOf(slug)
    return !feature || (await readFeaturesForRequest(req))[feature]
  }

const collectionTools = (slug: string): CollectionTools => {
  if (!EDITABLE.includes(slug)) return NO_COLLECTION_TOOLS
  return {
    ...NO_COLLECTION_TOOLS,
    create: { access: allow('create') },
    delete: {
      access: allow('delete'),
      description:
        'Permanently delete one record, by ID. It cannot be restored, so get the user’s OK first.',
    },
    find: { access: allow('read') },
    // "Undo that": find the version before, and put it back.
    findVersions: { access: allow('update') },
    getCollectionSchema: { access: allow('update') },
    restoreVersion: { access: allow('update') },
    update: {
      access: allow('update'),
      description:
        'Update one record by ID, or every record that matches a `where`. Before a `where` update, find the matches and get the user’s OK. For a Media file, prefer uploadReference after getUploadInstructions, or base64 for small files.',
    },
    ...(slug === 'media' && {
      findUnusedMedia: { ...findUnusedMediaTool, access: allow('delete') },
      getUploadInstructions: { access: allow('create') },
    }),
  }
}

/**
 * The plugin's delete tool also takes a `where`, which can match every record, and a delete
 * can't be undone. Claude deletes one record per call, and never a Media file still in use.
 * `overrideAccess` marks LabKit's own writes inside the same request.
 */
const guardMcpDeletes: CollectionBeforeOperationHook = async ({
  args,
  collection,
  operation,
  overrideAccess,
  req,
}) => {
  if (req.payloadAPI !== 'MCP' || overrideAccess) return args
  if (operation !== 'delete') return args

  const id = 'id' in args ? (args.id as number | string | undefined) : undefined
  if (id === undefined) throw new APIError('Pass an id: delete one record at a time.', 400)

  if (collection.slug === 'media') {
    const file = await req.payload.findByID({
      collection: 'media',
      id,
      depth: 0,
      disableErrors: true,
      overrideAccess: false,
      req,
    })
    const uses = file && (await findMediaUses(req, [file])).get(String(id))
    if (uses) {
      throw new APIError(`Still used by: ${uses.join(', ')}. Remove it there first.`, 409)
    }
  }
  return args
}

/**
 * The MCP server at `/api/mcp`, for admins and editors who sign in with their dashboard
 * account from Claude. It acts as that user under Payload's access control, and reaches content
 * only: not Users, Roles or Features. Runs last, so it sees (and closes) every collection and
 * global core adds.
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
  return plugin({
    ...config,
    collections: config.collections?.map((collection) =>
      EDITABLE.includes(collection.slug)
        ? {
            ...collection,
            hooks: {
              ...collection.hooks,
              beforeOperation: [guardMcpDeletes, ...(collection.hooks?.beforeOperation ?? [])],
            },
          }
        : collection,
    ),
    plugins: [...(config.plugins ?? []), plugin],
  })
}
