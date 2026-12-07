'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useProfile } from '@/features/profile/hooks/useProfile'
import { useSections } from '@/features/sections/hooks/useSections'
import ProfileEditor from '@/features/profile/components/ProfileEditor'
import ListingChecklist from '@/features/profile/components/ListingChecklist'
import DashboardRoomList from '@/features/sections/components/DashboardRoomList'
import StorageQuotaWidget from '@/shared/components/StorageQuotaWidget'
import SectionLimitWidget from '@/shared/components/SectionLimitWidget'

export default function DashboardPage() {
  const { profile, loading, loadProfile } = useProfile()
  const {
    sections,
    savingSectionId,
    autoSaving,
    loadSections,
    addSection,
    reorderSections,
    setSectionVisibility,
  } = useSections(profile?.id)
  const router = useRouter()

  const isAnySaving = useMemo(() => {
    return Object.values(autoSaving).some(saving => saving) || savingSectionId !== null
  }, [autoSaving, savingSectionId])

  useEffect(() => {
    loadProfile().then((p) => {
      if (p?.id) loadSections(p.id as string)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleProfileSaved = () => {
    if (profile?.id) loadSections(profile.id as string)
  }

  // Changes made from the list are saved straight away; refresh the cached public profile.
  const revalidateProfile = async () => {
    if (!profile) return
    try {
      await fetch('/api/revalidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: profile.username }),
      })
    } catch {
      // best-effort: the public profile still refreshes on its own shortly
    }
  }

  const handleToggleVisible = async (id: string, visible: boolean) => {
    if (await setSectionVisibility(id, visible)) revalidateProfile()
  }

  const handleReorder = async (from: number, to: number) => {
    await reorderSections(from, to)
    revalidateProfile()
  }

  // A new section starts empty and private, so go straight to its edit page.
  const handleAddSection = async () => {
    const id = await addSection()
    if (id) router.push(`/dashboard/sections/${id}?from=${encodeURIComponent('/dashboard')}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-center">
          <div className="h-12 w-12 border-4 border-gray-800 border-t-white rounded-full animate-spin mx-auto" />
          <p className="text-gray-400 mt-4">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400">Profile not found</p>
          <button
            onClick={() => loadProfile().then((p) => { if (p?.id) loadSections(p.id as string) })}
            className="mt-4 ui-btn-primary"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">
      {isAnySaving && (
        <div className="fixed top-4 right-4 z-50 bg-ink-raised border border-ink-line rounded-lg px-4 py-2 shadow-lg">
          <div className="flex items-center gap-2 text-sm">
            <div className="h-2 w-2 bg-accent rounded-full animate-pulse" />
            <span className="text-gray-300">Saving...</span>
          </div>
        </div>
      )}

      <div className="container mx-auto px-6 py-12 max-w-4xl">
        <ListingChecklist profile={profile} />

        <ProfileEditor profile={profile} onSaved={handleProfileSaved} />

        <div className="mt-6">
          <StorageQuotaWidget userId={profile.user_id} />
        </div>

        <div className="mt-3">
          <SectionLimitWidget userId={profile.user_id} currentCount={sections.length} />
        </div>

        <div className="ui-card p-6 sm:p-8 mt-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className="text-2xl font-serif">Sections</h3>
              {sections.length > 0 && (
                <p className="mt-1 text-sm text-gray-500">
                  Drag to reorder. Tap Edit to change a section&apos;s content.
                </p>
              )}
            </div>

            <button onClick={handleAddSection} className="ui-btn-primary">
              <Plus size={16} />
              Add Section
            </button>
          </div>

          {sections.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="mb-2">No sections yet</p>
              <p className="text-sm text-gray-600">Add a section to begin</p>
            </div>
          ) : (
            <DashboardRoomList
              sections={sections}
              onReorder={handleReorder}
              onToggleVisible={handleToggleVisible}
              returnTo="/dashboard"
            />
          )}
        </div>
      </div>
    </div>
  )
}