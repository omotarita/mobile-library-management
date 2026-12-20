import { createContext, useContext } from 'react'

/** Filters on the Books list. "out" = currently borrowed; "removed" = lost or damaged. */
export type BookFilter = 'all' | 'available' | 'out' | 'overdue' | 'removed'

// Routes hold only ids and plain values so they can be stored in browser
// history (the phone's back button moves between screens).
export type Route =
  | { name: 'home'; search?: string }
  | { name: 'member'; memberId: string }
  | { name: 'registerMember' }
  | { name: 'registerMemberConfirm'; memberId: string; username: string; memberName: string; adultEmailed: boolean }
  | {
      name: 'borrowConfirm'
      memberId: string
      memberUsername: string
      bookTitle: string
      bookAuthor: string
      dueDateIso: string
      totalBorrowed: number
      adultEmailed: boolean
      noteFailed?: boolean
    }
  | { name: 'returnConfirm'; memberId: string; bookTitle: string; bookAuthor: string }
  | { name: 'books'; filter?: BookFilter; search?: string }

  | { name: 'book'; bookId: string }
  | { name: 'more' }
  | { name: 'staffInvite' }
  | { name: 'staffInviteConfirm'; adminName: string; email: string; role: string }
  | { name: 'settings' }
  | { name: 'activity' }
  | { name: 'forgotPassword'; linkExpired?: boolean }
  | { name: 'resetPassword'; invite?: boolean; tokenHash?: string | null }

/** The three main sections shown in the navigation bar. */
export type Tab = 'home' | 'books' | 'more'

export function tabFor(route: Route): Tab | null {
  switch (route.name) {
    case 'home':
    case 'member':
    case 'registerMember':
    case 'registerMemberConfirm':
    case 'borrowConfirm':
    case 'returnConfirm':
      return 'home'
    case 'books':
    case 'book':
      return 'books'
    case 'more':
    case 'staffInvite':
    case 'staffInviteConfirm':
    case 'settings':
    case 'activity':
      return 'more'
    default:
      return null
  }
}

export interface RouterContextValue {
  navigate: (route: Route) => void
  /**
   * For "‹ Back" links: if the previous screen is `fallback`'s kind of screen,
   * go back in history (restoring its scroll position and filters, like the
   * phone's back button); otherwise open `fallback`.
   */
  goBack: (fallback: Route) => void
  /** Update the current screen's stored route (e.g. a chosen filter) without re-rendering. */
  replaceRoute: (route: Route) => void
}

export const RouterContext = createContext<RouterContextValue | null>(null)

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext)
  if (!ctx) throw new Error('useRouter must be used within App')
  return ctx
}
