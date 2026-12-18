import type { CollectionConfig } from 'payload'

import { anyone } from '../../access/anyone'
import { keepHistory } from '../history'
import { listTabs } from '../../admin/tabs'
import {
  asChoices,
  asNameOrRecord,
  asPeople,
  asTitle,
  drawnElsewhere,
  fold,
  titleInput,
} from '../../fields/form'
import { personRow, personRowLabel } from '../../fields/person'
import { provenanceFields } from '../../fields/provenance'
import { quickStartAnswer, quickStartField } from '../../fields/quickStart'
import { relatedField } from '../../fields/related'
import { webAddress, year } from '../../fields/validate'
import { featuredField } from '../../fields/visibility'
import { populateLabel } from '../../hooks/populateLabel'
import { hasPermission } from '../../utilities/checkPermission'
import { linkWinningPaper } from './linkWinningPaper'

const peopleCell = {
  path: '@labkit/core/client#PeopleCell',
  clientProps: { custom: 'customRecipient' },
}

/**
 * Awards - Recognition for publications and projects
 * Maps to schema.org: Award property on CreativeWork
 */
const Awards: CollectionConfig = {
  slug: 'awards',
  access: {
    create: hasPermission('canManageContent'),
    delete: hasPermission('canManageContent'),
    read: anyone,
    readVersions: hasPermission('canManageContent'),
    update: hasPermission('canManageContent'),
  },
  defaultSort: ['-year', 'title'],
  admin: {
    components: {
      beforeListTable: listTabs([
        { label: 'All' },
        { label: 'Won by the lab', where: [{ scope: { equals: 'lab' } }] },
        { label: 'Won by people in it', where: [{ scope: { equals: 'personal' } }] },
        { label: 'On the home page', where: [{ featured: { equals: true } }] },
      ]),
    },
    useAsTitle: 'title',
    group: 'Content',
    defaultColumns: ['title', 'year', 'recipients', 'organizationLabel', 'featured'],
    pagination: { defaultLimit: 25 },
  },
  fields: [
    quickStartField('StartAward'),
    quickStartAnswer('wonByPaper'),
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
          admin: { ...asTitle, placeholder: 'Best Paper Award', width: '80%' },
        },
        {
          name: 'year',
          type: 'number',
          required: true,
          index: true,
          validate: year({ required: true }),
          admin: { className: titleInput?.className, width: '20%' },
        },
      ],
    },
    {
      name: 'scope',
      label: 'Who won it?',
      type: 'radio',
      defaultValue: 'lab',
      options: [
        { label: 'The lab', value: 'lab' },
        { label: 'People in it', value: 'personal' },
      ],
      admin: { components: asChoices },
    },
    {
      name: 'recipients',
      type: 'array',
      labels: { singular: 'Person', plural: 'People' },
      admin: {
        components: {
          ...asPeople({ custom: 'customRecipient', more: 'Affiliations' }),
          Cell: peopleCell,
          RowLabel: personRowLabel('customRecipient'),
        },
        initCollapsed: true,
      },
      fields: [personRow('customRecipient')],
    },
    {
      name: 'organization',
      label: 'Given by',
      type: 'relationship',
      relationTo: 'organizations',
      admin: {
        components: asNameOrRecord({
          nameField: 'organizationLabel',
          placeholder: 'ACM CHI',
          plural: 'Organizations',
        }),
      },
    },
    {
      name: 'organizationLabel',
      label: 'Given by',
      type: 'text',
      admin: { components: drawnElsewhere },
    },
    {
      name: 'category',
      type: 'select',
      options: [
        { label: 'Best Paper', value: 'best-paper' },
        { label: 'Honorable Mention', value: 'honorable-mention' },
        { label: 'Best Presentation', value: 'best-presentation' },
        { label: 'Best Demo', value: 'best-demo' },
        { label: 'Best Poster', value: 'best-poster' },
        { label: 'Impact', value: 'impact' },
        { label: 'Research Grant', value: 'research-grant' },
        { label: 'Scholarship', value: 'scholarship' },
        { label: 'Recognition', value: 'recognition' },
        { label: 'Fellowship', value: 'fellowship' },
        { label: 'Competition', value: 'competition' },
        { label: 'Other', value: 'other' },
      ],
      admin: { components: asChoices },
    },
    fold('Last year and link', [
      {
        type: 'row',
        fields: [
          {
            name: 'endYear',
            label: 'Last year',
            type: 'number',
            validate: year(),
            admin: { description: 'If it ran for several.', width: '30%' },
          },
          {
            name: 'url',
            label: 'Link',
            type: 'text',
            validate: webAddress(),
            admin: { description: 'The announcement.', placeholder: 'https://', width: '70%' },
          },
        ],
      },
    ]),

    // SIDEBAR FIELDS
    featuredField(),
    relatedField({ name: 'projects', collection: 'projects', on: 'awards', columns: ['title'] }),
    relatedField({
      name: 'publications',
      collection: 'publications',
      on: 'awards',
      columns: ['title', 'year'],
    }),
    provenanceFields(),
  ],
  hooks: {
    beforeChange: [populateLabel('organization', 'organizationLabel', 'organizations')],
    afterChange: [linkWinningPaper],
  },
  versions: keepHistory,
  authorship: false,
}

export default Awards
