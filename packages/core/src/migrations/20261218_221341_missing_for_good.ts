import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`publications\` ADD \`no_link\` integer;`)
  await db.run(sql`ALTER TABLE \`_publications_v\` ADD \`version_no_link\` integer;`)
  await db.run(sql`ALTER TABLE \`team\` ADD \`no_photo\` integer;`)
  await db.run(sql`ALTER TABLE \`_team_v\` ADD \`version_no_photo\` integer;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`publications\` DROP COLUMN \`no_link\`;`)
  await db.run(sql`ALTER TABLE \`_publications_v\` DROP COLUMN \`version_no_link\`;`)
  await db.run(sql`ALTER TABLE \`team\` DROP COLUMN \`no_photo\`;`)
  await db.run(sql`ALTER TABLE \`_team_v\` DROP COLUMN \`version_no_photo\`;`)
}
