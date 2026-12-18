import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

/** Each table that now has versions, and the tables that hold its lists. */
const BACKFILL = {
  awards: ['recipients'],
  grants: ['investigators', 'rels'],
  lab_info: ['socials', 'rels'],
  news: [],
  publications: ['authors', 'links', 'rels', 'texts'],
  research_themes: [],
  team: ['socials', 'texts'],
} satisfies Record<string, string[]>

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`_publications_v_version_authors\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`team_member_id\` text(36),
  	\`custom_author_name\` text,
  	\`custom_author_affiliation_id\` text(36),
  	\`custom_author_affiliation_label\` text,
  	\`custom_author_orcid\` text,
  	\`custom_author_dblp_pid\` text,
  	\`author_position\` numeric,
  	\`is_co_first\` integer DEFAULT false,
  	\`is_corresponding\` integer DEFAULT false,
  	\`_uuid\` text,
  	FOREIGN KEY (\`team_member_id\`) REFERENCES \`team\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`custom_author_affiliation_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_publications_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_authors_order_idx\` ON \`_publications_v_version_authors\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_authors_parent_id_idx\` ON \`_publications_v_version_authors\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_authors_team_member_idx\` ON \`_publications_v_version_authors\` (\`team_member_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_authors_custom_author_custom_aut_idx\` ON \`_publications_v_version_authors\` (\`custom_author_affiliation_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_publications_v_version_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`type\` text NOT NULL,
  	\`url\` text NOT NULL,
  	\`label\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_publications_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_links_order_idx\` ON \`_publications_v_version_links\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_links_parent_id_idx\` ON \`_publications_v_version_links\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_publications_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_year\` numeric NOT NULL,
  	\`version_type\` text,
  	\`version_status\` text DEFAULT 'published' NOT NULL,
  	\`version_venue_id\` text(36),
  	\`version_venue_label\` text,
  	\`version_abstract\` text,
  	\`version_doi\` text,
  	\`version_external_url\` text,
  	\`version_pdf_type\` text DEFAULT 'upload',
  	\`version_pdf_upload_id\` text(36),
  	\`version_pdf_link\` text,
  	\`version_is_open_access\` integer DEFAULT false,
  	\`version_license\` text,
  	\`version_volume\` text,
  	\`version_issue\` text,
  	\`version_page_start\` text,
  	\`version_page_end\` text,
  	\`version_publication_date\` text,
  	\`version_acceptance_date\` text,
  	\`version_publisher\` text,
  	\`version_series\` text,
  	\`version_location\` text,
  	\`version_editor\` text,
  	\`version_version_of_id\` text(36),
  	\`version_citation_text\` text,
  	\`version_bibtex\` text,
  	\`version_display_in_website\` integer DEFAULT true,
  	\`version_featured\` integer DEFAULT false,
  	\`version_provenance_source\` text DEFAULT 'manual',
  	\`version_provenance_imported_at\` text,
  	\`version_provenance_source_note\` text,
  	\`version_openalex_id\` text,
  	\`version_citation_count\` numeric,
  	\`version_citation_count_updated_at\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`publications\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_venue_id\`) REFERENCES \`venues\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_pdf_upload_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_version_of_id\`) REFERENCES \`publications\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_publications_v_parent_idx\` ON \`_publications_v\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_year_idx\` ON \`_publications_v\` (\`version_year\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_type_idx\` ON \`_publications_v\` (\`version_type\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_venue_idx\` ON \`_publications_v\` (\`version_venue_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_doi_idx\` ON \`_publications_v\` (\`version_doi\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_pdf_version_pdf_upload_idx\` ON \`_publications_v\` (\`version_pdf_upload_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_publication_date_idx\` ON \`_publications_v\` (\`version_publication_date\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_version_of_idx\` ON \`_publications_v\` (\`version_version_of_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_display_in_website_idx\` ON \`_publications_v\` (\`version_display_in_website\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_featured_idx\` ON \`_publications_v\` (\`version_featured\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_openalex_id_idx\` ON \`_publications_v\` (\`version_openalex_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_updated_at_idx\` ON \`_publications_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_version_version_created_at_idx\` ON \`_publications_v\` (\`version_created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_created_at_idx\` ON \`_publications_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_updated_at_idx\` ON \`_publications_v\` (\`updated_at\`);`,
  )
  await db.run(sql`CREATE TABLE \`_publications_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_publications_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_publications_v_texts_order_parent\` ON \`_publications_v_texts\` (\`order\`,\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_publications_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`research_themes_id\` text(36),
  	\`awards_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_publications_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`research_themes_id\`) REFERENCES \`research_themes\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`awards_id\`) REFERENCES \`awards\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_publications_v_rels_order_idx\` ON \`_publications_v_rels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_rels_parent_idx\` ON \`_publications_v_rels\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_rels_path_idx\` ON \`_publications_v_rels\` (\`path\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_rels_research_themes_id_idx\` ON \`_publications_v_rels\` (\`research_themes_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_publications_v_rels_awards_id_idx\` ON \`_publications_v_rels\` (\`awards_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_team_v_version_socials\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`platform\` text NOT NULL,
  	\`url\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_team_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_team_v_version_socials_order_idx\` ON \`_team_v_version_socials\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_socials_parent_id_idx\` ON \`_team_v_version_socials\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_team_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_first_name\` text NOT NULL,
  	\`version_middle_name\` text,
  	\`version_last_name\` text NOT NULL,
  	\`version_name\` text,
  	\`version_title\` text NOT NULL,
  	\`version_photo_id\` text(36),
  	\`version_affiliation_id\` text(36),
  	\`version_affiliation_label\` text,
  	\`version_bio\` text,
  	\`version_email\` text,
  	\`version_orcid\` text,
  	\`version_openalex_id\` text,
  	\`version_dblp_pid\` text,
  	\`version_source\` text DEFAULT 'manual',
  	\`version_role\` text NOT NULL,
  	\`version_display_in_website\` integer DEFAULT true,
  	\`version_slug\` text,
  	\`version_slug_lock\` integer DEFAULT true,
  	\`version_emerging\` integer DEFAULT false,
  	\`version_on_leave\` text,
  	\`version_alumni_role\` text,
  	\`version_start_year\` numeric,
  	\`version_alumni_year\` numeric,
  	\`version_current_position\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`team\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_affiliation_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_team_v_parent_idx\` ON \`_team_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_photo_idx\` ON \`_team_v\` (\`version_photo_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_affiliation_idx\` ON \`_team_v\` (\`version_affiliation_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_orcid_idx\` ON \`_team_v\` (\`version_orcid\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_openalex_id_idx\` ON \`_team_v\` (\`version_openalex_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_dblp_pid_idx\` ON \`_team_v\` (\`version_dblp_pid\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_source_idx\` ON \`_team_v\` (\`version_source\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_role_idx\` ON \`_team_v\` (\`version_role\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_display_in_website_idx\` ON \`_team_v\` (\`version_display_in_website\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_slug_idx\` ON \`_team_v\` (\`version_slug\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_updated_at_idx\` ON \`_team_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_team_v_version_version_created_at_idx\` ON \`_team_v\` (\`version_created_at\`);`,
  )
  await db.run(sql`CREATE INDEX \`_team_v_created_at_idx\` ON \`_team_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_team_v_updated_at_idx\` ON \`_team_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_team_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_team_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_team_v_texts_order_parent\` ON \`_team_v_texts\` (\`order\`,\`parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_news_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_slug\` text,
  	\`version_slug_lock\` integer DEFAULT true,
  	\`version_date\` text NOT NULL,
  	\`version_date_precision\` text DEFAULT 'day' NOT NULL,
  	\`version_type\` text NOT NULL,
  	\`version_description\` text NOT NULL,
  	\`version_photo_id\` text(36),
  	\`version_url\` text,
  	\`version_provenance_source\` text DEFAULT 'manual',
  	\`version_provenance_imported_at\` text,
  	\`version_provenance_source_note\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`news\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_news_v_parent_idx\` ON \`_news_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_slug_idx\` ON \`_news_v\` (\`version_slug\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_date_idx\` ON \`_news_v\` (\`version_date\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_type_idx\` ON \`_news_v\` (\`version_type\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_photo_idx\` ON \`_news_v\` (\`version_photo_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_updated_at_idx\` ON \`_news_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_news_v_version_version_created_at_idx\` ON \`_news_v\` (\`version_created_at\`);`,
  )
  await db.run(sql`CREATE INDEX \`_news_v_created_at_idx\` ON \`_news_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_news_v_updated_at_idx\` ON \`_news_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_awards_v_version_recipients\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`team_member_id\` text(36),
  	\`custom_recipient_name\` text,
  	\`custom_recipient_affiliation_id\` text(36),
  	\`custom_recipient_affiliation_label\` text,
  	\`custom_recipient_orcid\` text,
  	\`custom_recipient_dblp_pid\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`team_member_id\`) REFERENCES \`team\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`custom_recipient_affiliation_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_awards_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_recipients_order_idx\` ON \`_awards_v_version_recipients\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_recipients_parent_id_idx\` ON \`_awards_v_version_recipients\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_recipients_team_member_idx\` ON \`_awards_v_version_recipients\` (\`team_member_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_recipients_custom_recipient_custom_rec_idx\` ON \`_awards_v_version_recipients\` (\`custom_recipient_affiliation_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_awards_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_year\` numeric NOT NULL,
  	\`version_end_year\` numeric,
  	\`version_category\` text,
  	\`version_scope\` text DEFAULT 'lab',
  	\`version_organization_id\` text(36),
  	\`version_organization_label\` text,
  	\`version_url\` text,
  	\`version_featured\` integer DEFAULT false,
  	\`version_provenance_source\` text DEFAULT 'manual',
  	\`version_provenance_imported_at\` text,
  	\`version_provenance_source_note\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`awards\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_organization_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_awards_v_parent_idx\` ON \`_awards_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_version_year_idx\` ON \`_awards_v\` (\`version_year\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_version_organization_idx\` ON \`_awards_v\` (\`version_organization_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_version_updated_at_idx\` ON \`_awards_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_awards_v_version_version_created_at_idx\` ON \`_awards_v\` (\`version_created_at\`);`,
  )
  await db.run(sql`CREATE INDEX \`_awards_v_created_at_idx\` ON \`_awards_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_awards_v_updated_at_idx\` ON \`_awards_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_grants_v_version_investigators\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`team_member_id\` text(36),
  	\`custom_investigator_name\` text,
  	\`custom_investigator_affiliation_id\` text(36),
  	\`custom_investigator_affiliation_label\` text,
  	\`custom_investigator_orcid\` text,
  	\`custom_investigator_dblp_pid\` text,
  	\`role\` text DEFAULT 'pi',
  	\`_uuid\` text,
  	FOREIGN KEY (\`team_member_id\`) REFERENCES \`team\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`custom_investigator_affiliation_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_grants_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_investigators_order_idx\` ON \`_grants_v_version_investigators\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_investigators_parent_id_idx\` ON \`_grants_v_version_investigators\` (\`_parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_investigators_team_member_idx\` ON \`_grants_v_version_investigators\` (\`team_member_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_investigators_custom_investigator_cust_idx\` ON \`_grants_v_version_investigators\` (\`custom_investigator_affiliation_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_grants_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_slug\` text,
  	\`version_slug_lock\` integer DEFAULT true,
  	\`version_funder_id\` text(36),
  	\`version_funder_label\` text,
  	\`version_start_date\` text,
  	\`version_end_date\` text,
  	\`version_date_precision\` text DEFAULT 'year',
  	\`version_amount_value\` numeric,
  	\`version_amount_currency\` text DEFAULT 'USD',
  	\`version_amount_label\` text,
  	\`version_description\` text,
  	\`version_grant_number\` text,
  	\`version_url\` text,
  	\`version_status\` text DEFAULT 'active',
  	\`version_featured\` integer DEFAULT false,
  	\`version_provenance_source\` text DEFAULT 'manual',
  	\`version_provenance_imported_at\` text,
  	\`version_provenance_source_note\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`grants\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_funder_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_grants_v_parent_idx\` ON \`_grants_v\` (\`parent_id\`);`)
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_version_slug_idx\` ON \`_grants_v\` (\`version_slug\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_version_funder_idx\` ON \`_grants_v\` (\`version_funder_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_version_updated_at_idx\` ON \`_grants_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_grants_v_version_version_created_at_idx\` ON \`_grants_v\` (\`version_created_at\`);`,
  )
  await db.run(sql`CREATE INDEX \`_grants_v_created_at_idx\` ON \`_grants_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_grants_v_updated_at_idx\` ON \`_grants_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_grants_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`research_themes_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_grants_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`research_themes_id\`) REFERENCES \`research_themes\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_grants_v_rels_order_idx\` ON \`_grants_v_rels\` (\`order\`);`)
  await db.run(
    sql`CREATE INDEX \`_grants_v_rels_parent_idx\` ON \`_grants_v_rels\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`_grants_v_rels_path_idx\` ON \`_grants_v_rels\` (\`path\`);`)
  await db.run(
    sql`CREATE INDEX \`_grants_v_rels_research_themes_id_idx\` ON \`_grants_v_rels\` (\`research_themes_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_research_themes_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_slug\` text,
  	\`version_slug_lock\` integer DEFAULT true,
  	\`version_short_description\` text,
  	\`version_body\` text,
  	\`version_featured\` integer DEFAULT false,
  	\`version_icon_id\` text(36),
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`research_themes\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_icon_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_parent_idx\` ON \`_research_themes_v\` (\`parent_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_version_version_slug_idx\` ON \`_research_themes_v\` (\`version_slug\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_version_version_featured_idx\` ON \`_research_themes_v\` (\`version_featured\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_version_version_icon_idx\` ON \`_research_themes_v\` (\`version_icon_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_version_version_updated_at_idx\` ON \`_research_themes_v\` (\`version_updated_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_version_version_created_at_idx\` ON \`_research_themes_v\` (\`version_created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_created_at_idx\` ON \`_research_themes_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_research_themes_v_updated_at_idx\` ON \`_research_themes_v\` (\`updated_at\`);`,
  )
  await db.run(sql`CREATE TABLE \`_lab_info_v_version_socials\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`platform\` text NOT NULL,
  	\`url\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_lab_info_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_version_socials_order_idx\` ON \`_lab_info_v_version_socials\` (\`_order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_version_socials_parent_id_idx\` ON \`_lab_info_v_version_socials\` (\`_parent_id\`);`,
  )
  await db.run(sql`CREATE TABLE \`_lab_info_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`version_headline\` text,
  	\`version_intro\` text,
  	\`version_about\` text,
  	\`version_recruitment_opens\` text,
  	\`version_recruitment_closes\` text,
  	\`version_join_us\` text,
  	\`version_email\` text,
  	\`version_location_address\` text,
  	\`version_location_city\` text,
  	\`version_location_country\` text,
  	\`version_name\` text NOT NULL,
  	\`version_short_name\` text,
  	\`version_description\` text,
  	\`version_logo_id\` text(36),
  	\`version_url\` text,
  	\`version_founding_date\` text,
  	\`version_parent_organization_name\` text,
  	\`version_parent_organization_department\` text,
  	\`version_parent_organization_url\` text,
  	\`version_identifiers_ror_id\` text,
  	\`version_identifiers_wikidata_id\` text,
  	\`version_identifiers_openalex_id\` text,
  	\`version_onboarding_completed\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`version_logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_version_version_logo_idx\` ON \`_lab_info_v\` (\`version_logo_id\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_created_at_idx\` ON \`_lab_info_v\` (\`created_at\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_updated_at_idx\` ON \`_lab_info_v\` (\`updated_at\`);`,
  )
  await db.run(sql`CREATE TABLE \`_lab_info_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`organizations_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_lab_info_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`organizations_id\`) REFERENCES \`organizations\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_rels_order_idx\` ON \`_lab_info_v_rels\` (\`order\`);`,
  )
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_rels_parent_idx\` ON \`_lab_info_v_rels\` (\`parent_id\`);`,
  )
  await db.run(sql`CREATE INDEX \`_lab_info_v_rels_path_idx\` ON \`_lab_info_v_rels\` (\`path\`);`)
  await db.run(
    sql`CREATE INDEX \`_lab_info_v_rels_organizations_id_idx\` ON \`_lab_info_v_rels\` (\`organizations_id\`);`,
  )
  await db.run(sql`ALTER TABLE \`grants\` ADD \`date_precision\` text DEFAULT 'year';`)

  // A save records the version it makes, not the one it replaces. Without a first version of
  // what is already here, the first edit to an old record could not be undone. Copied in SQL,
  // because Payload's own calls would use the config of the day this runs, not of this migration.
  const columnsOf = async (table: string) => {
    const { rows } = await db.run(sql`SELECT name FROM pragma_table_info(${table})`)
    return rows.map((row) => String(row.name))
  }
  const copy = async (from: string, to: string, special: Record<string, string>) => {
    const source = new Set(await columnsOf(from))
    const pairs = (await columnsOf(to)).flatMap((column) => {
      const value = special[column] ?? `"${column.replace(/^version_/, '')}"`
      return special[column] || source.has(value.slice(1, -1)) ? [[`"${column}"`, value]] : []
    })
    await db.run(
      sql.raw(
        `INSERT INTO "${to}" (${pairs.map(([column]) => column).join(', ')}) SELECT ${pairs.map(([, value]) => value).join(', ')} FROM "${from}"`,
      ),
    )
  }
  for (const [table, related] of Object.entries(BACKFILL)) {
    // The first version takes its record's ID, so the rows below need no lookup.
    await copy(table, `_${table}_v`, {
      created_at: '"updated_at"',
      ...(table !== 'lab_info' && { parent_id: '"id"' }),
    })
    for (const name of related) {
      if (name === 'rels' || name === 'texts') {
        // `id` is left out: SQLite numbers these rows.
        await copy(`${table}_${name}`, `_${table}_v_${name}`, {
          id: 'NULL',
          path: '\'version.\' || "path"',
        })
      } else {
        // Payload reads `_uuid` as the row's ID, so a restore puts the same row back.
        await copy(`${table}_${name}`, `_${table}_v_version_${name}`, {
          _uuid: 'COALESCE("_uuid", "id")',
        })
      }
    }
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_publications_v_version_authors\`;`)
  await db.run(sql`DROP TABLE \`_publications_v_version_links\`;`)
  await db.run(sql`DROP TABLE \`_publications_v\`;`)
  await db.run(sql`DROP TABLE \`_publications_v_texts\`;`)
  await db.run(sql`DROP TABLE \`_publications_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_team_v_version_socials\`;`)
  await db.run(sql`DROP TABLE \`_team_v\`;`)
  await db.run(sql`DROP TABLE \`_team_v_texts\`;`)
  await db.run(sql`DROP TABLE \`_news_v\`;`)
  await db.run(sql`DROP TABLE \`_awards_v_version_recipients\`;`)
  await db.run(sql`DROP TABLE \`_awards_v\`;`)
  await db.run(sql`DROP TABLE \`_grants_v_version_investigators\`;`)
  await db.run(sql`DROP TABLE \`_grants_v\`;`)
  await db.run(sql`DROP TABLE \`_grants_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_research_themes_v\`;`)
  await db.run(sql`DROP TABLE \`_lab_info_v_version_socials\`;`)
  await db.run(sql`DROP TABLE \`_lab_info_v\`;`)
  await db.run(sql`DROP TABLE \`_lab_info_v_rels\`;`)
  await db.run(sql`ALTER TABLE \`grants\` DROP COLUMN \`date_precision\`;`)
}
