export const ORGANIZATION_TYPES = [
  { label: 'University', value: 'university' },
  { label: 'Research Institute', value: 'research-institute' },
  { label: 'Funding Agency', value: 'funding-agency' },
  { label: 'Company', value: 'company' },
  { label: 'Government', value: 'government' },
  // ROR types LabKit lacked: hospitals and NGOs (BRAC is one).
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Nonprofit', value: 'nonprofit' },
  { label: 'Publisher', value: 'publisher' },
  { label: 'Other', value: 'other' },
] as const
