/** Titles printed before a name. Only ones that are earned: never Mr. or Ms. */
export const HONORIFICS = [
  { label: 'Dr.', value: 'dr' },
  { label: 'Prof.', value: 'prof' },
] as const

/** A name with its title, for credits and profiles. Author lists and citations use the bare name. */
export const withHonorific = (name: string, honorific?: string | null): string => {
  const title = HONORIFICS.find(({ value }) => value === honorific)?.label
  return title ? `${title} ${name}` : name
}
