import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { useRouter } from '../router'
import { Banner, Button, Card, Field, TextInput } from './ui'

/**
 * The only sign-in in the app. Volunteers and admins sign in here; children
 * never do — a signed-in volunteer finds them by name on the Members screen.
 */
export default function SignIn() {
  const { login } = useAuth()
  const { navigate } = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) return
    setLoading(true)
    try {
      await login(email, password)
      navigate({ name: 'home' })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message === 'INVALID_CREDENTIALS') {
        setError('Incorrect email or password.')
      } else if (message === 'NOT_AUTHORIZED') {
        setError("This email isn't set up as a volunteer. Ask an administrator to invite you.")
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="text-center mt-4 mb-6">
        <div className="text-5xl mb-2" aria-hidden="true">📚</div>
        <h1 className="text-3xl font-extrabold text-coral-600">Mobile Library</h1>
        <p className="text-ink/70 mt-1">Volunteer sign-in</p>
      </div>

      <Card>
        {error && <Banner tone="error">{error}</Banner>}
        <form onSubmit={handleSubmit}>
          <Field label="Email" htmlFor="staff-email">
            <TextInput
              id="staff-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Password" htmlFor="staff-password">
            <TextInput
              id="staff-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={loading || !email.trim() || !password} className="w-full">
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <button
          type="button"
          onClick={() => navigate({ name: 'forgotPassword' })}
          className="block mx-auto mt-4 text-sm text-ink/60 underline hover:text-ink"
        >
          Forgot your password?
        </button>
      </Card>

      <p className="text-center text-sm text-ink/60 mt-6 px-4">
        Children don't sign in. Once you're signed in, find them by name to lend or return their
        books.
      </p>
    </div>
  )
}
