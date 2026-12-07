/**
 * Site and landing page copy, kept in one file so the term for a room and the
 * headline can be changed in one place (Landing Page Plan, sections 5 and 11).
 *
 * Term: "room" (open question 1). It matches the brand and the plan's own
 * sub-line. The dashboard still says "Section"; rename it there when the term
 * is confirmed, so the product and this page use the same word.
 *
 * Copy rules (plan section 5): no "no likes" or "no algorithm" claims, keep
 * "private until you choose" prominent, never use NSFW as bait.
 */

export const TERM = {
  singular: 'room',
  plural: 'rooms',
  Singular: 'Room',
  Plural: 'Rooms',
} as const

/** Used as the home page title (absolute, no "| Roomlet" suffix) and the site default. */
export const SITE_TITLE = 'Roomlet: One profile for everything you make'

export const SITE_DESCRIPTION = `Put your art, projects and everything else in one profile. Organize it into ${TERM.plural} and choose what is public. Free to start.`

export const LANDING = {
  hero: {
    headline: 'One profile for everything you make.',
    subline: `Art, photos, music, writing and projects, organized into ${TERM.plural} that are easy to walk through. Every ${TERM.singular} stays private until you choose to share it.`,
    primary: 'Create your profile',
    secondary: 'Browse profiles',
  },

  demo: {
    caption: `A sample profile. Switch a ${TERM.singular} between public and private, reorder ${TERM.plural}, or open one.`,
  },

  values: [
    {
      title: 'Everything in one place',
      body: `Images, galleries, audio, embeds, text and links. Give each part of your work its own ${TERM.singular} instead of scattering it across apps.`,
    },
    {
      title: 'Private until you choose',
      body: `New ${TERM.plural} start private and only you can see them. Make one public when it is ready, and visitors see only what you shared.`,
    },
    {
      title: 'No feed to compete in',
      body: `Your profile is not a stream of posts. Visitors walk through your ${TERM.plural} in the order you set.`,
    },
  ],


  steps: {
    title: 'How it works',
    items: [
      { title: 'Add your work', body: 'Upload images in bulk, or add audio, embeds, text and links.' },
      {
        title: `Organize it into ${TERM.plural}`,
        body: `One ${TERM.singular} per project, series or interest. Reorder them whenever you like.`,
      },
      {
        title: 'Share what you want',
        body: `Make a ${TERM.singular} public and it appears on your profile. The rest stays private.`,
      },
    ],
  },

  faq: {
    title: 'Questions',
    // Numbers mirror SECTION_LIMITS.FREE_TIER (section-limits.ts) and
    // STORAGE_LIMITS.FREE_TIER (storage-quota.ts). Update both together.
    items: [
      {
        q: 'Is it free?',
        a: `Yes. A free account includes up to 50 ${TERM.plural} and 500 MB of storage.`,
      },
      {
        q: 'Can I keep things private?',
        a: `Yes. Every new ${TERM.singular} starts private and only you can see it. You choose which ${TERM.plural} appear on your profile, and you can make one private again at any time.`,
      },
      {
        q: 'What are the content rules?',
        a: `Share work that is yours to share. Adult artwork is allowed when it is marked NSFW: it is hidden from logged-out visitors and from anyone who has not turned it on and confirmed they are 18 or older. The full rules are in the Terms.`,
        link: { href: '/terms', label: 'Read the Terms' },
      },
      {
        q: 'Can I delete my account and files?',
        a: `Yes. Deleting your account in Account settings removes your profile, your ${TERM.plural} and every file you uploaded.`,
      },
    ],
  },

  closing: {
    title: 'Give your work a home.',
    subline: `Start with one ${TERM.singular}. Nothing is public until you say so.`,
    primary: 'Create your profile',
  },
} as const
