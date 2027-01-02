import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`team\` ADD \`seniority\` numeric;`)
  await db.run(sql`ALTER TABLE \`_team_v\` ADD \`version_seniority\` numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`team\` DROP COLUMN \`seniority\`;`)
  await db.run(sql`ALTER TABLE \`_team_v\` DROP COLUMN \`version_seniority\`;`)
}
