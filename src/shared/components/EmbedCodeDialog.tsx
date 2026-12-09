'use client'

import { useEffect, useState } from 'react'
import { X, Copy, Check, Code } from 'lucide-react'
import { useToast } from './Toast'
import { SITE_URL } from '@/shared/lib/site-url'

interface EmbedCodeDialogProps {
  isOpen: boolean
  onClose: () => void
  sectionId: string
  sectionTitle: string
  /** When false, shows a notice: private sections cannot be embedded or opened. */
  isPublic?: boolean
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export default function EmbedCodeDialog({ isOpen, onClose, sectionId, sectionTitle, isPublic = true }: EmbedCodeDialogProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [width, setWidth] = useState('100%')
  const [height, setHeight] = useState('600')
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)
  const { addToast } = useToast()

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const link = `${SITE_URL}/s/${sectionId}`
  const embedUrl = `${SITE_URL}/embed/${sectionId}?theme=${theme}`
  const w = /^\d+(px|%)?$/.test(width.trim()) ? width.trim() : '100%'
  const embedCode = `<iframe src="${embedUrl}" width="${w}" height="${Number(height) || 600}" style="border:0" allowfullscreen title="${esc(sectionTitle)}"></iframe>`

  const copy = async (text: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(kind)
      addToast(kind === 'link' ? 'Link copied' : 'Embed code copied', 'success')
      setTimeout(() => setCopied(null), 2000)
    } catch {
      addToast('Could not copy', 'error')
    }
  }

  const CopyIcon = ({ kind }: { kind: 'link' | 'code' }) => (copied === kind ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Share section" className="ui-card w-full max-w-lg space-y-5 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-white">Share &ldquo;{sectionTitle}&rdquo;</h2>
            <p className="text-sm text-gray-400">Copy the link, or embed it on your website or Notion.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="ui-btn-ghost ui-btn-sm shrink-0"><X size={16} aria-hidden="true" /></button>
        </div>

        {!isPublic && <p role="status" className="rounded-lg border border-yellow-900/50 px-3 py-2 text-sm text-yellow-200">This section is private. Make it public for these to work.</p>}

        <div>
          <label className="ui-label">Link</label>
          <div className="flex gap-2">
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="ui-field min-w-0 flex-1 text-sm" />
            <button type="button" onClick={() => copy(link, 'link')} className="ui-btn-secondary ui-btn-sm shrink-0"><CopyIcon kind="link" /> Copy</button>
          </div>
        </div>

        <div className="space-y-3 border-t border-ink-line pt-5">
          <h3 className="flex items-center gap-2 text-sm font-medium text-white"><Code size={14} aria-hidden="true" /> Embed</h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="ui-label">Theme</label>
              <select value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')} className="ui-field text-sm">
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>
            <div>
              <label className="ui-label">Width</label>
              <input value={width} onChange={(e) => setWidth(e.target.value)} className="ui-field text-sm" placeholder="100%" />
            </div>
            <div>
              <label className="ui-label">Height (px)</label>
              <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="ui-field text-sm" placeholder="600" />
            </div>
          </div>
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-ink-line bg-ink-field p-3 text-xs text-gray-300"><code>{embedCode}</code></pre>
          <div className="flex items-center justify-between gap-3">
            <a href={embedUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-gray-400 underline hover:text-white">Preview</a>
            <button type="button" onClick={() => copy(embedCode, 'code')} className="ui-btn-primary ui-btn-sm"><CopyIcon kind="code" /> Copy embed code</button>
          </div>
        </div>
      </div>
    </div>
  )
}
