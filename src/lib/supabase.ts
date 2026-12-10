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
// Read what the email link put in the URL *before* the client initialises
// and strips it: a password-recovery link (type=recovery) or an error such as
// an expired link (error_code=otp_expired).
const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
export const arrivedViaRecoveryLink = hashParams.get('type') === 'recovery'
export const authLinkError = hashParams.get('error_code') ?? hashParams.get('error')
if (authLinkError) {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '')
