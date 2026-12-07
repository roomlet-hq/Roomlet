import type { Metadata } from 'next'
import Link from 'next/link'
import { LANDING, SITE_DESCRIPTION, SITE_TITLE } from '@/shared/constants/site-copy'
import { SITE_HOST } from '@/shared/lib/site-url'
import AuthRedirect from '@/shared/components/AuthRedirect'
import RoomDemo from './_landing/RoomDemo'

export const metadata: Metadata = {
  // Absolute: the title already names Roomlet, so the "%s | Roomlet" template must not apply.
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
}

const primaryButton =
  'inline-flex items-center justify-center rounded-lg bg-white px-7 py-3.5 text-base font-semibold text-black outline-none transition hover:bg-gray-200 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-black'
const secondaryButton =
  'inline-flex items-center justify-center rounded-lg border border-ink-line-strong px-7 py-3.5 text-base font-medium text-white outline-none transition hover:border-gray-400 focus-visible:ring-2 focus-visible:ring-accent'
const sectionShell = 'mx-auto max-w-6xl px-6'
const footerLink = 'text-gray-400 outline-none transition hover:text-white focus-visible:text-white focus-visible:underline'

/**
 * Landing page (see "Roomlet Landing Page Plan"). Fully static and SFW: it
 * makes no database query and shows no real profiles, so no NSFW profile, room
 * or link can reach it. The only client code is the demo and the logged-in
 * redirect. Real profiles are one click away via "Browse profiles".
 */
export default function HomePage() {
  return (
    <>
      {/* Logged-in visitors go to the Profiles page */}
      <AuthRedirect />

      <main className="min-h-screen bg-black text-white">
        {/* Hero and demo */}
        <section className={`${sectionShell} grid grid-cols-1 items-center gap-14 pb-24 pt-16 md:pt-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16`}>
          <div className="max-w-xl">
            <h1 className="font-serif text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.25rem]">
              {LANDING.hero.headline}
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-gray-400 sm:text-xl">{LANDING.hero.subline}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className={primaryButton}>
                {LANDING.hero.primary}
              </Link>
              <Link href="/creators" className={secondaryButton}>
                {LANDING.hero.secondary}
              </Link>
            </div>
          </div>

          <div>
            <RoomDemo host={SITE_HOST} />
            <p className="mt-4 text-sm text-gray-500">{LANDING.demo.caption}</p>
          </div>
        </section>

        {/* Three value points */}
        <section className="border-t border-ink-line">
          <div className={`${sectionShell} grid gap-10 py-20 md:grid-cols-3 md:gap-12`}>
            {LANDING.values.map((value) => (
              <div key={value.title}>
                <h2 className="font-serif text-2xl text-white">{value.title}</h2>
                <p className="mt-3 leading-relaxed text-gray-400">{value.body}</p>
              </div>
            ))}
          </div>
        </section>


        {/* How it works: a real sequence, so the steps are numbered */}
        <section className="border-t border-ink-line">
          <div className={`${sectionShell} py-20`}>
            <h2 className="font-serif text-3xl text-white">{LANDING.steps.title}</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
              {LANDING.steps.items.map((step, i) => (
                <li key={step.title} className="flex gap-5">
                  <span aria-hidden="true" className="font-serif text-4xl leading-none text-accent">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                    <p className="mt-2 leading-relaxed text-gray-400">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ: native details/summary, no JavaScript */}
        <section className="border-t border-ink-line">
          <div className="mx-auto max-w-3xl px-6 py-20">
            <h2 className="font-serif text-3xl text-white">{LANDING.faq.title}</h2>
            <div className="mt-8 divide-y divide-ink-line border-y border-ink-line">
              {LANDING.faq.items.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium text-white outline-none focus-visible:text-accent [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span aria-hidden="true" className="text-2xl font-light text-gray-500 motion-safe:transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <div className="pb-6 pr-10 leading-relaxed text-gray-400">
                    <p>{item.a}</p>
                    {'link' in item && item.link && (
                      <Link href={item.link.href} className="mt-3 inline-block text-gray-200 underline underline-offset-4 hover:text-white">
                        {item.link.label}
                      </Link>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="border-t border-ink-line">
          <div className={`${sectionShell} py-24`}>
            <h2 className="font-serif text-4xl font-semibold tracking-tight text-white sm:text-5xl">{LANDING.closing.title}</h2>
            <p className="mt-4 text-lg text-gray-400">{LANDING.closing.subline}</p>
            <Link href="/signup" className={`${primaryButton} mt-8`}>
              {LANDING.closing.primary}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink-line bg-black">
        <div className={`${sectionShell} flex flex-col gap-4 py-8 text-sm md:flex-row md:items-center md:justify-between`}>
          <p className="text-gray-500">© {new Date().getFullYear()} Roomlet</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/creators" className={footerLink}>Profiles</Link>
            <Link href="/terms" className={footerLink}>Terms</Link>
            <Link href="/terms#privacy" className={footerLink}>Privacy</Link>
            <Link href="/login" className={footerLink}>Log in</Link>
            <Link href="/signup" className={footerLink}>Sign up</Link>
          </nav>
        </div>
      </footer>
    </>
  )
}
