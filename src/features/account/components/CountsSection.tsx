'use client'

import { useState } from 'react'
import SettingsCard, { FormError } from './SettingsCard'

interface CountChanges {
  show_view_count_public?: boolean
  show_bookmark_count_owner?: boolean
}

interface Props {
  showViewCountPublic: boolean
  showBookmarkCountOwner: boolean
  onChanged: (changes: CountChanges) => void
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  disabled: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label className="flex items-start justify-between gap-6 py-3 cursor-pointer">
      <span>
        <span className="block text-sm text-white">{label}</span>
        <span className="block text-sm text-gray-400 mt-0.5">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-white"
      />
    </label>
  )
}

export default function CountsSection({ showViewCountPublic, showBookmarkCountOwner, onChanged }: Props) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (changes: CountChanges) => {
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Could not save this setting')
      }
      onChanged(changes)
    } catch (err: any) {
      setError(err.message || 'Could not save this setting')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsCard
      title="Counts"
      description="You always see how many views your sections get. Visitors never see bookmark counts."
    >
      <div className="divide-y divide-ink-line">
        <Toggle
          label="Show me bookmark counts"
          hint="Shows how many people bookmarked each section, on your own profile."
          checked={showBookmarkCountOwner}
          disabled={saving}
          onChange={(next) => save({ show_bookmark_count_owner: next })}
        />
        <Toggle
          label="Let visitors see view counts"
          hint="Off by default. When on, each section shows its view count to everyone."
          checked={showViewCountPublic}
          disabled={saving}
          onChange={(next) => save({ show_view_count_public: next })}
        />
      </div>
      <div className="mt-3">
        <FormError message={error} />
      </div>
    </SettingsCard>
  )
}
