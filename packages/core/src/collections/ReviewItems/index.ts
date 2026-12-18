import type { CollectionConfig } from 'payload'

import { isAdmin } from '../../access/isAdmin'
import { listTabs } from '../../admin/tabs'

/**
 * ReviewItems - work queue surfaced by the ingestion engine for human review
 * (unmatched venues/orgs, person-merge suggestions, no-DOI works, unparsed
 * citations, unmapped types, failed DOIs, identifier/name conflicts, preprint
 * links, possible duplicates). Different lifecycle than ImportRuns
 * (immutable history) — this is a mutable queue that gets worked down.
 */
const ReviewItems: CollectionConfig = {
  slug: 'review-items',
  labels: {
    singular: 'Review Item',
    plural: 'Review Items',
  },
  admin: {
    group: 'Admin',
    useAsTitle: 'value',
    components: {
      beforeListTable: listTabs([
        { label: 'Open', where: [{ status: { equals: 'open' } }], isDefault: true },
        { label: 'Accepted', where: [{ status: { equals: 'accepted' } }] },
        { label: 'Dismissed', where: [{ status: { equals: 'dismissed' } }] },
        { label: 'All' },
      ]),
    },
    defaultColumns: ['value', 'kind', 'sourceContext', 'status'],
    description:
      'Things an import wasn’t sure about. Fix the record it names, then mark the item accepted or dismissed.',
    pagination: { defaultLimit: 25 },
  },
  access: {
    // Importers write these past access control. Nobody types one in.
    create: () => false,
    delete: isAdmin,
    read: isAdmin,
    update: isAdmin,
  },
  fields: [
    {
      name: 'value',
      label: 'What it found',
      type: 'text',
      required: true,
      admin: { readOnly: true },
    },
    { name: 'sourceContext', label: 'Where', type: 'text', admin: { readOnly: true } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'open',
      index: true,
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Dismissed', value: 'dismissed' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'kind',
      type: 'select',
      required: true,
      index: true,
      admin: { position: 'sidebar', readOnly: true },
      options: [
        { label: 'Unmatched venue', value: 'unmatched-venue' },
        { label: 'Unmatched organization', value: 'unmatched-org' },
        { label: 'Person merge suggestion', value: 'person-merge-suggestion' },
        { label: 'No-DOI work', value: 'no-doi-work' },
        { label: 'Unparsed citation', value: 'unparsed-citation' },
        { label: 'Unmapped type', value: 'unmapped-type' },
        { label: 'Failed DOI', value: 'failed-doi' },
        // An ORCID iD or DBLP PID matched a Team Member whose name disagrees with
        // the author's. An identifier alone isn't a Safe Match then: it may be a
        // data-entry error on either side, and a wrong link corrupts a real profile.
        { label: 'Identifier matched, name conflicts', value: 'identifier-name-conflict' },
        // An identifier (Crossref/DataCite relation, shared OpenAlex work)
        // linked a preprint to its published version and hid the preprint.
        // Raised so a human sees every automatic hide.
        { label: 'Preprint linked to published version', value: 'preprint-link' },
        // Same title, year within 1 and a shared author, without an identifier
        // tying the two together. Never merged or hidden automatically.
        { label: 'Possible duplicate', value: 'possible-duplicate' },
      ],
    },
    {
      name: 'run',
      label: 'Import',
      type: 'relationship',
      relationTo: 'import-runs',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      type: 'collapsible',
      label: 'Technical details',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'data',
          type: 'json',
          admin: {
            description:
              'Depends on the kind, e.g. person-merge-suggestion: {newTeamId, existingTeamId, score}.',
            readOnly: true,
          },
        },
        { name: 'resolution', type: 'json' },
        { name: 'resolvedAt', type: 'date' },
      ],
    },
  ],
  versions: false,
  authorship: false,
}

export default ReviewItems
