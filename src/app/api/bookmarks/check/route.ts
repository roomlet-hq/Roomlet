import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseServerClient } from '@/shared/lib/supabase-server'

/**
 * GET /api/bookmarks/check?section_id=xxx
 * Check if user has bookmarked a specific section
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    const { searchParams } = new URL(request.url)

    // Batch mode: ?section_ids=a,b,c -> { authenticated, bookmarkedIds }
    // Lets a grid of cards ask once instead of once per card.
    const sectionIdsParam = searchParams.get('section_ids')
    if (sectionIdsParam !== null) {
      if (authError || !user) {
        return NextResponse.json({ authenticated: false, bookmarkedIds: [] })
      }
      const ids = sectionIdsParam.split(',').map((id) => id.trim()).filter(Boolean).slice(0, 200)
      if (ids.length === 0) {
        return NextResponse.json({ authenticated: true, bookmarkedIds: [] })
      }
      const { data: rows, error: batchError } = await supabase
        .from('bookmarks')
        .select('section_id')
        .eq('user_id', user.id)
        .in('section_id', ids)
      if (batchError) {
        console.error('Error checking bookmarks (batch):', batchError)
        return NextResponse.json({ error: 'Failed to check bookmarks' }, { status: 500 })
      }
      return NextResponse.json({
        authenticated: true,
        bookmarkedIds: (rows || []).map((row) => row.section_id),
      })
    }

    if (authError || !user) {
      return NextResponse.json({ bookmarked: false })
    }

    const sectionId = searchParams.get('section_id')

    if (!sectionId) {
      return NextResponse.json(
        { error: 'section_id is required' },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from('bookmarks')
      .select('id')
      .eq('user_id', user.id)
      .eq('section_id', sectionId)
      .single()

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error checking bookmark:', error)
      return NextResponse.json(
        { error: 'Failed to check bookmark' },
        { status: 500 }
      )
    }

    return NextResponse.json({ bookmarked: !!data })
  } catch (error) {
    console.error('Bookmark check error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
