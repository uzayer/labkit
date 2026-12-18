import type { DashboardConfig } from 'payload'

import { getOnboardingStatus } from '../onboarding/status'

/**
 * The dashboard answers "is our site in good shape, and what should I do about it?": what
 * visitors see, what to fix, what changed, and how to edit it from Claude (see mcp.ts).
 * Anyone can rearrange their own copy, which Payload saves in their preferences.
 */
export const labkitDashboard = (dashboard?: DashboardConfig): DashboardConfig => ({
  widgets: [
    ...(dashboard?.widgets ?? []),
    {
      slug: 'labkit-site',
      label: 'On the site',
      Component: '@labkit/core/rsc#SiteOverview',
      minWidth: 'medium',
    },
    {
      slug: 'labkit-attention',
      label: 'Needs attention',
      Component: '@labkit/core/rsc#NeedsAttention',
      minWidth: 'small',
    },
    {
      slug: 'labkit-changes',
      label: 'Recent changes',
      Component: '@labkit/core/rsc#RecentChanges',
      minWidth: 'small',
    },
    {
      slug: 'labkit-claude',
      label: 'Edit by asking Claude',
      Component: '@labkit/core/rsc#EditWithClaude',
      minWidth: 'small',
    },
  ],
  defaultLayout:
    dashboard?.defaultLayout ??
    (async ({ req }) => {
      const { needed } = await getOnboardingStatus(req.payload)
      return [
        { widgetSlug: 'labkit-site', width: 'full' },
        // Mid-wizard, the setup card above the dashboard already says what's next.
        ...(needed ? [] : [{ widgetSlug: 'labkit-attention' as const, width: 'medium' as const }]),
        { widgetSlug: 'labkit-changes', width: 'medium' },
        { widgetSlug: 'labkit-claude', width: 'full' },
      ]
    }),
})
