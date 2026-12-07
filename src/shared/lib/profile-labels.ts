import { containsProfanity } from './content-moderation'

/**
 * Profile labels describe the person (Artist, Game Dev, Builder), not
 * individual pieces of content. Rules mirror db/migrations/052.
 */
export const MAX_LABELS = 5
export const LABEL_MIN_LENGTH = 2
export const LABEL_MAX_LENGTH = 24

/**
 * A label becomes a filter chip on the Profiles page once this many listed
 * profiles use it. Rare labels stay on the profile but do not clutter filters.
 * Tune this as the directory grows (plan suggests 5 to 10).
 */
export const LABEL_FILTER_THRESHOLD = 5

const LABEL_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} -]*[\p{L}\p{N}]$/u

// Compared after stripping everything except letters and digits, so
// "N.S.F.W", "nsfw", "n-s-f-w" and "18 +" all collapse to the same key.
const RESERVED_EXACT = new Set([
  '18',
  '18plus',
  'eighteenplus',
  'adult',
  'adults',
  'adultonly',
  'adultsonly',
  'notsafeforwork',
])

function squash(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function isReservedLabel(raw: string): boolean {
  const key = squash(raw)
  if (key.includes('nsfw')) return true
  if (RESERVED_EXACT.has(key)) return true
  // "18+" style variants that squash to just "18" are covered above; also catch
  // anything that starts as an 18+ marker, e.g. "18+ artist".
  return /^18\s*(\+|plus)/i.test(raw.trim())
}

export function normalizeLabel(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ')
}

export interface LabelValidation {
  valid: boolean
  label?: string
  reason?: string
}

export function validateLabel(raw: unknown): LabelValidation {
  if (typeof raw !== 'string') return { valid: false, reason: 'Labels must be text' }

  const label = normalizeLabel(raw)

  if (label.length < LABEL_MIN_LENGTH) {
    return { valid: false, reason: `Labels need at least ${LABEL_MIN_LENGTH} characters` }
  }
  if (label.length > LABEL_MAX_LENGTH) {
    return { valid: false, reason: `Labels can be at most ${LABEL_MAX_LENGTH} characters` }
  }
  if (/@|https?:|www\.|:\/\/|\.[a-z]{2,}(\/|$)/i.test(label)) {
    return { valid: false, reason: 'Labels cannot contain links or email addresses' }
  }
  if (isReservedLabel(label)) {
    return { valid: false, reason: 'That label is reserved. Use the NSFW setting instead' }
  }
  if (!LABEL_PATTERN.test(label)) {
    return { valid: false, reason: 'Use letters, numbers, spaces and hyphens only' }
  }
  if (containsProfanity(label)) {
    return { valid: false, reason: 'That label contains inappropriate language' }
  }

  return { valid: true, label }
}

export interface LabelsValidation {
  valid: boolean
  labels: string[]
  reason?: string
}

/** Validates a whole list: normalises, drops duplicates, enforces the cap. */
export function validateLabels(raw: unknown): LabelsValidation {
  if (!Array.isArray(raw)) return { valid: false, labels: [], reason: 'Labels must be a list' }

  const labels: string[] = []
  for (const item of raw) {
    const result = validateLabel(item)
    if (!result.valid || !result.label) {
      return { valid: false, labels: [], reason: result.reason }
    }
    if (!labels.includes(result.label)) labels.push(result.label)
  }

  if (labels.length > MAX_LABELS) {
    return { valid: false, labels: [], reason: `You can add up to ${MAX_LABELS} labels` }
  }

  return { valid: true, labels }
}

/** Labels used by at least `threshold` of the given profiles, most used first. */
export function labelsAboveThreshold(
  labelLists: string[][],
  threshold: number = LABEL_FILTER_THRESHOLD
): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>()
  for (const list of labelLists) {
    for (const label of new Set(list)) counts.set(label, (counts.get(label) || 0) + 1)
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count >= threshold)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}
