import type { Field, RowField } from 'payload'

/**
 * The fields of one person in a list (an author, recipient or investigator): a Team
 * Member, or a name from outside the Lab. What ingestion records about an outsider stays
 * folded away, because an editor typing a name by hand never needs it.
 */
export const personRow = (
  custom: 'customAuthor' | 'customInvestigator' | 'customRecipient',
  extra: Field[] = [],
): RowField => ({
  type: 'row',
  fields: [
    {
      name: 'teamMember',
      type: 'relationship',
      relationTo: 'team',
      admin: {
        width: '50%',
        condition: (_, siblingData) => !siblingData?.[custom]?.name,
      },
      validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
        Boolean(value) ||
        Boolean((siblingData as Record<string, { name?: string }>)?.[custom]?.name) ||
        'Choose a team member, or type the name of someone outside the lab.',
    },
    {
      name: custom,
      label: false,
      type: 'group',
      admin: {
        width: '50%',
        hideGutter: true,
        condition: (_, siblingData) => !siblingData?.teamMember,
      },
      fields: [
        {
          name: 'name',
          label: 'Or someone outside the lab',
          type: 'text',
          admin: { placeholder: 'Full name' },
        },
        {
          type: 'collapsible',
          label: 'More about this person',
          admin: {
            initCollapsed: true,
            condition: (_, siblingData) => Boolean(siblingData?.name),
          },
          fields: [
            {
              name: 'affiliation',
              type: 'relationship',
              relationTo: 'organizations',
            },
            {
              name: 'affiliationLabel',
              label: 'Or type the affiliation',
              type: 'text',
              admin: { condition: (_, siblingData) => !siblingData?.affiliation },
            },
            {
              name: 'orcid',
              label: 'ORCID',
              type: 'text',
              admin: {
                description: 'Used to recognise this person on other records.',
                placeholder: '0000-0002-1825-0097',
              },
            },
            {
              name: 'dblpPid',
              label: 'DBLP PID',
              type: 'text',
              admin: { placeholder: '73/10485' },
            },
          ],
        },
      ],
    },
    ...extra,
  ],
})

/** Shows the person's name on the row, so a list can stay folded and still be read. */
export const personRowLabel = (custom: string) => ({
  path: '@labkit/core/client#PersonRowLabel',
  clientProps: { custom },
})
