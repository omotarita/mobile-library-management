import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from '../router'
import { Banner, Button, Card, Field, TextInput } from './ui'

const MIN_PASSWORD_LENGTH = 6

export default function ResetPassword() {
  const { navigate } = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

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

  if (done) {
    return (
      <Card className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-1">Password updated</h1>
        <p className="text-ink/60 mb-6 text-sm">You can now sign in with your new password.</p>
        <Button className="w-full" onClick={() => navigate({ name: 'staffLogin', intent: 'admin' })}>
          Go to sign-in
        </Button>
      </Card>
    )
  }

  return (
    <Card className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-1">Choose a new password</h1>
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
          {loading ? 'Saving…' : 'Update password'}
        </Button>
      </form>
    </Card>
  )
}
