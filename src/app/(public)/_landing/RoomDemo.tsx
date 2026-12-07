'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { ArrowLeft, GripVertical, Play } from 'lucide-react'
import { TERM } from '@/shared/constants/site-copy'

/**
 * Landing page demo (Landing Page Plan, section 7: "light performative").
 *
 * Server-rendered like any client component, so the sample profile is real
 * HTML before JavaScript loads; interaction is added on hydration. No animation
 * library, no images: covers are CSS gradients. Motion is limited to the switch
 * and the "visit a room" transition, and both respect prefers-reduced-motion.
 */

type DemoRoom = {
  id: string
  title: string
  items: number
  isPublic: boolean
  colors: [string, string]
  tracks?: Array<{ name: string; length: string }>
}

const INITIAL_ROOMS: DemoRoom[] = [
  { id: 'sketchbook', title: 'Sketchbook 2026', items: 24, isPublic: true, colors: ['#33415e', '#8ea2c9'] },
  { id: 'ceramics', title: 'Ceramics', items: 11, isPublic: true, colors: ['#5c4a33', '#c8b086'] },
  {
    id: 'field',
    title: 'Field recordings',
    items: 4,
    isPublic: true,
    colors: ['#24463f', '#79ab9c'],
    tracks: [
      { name: 'Rain on the studio roof', length: '3:12' },
      { name: 'Night market, Saigon', length: '5:47' },
      { name: 'Kiln cooling', length: '2:05' },
      { name: 'Ferry horn', length: '0:41' },
    ],
  },
  { id: 'comics', title: 'Unfinished comics', items: 9, isPublic: false, colors: ['#4d3550', '#b08cb4'] },
]

const TILE_ANGLES = [135, 160, 110, 200, 75, 145]

function cover(room: DemoRoom, angle = 135): CSSProperties {
  return { backgroundImage: `linear-gradient(${angle}deg, ${room.colors[0]}, ${room.colors[1]})` }
}

/** Deterministic waveform bar heights so server and client render the same markup. */
function waveform(seed: number): number[] {
  return Array.from({ length: 28 }, (_, i) => 25 + ((seed * 37 + i * 53) % 70))
}

export default function RoomDemo({ host }: { host: string }) {
  const [rooms, setRooms] = useState<DemoRoom[]>(INITIAL_ROOMS)
  const [asVisitor, setAsVisitor] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [enterOrigin, setEnterOrigin] = useState('50% 30%')

  const listRef = useRef<HTMLOListElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const focusAfterRender = useRef<string | null>(null)

  const shownRooms = asVisitor ? rooms.filter((room) => room.isPublic) : rooms
  const openRoom = rooms.find((room) => room.id === openId) ?? null
  const hiddenCount = rooms.length - rooms.filter((room) => room.isPublic).length

  // Restore focus after a reorder or a view change, since the focused element
  // can be re-mounted or moved.
  useEffect(() => {
    const selector = focusAfterRender.current
    if (!selector) return
    focusAfterRender.current = null
    frameRef.current?.querySelector<HTMLElement>(selector)?.focus()
  })

  // A visitor cannot be inside a private room.
  useEffect(() => {
    if (asVisitor && openRoom && !openRoom.isPublic) setOpenId(null)
  }, [asVisitor, openRoom])

  const moveRoom = useCallback((id: string, toIndex: number) => {
    setRooms((current) => {
      const from = current.findIndex((room) => room.id === id)
      const to = Math.max(0, Math.min(current.length - 1, toIndex))
      if (from === -1 || from === to) return current
      const next = [...current]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      setAnnouncement(`${moved.title} moved to position ${to + 1} of ${next.length}.`)
      return next
    })
  }, [])

  const toggleVisibility = (id: string) => {
    setRooms((current) =>
      current.map((room) => {
        if (room.id !== id) return room
        const isPublic = !room.isPublic
        setAnnouncement(
          isPublic ? `${room.title} is now public.` : `${room.title} is now private. Only you can see it.`
        )
        return { ...room, isPublic }
      })
    )
  }

  // Pointer drag (mouse, pen and touch). Listeners live on window so the drag
  // survives the row moving in the DOM.
  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0) return
    event.preventDefault()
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
      moveRoom(id, target)
    }
    const onEnd = () => {
      setDraggingId(null)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  const onHandleKey = (event: ReactKeyboardEvent<HTMLButtonElement>, id: string, index: number) => {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!delta) return
    event.preventDefault()
    focusAfterRender.current = `[data-handle="${id}"]`
    moveRoom(id, index + delta)
  }

  const visit = (id: string, row: HTMLElement | null) => {
    const frame = frameRef.current
    if (row && frame) {
      const top = row.getBoundingClientRect().top - frame.getBoundingClientRect().top
      setEnterOrigin(`50% ${Math.max(0, Math.round(top))}px`)
    }
    focusAfterRender.current = '[data-room-back]'
    setOpenId(id)
  }

  const leave = () => {
    focusAfterRender.current = openId ? `[data-room-open="${openId}"]` : null
    setOpenId(null)
  }

  return (
    <div>
      <div
        ref={frameRef}
        className="relative rounded-2xl border border-ink-line bg-ink-raised text-left shadow-[0_30px_80px_-40px_rgba(124,156,255,0.35)]"
      >
        {/* Address bar and view switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-line px-4 py-3">
          <span className="truncate text-sm text-gray-500">
            {host}/<span className="text-gray-300">mira</span>
          </span>
          <div role="group" aria-label="View the sample profile as" className="flex rounded-full border border-ink-line p-0.5 text-xs">
            {[
              { label: 'You', value: false },
              { label: 'A visitor', value: true },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={asVisitor === option.value}
                onClick={() => setAsVisitor(option.value)}
                className={`rounded-full px-3 py-1.5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  asVisitor === option.value ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-[25rem] p-5 sm:p-6">
          {openRoom ? (
            <div key={openRoom.id} className="room-enter" style={{ transformOrigin: enterOrigin }}>
              <button
                type="button"
                data-room-back
                onClick={leave}
                className="mb-5 inline-flex items-center gap-1.5 rounded-md text-sm text-gray-400 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ArrowLeft size={15} aria-hidden="true" />
                All {TERM.plural}
              </button>
              <div className="mb-5 flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-2xl text-white">{openRoom.title}</h3>
                <span className="shrink-0 text-sm text-gray-500">{openRoom.items} items</span>
              </div>
              {openRoom.tracks ? (
                <ul className="space-y-2">
                  {openRoom.tracks.map((track, i) => (
                    <li key={track.name} className="flex items-center gap-3 rounded-lg border border-ink-line bg-black/40 px-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={cover(openRoom)}>
                        <Play size={13} className="ml-0.5 text-white" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-gray-200">{track.name}</span>
                        <span aria-hidden="true" className="mt-1 flex h-4 items-end gap-[2px]">
                          {waveform(i + 3).map((height, bar) => (
                            <span key={bar} className="w-[3px] rounded-sm bg-gray-600" style={{ height: `${height}%` }} />
                          ))}
                        </span>
                      </span>
                      <span className="text-xs tabular-nums text-gray-500">{track.length}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="grid grid-cols-3 gap-2" aria-label={`Items in ${openRoom.title}`}>
                  {TILE_ANGLES.map((angle, i) => (
                    <li key={angle} className="aspect-square rounded-md" style={cover(openRoom, angle)}>
                      <span className="sr-only">Sample item {i + 1}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!openRoom.isPublic && (
                <p className="mt-5 text-sm text-gray-400">Only you can see this {TERM.singular}.</p>
              )}
            </div>
          ) : (
            <div>
              <div className="mb-6 flex items-center gap-4">
                <div
                  aria-hidden="true"
                  className="h-14 w-14 shrink-0 rounded-full"
                  style={{ backgroundImage: 'radial-gradient(circle at 30% 30%, #c8b086, #5c4a33 70%)' }}
                />
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-semibold text-white">Mira Okafor</h3>
                  <p className="truncate text-sm text-gray-400">Illustrator. Also pots, sounds and half-finished comics.</p>
                </div>
              </div>

              {!asVisitor && (
                <p id="room-demo-hint" className="sr-only">
                  To reorder, drag the handle, or focus it and use the up and down arrow keys.
                </p>
              )}

              <ol ref={listRef} className="space-y-2" aria-label={`${TERM.Plural} on this profile`}>
                {shownRooms.map((room, index) => (
                  <li
                    key={room.id}
                    data-room-row={room.id}
                    className={`flex items-center gap-2 rounded-xl border bg-black/50 p-2 pr-3 transition-colors ${
                      draggingId === room.id ? 'border-accent' : 'border-ink-line'
                    }`}
                  >
                    {!asVisitor && (
                      <button
                        type="button"
                        data-handle={room.id}
                        aria-label={`Reorder ${room.title}, position ${index + 1} of ${shownRooms.length}`}
                        aria-describedby="room-demo-hint"
                        onPointerDown={(event) => startDrag(event, room.id)}
                        onKeyDown={(event) => onHandleKey(event, room.id, index)}
                        className="flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-gray-600 outline-none hover:text-gray-300 focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing"
                      >
                        <GripVertical size={16} aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      data-room-open={room.id}
                      onClick={(event) => visit(room.id, event.currentTarget.closest('li'))}
                      className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        asVisitor ? 'pl-1' : ''
                      }`}
                    >
                      <span aria-hidden="true" className="h-11 w-11 shrink-0 rounded-lg" style={cover(room)} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-white">{room.title}</span>
                        <span className="block truncate text-xs text-gray-500">
                          {room.isPublic ? `${room.items} items` : 'Only you can see this'}
                        </span>
                      </span>
                    </button>

                    {!asVisitor && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={room.isPublic}
                        aria-label={`${room.title} is public`}
                        onClick={() => toggleVisibility(room.id)}
                        className="group flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span className={`hidden w-12 text-right sm:inline ${room.isPublic ? 'text-white' : 'text-gray-500'}`}>
                          {room.isPublic ? 'Public' : 'Private'}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`relative h-5 w-9 rounded-full transition-colors ${room.isPublic ? 'bg-accent' : 'bg-ink-line-strong'}`}
                        >
                          <span
                            className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white motion-safe:transition-transform ${
                              room.isPublic ? 'translate-x-[1.125rem]' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    )}
                  </li>
                ))}
              </ol>

              {asVisitor && (
                <p className="mt-4 text-sm text-gray-500">
                  {hiddenCount === 0
                    ? `Every ${TERM.singular} is public, so visitors see all of them.`
                    : `Visitors see public ${TERM.plural} only. ${hiddenCount} private ${
                        hiddenCount === 1 ? TERM.singular : TERM.plural
                      } stay hidden.`}
                </p>
              )}
              {asVisitor && shownRooms.length === 0 && (
                <p className="mt-2 text-sm text-gray-400">Switch back to You and make a {TERM.singular} public.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
