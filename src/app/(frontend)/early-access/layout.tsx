import { Inter } from 'next/font/google'

import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

interface EarlyAccessLayoutProps {
  children: React.ReactNode
}

export default function EarlyAccessLayout({ children }: EarlyAccessLayoutProps) {
  return (
    <html className={inter.variable} lang="en">
      <body>{children}</body>
    </html>
  )
}
