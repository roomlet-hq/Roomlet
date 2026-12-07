'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'

/**
 * Sends logged-in visitors from the landing page to the Profiles page.
 *
 * It renders nothing. It used to cover the page with a full-screen spinner until
 * the session check finished, which hid the server-rendered hero from every
 * logged-out visitor until JavaScript loaded and delayed largest contentful
 * paint. Logged-in visitors may now see the landing page for a moment before
 * the redirect; logged-out visitors (the audience of this page) see it at once.
 */
export default function AuthRedirect() {
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    const checkAuth = async () => {
      try {
        const supabase = createBrowserClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        )
        const { data: { session } } = await supabase.auth.getSession()
        // replace, so Back does not return to a page that redirects again
        if (!cancelled && session?.user) router.replace('/creators')
      } catch (error) {
        console.error('Auth check failed:', error)
      }
    }
    checkAuth()
    return () => {
      cancelled = true
    }
  }, [router])

  return null
}
