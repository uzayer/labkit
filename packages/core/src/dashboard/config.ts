import type { DashboardConfig } from 'payload'

import { getOnboardingStatus } from '../onboarding/status'

/**
 * The dashboard is for checking and correcting; adding also happens from Claude (see mcp.ts).
 * So it opens with what needs attention, then what can be added, then recent records.
 * Anyone can rearrange their own copy, which Payload saves in their preferences.
 */
export const labkitDashboard = (dashboard?: DashboardConfig): DashboardConfig => ({
  widgets: [
    ...(dashboard?.widgets ?? []),
    {
      slug: 'labkit-attention',
      label: 'Needs attention',
      Component: '@labkit/core/rsc#NeedsAttention',
      minWidth: 'medium',
    },
    {
      slug: 'labkit-add',
      label: 'Add something',
      Component: '@labkit/core/rsc#AddContent',
      minWidth: 'medium',
    },
  ],
  defaultLayout:
    dashboard?.defaultLayout ??
    (async ({ req }) => {
      const { needed } = await getOnboardingStatus(req.payload)
      return [
        // Mid-wizard, the setup card above the dashboard already says what's next.
        ...(needed ? [] : [{ widgetSlug: 'labkit-attention' as const, width: 'full' as const }]),
        { widgetSlug: 'labkit-add', width: 'full' },
        { widgetSlug: 'activity', width: 'full' },
      ]
    }),
})
