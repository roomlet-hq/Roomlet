'use client'

import { useMemo, useState } from 'react'
import { Lock, ShieldAlert, Image as ImageIcon, ChevronRight } from 'lucide-react'
import { Section } from '@/shared/lib/types'
import { countRoomItems, getRoomCover } from '@/shared/lib/profile-listing'

interface HomeTab {
  id: string
  title: string
  section?: Section
  isNSFW?: boolean
}

/** A category shown as its own block of cards, with its name as a heading. */
export interface HomeGroup {
  id: string
  name: string
  tabs: HomeTab[]
}

interface Props {
  /** Rooms that are not in a category. */
  tabs: HomeTab[]
  /** Owner-named categories, in the owner's order. */
  groups?: HomeGroup[]
  onOpen: (tabId: string) => void
  /** Makes each category heading a link that opens that category. */
  onOpenGroup?: (groupId: string) => void
  /** Latest/Oldest toggle. Home shows it; a category's own page does not. */
  showSort?: boolean
}

type RoomOrder = 'owner' | 'latest' | 'oldest'

function createdAt(tab: HomeTab): number {
  const time = tab.section?.created_at ? Date.parse(tab.section.created_at) : NaN
  return Number.isNaN(time) ? 0 : time
}

function sortTabs(tabs: HomeTab[], order: RoomOrder): HomeTab[] {
  if (order === 'owner') return tabs
  const sorted = [...tabs].sort((a, b) => createdAt(a) - createdAt(b))
  return order === 'latest' ? sorted.reverse() : sorted
}

/**
 * Profile "home" view: the gallery card layout reused as navigation.
 * One card per public room, with a cover and title. NSFW rooms never show a
 * cover here; they stay behind their normal gate when opened.
 * No counts of views, likes or bookmarks.
 *
 * Rooms follow the owner's own order. Visitors can switch to Latest or Oldest
 * first; pressing the active choice again goes back to the owner's order. With
 * categories, each category is its own block and the choice sorts inside it.
 * The choice only changes this grid, not the tab bar.
 */
export default function ProfileHomeGrid({ tabs, groups = [], onOpen, onOpenGroup, showSort = true }: Props) {
  const [order, setOrder] = useState<RoomOrder>('owner')

  const total = tabs.length + groups.reduce((sum, group) => sum + group.tabs.length, 0)

  const orderedTabs = useMemo(() => sortTabs(tabs, order), [tabs, order])
  const orderedGroups = useMemo(
    () => groups.map((group) => ({ ...group, tabs: sortTabs(group.tabs, order) })),
    [groups, order]
  )

  const toggle = (value: 'latest' | 'oldest') => setOrder((current) => (current === value ? 'owner' : value))

  const renderCards = (items: HomeTab[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
      {items.map((tab) => {
        const cover = tab.isNSFW ? null : getRoomCover(tab.section?.blocks)
        const count = countRoomItems(tab.section?.blocks)

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onOpen(tab.id)}
            className="group text-left block"
          >
            <div className="bg-gray-900 rounded-lg overflow-hidden border border-gray-800 group-hover:border-gray-700 transition-colors duration-200">
              <div className="aspect-video relative bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                {cover ? (
                  <img
                    src={cover}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : tab.isNSFW ? (
                  <Lock className="w-10 h-10 text-red-400/70" />
                ) : (
                  <ImageIcon className="w-10 h-10 text-gray-600" />
                )}
                {tab.isNSFW && (
                  <div className="absolute top-2 right-2 flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 bg-red-500/20 border border-red-500/30 rounded text-red-300">
                    <ShieldAlert size={10} />
                    18+
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-medium text-white group-hover:text-blue-400 transition-colors line-clamp-1">
                  {tab.title}
                </h3>
                {!tab.isNSFW && count > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                )}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )

  return (
    <div>
      {showSort && total > 1 && (
        <div className="mb-5 flex justify-end">
          <div
            role="group"
            aria-label="Sort rooms"
            className="flex rounded-full border border-gray-800 bg-gray-900/60 p-0.5 text-xs"
          >
            {(
              [
                { value: 'latest', label: 'Latest', title: 'Newest rooms first' },
                { value: 'oldest', label: 'Oldest', title: 'Oldest rooms first' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                title={option.title}
                aria-pressed={order === option.value}
                onClick={() => toggle(option.value)}
                className={`rounded-full px-3 py-1.5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  order === option.value ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-10">
        {orderedTabs.length > 0 && renderCards(orderedTabs)}

        {orderedGroups.map((group) => (
          <section key={group.id} aria-label={group.name}>
            {onOpenGroup ? (
              <button
                type="button"
                onClick={() => onOpenGroup(group.id)}
                className="group/heading mb-4 flex items-center gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
              >
                <h2 className="text-lg font-serif text-white">{group.name}</h2>
                <ChevronRight
                  size={16}
                  aria-hidden="true"
                  className="text-gray-500 transition-transform group-hover/heading:translate-x-0.5 group-hover/heading:text-white"
                />
              </button>
            ) : (
              <h2 className="mb-4 text-lg font-serif text-white">{group.name}</h2>
            )}
            {renderCards(group.tabs)}
          </section>
        ))}
      </div>
    </div>
  )
}
