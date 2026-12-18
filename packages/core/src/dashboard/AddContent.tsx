import { Award, FileText, FolderKanban, Newspaper, UserPlus } from 'lucide-react'
import type { WidgetServerProps } from 'payload'
import React from 'react'

import { readFeaturesForRequest } from '../globals/Features/features'
import './index.scss'

/** One link per thing an editor adds, for the Features this Lab uses. */
export async function AddContent({ permissions, req }: WidgetServerProps) {
  const features = await readFeaturesForRequest(req)
  const items = [
    { slug: 'publications', Icon: FileText, label: 'Publication', shown: true },
    { slug: 'news', Icon: Newspaper, label: 'News Item', shown: features.newsItems },
    { slug: 'team', Icon: UserPlus, label: 'Team Member', shown: true },
    { slug: 'awards', Icon: Award, label: 'Award', shown: features.awards },
    { slug: 'projects', Icon: FolderKanban, label: 'Project', shown: features.projects },
  ].filter(({ shown, slug }) => shown && permissions?.collections?.[slug]?.create)

  return (
    <section className="card labkit-widget">
      <h2>Add something</h2>
      <div className="labkit-widget__actions">
        {items.map(({ Icon, label, slug }) => (
          <a href={`${req.payload.config.routes.admin}/collections/${slug}/create`} key={slug}>
            <Icon aria-hidden size={16} />
            {label}
          </a>
        ))}
      </div>
    </section>
  )
}
