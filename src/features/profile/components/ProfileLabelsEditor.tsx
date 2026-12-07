'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useToast } from '@/shared/components/Toast'
import {
  MAX_LABELS,
  LABEL_MAX_LENGTH,
  validateLabel,
} from '@/shared/lib/profile-labels'

interface Props {
  initialLabels: string[]
  onSaved?: () => void
}

interface Suggestion {
  label: string
  count: number
}

/**
 * Edits the profile's labels (up to 5). Labels describe the person, for
 * example "artist" or "game dev". Saved through /api/profile/labels, which
 * re-validates everything on the server.
 */
export default function ProfileLabelsEditor({ initialLabels, onSaved }: Props) {
  const { addToast } = useToast()
  const [labels, setLabels] = useState<string[]>(initialLabels)
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const requestId = useRef(0)

  // Keep in sync if the profile is reloaded from the parent.
  useEffect(() => {
    setLabels(initialLabels)
  }, [initialLabels.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  // Suggest existing labels while typing to limit fragmentation.
  useEffect(() => {
    const q = input.trim()
    if (q.length < 1) {
      setSuggestions([])
      return
    }
    const id = ++requestId.current
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/labels?q=${encodeURIComponent(q)}`)
        if (!res.ok) return
        const data = await res.json()
        if (id === requestId.current) {
          setSuggestions(
            ((data.labels || []) as Suggestion[]).filter((s) => !labels.includes(s.label))
          )
        }
      } catch {
        // Suggestions are optional
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [input, labels])

  const save = async (next: string[]): Promise<boolean> => {
    setSaving(true)
    try {
      const res = await fetch('/api/profile/labels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ labels: next }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Failed to save labels')
        return false
      }
      setLabels(data.labels || next)
      setError(null)
      onSaved?.()
      return true
    } catch {
      setError('Failed to save labels')
      return false
    } finally {
      setSaving(false)
    }
  }

  const addLabel = async (raw: string) => {
    if (labels.length >= MAX_LABELS) {
      setError(`You can add up to ${MAX_LABELS} labels`)
      return
    }
    const result = validateLabel(raw)
    if (!result.valid || !result.label) {
      setError(result.reason || 'Invalid label')
      return
    }
    if (labels.includes(result.label)) {
      setInput('')
      return
    }
    const ok = await save([...labels, result.label])
    if (ok) {
      setInput('')
      setSuggestions([])
    } else {
      addToast('Could not save that label', 'error')
    }
  }

  const removeLabel = async (label: string) => {
    await save(labels.filter((l) => l !== label))
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-2">Labels</label>

      {labels.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {labels.map((label) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-black/50 border border-gray-700 rounded-full text-sm text-gray-200"
            >
              {label}
              <button
                type="button"
                onClick={() => removeLabel(label)}
                disabled={saving}
                aria-label={`Remove label ${label}`}
                className="text-gray-500 hover:text-white transition disabled:opacity-50"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {labels.length < MAX_LABELS && (
        <input
          type="text"
          value={input}
          maxLength={LABEL_MAX_LENGTH}
          onChange={(e) => {
            setInput(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              if (input.trim()) addLabel(input)
            }
          }}
          className="ui-field py-2.5"
          placeholder="Add a label, like artist or game dev, then press Enter"
          disabled={saving}
        />
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {suggestions.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => addLabel(s.label)}
              className="px-2.5 py-1 border border-gray-800 rounded-full text-xs text-gray-400 hover:text-white hover:border-gray-600 transition"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
      <p className="text-xs text-gray-600 mt-2">
        Up to {MAX_LABELS} labels that describe you. They help people find your profile.
      </p>
    </div>
  )
}
