// Invites a new staff (admin/volunteer): a real Supabase Auth user plus the
// matching `admins` row. Nobody sets the new person's password — Supabase
// emails them an invite link (delivered via Resend once custom SMTP is
// configured, see README) and they choose their own password on arrival.
//
// Runs server-side with the service-role key so it can invite auth users and
// — importantly — so it does NOT touch the calling browser's session. If the
// client called `supabase.auth.signUp()` directly instead, it would swap the
// browser's active session to the brand-new account, silently logging out
// the administrator who's in the middle of registering someone else.
//
// The caller must be a signed-in, active *administrator* — verified below by
// checking the Authorization header they're invoked with.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Where the invite email's link sends the new person. Only origins on this
// list are honoured, so a caller can't point invites at another site.
const SITE_URL = Deno.env.get('SITE_URL') ?? 'https://library.itaand.co'
const ALLOWED_ORIGINS = [SITE_URL, 'http://localhost:5173']

interface RequestBody {
  email: string
  name: string
  role: 'administrator' | 'volunteer'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Not authenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const callerClient = createClient(supabaseUrl, serviceRoleKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: callerData, error: callerError } = await callerClient.auth.getUser()
  if (callerError || !callerData?.user) {
    return new Response(JSON.stringify({ error: 'Not authenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Only active administrators may add staff. Without this check any signed-in
  // volunteer could call this function directly and create an administrator.
  const admin = createClient(supabaseUrl, serviceRoleKey)
  const { data: callerAdmin } = await admin
    .from('admins')
    .select('role, status')
    .eq('auth_user_id', callerData.user.id)
    .maybeSingle()
  if (callerAdmin?.role !== 'administrator' || callerAdmin.status !== 'active') {
    return new Response(JSON.stringify({ error: 'Only administrators can register staff' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { email, name, role } = (await req.json()) as RequestBody
  if (!email || !name || !role) {
    return new Response(JSON.stringify({ error: 'Missing required fields' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const origin = req.headers.get('Origin') ?? ''
  const redirectTo = ALLOWED_ORIGINS.includes(origin) ? origin : SITE_URL

  const { data: created, error: createError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
  })
  if (createError || !created?.user) {
    return new Response(JSON.stringify({ error: createError?.message ?? 'Could not create account' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const { data: inserted, error: insertError } = await admin
    .from('admins')
    .insert({
      auth_user_id: created.user.id,
      name,
      email,
      role,
      status: 'active',
    })
    .select()
    .single()

  if (insertError) {
    // Roll back the auth user so a failed registration doesn't leave an
    // orphaned account.
    await admin.auth.admin.deleteUser(created.user.id)
    return new Response(JSON.stringify({ error: insertError.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ admin: inserted }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
