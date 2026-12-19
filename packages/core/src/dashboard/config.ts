import type { DashboardConfig } from 'payload'

import { getOnboardingStatus } from '../onboarding/status'

/**
 * The dashboard answers "what should I do, and is our site in good shape?": what to fix, what
 * changed, what visitors see, and how to edit it from an AI agent (see mcp.ts).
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
      label: 'To do',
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
      label: 'Connect your agent',
      Component: '@labkit/core/rsc#EditWithClaude',
      minWidth: 'small',
    },
  ],
  defaultLayout:
    dashboard?.defaultLayout ??
    (async ({ req }) => {
      const { needed } = await getOnboardingStatus(req.payload)
      return [
        // Mid-wizard, the setup card above the dashboard already says what's next.
        ...(needed ? [] : [{ widgetSlug: 'labkit-attention' as const, width: 'medium' as const }]),
        { widgetSlug: 'labkit-changes', width: needed ? 'full' : 'medium' },
        { widgetSlug: 'labkit-site', width: 'full' },
        { widgetSlug: 'labkit-claude', width: 'full' },
      ]
    }),
})
