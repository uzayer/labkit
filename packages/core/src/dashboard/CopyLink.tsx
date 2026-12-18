'use client'
import { Button } from '@payloadcms/ui'
import React, { useState } from 'react'

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      buttonStyle="secondary"
      margin={false}
      onClick={async () => {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      }}
    >
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  )
}
