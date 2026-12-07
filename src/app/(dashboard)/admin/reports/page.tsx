'use client'

import { useEffect, useState } from 'react'
import { ShieldAlert, AlertTriangle, ShieldX, Swords, Copyright, EyeOff } from 'lucide-react'
import { getSupabaseBrowserClient } from '@/shared/lib/supabase-browser'
import { isAdminBrowser } from '@/shared/lib/admin'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import ConfirmDialog from '@/shared/components/ConfirmDialog'

interface Report {
  id: string
  section_id: string
  reason: string
  status: string
  reporter_ip: string
  created_at: string
  sections?: {
    id: string
    title: string
    profiles: {
      username: string
      display_name: string | null
    }
  }
}

interface UnlistedProfile {
  username: string
  display_name: string | null
  avatar_url: string | null
  labels: string[] | null
  unlisted_at: string | null
  unlisted_reason: string | null
}

interface UnlistTarget {
  username: string
  reportId: string | null
}

interface ConfirmAction {
  type: 'unpublish' | 'delete' | null
  sectionId: string | null
  reportId: string | null
  sectionTitle?: string
}

const REASON_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  spam: { label: 'Spam', icon: <ShieldAlert className="w-4 h-4" /> },
  harassment: { label: 'Harassment', icon: <AlertTriangle className="w-4 h-4" /> },
  adult_content: { label: 'Adult Content', icon: <ShieldX className="w-4 h-4" /> },
  violence: { label: 'Violence', icon: <Swords className="w-4 h-4" /> },
  copyright: { label: 'Copyright', icon: <Copyright className="w-4 h-4" /> },
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  reviewed: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  resolved: 'bg-green-500/10 text-green-400 border-green-500/20',
  dismissed: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<string>('pending')
  const [isAdmin, setIsAdmin] = useState(false)
  const [checking, setChecking] = useState(true)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>({
    type: null,
    sectionId: null,
    reportId: null,
  })
  const [unlisted, setUnlisted] = useState<UnlistedProfile[]>([])
  const [unlistTarget, setUnlistTarget] = useState<UnlistTarget | null>(null)
  const [unlistReason, setUnlistReason] = useState('')
  const [unlistBusy, setUnlistBusy] = useState(false)
  const [directUsername, setDirectUsername] = useState('')
  const router = useRouter()

  useEffect(() => {
    checkAdminAccess()
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    if (filter === 'unlisted') fetchUnlisted()
    else fetchReports()
  }, [filter, isAdmin])

  const checkAdminAccess = async () => {
    try {
      const admin = await isAdminBrowser()
      if (!admin) {
        router.push('/dashboard')
        return
      }
      setIsAdmin(true)
    } catch (error) {
      console.error('Failed to check admin access:', error)
      router.push('/dashboard')
    } finally {
      setChecking(false)
    }
  }

  const fetchReports = async () => {
    setLoading(true)
    try {
      const supabase = getSupabaseBrowserClient()
      let query = supabase
        .from('reports')
        .select(`
          *,
          sections(
            id,
            title,
            profiles(username, display_name)
          )
        `)
        .order('created_at', { ascending: false })

      if (filter !== 'all') {
        query = query.eq('status', filter)
      }

      const { data, error } = await query

      if (error) throw error
      setReports(data as any || [])
    } catch (error) {
      console.error('Failed to fetch reports:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateReportStatus = async (reportId: string, newStatus: string) => {
    try {
      const supabase = getSupabaseBrowserClient()
      const { error } = await supabase
        .from('reports')
        .update({ status: newStatus, resolved_at: new Date().toISOString() })
        .eq('id', reportId)

      if (error) throw error
      fetchReports()
    } catch (error) {
      console.error('Failed to update report:', error)
    }
  }

  const fetchUnlisted = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/admin/profiles/listing')
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to load unlisted profiles')
      setUnlisted(data.profiles || [])
    } catch (error: any) {
      console.error('Failed to fetch unlisted profiles:', error)
      alert(error.message || 'Failed to load unlisted profiles')
    } finally {
      setLoading(false)
    }
  }

  const changeListing = async (username: string, action: 'unlist' | 'relist', reason?: string) => {
    const response = await fetch('/api/admin/profiles/listing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, action, reason }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || `Failed to ${action} profile`)
  }

  const confirmUnlist = async () => {
    if (!unlistTarget) return
    setUnlistBusy(true)
    try {
      await changeListing(unlistTarget.username, 'unlist', unlistReason.trim() || undefined)
      if (unlistTarget.reportId) await updateReportStatus(unlistTarget.reportId, 'resolved')
      setUnlistTarget(null)
      setUnlistReason('')
      setDirectUsername('')
      if (filter === 'unlisted') fetchUnlisted()
      else alert(`@${unlistTarget.username} is now unlisted`)
    } catch (error: any) {
      alert(error.message)
    } finally {
      setUnlistBusy(false)
    }
  }

  const relistProfile = async (username: string) => {
    try {
      await changeListing(username, 'relist')
      fetchUnlisted()
    } catch (error: any) {
      alert(error.message)
    }
  }

  const unpublishSection = async (sectionId: string, reportId: string) => {
    try {
      const response = await fetch(`/api/admin/sections/${sectionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unpublish' }),
      })

      const data = await response.json()
      
      if (!response.ok) {
        console.error('Unpublish failed:', data)
        throw new Error(data.error || 'Failed to unpublish')
      }

      await updateReportStatus(reportId, 'resolved')
      
      fetchReports()
    } catch (error: any) {
      console.error('Failed to unpublish section:', error)
      alert(`Failed to unpublish section: ${error.message}`)
    }
  }

  const deleteSection = async (sectionId: string, reportId: string) => {
    try {
      const response = await fetch(`/api/admin/sections/${sectionId}`, {
        method: 'DELETE',
      })

      const data = await response.json()
      
      if (!response.ok) {
        console.error('Delete failed:', data)
        throw new Error(data.error || 'Failed to delete')
      }

      await updateReportStatus(reportId, 'resolved')

      fetchReports()
    } catch (error: any) {
      console.error('Failed to delete section:', error)
      alert(`Failed to delete section: ${error.message}`)
    }
  }

  const handleConfirmAction = () => {
    if (!confirmAction.sectionId || !confirmAction.reportId) return

    if (confirmAction.type === 'unpublish') {
      unpublishSection(confirmAction.sectionId, confirmAction.reportId)
    } else if (confirmAction.type === 'delete') {
      deleteSection(confirmAction.sectionId, confirmAction.reportId)
    }
  }

  return (
    <div className="min-h-screen bg-black">
      <ConfirmDialog
        isOpen={confirmAction.type !== null}
        onClose={() => setConfirmAction({ type: null, sectionId: null, reportId: null })}
        onConfirm={handleConfirmAction}
        title={
          confirmAction.type === 'unpublish'
            ? 'Unpublish Section'
            : 'Delete Section'
        }
        message={
          confirmAction.type === 'unpublish'
            ? `Are you sure you want to unpublish "${confirmAction.sectionTitle}"? It will be hidden from public view but can be republished later.`
            : `PERMANENTLY DELETE "${confirmAction.sectionTitle}"? This action cannot be undone. Consider unpublishing instead if you want to keep the content.`
        }
        confirmText={confirmAction.type === 'unpublish' ? 'Unpublish' : 'Delete'}
        variant={confirmAction.type === 'delete' ? 'danger' : 'warning'}
      />

      {unlistTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80" onClick={() => !unlistBusy && setUnlistTarget(null)} />
          <div className="relative bg-gray-900 border border-gray-700 rounded-lg p-6 max-w-md w-full">
            <h2 className="text-xl font-serif text-white mb-2">Unlist @{unlistTarget.username}?</h2>
            <p className="text-sm text-gray-400 mb-4">
              The profile leaves the Profiles page, label pages and the sitemap. Its page keeps
              working for people with the link, and it can be relisted from the Unlisted view.
            </p>
            <textarea
              value={unlistReason}
              onChange={(e) => setUnlistReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Reason (kept for review, never shown to the owner)"
              className="w-full px-3 py-2 bg-black border border-gray-700 rounded-lg text-white text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setUnlistTarget(null)}
                disabled={unlistBusy}
                className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition text-sm"
              >
                Cancel
              </button>
              <button
                onClick={confirmUnlist}
                disabled={unlistBusy}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-60 transition text-sm"
              >
                {unlistBusy ? 'Unlisting…' : 'Unlist'}
              </button>
            </div>
          </div>
        </div>
      )}

      {checking ? (
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-gray-400">Checking permissions...</div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-serif font-semibold text-white mb-2">
            Content Reports
          </h1>
          <p className="text-gray-400">
            Review reported content, unlist profiles and relist them if they changed for the good
          </p>
        </div>

        <div className="flex gap-2 mb-6 overflow-x-auto">
          {['pending', 'reviewed', 'resolved', 'dismissed', 'all', 'unlisted'].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition whitespace-nowrap ${
                filter === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-900 text-gray-400 hover:text-white border border-gray-800'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {filter === 'unlisted' ? (
          <div>
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-6">
              <div className="text-sm text-gray-300 mb-2">
                Unlist a profile directly. It leaves the Profiles page, label pages and the sitemap;
                the profile page still works for people with the link. The owner is not notified.
              </div>
              <div className="flex gap-2 flex-wrap">
                <input
                  value={directUsername}
                  onChange={(e) => setDirectUsername(e.target.value)}
                  placeholder="username"
                  className="flex-1 min-w-[200px] px-3 py-2 bg-black border border-gray-700 rounded-lg text-white text-sm"
                />
                <button
                  disabled={!directUsername.trim()}
                  onClick={() =>
                    setUnlistTarget({
                      username: directUsername.trim().toLowerCase().replace(/^@/, ''),
                      reportId: null,
                    })
                  }
                  className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 transition text-sm"
                >
                  Unlist profile
                </button>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-12 text-gray-400">Loading unlisted profiles...</div>
            ) : unlisted.length === 0 ? (
              <div className="text-center py-12 text-gray-500">No unlisted profiles.</div>
            ) : (
              <div className="space-y-4">
                {unlisted.map((profile) => (
                  <div
                    key={profile.username}
                    className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex items-start justify-between gap-4 flex-wrap"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {profile.display_name || profile.username}{' '}
                        <span className="text-gray-500 font-normal">@{profile.username}</span>
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        Unlisted {profile.unlisted_at ? new Date(profile.unlisted_at).toLocaleString() : ''}
                      </div>
                      <div className="text-sm text-gray-300 mt-2">
                        {profile.unlisted_reason || 'No reason recorded'}
                      </div>
                      {profile.labels && profile.labels.length > 0 && (
                        <div className="text-xs text-gray-500 mt-2">{profile.labels.join(' · ')}</div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/${profile.username}`}
                        target="_blank"
                        className="px-4 py-2 border border-gray-700 text-gray-300 hover:text-white hover:border-gray-600 rounded-lg transition text-sm"
                      >
                        View profile →
                      </Link>
                      <button
                        onClick={() => relistProfile(profile.username)}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition text-sm"
                      >
                        Relist
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : loading ? (
          <div className="text-center py-12 text-gray-400">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">✅</div>
            <h3 className="text-xl font-semibold text-gray-300 mb-2">
              No {filter !== 'all' ? filter : ''} reports
            </h3>
            <p className="text-gray-500">
              {filter === 'pending' ? 'All caught up!' : 'No reports found with this status'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <div
                key={report.id}
                className="bg-gray-900 border border-gray-800 rounded-lg p-6"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="text-gray-400">
                        {REASON_LABELS[report.reason]?.icon || <AlertTriangle className="w-6 h-6" />}
                      </div>
                      <div>
                        <div className="font-semibold text-white">
                          {REASON_LABELS[report.reason]?.label || report.reason}
                        </div>
                        <div className="text-sm text-gray-500">
                          {new Date(report.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    
                    {report.sections && (
                      <div className="mt-3 p-3 bg-black rounded border border-gray-800">
                        <div className="text-sm text-gray-400 mb-1">Reported Section:</div>
                        <Link
                          href={`/s/${report.section_id}`}
                          target="_blank"
                          className="text-blue-400 hover:text-blue-300 font-medium"
                        >
                          {report.sections.title}
                        </Link>
                        <div className="text-sm text-gray-500 mt-1">
                          by @{report.sections.profiles.username}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={`px-3 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[report.status]}`}>
                    {report.status}
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  {report.status === 'pending' && (
                    <>
                      <button
                        onClick={() => updateReportStatus(report.id, 'reviewed')}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        onClick={() => updateReportStatus(report.id, 'dismissed')}
                        className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition text-sm"
                      >
                        Dismiss
                      </button>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            type: 'unpublish',
                            sectionId: report.section_id,
                            reportId: report.id,
                            sectionTitle: report.sections?.title || 'this section',
                          })
                        }
                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition text-sm"
                      >
                        Unpublish Section
                      </button>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            type: 'delete',
                            sectionId: report.section_id,
                            reportId: report.id,
                            sectionTitle: report.sections?.title || 'this section',
                          })
                        }
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm"
                      >
                        Delete Section
                      </button>
                    </>
                  )}
                  
                  {report.status === 'reviewed' && (
                    <>
                      <button
                        onClick={() => updateReportStatus(report.id, 'resolved')}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition text-sm"
                      >
                        Mark Resolved
                      </button>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            type: 'unpublish',
                            sectionId: report.section_id,
                            reportId: report.id,
                            sectionTitle: report.sections?.title || 'this section',
                          })
                        }
                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition text-sm"
                      >
                        Unpublish Section
                      </button>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            type: 'delete',
                            sectionId: report.section_id,
                            reportId: report.id,
                            sectionTitle: report.sections?.title || 'this section',
                          })
                        }
                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm"
                      >
                        Delete Section
                      </button>
                    </>
                  )}

                  {report.sections?.profiles?.username && (
                    <button
                      onClick={() =>
                        setUnlistTarget({
                          username: report.sections!.profiles.username,
                          reportId: report.id,
                        })
                      }
                      className="px-4 py-2 border border-yellow-700 text-yellow-400 hover:bg-yellow-900/30 rounded-lg transition text-sm inline-flex items-center gap-2"
                    >
                      <EyeOff className="w-4 h-4" />
                      Unlist profile
                    </button>
                  )}

                  <Link
                    href={`/s/${report.section_id}`}
                    target="_blank"
                    className="px-4 py-2 border border-gray-700 text-gray-300 hover:text-white hover:border-gray-600 rounded-lg transition text-sm"
                  >
                    View Section →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  )
}
