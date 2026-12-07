'use client'

import { useState, useCallback, useRef } from 'react'
import { getSupabaseBrowserClient } from '@/shared/lib/supabase-browser'
import { ProfileCategory } from '@/shared/lib/types'
import { useToast } from '@/shared/components/Toast'
import { validateSectionTitle } from '@/shared/lib/content-moderation'

export const MAX_CATEGORIES = 10
export const MAX_CATEGORY_NAME = 40

/**
 * Owner-named categories (folders for sections). Writes go straight to the
 * database like the other dashboard lists; row level security keeps them to
 * the owner. The profile_categories table comes from migration 055.
 */
export function useCategories(profileId: string | undefined) {
  const [categories, setCategories] = useState<ProfileCategory[]>([])
  const supabase = getSupabaseBrowserClient()
  const { addToast } = useToast()

  const categoriesRef = useRef<ProfileCategory[]>(categories)
  const commit = (next: ProfileCategory[]) => {
    categoriesRef.current = next
    setCategories(next)
  }

  const loadCategories = useCallback(
    async (id: string) => {
      const { data, error } = await (supabase as any)
        .from('profile_categories')
        .select('*')
        .eq('profile_id', id)
        .order('position')

      if (error) {
        // Most likely migration 055 has not been run yet
        console.error('[useCategories] Load error:', error)
        return
      }
      commit((data as ProfileCategory[]) || [])
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supabase]
  )

  /** Returns an error message, or null when the name is fine. */
  const checkName = (raw: string, ignoreId?: string): string | null => {
    const name = raw.trim()
    if (!name) return 'Give the category a name'
    if (name.length > MAX_CATEGORY_NAME) return `Names can be up to ${MAX_CATEGORY_NAME} characters`
    const moderation = validateSectionTitle(name)
    if (!moderation.valid) return moderation.reason || 'That name contains inappropriate language'
    const taken = categoriesRef.current.some(
      (c) => c.id !== ignoreId && c.name.trim().toLowerCase() === name.toLowerCase()
    )
    if (taken) return 'You already have a category with that name'
    return null
  }

  const addCategory = useCallback(
    async (raw: string): Promise<boolean> => {
      if (!profileId) return false
      if (categoriesRef.current.length >= MAX_CATEGORIES) {
        addToast(`You can have up to ${MAX_CATEGORIES} categories`, 'error')
        return false
      }
      const problem = checkName(raw)
      if (problem) {
        addToast(problem, 'error')
        return false
      }

      const { data, error } = await (supabase as any)
        .from('profile_categories')
        .insert({
          profile_id: profileId,
          name: raw.trim(),
          position: categoriesRef.current.length,
        })
        .select()
        .single()

      if (error || !data) {
        console.error('[useCategories] Add error:', error)
        addToast('Failed to add category', 'error')
        return false
      }
      commit([...categoriesRef.current, data as ProfileCategory])
      return true
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profileId, supabase, addToast]
  )

  const renameCategory = useCallback(
    async (id: string, raw: string): Promise<boolean> => {
      const current = categoriesRef.current.find((c) => c.id === id)
      if (!current || current.name === raw.trim()) return true
      const problem = checkName(raw, id)
      if (problem) {
        addToast(problem, 'error')
        return false
      }

      const { error } = await (supabase as any)
        .from('profile_categories')
        .update({ name: raw.trim() })
        .eq('id', id)

      if (error) {
        console.error('[useCategories] Rename error:', error)
        addToast('Failed to rename category', 'error')
        return false
      }
      commit(categoriesRef.current.map((c) => (c.id === id ? { ...c, name: raw.trim() } : c)))
      return true
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supabase, addToast]
  )

  /** Sections inside it go back to the top level (the database does this). */
  const deleteCategory = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await (supabase as any).from('profile_categories').delete().eq('id', id)
      if (error) {
        console.error('[useCategories] Delete error:', error)
        addToast('Failed to delete category', 'error')
        return false
      }
      const remaining = categoriesRef.current.filter((c) => c.id !== id)
      commit(remaining.map((c, i) => ({ ...c, position: i })))
      // Close the gap in saved positions
      await Promise.all(
        remaining.map((c, i) =>
          c.position === i ? null : (supabase as any).from('profile_categories').update({ position: i }).eq('id', c.id)
        )
      )
      return true
    },
    [supabase, addToast]
  )

  const moveCategory = useCallback(
    async (index: number, delta: -1 | 1) => {
      const to = index + delta
      const list = [...categoriesRef.current]
      if (to < 0 || to >= list.length) return

      const [moved] = list.splice(index, 1)
      list.splice(to, 0, moved)
      const next = list.map((c, i) => ({ ...c, position: i }))
      commit(next)

      const results = await Promise.all(
        next.map((c) => (supabase as any).from('profile_categories').update({ position: c.position }).eq('id', c.id))
      )
      if (results.some((r: any) => r.error)) {
        addToast('Failed to reorder categories', 'error')
        if (profileId) await loadCategories(profileId)
      }
    },
    [supabase, addToast, profileId, loadCategories]
  )

  return { categories, loadCategories, addCategory, renameCategory, deleteCategory, moveCategory }
}
