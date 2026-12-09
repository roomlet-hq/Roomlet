'use client'

import { useEffect, useState } from 'react'

export default function VerifiedLinksSection() {
  const [data, setData] = useState<{ code: string; profileUrl: string; links: string[] } | null>(null)
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => fetch('/api/profile/links').then((r) => (r.ok ? r.json() : null)).then(setData)
  useEffect(() => { load() }, [])

  async function send(input: string, init: RequestInit) {
    setBusy(true); setMessage('')
    const res = await fetch(input, init)
    const body = await res.json().catch(() => ({}))
    if (res.ok) { setUrl(''); await load() } else setMessage(body.error || 'Something went wrong')
    setBusy(false)
  }

  if (!data) return null
  return (
    <section className="space-y-3 py-6">
      <h2 className="text-lg font-semibold">Verified links</h2>
      <p className="text-sm break-words">On your other account, add <code>{data.code}</code> to your bio, or link to {data.profileUrl} with rel=&quot;me&quot;.</p>
      {data.links.map((l) => (
        <div key={l} className="flex justify-between gap-3 text-sm">
          <span className="break-all">{l}</span>
          <button disabled={busy} onClick={() => send(`/api/profile/links?url=${encodeURIComponent(l)}`, { method: 'DELETE' })}>Remove</button>
        </div>
      ))}
      <div className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/you" className="flex-1 rounded border bg-transparent px-3 py-2 text-sm" />
        <button disabled={busy || !url} onClick={() => send('/api/profile/links', { method: 'POST', body: JSON.stringify({ url: url.trim() }) })} className="rounded border px-3 text-sm">Verify</button>
      </div>
      {message && <p role="alert" className="text-sm text-red-500">{message}</p>}
    </section>
  )
}
