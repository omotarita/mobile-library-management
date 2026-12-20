import type { ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import { useRouter, type Route, type Tab } from '../router'

const TABS: { tab: Tab; label: string; route: Route; icon: ReactNode }[] = [
  {
    tab: 'home',
    label: 'Members',
    route: { name: 'home' },
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" strokeLinecap="round" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M17 14.5c2.6 0 4.5 1.9 4.5 4.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    tab: 'books',
    label: 'Books',
    route: { name: 'books' },
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" strokeLinejoin="round" />
        <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    tab: 'more',
    label: 'More',
    route: { name: 'more' },
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
      </svg>
    ),
  },
]

export default function Layout({ children, activeTab }: { children: ReactNode; activeTab: Tab | null }) {
  const { navigate } = useRouter()
  const { staff } = useAuth()

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-30 bg-coral-500 text-white shadow-sm pt-[env(safe-area-inset-top)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate({ name: 'home' })}
            className="flex items-center gap-2 text-lg font-bold tracking-tight"
          >
            <span aria-hidden="true">📚</span>
            <span>Mobile Library</span>
          </button>

          {staff && (
            <nav className="hidden sm:flex items-center gap-1 ml-4" aria-label="Main">
              {TABS.map((t) => (
                <button
                  key={t.tab}
                  type="button"
                  onClick={() => navigate(t.route)}
                  aria-current={activeTab === t.tab ? 'page' : undefined}
                  className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                    activeTab === t.tab ? 'bg-coral-700' : 'hover:bg-coral-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          )}

          {staff && (
            <button
              type="button"
              onClick={() => navigate({ name: 'registerMember' })}
              className="ml-auto text-sm font-semibold bg-white text-coral-600 hover:bg-coral-50 transition-colors px-3 py-1.5 rounded-full whitespace-nowrap"
            >
              + New member
            </button>
          )}
        </div>
      </header>

      {/* Bottom space matches the phone tab bar's height exactly, so short pages don't scroll. */}
      <main
        className={`flex-1 w-full max-w-3xl mx-auto px-4 pt-4 ${
          staff ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-8' : 'pb-8'
        }`}
      >
        {children}
      </main>

      {staff && (
        <nav
          className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-ink/10 pb-[env(safe-area-inset-bottom)]"
          aria-label="Main"
        >
          <div className="grid grid-cols-3">
            {TABS.map((t) => (
              <button
                key={t.tab}
                type="button"
                onClick={() => navigate(t.route)}
                aria-current={activeTab === t.tab ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 pt-2 pb-2 text-xs font-semibold ${
                  activeTab === t.tab ? 'text-coral-600' : 'text-ink/60'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
