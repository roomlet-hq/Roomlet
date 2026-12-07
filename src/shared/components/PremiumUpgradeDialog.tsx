'use client'

import {
  X,
  Check,
  HardDrive,
  Layers,
  Video,
  Sparkles,
  Crown,
  LifeBuoy,
  Rocket,
  Film,
  type LucideIcon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import PremiumBadge from './PremiumBadge'

type Trigger = 'storage' | 'sections' | 'video' | 'background' | 'general'
type FeatureKey = 'storage' | 'sections' | 'video' | 'background' | 'badge' | 'support'

interface PremiumUpgradeDialogProps {
  isOpen: boolean
  onClose: () => void
  trigger: Trigger
  currentUsage?: {
    used?: number | string
    limit?: number | string
  }
}

const TRIGGER_MESSAGES: Record<Trigger, { title: string; description: string; icon: LucideIcon }> = {
  storage: {
    title: 'Storage Limit Reached',
    description: "You've reached your 500MB storage limit. Upgrade to Premium for 10GB of storage, 20x more space for your sections.",
    icon: HardDrive,
  },
  sections: {
    title: 'Section Limit Reached',
    description: "You've reached the limit of 50 sections. Upgrade to Premium for unlimited sections and build as many as you want.",
    icon: Layers,
  },
  video: {
    title: 'Video Blocks - Premium Only',
    description: 'Video blocks are a Premium feature. Upgrade to embed videos in your sections with custom styling and controls.',
    icon: Film,
  },
  background: {
    title: 'Video, GIF and Slideshow Backgrounds',
    description: 'Every profile can have one background image. Premium adds video and GIF backgrounds, and a slideshow of up to 5 images that fade into each other.',
    icon: Sparkles,
  },
  general: {
    title: 'Upgrade to Premium',
    description: 'Unlock the full power of Roomlet with Premium features designed for serious curators.',
    icon: Rocket,
  },
}

/** Which feature a trigger is about, so that tile can be highlighted. */
const TRIGGER_FEATURE: Partial<Record<Trigger, FeatureKey>> = {
  storage: 'storage',
  sections: 'sections',
  video: 'video',
  background: 'background',
}

const PREMIUM_FEATURES: Array<{
  key: FeatureKey
  icon: LucideIcon
  feature: string
  detail: string
  /** Tile colours: icon text + soft background, one hue per feature. */
  tone: string
}> = [
  { key: 'storage', icon: HardDrive, feature: '10GB Storage', detail: '20x more space', tone: 'bg-sky-500/15 text-sky-300' },
  { key: 'sections', icon: Layers, feature: 'Unlimited Sections', detail: 'Build endless sections', tone: 'bg-emerald-500/15 text-emerald-300' },
  { key: 'video', icon: Video, feature: 'Video Blocks', detail: 'Embed videos with style', tone: 'bg-rose-500/15 text-rose-300' },
  { key: 'background', icon: Sparkles, feature: 'Animated Backgrounds', detail: 'Video, GIF and 5-image slideshows', tone: 'bg-purple-500/15 text-purple-300' },
  { key: 'badge', icon: Crown, feature: 'Premium Badge', detail: 'Stand out as a curator', tone: 'bg-amber-500/15 text-amber-300' },
  { key: 'support', icon: LifeBuoy, feature: 'Priority Support', detail: 'Get help faster', tone: 'bg-indigo-500/15 text-indigo-300' },
]

export default function PremiumUpgradeDialog({
  isOpen,
  onClose,
  trigger,
  currentUsage,
}: PremiumUpgradeDialogProps) {
  const router = useRouter()
  const message = TRIGGER_MESSAGES[trigger]
  const HeaderIcon = message.icon
  const highlighted = TRIGGER_FEATURE[trigger]

  if (!isOpen) return null

  function handleUpgrade() {
    router.push('/premium')
    onClose()
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={message.title}
          className="relative bg-ink-raised border border-ink-line rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl pointer-events-auto animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header: glow, icon tile, then the reason the dialog opened */}
          <div className="relative overflow-hidden px-6 pt-9 pb-6 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 -top-28 h-64 bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.32),transparent_70%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 top-6 h-32 w-32 rounded-full bg-pink-500/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 top-10 h-32 w-32 rounded-full bg-sky-500/10 blur-3xl"
            />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 p-2 hover:bg-white/10 rounded-lg transition text-gray-400 hover:text-white"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>

            <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30 ring-4 ring-purple-500/10">
              <HeaderIcon size={28} aria-hidden="true" />
            </div>
            <div className="relative mb-3 flex justify-center">
              <PremiumBadge size="sm" variant="gradient" />
            </div>
            <h2 className="relative text-xl sm:text-2xl font-semibold text-white mb-2">{message.title}</h2>
            <p className="relative text-gray-400 text-sm leading-relaxed max-w-md mx-auto">
              {message.description}
            </p>

            {currentUsage && (trigger === 'storage' || trigger === 'sections') && (
              <div className="relative mt-4 inline-block px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-full text-xs">
                <span className="text-red-400 font-medium">
                  {trigger === 'storage' && `${currentUsage.used} / ${currentUsage.limit}`}
                  {trigger === 'sections' && `${currentUsage.used} / ${currentUsage.limit} sections`}
                </span>
              </div>
            )}
          </div>

          {/* Features: one colour per tile, the one this dialog is about is outlined */}
          <div className="px-6 pb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PREMIUM_FEATURES.map(({ key, icon: Icon, feature, detail, tone }) => {
                const isFocus = key === highlighted
                return (
                  <div
                    key={key}
                    className={`relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                      isFocus
                        ? 'border-purple-500/60 bg-purple-500/10'
                        : 'border-ink-line bg-black/40 hover:border-ink-line-strong'
                    }`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-white truncate">{feature}</div>
                      <div className="text-xs text-gray-500 leading-snug">{detail}</div>
                    </div>
                    {isFocus && (
                      <span className="absolute -top-2 right-3 rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Unlocks this
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Pricing */}
          <div className="px-6 pb-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-ink-line bg-black/40 p-4 text-center">
                <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">Monthly</div>
                <div className="text-3xl font-bold text-white">
                  $5<span className="text-sm font-normal text-gray-500">/mo</span>
                </div>
                <div className="mt-1 text-xs text-gray-600">Billed monthly</div>
              </div>
              <div className="relative rounded-xl border border-purple-500/50 bg-gradient-to-br from-purple-500/10 to-pink-500/10 p-4 text-center">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-purple-600 to-pink-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Save 20%
                </span>
                <div className="text-xs uppercase tracking-wide text-gray-400 mb-1">Yearly</div>
                <div className="text-3xl font-bold text-white">
                  $48<span className="text-sm font-normal text-gray-400">/yr</span>
                </div>
                <div className="mt-1 text-xs text-purple-300">Just $4/month</div>
              </div>
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
              <Check size={13} className="text-green-400" />
              Cancel anytime
            </p>
          </div>

          {/* Actions */}
          <div className="px-6 pb-6 flex flex-col-reverse sm:flex-row gap-3">
            <button
              onClick={onClose}
              className="sm:w-auto px-5 py-3 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg font-medium transition"
            >
              Maybe Later
            </button>
            <button
              onClick={handleUpgrade}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-lg font-semibold transition shadow-lg shadow-purple-500/25"
            >
              <Sparkles size={16} aria-hidden="true" />
              Upgrade to Premium
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
