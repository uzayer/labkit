import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { selectDatePrecision } from '../../hooks/selectDatePrecision'
import { CACHE_TAGS } from '../../utilities/cacheTags'
import { expireTag } from '../../utilities/expireTag'
import { keepHistory } from '../history'
import { listTabs } from '../../admin/tabs'
import { dateTextField, exactnessField } from '../../fields/dateText'
import {
  asChoices,
  asNameOrRecord,
  asPeople,
  asToggles,
  drawnElsewhere,
  fold,
  tip,
  asTitle,
} from '../../fields/form'
import { personRow, personRowLabel } from '../../fields/person'
import { provenanceFields } from '../../fields/provenance'
import { relatedField } from '../../fields/related'
import { slugField } from '../../fields/slug'
import { webAddress } from '../../fields/validate'
import { featuredField } from '../../fields/visibility'
import { populateLabel } from '../../hooks/populateLabel'
import { hasPermission } from '../../utilities/checkPermission'
import { CURRENCY_OPTIONS } from './currencies'
import { revalidateGrant } from './hooks/revalidateGrant'

const peopleCell = {
  path: '@labkit/core/client#PeopleCell',
  clientProps: { custom: 'customInvestigator' },
}

/**
 * Grants - Research funding and awards
 * Maps to schema.org: Grant / MonetaryGrant
 * OpenAlex equivalent: Funder relationship on Works
 */
const Grants: CollectionConfig = {
  slug: 'grants',
  labels: {
    singular: 'Grant',
    plural: 'Grants',
  },
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  defaultSort: '-startDate',
  admin: {
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Active', where: [{ status: { equals: 'active' } }] },
        { label: 'Completed', where: [{ status: { equals: 'completed' } }] },
        { label: 'Pending', where: [{ status: { equals: 'pending' } }] },
      ]),
    },
    group: 'Content',
    useAsTitle: 'title',
    defaultColumns: ['title', 'funder', 'startDate', 'endDate', 'investigators', 'status'],
    pagination: { defaultLimit: 25 },
  },
  fields: [
    { name: 'title', type: 'text', required: true, admin: asTitle },
    {
      name: 'funder',
      type: 'relationship',
      relationTo: 'organizations',
      admin: {
        components: asNameOrRecord({
          nameField: 'funderLabel',
          placeholder: 'Who gave the money',
          plural: 'Organizations',
        }),
      },
      validate: (value: unknown, { data }: { data: unknown }) =>
        Boolean(value) ||
        Boolean((data as { funderLabel?: string })?.funderLabel) ||
        'Choose a funder, or type its name.',
    },
    {
      name: 'funderLabel',
      label: 'Funder',
      type: 'text',
      admin: { components: drawnElsewhere },
    },
    {
      name: 'amountValue',
      label: 'Amount',
      type: 'number',
      min: 0,
      admin: { components: { Field: '@labkit/core/client#AmountField' } },
    },
    {
      name: 'amountCurrency',
      label: 'Currency',
      type: 'select',
      // The form starts a new Grant in the currency of the newest one (AmountField).
      defaultValue: 'USD',
      options: CURRENCY_OPTIONS,
      admin: { components: drawnElsewhere },
    },
    {
      name: 'amountLabel',
      label: 'Amount in words',
      type: 'text',
      admin: { components: drawnElsewhere },
    },
    {
      type: 'row',
      fields: [
        dateTextField({
          name: 'startDate',
          label: 'Started',
          pairedWith: 'endDate',
          width: '50%',
        }),
        dateTextField({
          name: 'endDate',
          label: 'Ended',
          pairedWith: 'startDate',
          width: '50%',
        }),
      ],
    },
    // Funders usually state years. Their dates are stored as 1 January.
    exactnessField('year'),
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Completed', value: 'completed' },
        { label: 'Pending', value: 'pending' },
      ],
      admin: { components: asChoices },
    },
    tip('grantOver', 'GrantOver'),
    {
      name: 'investigators',
      type: 'array',
      labels: { singular: 'Person', plural: 'People' },
      admin: {
        components: {
          ...asPeople({
            custom: 'customInvestigator',
            more: 'Affiliations',
            roles: [
              ['pi', 'PI'],
              ['co-pi', 'Co-PI'],
              ['collaborator', 'Collaborator'],
              ['supported', 'Supported'],
            ],
          }),
          Cell: peopleCell,
          RowLabel: personRowLabel('customInvestigator'),
        },
        initCollapsed: true,
      },
      fields: [
        personRow('customInvestigator'),
        {
          name: 'role',
          type: 'select',
          defaultValue: 'pi',
          options: [
            { label: 'PI', value: 'pi' },
            { label: 'Co-PI', value: 'co-pi' },
            { label: 'Collaborator', value: 'collaborator' },
            // ORCID's `supported-by`: a student or postdoc the grant pays for.
            { label: 'Supported (funded student or postdoc)', value: 'supported' },
          ],
        },
      ],
    },
    {
      name: 'themes',
      label: 'Research themes',
      type: 'relationship',
      relationTo: 'research-themes',
      hasMany: true,
      admin: { components: asToggles },
    },
    fold('Description, grant number and link', [
      {
        name: 'description',
        type: 'textarea',
        admin: { description: 'What the money paid for.' },
      },
      {
        type: 'row',
        fields: [
          { name: 'grantNumber', type: 'text', admin: { width: '40%' } },
          {
            name: 'url',
            label: 'Link',
            type: 'text',
            validate: webAddress(),
            admin: {
              description: 'The announcement or grant page.',
              placeholder: 'https://',
              width: '60%',
            },
          },
        ],
      },
    ]),

    // SIDEBAR FIELDS
    ...slugField(),
    featuredField(),
    relatedField({ name: 'projects', collection: 'projects', on: 'grants', columns: ['title'] }),
    provenanceFields(),
  ],
  hooks: {
    beforeOperation: [selectDatePrecision],
    beforeChange: [populateLabel('funder', 'funderLabel', 'organizations')],
    afterChange: [revalidateGrant],
    afterDelete: [
      ({ doc, req: { context } }) => {
        if (context.disableRevalidate) return doc
        expireTag(CACHE_TAGS.grants)
        if (doc?.slug) expireTag(CACHE_TAGS.grant(doc.slug))
        return doc
      },
    ],
  },
  versions: keepHistory,
  authorship: false,
}

export default Grants
