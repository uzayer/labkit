'use client'
import React, { useState } from 'react'

import { initials } from './people'

/** A person's photo, or their initials where there is none or it doesn't load. */
export function Face({ name, src }: { name: string; src?: string }) {
  const [broken, setBroken] = useState<string>()
  return (
    <span aria-hidden className="labkit-face">
      {src && broken !== src ? (
        <img alt="" loading="lazy" onError={() => setBroken(src)} src={src} />
      ) : (
        initials(name)
      )}
    </span>
  )
}
