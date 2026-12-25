import type {
  DefaultNodeTypes,
  SerializedAutoLinkNode,
  SerializedLinkNode,
} from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  type JSXConvertersFunction,
  RichText as LexicalRichText,
} from '@payloadcms/richtext-lexical/react'

import { safeHref } from '@labkit/core/validation'
import { cn } from '@/utils'

function internalDocToHref(
  linkNode: SerializedLinkNode | SerializedAutoLinkNode,
): string | undefined {
  const doc = linkNode.fields.doc
  if (!doc || typeof doc.value !== 'object' || !doc.value || !('slug' in doc.value)) {
    return undefined
  }
  const slug = typeof doc.value.slug === 'string' ? doc.value.slug : undefined
  if (!slug) return undefined
  if (doc.relationTo === 'projects') return `/projects/${slug}`
  if (doc.relationTo === 'posts') return `/posts/${slug}`
  return `/${slug}`
}

const jsxConverters: JSXConvertersFunction<DefaultNodeTypes> = ({ defaultConverters }) => {
  const renderSafeLink = (
    node: SerializedLinkNode | SerializedAutoLinkNode,
    children: React.ReactNode[],
  ) => {
    const rawHref = node.fields.linkType === 'internal' ? internalDocToHref(node) : node.fields.url
    const href = safeHref(rawHref)
    if (!href) return <span>{children}</span>
    const rel = node.fields.newTab ? 'noopener noreferrer' : undefined
    const target = node.fields.newTab ? '_blank' : undefined
    return (
      <a href={href} rel={rel} target={target}>
        {children}
      </a>
    )
  }

  return {
    ...defaultConverters,
    link: ({ node, nodesToJSX }) => renderSafeLink(node, nodesToJSX({ nodes: node.children })),
    autolink: ({ node, nodesToJSX }) => renderSafeLink(node, nodesToJSX({ nodes: node.children })),
    heading: ({ node, nodesToJSX }) => {
      const children = nodesToJSX({ nodes: node.children })
      // Pages already render a single <h1>; demote in-prose h1 to h2 to preserve heading outline.
      const Tag = node.tag === 'h1' ? 'h2' : node.tag
      return <Tag>{children}</Tag>
    },
  }
}

/**
 * A rich text field (a bio, the About page) set as prose. Renders nothing for
 * an empty field, so callers can fall back to something else.
 */
export function RichText({ data, className }: { data: unknown; className?: string }) {
  if (!hasContent(data)) return null
  return (
    <LexicalRichText
      converters={jsxConverters}
      data={data as SerializedEditorState}
      className={cn(
        'prose max-w-prose prose-neutral md:prose-lg dark:prose-invert',
        'prose-headings:font-display prose-headings:font-normal prose-a:underline-offset-4',
        className,
      )}
    />
  )
}

interface LexicalNode {
  text?: string
  children?: LexicalNode[]
  type?: string
}

const nodeHasContent = (node: LexicalNode): boolean =>
  Boolean(node.text?.trim()) ||
  (node.type !== undefined && !['paragraph', 'text', 'linebreak'].includes(node.type)) ||
  (node.children ?? []).some(nodeHasContent)

/** False for a missing field and for one the editor saved as a lone empty paragraph. */
export function hasContent(data: unknown): boolean {
  const root = (data as { root?: LexicalNode } | null | undefined)?.root
  return Boolean(root && (root.children ?? []).some(nodeHasContent))
}
