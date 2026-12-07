import type { Block } from './types'

/**
 * Listing rule (decided): a profile is listed on the Profiles page when it has
 * at least 1 public room with at least 3 items of any media. Private rooms do
 * not count, and there is no opt-in step.
 *
 * "Public room" means `sections.visible = true`.
 */
export const LISTING_MIN_ROOMS = 1
export const LISTING_MIN_ITEMS = 3

/**
 * Listing extras (decided): besides the rule above, a profile needs an avatar,
 * at least 1 label and a confirmed email.
 *
 * Rollout: no existing profile has a label yet, so enforcing this at deploy time
 * would empty the Profiles page. The extras only apply once the date in
 * NEXT_PUBLIC_LISTING_EXTRAS_FROM (ISO, e.g. 2027-01-15) has passed. While it is
 * unset or in the future, owners see a prompt on their dashboard (with the date)
 * and the listing uses the rule above only. Set the date once enough profiles
 * have added labels, and give owners at least a few weeks of notice.
 */
export function getListingExtrasStart(): Date | null {
  const raw = process.env.NEXT_PUBLIC_LISTING_EXTRAS_FROM
  if (!raw) return null
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? null : date
}

export function listingExtrasEnforced(now: Date = new Date()): boolean {
  const start = getListingExtrasStart()
  return !!start && now.getTime() >= start.getTime()
}

export interface ListingExtrasInput {
  avatar_url?: string | null
  labels?: string[] | null
  email_confirmed?: boolean | null
}

/** What a profile is still missing for the listing extras (empty = complete). */
export function missingListingExtras(profile: ListingExtrasInput): Array<'avatar' | 'label' | 'email'> {
  const missing: Array<'avatar' | 'label' | 'email'> = []
  if (!profile.avatar_url) missing.push('avatar')
  if (!profile.labels || profile.labels.length < 1) missing.push('label')
  if (!profile.email_confirmed) missing.push('email')
  return missing
}

/** True when the extras do not block listing (always true until enforcement starts). */
export function meetsListingExtras(profile: ListingExtrasInput, now: Date = new Date()): boolean {
  if (!listingExtrasEnforced(now)) return true
  return missingListingExtras(profile).length === 0
}

/** Counts media items in a room: images, gallery/carousel images, audio and embeds. */
export function countRoomItems(blocks: Block[] | null | undefined): number {
  if (!Array.isArray(blocks)) return 0
  let count = 0
  for (const block of blocks) {
    const content = block?.content
    if (!content) continue
    switch (block.type) {
      case 'image':
        if (content.image?.url) count += 1
        break
      case 'gallery':
      case 'carousel':
        if (Array.isArray(content.images)) {
          count += content.images.filter((img) => img?.url).length
        }
        break
      case 'audio':
        if (content.audioUrl) count += 1
        break
      case 'embed':
        if (content.embedUrl || content.embedHtml) count += 1
        break
      default:
        break
    }
  }
  return count
}

/** First image in a room, used as the room cover on listing cards. */
export function getRoomCover(blocks: Block[] | null | undefined): string | null {
  if (!Array.isArray(blocks)) return null
  for (const block of blocks) {
    const content = block?.content
    if (!content) continue
    if (block.type === 'image' && content.image?.url) return content.image.url
    if ((block.type === 'gallery' || block.type === 'carousel') && Array.isArray(content.images)) {
      const first = content.images.find((img) => img?.url)
      if (first) return first.url
    }
  }
  return null
}

export interface ListedRoom {
  id: string
  title: string
  itemCount: number
  coverUrl: string | null
  isNsfw: boolean
  updatedAt: string | null
}

/** True when the given public rooms are enough to list the profile. */
export function meetsListingRule(rooms: Pick<ListedRoom, 'itemCount'>[]): boolean {
  return rooms.filter((room) => room.itemCount >= LISTING_MIN_ITEMS).length >= LISTING_MIN_ROOMS
}

/** Link-only/private rooms are excluded before this is called; this just shapes the row. */
export function toListedRoom(row: {
  id: string
  title: string
  blocks: Block[] | null
  is_nsfw?: boolean | null
  updated_at?: string | null
}): ListedRoom {
  return {
    id: row.id,
    title: row.title,
    itemCount: countRoomItems(row.blocks),
    coverUrl: getRoomCover(row.blocks),
    isNsfw: !!row.is_nsfw,
    updatedAt: row.updated_at ?? null,
  }
}

export interface ListedProfile {
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  is_premium: boolean
  is_nsfw: boolean
  labels: string[]
  createdAt: string | null
  /** Most recent update across the profile's public rooms. */
  lastActiveAt: string | null
  /** Public rooms only (visible = true). */
  rooms: ListedRoom[]
}

/** Public rooms the visitor is allowed to see, given their NSFW preference. */
export function visibleRooms(profile: ListedProfile, nsfwEnabled: boolean): ListedRoom[] {
  return nsfwEnabled ? profile.rooms : profile.rooms.filter((room) => !room.isNsfw)
}
