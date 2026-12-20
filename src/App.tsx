import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AuthContext, fetchAdminProfile, signInStaff, signOutStaff } from './lib/auth'
import { clearCache } from './lib/cache'
import { formatDate, ordinal } from './lib/format'
import { authLinkError, passwordLink, supabase } from './lib/supabase'
import { RouterContext, tabFor, type Route } from './router'
import type { Admin } from './types'

import Layout from './components/Layout'
import SignIn from './components/SignIn'
import ForgotPassword from './components/ForgotPassword'
import ResetPassword from './components/ResetPassword'
import MembersHome from './components/MembersHome'
import MemberPage from './components/MemberPage'
import MemberRegistration from './components/MemberRegistration'
import BooksPage from './components/BooksPage'
import BookPage from './components/BookPage'
import MorePage from './components/MorePage'
import Confirmation from './components/Confirmation'
import AdminRegistration from './components/admin/AdminRegistration'
import ActivityLog from './components/admin/ActivityLog'
import Settings from './components/admin/Settings'
import { Spinner } from './components/ui'

const initialRoute: Route = passwordLink
  ? { name: 'resetPassword', invite: passwordLink.invite, tokenHash: passwordLink.tokenHash }
  : authLinkError
    ? { name: 'forgotPassword', linkExpired: true }
    : { name: 'home' }

// Screens anyone can see; everything else shows the sign-in screen until a
// volunteer is signed in.
interface HistoryState {
  route?: Route
  prev?: Route | null
  scrollY?: number
}

const PUBLIC_ROUTES: Route['name'][] = ['forgotPassword', 'resetPassword']

export default function App() {
  const [route, setRoute] = useState<Route>(initialRoute)
  const [staff, setStaff] = useState<Admin | null>(null)
  const [loading, setLoading] = useState(true)

  // Keep screens in the browser's history so the phone's back button (and
  // swipe-back) moves between screens instead of leaving the site. Each entry
  // remembers its scroll position and the screen before it.
  const pendingScroll = useRef<number | null>(null)

  const navigate = useCallback((next: Route) => {
    const state = (window.history.state ?? {}) as HistoryState
    window.history.replaceState({ ...state, scrollY: window.scrollY }, '')
    window.history.pushState({ route: next, prev: state.route ?? null, scrollY: 0 } satisfies HistoryState, '')
    setRoute(next)
    window.scrollTo(0, 0)
  }, [])

  const goBack = useCallback(
    (fallback: Route) => {
      const prev = (window.history.state as HistoryState | null)?.prev
      if (prev?.name === fallback.name) window.history.back()
      else navigate(fallback)
    },
    [navigate]
  )

  const replaceRoute = useCallback((next: Route) => {
    window.history.replaceState({ ...(window.history.state ?? {}), route: next }, '')
  }, [])

  useEffect(() => {
    window.history.scrollRestoration = 'manual'
    window.history.replaceState({ route: initialRoute, prev: null, scrollY: 0 } satisfies HistoryState, '')
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as HistoryState | null
      pendingScroll.current = state?.scrollY ?? 0
      setRoute(state?.route ?? { name: 'home' })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // After going back, return to where the screen was scrolled. Cached screens
  // render at full height straight away; otherwise retry briefly while the
  // content loads.
  useLayoutEffect(() => {
    const target = pendingScroll.current
    if (target === null) return
    pendingScroll.current = null
    let tries = 0
    let frame = 0
    const attempt = () => {
      window.scrollTo(0, target)
      const reachable = document.documentElement.scrollHeight - window.innerHeight >= target
      if (!reachable && tries++ < 60) frame = requestAnimationFrame(attempt)
    }
    attempt()
    return () => cancelAnimationFrame(frame)
  }, [route])

  useEffect(() => {
    let active = true

    async function restoreSession() {
      const { data } = await supabase.auth.getSession()
      const authUserId = data.session?.user.id
      const admin = authUserId ? await fetchAdminProfile(authUserId) : null
      if (active) {
        setStaff(admin)
        setLoading(false)
      }
    }
    void restoreSession()

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRoute((r) => (r.name === 'resetPassword' ? r : { name: 'resetPassword' }))
      if (!session) setStaff(null)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  const authValue = useMemo(
    () => ({
      staff,
      loading,
      login: async (email: string, password: string) => {
        const admin = await signInStaff(email, password)
        setStaff(admin)
        return admin
      },
      logout: async () => {
        await signOutStaff()
        clearCache()
        setStaff(null)
        navigate({ name: 'home' })
      },
    }),
    [staff, loading, navigate]
  )

  const routerValue = useMemo(() => ({ navigate, goBack, replaceRoute }), [navigate, goBack, replaceRoute])

  if (loading) {
    return <Spinner />
  }

  const needsSignIn = !staff && !PUBLIC_ROUTES.includes(route.name)

  return (
    <AuthContext.Provider value={authValue}>
      <RouterContext.Provider value={routerValue}>
        <Layout activeTab={staff ? tabFor(route) : null}>
          {needsSignIn ? <SignIn /> : renderRoute(route, navigate)}
        </Layout>
      </RouterContext.Provider>
    </AuthContext.Provider>
  )
}

function renderRoute(route: Route, navigate: (r: Route) => void) {
  switch (route.name) {
    case 'home':
      return <MembersHome initialSearch={route.search} />

    case 'forgotPassword':
      return <ForgotPassword linkExpired={route.linkExpired} />

    case 'resetPassword':
      return <ResetPassword invite={route.invite} tokenHash={route.tokenHash} />

    case 'member':
      return <MemberPage key={route.memberId} memberId={route.memberId} />

    case 'registerMember':
      return <MemberRegistration />

    case 'registerMemberConfirm':
      return (
        <Confirmation
          heading={`Welcome, ${route.username}!`}
          lines={[
            "You're now a library member!",
            <>Your username is <strong>{route.username}</strong> — tell a volunteer this when you borrow or return a book.</>,
            ...(route.adultEmailed
              ? ["We'll send confirmation of your membership details to your trusted adult."]
              : []),
          ]}
          doneLabel="Borrow a book now"
          onDone={() => navigate({ name: 'member', memberId: route.memberId })}
          secondary={{ label: 'Done', onClick: () => navigate({ name: 'home' }) }}
        />
      )

    case 'borrowConfirm':
      return (
        <Confirmation
          heading="You've borrowed a new book!"
          lines={[
            <>
              You've just borrowed your {ordinal(route.totalBorrowed)} book — "{route.bookTitle}" by{' '}
              {route.bookAuthor}!
            </>,
            ...(route.adultEmailed ? ["We've sent a confirmation to your trusted adult."] : []),
            ...(route.noteFailed
              ? ["The book is borrowed, but the note couldn't be saved. You can add it from the member's page."]
              : []),
            <>Bring the book back by <strong>{formatDate(route.dueDateIso)}</strong>.</>,
            'Happy reading!',
          ]}
          onDone={() => navigate({ name: 'home' })}
          secondary={{ label: 'Borrow another book', onClick: () => navigate({ name: 'member', memberId: route.memberId }) }}
        />
      )

    case 'returnConfirm':
      return (
        <Confirmation
          emoji="📗"
          heading="You've returned a book!"
          lines={[
            <>
              You've just returned "{route.bookTitle}" by {route.bookAuthor}!
            </>,
            'Thanks for bringing it back. We hope you loved it!',
          ]}
          onDone={() => navigate({ name: 'home' })}
          secondary={{ label: 'Borrow or return another', onClick: () => navigate({ name: 'member', memberId: route.memberId }) }}
        />
      )

    case 'books':
      return <BooksPage key={route.filter ?? 'all'} initialFilter={route.filter} initialSearch={route.search} />

    case 'book':
      return <BookPage key={route.bookId} bookId={route.bookId} />

    case 'more':
      return <MorePage />

    case 'staffInvite':
      return <AdminRegistration />

    case 'staffInviteConfirm':
      return (
        <Confirmation
          heading={`${route.adminName} has been invited!`}
          lines={[
            <>They're set up as a library <strong>{route.role}</strong>.</>,
            <>We've emailed <strong>{route.email}</strong> a link to choose their own password. Once they've set it, they can sign in with that email.</>,
          ]}
          onDone={() => navigate({ name: 'more' })}
        />
      )

    case 'settings':
      return <Settings />

    case 'activity':
      return <ActivityLog />

    default:
      return <MembersHome />
  }
}
