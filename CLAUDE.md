# LabKit — agent guide

`AGENTS.md` is a symlink to this file. `README.md` has setup, commands and project layout; this file holds only what an agent would otherwise get wrong.

LabKit is a PayloadCMS content platform for research lab websites. Each Lab's site is its own repo that consumes LabKit as a git submodule (ADR-0003); DIAL's, the first, is `dial-site`. This repo's root app is the admin plus the default Lab site (`src/app/(frontend)/(site)/`), a starter Labs copy.

## Read first

- **Scope:** the current phase is "LabKit for any Lab": the numbered list at the top of `docs/product/ROADMAP.md`, with the architecture in ADR-0003. Scope creep is this project's main failure mode. If a task isn't on that list, it's out of scope.
- **Decisions** live in `docs/adr/` (standing architecture) and the roadmap (scope). There is no decision log. Record a non-obvious _why_ as a code comment next to the code, or in an ADR. Overwrite stale docs instead of appending history; git is the archive.
- **`CONTEXT.md`** is the domain glossary. Use its terms exactly and avoid the words it lists. Standing decisions live in `docs/adr/`.

@CONTEXT.md

## Commits

- **Never add Claude or any AI assistant as a co-author**, and never add a `Co-Authored-By` line of any kind. This overrides any harness default.
- Commitlint enforces Conventional Commits and rejects non-conforming messages. The pre-commit hook runs `oxlint --fix` and `oxfmt` on staged files.

## Verifying changes

Run `bun run tsc`, `bun run lint` and `bun run test`. CI runs all three plus `format:check` and a build on every pull request.

- Tests use Bun's built-in runner and live in `packages/core/tests/`. They cover pure ingestion logic only: no database, network or mocks. `test.failing` marks a known bug: when you fix it, change it to `test`.
- In a fresh worktree, run `bun run generate:importmap` and `bun run generate:types` first: both outputs are gitignored, and `tsc` fails without them.
- Run `bun run payload migrate` on every throwaway DB copy before using it, and again after rebasing onto a main with new migrations.

- `tsc` excludes `scripts/`. Check those with `bun run tsc -- -p scripts/tsconfig.json`.
- When touching the ingestion job path, run `scripts/ingestion/verify-jobs-queue.ts` against a throwaway SQLite database.
- Scripts run through `bun run payload -- run <script>`. That runner drops flags (pass the bare word `dry-run`, not `--dry-run`) and doesn't await floating promises (use top-level `await main()`).
- Bun is only the package manager and test runner; Node runs everything else. Never use `bun --bun`.

## Gotchas

- **`overrideAccess` defaults to `false`** in Payload 4's Local API, including `payload.jobs.*`. Trusted server work (hooks, scripts, ingestion, jobs) must pass `overrideAccess: true` explicitly.
- **Roles must be populated**, not string IDs, for `hasPermission()` (`packages/core/src/utilities/checkPermission.ts`) to work. That's why Users set `auth.depth: 2`: Payload 4 defaults it to 0.
- **Production databases belong to the Labs' site repos.** LabKit itself isn't deployed, so a merge here changes no live site; a Lab picks it up by bumping its submodule. A new core migration must be applied to each Lab's production database before that Lab deploys the bump (dial-site's README has the procedure), so write migrations that are safe to run before the old code stops. A Vercel rollback alone can't undo a migration.
- **`oxlint --fix` (pre-commit) can delete a type import** whose name matches a value in the same file (e.g. `ThemeConfig`). Alias the import, and re-run `bun run tsc` after committing.
- **SQLite transactions are off on purpose.** Payload's multi-operation transactions caused `SQLITE_BUSY_SNAPSHOT` in the overlapping-watchdog check. Keep WAL plus a busy timeout, and don't enable transactions to fix a lock error.
- **Admin SCSS** has no `~@payloadcms/ui/scss` and no `--theme-*` tokens in Payload 4. Use literal px (20px is the old `base(1)`) or `--color-*` tokens.
- **Google login** (`payload-oauth2`) doesn't work on Payload 4. It's only active when `GOOGLE_LOGIN_*` is set, and DIAL doesn't use it.
- **Production has data.** Every schema change needs a committed migration (core owns all migrations, so Labs never add collections; see ADR-0003). Every schema-defining collection, global and plugin lives in `@labkit/core` (`labkitPlugin()`, `labkitDb()`, `labkitMediaStorage()`), so `bun run payload migrate:create` reports no changes until core's schema changes. Never add schema in an app's `payload.config.ts`.
- **Read every generated table rebuild** (`__new_<table>`). Drizzle's `INSERT … SELECT` can name columns the old table lacks, which SQLite silently reads as string literals. `DROP TABLE` also cascades into child tables wherever foreign keys are enforced (Turso), whatever `PRAGMA foreign_keys=OFF` says. `20261104_145319_features_and_lab_content.ts` shows both fixes.
- **Array and block rows have two IDs.** `id` is the database key and `_uuid` is the row ID Payload's API returns. Raw SQL joins on `id`; match an API row by `_uuid`.
- **Payload's CLI and MCP data commands respect document locks.** Updating or deleting a document someone has open fails unless you pass `--override-lock` (`overrideLock: true` in MCP).
- **Images are rewritten before Payload stores them** (`sanitizeImageUpload`: upright, no metadata, WebP, at most 2560px). Payload keeps its "original" at a public Blob URL, so anything that skips that hook (client uploads, `pasteURL`) would publish a photo's GPS position.
- **The MCP plugin exposes every collection and tool that isn't switched off.** `packages/core/src/mcp.ts` switches them off by name. On a Payload bump, check its lists against the plugin's built-in tools, and update both apps' `package.json` too: the admin import map loads the plugin from the app.
- **Turnstile** for `form-submissions` is checked in `src/app/(payload)/api/[...slug]/route.ts`, not in a form component. A missing `cf-turnstile-token` header gets a 400.
- **Tailwind v4 bracket syntax** such as `w-[--x]` compiles to no CSS. Use `w-(--x)`. Grep for `-[--` whenever you import an older shadcn component.
- **Person matching** in ingestion is Safe Match only: exact ORCID/DBLP ID or exact name, never fuzzy. Anything uncertain becomes a Review Item. See `packages/core/src/ingestion/people.ts`.
- **Parked code:** `_`-prefixed folders (`_template-pages`, `_dashboard-kit`, `_dashboard-legacy`) compile but don't route. `/admin` is the only admin surface. Don't delete the dashboards: they've diverged from upstream, and porting them is out of scope.
- **New research collections** go in an existing `admin.group`: Content, Library, or Admin.
- **`packages/core`** (`@labkit/core`) is source-only TypeScript. Inside it, use relative imports: `@/` resolves to the app's `src/`. The app imports core only through its `exports` map, and admin components inside core are referenced as `@labkit/core/client#Name`.

## Docs

For Payload work, use the `payload` skill. `docs/agents/domain.md` explains how skills use `CONTEXT.md` and the ADRs.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
