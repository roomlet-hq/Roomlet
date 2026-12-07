import { cache } from 'react'
import { getSupabaseClient, getSupabaseServiceClient } from '@/shared/lib/supabase'
import { Profile, ProfileCategory, Section } from '@/shared/lib/types'

/**
 * Loads a public profile with its public sections (and public bookmarks).
 * Shared by the profile page and the NSFW content endpoint, so adult profiles
 * can be rendered as an identity-only page and load their content after the
 * visitor passes the 18+ gate.
 */
export const getPublicProfile = cache(async function getProfile(username: string) {
  const supabase = getSupabaseClient()

  const { data: profileData } = await supabase
    .from('profiles')
    .select(`
      *,
      is_premium,
      is_nsfw,
      profile_background_url,
      profile_background_type,
      background_is_nsfw,
      profile_background_poster_url
    `)
    .eq('username', username.toLowerCase())
    // Supabase v2.102+ no longer accepts type arguments on .single().
    // Cast the result after the call instead.
    .single()

  const profile = profileData as Profile | null
  if (!profile) return null

  // Fetch sections for this profile
  // Profile sections are visible if:
  // - visible = true (shown on profile)
  // 
  // Profiles list automatically and admins can unlist; there is no approval step.
  const { data: sections } = await supabase
    .from('sections')
    .select('*')
    .eq('profile_id', profile.id)
    .eq('visible', true)
    .order('position')

  // Owner-named categories. If migration 055 has not run yet this errors and we
  // fall back to no categories. Only categories that hold a public section are kept.
  const { data: categoryData } = await supabase
    .from('profile_categories')
    .select('*')
    .eq('profile_id', profile.id)
    .order('position')

  const usedCategoryIds = new Set(
    ((sections as Section[]) || []).map((s) => s.profile_category_id).filter(Boolean)
  )
  const categories = ((categoryData as ProfileCategory[] | null) || []).filter((c) =>
    usedCategoryIds.has(c.id)
  )

  // Fetch bookmarks if profile has public bookmarks enabled
  let bookmarks = null
  if (profile.bookmarks_public) {
    
    // Try to use service role client to bypass RLS (safe because we already checked bookmarks_public = true)
    // Falls back to anon client if service role key is not available
    const supabaseAdmin = getSupabaseServiceClient()
    const bookmarksClient = supabaseAdmin || supabase
    
    // Step 1: Get bookmark IDs and section IDs
    const { data: bookmarkData, error: bookmarkError, count } = await bookmarksClient
      .from('bookmarks')
      .select('id, created_at, section_id, user_id', { count: 'exact' })
      .eq('user_id', profile.user_id)
      .order('created_at', { ascending: false })
      .limit(20)
    
    if (bookmarkError) {
      console.error('[getProfile] Error fetching bookmarks:', bookmarkError)
    }
    
    if (bookmarkData && bookmarkData.length > 0) {
      // Step 2: Fetch sections for these bookmarks
      const sectionIds = bookmarkData.map(b => b.section_id)
      const { data: sectionsData, error: sectionsError } = await supabase
        .from('sections')
        .select(`
          id,
          title,
          blocks,
          is_nsfw,
          created_at,
          updated_at,
          profile_id
        `)
        .in('id', sectionIds)
      
      if (sectionsError) {
        console.error('[getProfile] Error fetching sections:', sectionsError)
      }
      
      if (sectionsData && sectionsData.length > 0) {
        // Step 3: Fetch profiles for these sections
        const profileIds = [...new Set(sectionsData.map(s => s.profile_id))]
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', profileIds)
        
        const profileMap = new Map(profilesData?.map(p => [p.id, p]) || [])
        const sectionMap = new Map(sectionsData.map(s => [s.id, s]))
        
        // Step 4: Combine everything
        bookmarks = bookmarkData.map((bookmark: any) => {
          const section = sectionMap.get(bookmark.section_id)
          if (!section) return null
          
          const profileData = profileMap.get(section.profile_id)
          
          return {
            id: section.id,
            title: section.title || 'Untitled',
            blocks: section.blocks || [],
            view_count: 0,
            published_at: section.created_at,
            is_nsfw: section.is_nsfw || false,
            creator: {
              username: profileData?.username || 'unknown',
              display_name: profileData?.display_name,
              avatar_url: profileData?.avatar_url,
            },
          }
        }).filter(Boolean) // Remove any null entries
      }
    }
  }

  return { 
    profile, 
    sections: (sections as Section[]) || [],
    categories,
    bookmarks: bookmarks || []
  }
})
