'use client'

import { Play, Pause, Music } from 'lucide-react'
import { useAudioPlayer } from '@/shared/contexts/AudioPlayerContext'
import { sanitizeUrl } from '@/shared/lib/sanitize'

interface Props {
  audioUrl: string
  title?: string | null
  artist?: string | null
  coverUrl?: string | null
}

/**
 * Profile music player, shown at the top of the profile's Home view.
 * Uses the shared audio player, so playback continues when visitors switch
 * sections and the floating player stays in sync.
 */
export default function ProfileMusicPill({ audioUrl, title, artist, coverUrl }: Props) {
  const { state, play, togglePlay } = useAudioPlayer()

  const isCurrent = state.audioUrl === audioUrl
  const isPlaying = isCurrent && state.isPlaying
  const label = [title, artist].filter(Boolean).join(' - ') || 'Profile music'

  const handleClick = () => {
    if (isCurrent) {
      togglePlay()
    } else {
      play(audioUrl, title || undefined, artist || undefined, coverUrl || undefined)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`${isPlaying ? 'Pause' : 'Play'} ${label}`}
      title={`${isPlaying ? 'Pause' : 'Play'} ${label}`}
      className="flex w-full max-w-sm items-center gap-3 rounded-full border border-white/10 bg-black/30 py-1.5 pl-1.5 pr-4 text-left shadow-lg backdrop-blur-sm transition-colors hover:bg-black/40 outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-full bg-gray-800 flex items-center justify-center">
        {coverUrl ? (
          <img src={sanitizeUrl(coverUrl)} alt="" className="h-full w-full object-cover" />
        ) : (
          <Music size={16} className="text-gray-500" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-white">{title || 'Profile music'}</div>
        {artist && <div className="truncate text-[11px] text-gray-400">{artist}</div>}
      </div>

      <div className="flex-shrink-0 text-white">
        {isPlaying ? (
          <Pause size={14} fill="white" />
        ) : (
          <Play size={14} fill="white" className="ml-0.5" />
        )}
      </div>
    </button>
  )
}
