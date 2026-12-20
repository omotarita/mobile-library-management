import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from '../router'
import { Banner, Button, Card, Field, PageHeader, TextInput } from './ui'

export default function ForgotPassword({ linkExpired }: { linkExpired?: boolean }) {
  const { navigate } = useRouter()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim()) return
    setLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    })
    setLoading(false)
    if (resetError) {
      setError('Could not send the email. Please wait a minute and try again.')
      return
    }
    setSent(true)
  }

  return (
    <div className="max-w-md mx-auto">
      <PageHeader title="Reset your password" back={{ label: 'Sign in', onClick: () => navigate({ name: 'home' }) }} />
      <Card>
      {linkExpired && !sent && (
        <Banner tone="warning">
          That reset link has expired or was already used. Request a new one below, then open it
          straight away — each link works once.
        </Banner>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      {sent ? (
        <Banner tone="info">
          If that email belongs to a staff account, a reset link is on its way. Open it on this
          device.
        </Banner>
      ) : (
        <form onSubmit={handleSubmit}>
          <Field label="Email" htmlFor="reset-email">
            <TextInput
              id="reset-email"
              type="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <Button type="submit" disabled={loading || !email.trim()} className="w-full">
            {loading ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      </Card>
    </div>
  )
}
