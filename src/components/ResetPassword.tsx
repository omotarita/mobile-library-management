import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from '../router'
import { Banner, Button, Card, Field, TextInput } from './ui'

const MIN_PASSWORD_LENGTH = 6

export default function ResetPassword({
  invite = false,
  tokenHash = null,
}: {
  invite?: boolean
  tokenHash?: string | null
}) {
  const { navigate } = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // A token_hash link isn't redeemed until the person clicks Continue, so an
  // email scanner that merely fetches the URL can't use the link up.
  const [needsConfirm, setNeedsConfirm] = useState(Boolean(tokenHash))

  async function redeemLink() {
    if (!tokenHash) return
    setError(null)
    setLoading(true)
    const { error: otpError } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: invite ? 'invite' : 'recovery',
    })
    setLoading(false)
    if (otpError) {
      navigate({ name: 'forgotPassword', linkExpired: true })
      return
    }
    setNeedsConfirm(false)
  }

  const valid = password.length >= MIN_PASSWORD_LENGTH && password === confirm

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setError(null)
    setLoading(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) {
      setError(
        'Could not update your password. The link may have expired — request a new one from the sign-in page.'
      )
      return
    }
    // Sign out so the new password is used for the next sign-in, and the
    // recovery session doesn't linger as a staff session.
    await supabase.auth.signOut()
    setDone(true)
  }

  const heading = invite ? 'Welcome! Set your password' : 'Choose a new password'

  if (needsConfirm) {
    return (
      <Card className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-1">{heading}</h1>
        <p className="text-ink/60 mb-6 text-sm">
          {invite
            ? "You've been invited to the mobile library team."
            : 'Confirm to continue resetting your password.'}
        </p>
        <Button className="w-full" onClick={redeemLink} disabled={loading}>
          {loading ? 'Checking…' : 'Continue'}
        </Button>
      </Card>
    )
  }

  if (done) {
    return (
      <Card className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-1">{invite ? 'Password set' : 'Password updated'}</h1>
        <p className="text-ink/60 mb-6 text-sm">You can now sign in with your {invite ? '' : 'new '}password.</p>
        <Button className="w-full" onClick={() => navigate({ name: 'staffLogin', intent: 'admin' })}>
          Go to sign-in
        </Button>
      </Card>
    )
  }

  return (
    <Card className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-1">{heading}</h1>
      <p className="text-ink/60 mb-6 text-sm">At least {MIN_PASSWORD_LENGTH} characters.</p>
      {error && <Banner tone="error">{error}</Banner>}
      <form onSubmit={handleSubmit}>
        <Field label="New password" htmlFor="new-password">
          <TextInput
            id="new-password"
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Confirm new password" htmlFor="new-password-confirm">
          <TextInput
            id="new-password-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        {password && password.length < MIN_PASSWORD_LENGTH && (
          <p className="text-xs text-berry-600 mb-3">
            Password must be at least {MIN_PASSWORD_LENGTH} characters.
          </p>
        )}
        {confirm && password !== confirm && (
          <p className="text-xs text-berry-600 mb-3">Passwords don't match.</p>
        )}
        <Button type="submit" disabled={loading || !valid} className="w-full">
          {loading ? 'Saving…' : invite ? 'Set password' : 'Update password'}
        </Button>
      </form>
    </Card>
  )
}
