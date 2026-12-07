'use client'

import { Lock, ShieldAlert, Image as ImageIcon } from 'lucide-react'
import { Section } from '@/shared/lib/types'
import { countRoomItems, getRoomCover } from '@/shared/lib/profile-listing'

interface HomeTab {
  id: string
  title: string
  section?: Section
  isNSFW?: boolean
}

interface Props {
  tabs: HomeTab[]
  onOpen: (tabId: string) => void
}

/**
 * Profile "home" view: the gallery card layout reused as navigation.
 * One card per public room, with a cover and title. NSFW rooms never show a
 * cover here; they stay behind their normal gate when opened.
 * No counts of views, likes or bookmarks.
 */
export default function ProfileHomeGrid({ tabs, onOpen }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
      {tabs.map((tab) => {
        const cover = tab.isNSFW ? null : getRoomCover(tab.section?.blocks)
        const items = countRoomItems(tab.section?.blocks)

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
                {!tab.isNSFW && items > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    {items} {items === 1 ? 'item' : 'items'}
                  </p>
                )}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
