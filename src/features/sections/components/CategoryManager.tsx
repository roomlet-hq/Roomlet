'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Folder, Plus, Trash2 } from 'lucide-react'
import { ProfileCategory } from '@/shared/lib/types'
import { MAX_CATEGORIES, MAX_CATEGORY_NAME } from '@/features/sections/hooks/useCategories'
import ConfirmDialog from '@/shared/components/ConfirmDialog'

interface Props {
  categories: ProfileCategory[]
  /** How many sections are in each category, keyed by category id. */
  sectionCounts: Record<string, number>
  onAdd: (name: string) => Promise<boolean>
  onRename: (id: string, name: string) => Promise<boolean>
  onDelete: (id: string) => Promise<boolean>
  onMove: (index: number, delta: -1 | 1) => void
}

function CategoryRow({
  category,
  index,
  total,
  count,
  onRename,
  onMove,
  onAskDelete,
}: {
  category: ProfileCategory
  index: number
  total: number
  count: number
  onRename: Props['onRename']
  onMove: Props['onMove']
  onAskDelete: (category: ProfileCategory) => void
}) {
  const [name, setName] = useState(category.name)

  const commit = async () => {
    const ok = await onRename(category.id, name)
    if (!ok) setName(category.name) // snap back when the name was rejected
  }

  return (
    <li className="flex items-center gap-2 rounded-xl border border-ink-line bg-black/50 p-2 pr-3">
      <Folder size={16} aria-hidden="true" className="ml-2 shrink-0 text-gray-500" />
      <input
        type="text"
        value={name}
        maxLength={MAX_CATEGORY_NAME}
        aria-label={`Category name, ${category.name}`}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setName(category.name)
            e.currentTarget.blur()
          }
        }}
        className="ui-field min-w-0 flex-1 py-1.5"
      />
      <span className="hidden shrink-0 text-xs text-gray-500 sm:inline">
        {count} {count === 1 ? 'section' : 'sections'}
      </span>
      <button
        type="button"
        onClick={() => onMove(index, -1)}
        disabled={index === 0}
        aria-label={`Move ${category.name} up`}
        className="p-1.5 text-gray-500 hover:text-white disabled:opacity-30 disabled:hover:text-gray-500"
      >
        <ArrowUp size={14} />
      </button>
      <button
        type="button"
        onClick={() => onMove(index, 1)}
        disabled={index === total - 1}
        aria-label={`Move ${category.name} down`}
        className="p-1.5 text-gray-500 hover:text-white disabled:opacity-30 disabled:hover:text-gray-500"
      >
        <ArrowDown size={14} />
      </button>
      <button
        type="button"
        onClick={() => onAskDelete(category)}
        aria-label={`Delete ${category.name}`}
        className="p-1.5 text-gray-500 hover:text-red-400"
      >
        <Trash2 size={14} />
      </button>
    </li>
  )
}

/**
 * Create, rename, reorder and delete categories (folders for sections).
 * Which section sits in which category is chosen on each row of the section list.
 */
export default function CategoryManager({ categories, sectionCounts, onAdd, onRename, onDelete, onMove }: Props) {
  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<ProfileCategory | null>(null)

  const atLimit = categories.length >= MAX_CATEGORIES

  const submit = async () => {
    if (!newName.trim() || adding || atLimit) return
    setAdding(true)
    const ok = await onAdd(newName)
    setAdding(false)
    if (ok) setNewName('')
  }

  const pendingCount = pendingDelete ? sectionCounts[pendingDelete.id] || 0 : 0

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
      >
        <Folder size={14} aria-hidden="true" />
        Categories{categories.length > 0 ? ` (${categories.length})` : ''}
        <span className="text-xs text-gray-600">{open ? 'Hide' : 'Manage'}</span>
      </button>

      {open && (
        <div className="mt-3 space-y-3 rounded-xl border border-ink-line p-4">
          <p className="text-xs text-gray-500">
            Group your sections into named categories. Visitors see each category as one tab and as a heading on
            your Home. Pick a category for each section in the list below.
          </p>

          {categories.length > 0 && (
            <ul className="space-y-2" aria-label="Your categories">
              {categories.map((category, index) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  index={index}
                  total={categories.length}
                  count={sectionCounts[category.id] || 0}
                  onRename={onRename}
                  onMove={onMove}
                  onAskDelete={setPendingDelete}
                />
              ))}
            </ul>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              maxLength={MAX_CATEGORY_NAME}
              disabled={atLimit}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit()
              }}
              placeholder={atLimit ? `Limit of ${MAX_CATEGORIES} categories reached` : 'New category name'}
              aria-label="New category name"
              className="ui-field min-w-0 flex-1 py-2"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!newName.trim() || adding || atLimit}
              className="ui-btn-secondary shrink-0"
            >
              <Plus size={14} />
              Add
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          const target = pendingDelete
          setPendingDelete(null)
          if (target) await onDelete(target.id)
        }}
        title="Delete category?"
        message={
          pendingCount > 0
            ? `"${pendingDelete?.name}" will be deleted. Its ${pendingCount} ${pendingCount === 1 ? 'section stays' : 'sections stay'} on your profile, just not in a category.`
            : `"${pendingDelete?.name}" will be deleted.`
        }
        confirmText="Delete"
        variant="danger"
      />
    </div>
  )
}
