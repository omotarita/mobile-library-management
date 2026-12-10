// Edge function (staff sign-in required) invoked from the browser (via
// `supabase.functions.invoke('send-email', ...)`) for every user-triggered
// email: member registration, borrow confirmation, return confirmation,
// and new-admin welcome. The daily overdue/due-soon reminders are sent
// separately by the check-overdue function, which shares the same Resend
// wrapper but isn't triggered from the browser.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { sendEmail } from '../_shared/resend.ts'
import { corsHeaders } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  }

  // The public anon key alone must not be able to send email from this
  // domain: require a signed-in staff session (a real user JWT, which the
  // anon key is not).
  const authHeader = req.headers.get('Authorization')
  const caller = authHeader
    ? await createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
        .auth.getUser()
    : null
  if (!caller?.data?.user) {
    return new Response(JSON.stringify({ error: 'Not authenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const { to, subject, body } = await req.json()
    if (!to || !subject || !body) {
      return new Response(JSON.stringify({ error: 'Missing to/subject/body' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    await sendEmail({ to, subject, body })
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
