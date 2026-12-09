'use client'

import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import Link from 'next/link'
import { GripVertical, Pencil, Share2, ShieldAlert, Image as ImageIcon } from 'lucide-react'
import { ProfileCategory, Section } from '@/shared/lib/types'
import EmbedCodeDialog from '@/shared/components/EmbedCodeDialog'
import { countRoomItems, getRoomCover } from '@/shared/lib/profile-listing'

interface Props {
  sections: Section[]
  /** Persist a move from one index of `sections` to another. */
  onReorder: (fromIndex: number, toIndex: number) => void
  onToggleVisible: (id: string, visible: boolean) => void
  /** Owner-named categories. The category picker only shows when there is at least one. */
  categories?: ProfileCategory[]
  onSetCategory?: (id: string, categoryId: string | null) => void
  /** Where the per-section edit page sends the owner back to. */
  returnTo?: string
}

/**
 * Dashboard section list. Same layout as the landing page demo: one compact row
 * per section with a drag handle, cover, title, a public/private switch and an
 * Edit button. Editing itself happens on /dashboard/sections/[id].
 */
export default function DashboardRoomList({
  sections,
  onReorder,
  onToggleVisible,
  categories = [],
  onSetCategory,
  returnTo = '/dashboard',
}: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [shareSection, setShareSection] = useState<Section | null>(null)
  const [dragOrder, setDragOrder] = useState<string[] | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const listRef = useRef<HTMLOListElement>(null)
  const orderRef = useRef<string[]>([])
  const focusAfterRender = useRef<string | null>(null)

  // While dragging, rows follow the pointer locally; the order is saved once, on drop.
  const byId = new Map(sections.map((s) => [s.id, s]))
  const shown = dragOrder
    ? dragOrder.map((id) => byId.get(id)).filter((s): s is Section => !!s)
    : sections

  // The focused handle can be re-mounted after a move, so put focus back.
  useEffect(() => {
    const selector = focusAfterRender.current
    if (!selector) return
    focusAfterRender.current = null
    listRef.current?.querySelector<HTMLElement>(selector)?.focus()
  })

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0) return
    event.preventDefault()

    const startIds = sections.map((s) => s.id)
    orderRef.current = startIds
    setDragOrder(startIds)
    setDraggingId(id)

    const onMove = (move: PointerEvent) => {
      const list = listRef.current
      if (!list) return
      const rows = Array.from(list.querySelectorAll<HTMLElement>('[data-room-row]'))
      const others = rows.filter((row) => row.dataset.roomRow !== id)
      const target = others.filter((row) => {
        const rect = row.getBoundingClientRect()
        return rect.top + rect.height / 2 < move.clientY
      }).length

      const without = orderRef.current.filter((x) => x !== id)
      const next = [...without.slice(0, target), id, ...without.slice(target)]
      if (next.some((value, i) => value !== orderRef.current[i])) {
        orderRef.current = next
        setDragOrder(next)
      }
    }

    const onEnd = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)

      const from = startIds.indexOf(id)
      const to = orderRef.current.indexOf(id)
      setDraggingId(null)
      setDragOrder(null)
      if (from !== -1 && to !== -1 && from !== to) {
        onReorder(from, to)
        const title = byId.get(id)?.title ?? 'Section'
        setAnnouncement(`${title} moved to position ${to + 1} of ${startIds.length}.`)
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  const onHandleKey = (event: ReactKeyboardEvent<HTMLButtonElement>, section: Section, index: number) => {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!delta) return
    event.preventDefault()
    const to = index + delta
    if (to < 0 || to >= sections.length) return
    focusAfterRender.current = `[data-handle="${section.id}"]`
    onReorder(index, to)
    setAnnouncement(`${section.title} moved to position ${to + 1} of ${sections.length}.`)
  }

  return (
    <div>
      <p id="room-list-hint" className="sr-only">
        To reorder, drag the handle, or focus it and use the up and down arrow keys.
      </p>

      <ol ref={listRef} className="space-y-2" aria-label="Your sections">
        {shown.map((section, index) => {
          const cover = getRoomCover(section.blocks)
          const items = countRoomItems(section.blocks)
          const title = section.title?.trim() || 'Untitled'

          return (
            <li
              key={section.id}
              data-room-row={section.id}
              className={`flex flex-wrap items-center gap-2 rounded-xl border bg-black/50 p-2 pr-3 transition-colors md:flex-nowrap ${
                draggingId === section.id ? 'border-accent' : 'border-ink-line'
              }`}
            >
              <button
                type="button"
                data-handle={section.id}
                aria-label={`Reorder ${title}, position ${index + 1} of ${shown.length}`}
                aria-describedby="room-list-hint"
                onPointerDown={(event) => startDrag(event, section.id)}
                onKeyDown={(event) => onHandleKey(event, section, index)}
                className="flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-gray-600 outline-none hover:text-gray-300 focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing"
              >
                <GripVertical size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setShareSection(section)}
                className="ui-btn-secondary ui-btn-sm shrink-0"
                aria-label={`Share ${title}`}
                title="Share or embed"
              >
                <Share2 size={14} aria-hidden="true" />
              </button>

              <Link
                href={`/dashboard/sections/${section.id}?from=${encodeURIComponent(returnTo)}`}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span
                  aria-hidden="true"
                  className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-gray-800 to-gray-900"
                >
                  {cover ? (
                    <img src={cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <ImageIcon size={16} className="text-gray-600" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="block truncate font-medium text-white">{title}</span>
                    {section.is_nsfw && (
                      <span className="flex shrink-0 items-center gap-0.5 rounded border border-red-500/30 bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">
                        <ShieldAlert size={10} aria-hidden="true" />
                        18+
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {section.visible
                      ? `${items} ${items === 1 ? 'item' : 'items'}`
                      : items > 0
                        ? `${items} ${items === 1 ? 'item' : 'items'} · Only you can see this`
                        : 'Only you can see this'}
                  </span>
                </span>
              </Link>

              {categories.length > 0 && onSetCategory && (
                <select
                  value={section.profile_category_id && categories.some((c) => c.id === section.profile_category_id) ? section.profile_category_id : ''}
                  onChange={(event) => onSetCategory(section.id, event.target.value || null)}
                  aria-label={`Category for ${title}`}
                  className="order-last ml-9 w-full max-w-xs rounded-lg border border-ink-line bg-black px-2 py-1.5 text-xs text-gray-300 outline-none focus-visible:ring-2 focus-visible:ring-accent md:order-none md:ml-0 md:w-36"
                >
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={section.visible}
                aria-label={`${title} is public`}
                onClick={() => onToggleVisible(section.id, !section.visible)}
                className="group flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className={`hidden w-12 text-right sm:inline ${section.visible ? 'text-white' : 'text-gray-500'}`}>
                  {section.visible ? 'Public' : 'Private'}
                </span>
                <span
                  aria-hidden="true"
                  className={`relative h-5 w-9 rounded-full transition-colors ${section.visible ? 'bg-accent' : 'bg-ink-line-strong'}`}
                >
                  <span
                    className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white motion-safe:transition-transform ${
                      section.visible ? 'translate-x-[1.125rem]' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              <Link
                href={`/dashboard/sections/${section.id}?from=${encodeURIComponent(returnTo)}`}
                className="ui-btn-secondary ui-btn-sm shrink-0"
                aria-label={`Edit ${title}`}
              >
                <Pencil size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Edit</span>
              </Link>
            </li>
          )
        })}
      </ol>

      <EmbedCodeDialog
        isOpen={!!shareSection}
        onClose={() => setShareSection(null)}
        sectionId={shareSection?.id ?? ''}
        sectionTitle={shareSection?.title || 'Untitled'}
        isPublic={shareSection?.visible ?? true}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
