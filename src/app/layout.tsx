import '../../styles/globals.css'
import type { Metadata } from 'next'
import { Caveat } from 'next/font/google'
import Navbar from '@/shared/components/Navbar'
import { ToastProvider } from '@/shared/components/Toast'
import SmoothScroll from '@/shared/components/SmoothScroll'
import { AudioPlayerProvider } from '@/shared/contexts/AudioPlayerContext'
import FloatingAudioPlayer from '@/shared/components/FloatingAudioPlayer'
import UploadProgressBar from '@/shared/components/UploadProgressBar'
import { SITE_URL } from '@/shared/lib/site-url'
import { SITE_TITLE, SITE_DESCRIPTION } from '@/shared/constants/site-copy'

const caveat = Caveat({
  subsets: ['latin'],
  variable: '--font-caveat',
  display: 'swap',
})


export const metadata: Metadata = {
  // Template gives every page "<Page> | Roomlet". Pages whose title already
  // contains the brand (the home page) must use `title: { absolute: ... }`.
  title: {
    default: SITE_TITLE,
    template: '%s | Roomlet',
  },
  applicationName: 'Roomlet',
  description: SITE_DESCRIPTION,
  // Set these env vars to the tokens from Google Search Console / Bing Webmaster Tools.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  authors: [{ name: 'Roomlet' }],
  creator: 'Roomlet',
  publisher: 'Roomlet',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: `${SITE_URL}/preview-card.png`,
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
    siteName: 'Roomlet',
    url: SITE_URL,
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${SITE_URL}/preview-card.png`],
  },
  metadataBase: new URL(SITE_URL),
}

const siteJsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Roomlet',
    url: SITE_URL,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Roomlet',
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
  },
]

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={caveat.variable}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#0a0a0a" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
        <AudioPlayerProvider>
          <ToastProvider>
            <SmoothScroll />
            <Navbar />
            {children}
            <FloatingAudioPlayer />
            <UploadProgressBar />
          </ToastProvider>
        </AudioPlayerProvider>
      </body>
    </html>
  )
}