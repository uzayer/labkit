import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { selectDatePrecision } from '../../hooks/selectDatePrecision'
import { keepHistory } from '../history'
import { listTabs } from '../../admin/tabs'
import { datePrecisionField, preciseDateAdmin } from '../../fields/datePrecision'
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
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    ...slugField(),
    {
      type: 'row',
      fields: [
        {
          name: 'funder',
          type: 'relationship',
          relationTo: 'organizations',
          admin: { width: '50%' },
          validate: (value: unknown, { data }: { data: unknown }) =>
            Boolean(value) ||
            Boolean((data as { funderLabel?: string })?.funderLabel) ||
            'Choose a funder, or type its name.',
        },
        {
          name: 'funderLabel',
          label: 'Or type its name',
          type: 'text',
          admin: {
            // Filled in from the funder once one is chosen (populateLabel).
            condition: (data) => !data?.funder,
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'startDate', label: 'Started', type: 'date', admin: preciseDateAdmin('35%') },
        { name: 'endDate', label: 'Ended', type: 'date', admin: preciseDateAdmin('35%') },
        // Funders usually state years. Their dates are stored as 1 January.
        datePrecisionField('year', { width: '30%' }),
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'amountValue',
          label: 'Amount',
          type: 'number',
          min: 0,
          admin: { width: '40%' },
        },
        {
          name: 'amountCurrency',
          label: 'Currency',
          type: 'select',
          defaultValue: 'USD',
          options: CURRENCY_OPTIONS,
          admin: { width: '25%' },
        },
        {
          name: 'amountLabel',
          label: 'Or in words',
          type: 'text',
          admin: {
            condition: (data) => typeof data?.amountValue !== 'number',
            placeholder: '5 lac',
            width: '35%',
          },
        },
      ],
    },
    {
      name: 'investigators',
      type: 'array',
      labels: { singular: 'Person', plural: 'People' },
      admin: {
        components: {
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
      type: 'collapsible',
      label: 'More details',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'description',
          type: 'textarea',
          admin: { description: 'What the money paid for.' },
        },
        { name: 'grantNumber', type: 'text' },
        {
          name: 'url',
          label: 'Link',
          type: 'text',
          validate: webAddress(),
          admin: { description: 'The announcement or grant page.', placeholder: 'https://' },
        },
      ],
    },

    // SIDEBAR FIELDS
    {
      name: 'status',
      type: 'select',
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Completed', value: 'completed' },
        { label: 'Pending', value: 'pending' },
      ],
      admin: { position: 'sidebar' },
    },
    featuredField(),
    {
      name: 'themes',
      label: 'Research themes',
      type: 'relationship',
      relationTo: 'research-themes',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    relatedField({ name: 'projects', collection: 'projects', on: 'grants', columns: ['title'] }),
    provenanceFields(),
  ],
  hooks: {
    beforeOperation: [selectDatePrecision],
    beforeChange: [populateLabel('funder', 'funderLabel', 'organizations')],
    afterChange: [revalidateGrant],
  },
  versions: keepHistory,
  authorship: false,
}

export default Grants
