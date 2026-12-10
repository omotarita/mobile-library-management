import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill in your Supabase project details.'
  )
}

// Staff (volunteers/admins) sign in via Supabase Auth (real email +
// password). Members (children) never authenticate — a signed-in staff
// member looks them up by username on their behalf. See README for the
// full access-control rationale (RLS + why members don't need accounts).
// Read what an emailed link put in the URL *before* the client initialises
// and strips it. Three shapes:
//   #access_token=…&type=recovery|invite   Supabase's default link
//   ?token_hash=…&type=recovery|invite     scanner-proof link (email template
//                                          points here; nothing is consumed
//                                          until the person clicks Continue)
//   #error_code=otp_expired                the link was bad, expired or used
const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
const queryParams = new URLSearchParams(window.location.search)

const linkType = hashParams.get('type') ?? queryParams.get('type')
export const passwordLink: { invite: boolean; tokenHash: string | null } | null =
  linkType === 'recovery' || linkType === 'invite'
    ? { invite: linkType === 'invite', tokenHash: queryParams.get('token_hash') }
    : null
export const authLinkError = hashParams.get('error_code') ?? hashParams.get('error')

if (authLinkError || queryParams.has('token_hash')) {
  window.history.replaceState(null, '', window.location.pathname)
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '')
