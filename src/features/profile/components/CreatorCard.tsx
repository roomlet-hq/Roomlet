import Link from 'next/link'
import { ListedProfile, ListedRoom } from '@/shared/lib/profile-listing'
import PremiumCrown from '@/shared/components/PremiumCrown'

interface CreatorCardProps {
  creator: ListedProfile
  /** Rooms the visitor may see (already filtered for NSFW preference). */
  rooms?: ListedRoom[]
}

const MAX_LABELS_ON_CARD = 5
const MAX_COVERS = 3

/**
 * Profile card for the Profiles page: avatar, display name, short bio, labels
 * and a few room covers. No counts, no popularity signals.
 */
export default function CreatorCard({ creator, rooms }: CreatorCardProps) {
  const shownRooms = rooms ?? creator.rooms
  const name = creator.display_name || creator.username
  const covers = shownRooms.filter((room) => room.coverUrl).slice(0, MAX_COVERS)

  return (
    <div className="group border border-gray-800 rounded-lg bg-gray-900/30 hover:border-gray-700 transition-all">
      <Link href={`/${creator.username}`} className="block p-5">
        <div className="flex items-center gap-3 mb-3">
          {creator.avatar_url ? (
            <img
              src={creator.avatar_url}
              alt={name}
              className="w-14 h-14 rounded-full object-cover bg-gray-900 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-xl shrink-0">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="font-semibold text-white group-hover:text-blue-400 transition text-lg truncate">
                {name}
              </div>
              {creator.is_premium && <PremiumCrown size="sm" variant="check" />}
            </div>
            <div className="text-sm text-gray-500 truncate">@{creator.username}</div>
          </div>
        </div>

        {creator.bio && (
          <p className="text-sm text-gray-400 mb-3 line-clamp-2 leading-relaxed">{creator.bio}</p>
        )}

        {creator.labels.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {creator.labels.slice(0, MAX_LABELS_ON_CARD).map((label) => (
              <span
                key={label}
                className="px-2.5 py-1 bg-black/50 border border-gray-800 rounded-full text-xs text-gray-300"
              >
                {label}
              </span>
            ))}
          </div>
        )}

        {covers.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {covers.map((room) => (
              <div
                key={room.id}
                className="aspect-square rounded-md overflow-hidden bg-gray-800"
                title={room.title}
              >
                <img src={room.coverUrl as string} alt="" loading="lazy" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}
      </Link>
    </div>
  )
}
