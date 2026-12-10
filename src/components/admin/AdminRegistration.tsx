import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { useRouter } from '../../router'
import type { AdminRole } from '../../types'
import { Banner, Button, Card, Field, Select, TextInput } from '../ui'
import AdminNav from './AdminNav'

const REGISTRATION_CODE = '9999'

export default function AdminRegistration() {
  const { staff } = useAuth()
  const { navigate } = useRouter()

  const [codeVerified, setCodeVerified] = useState(false)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AdminRole>('volunteer')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function handleCodeSubmit(e: FormEvent) {
    e.preventDefault()
    if (code.trim() === REGISTRATION_CODE) {
      setCodeVerified(true)
      setCodeError(null)
    } else {
      setCodeError('That code is incorrect.')
    }
  }

  const canSubmit = name.trim() && email.trim()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!canSubmit) return
    setLoading(true)
    try {
      const { data, error: fnError } = await supabase.functions.invoke('create-staff-account', {
        body: {
          email: email.trim(),
          name: name.trim(),
          role,
        },
      })

      if (fnError) {
        let message = 'Something went wrong. Please try again.'
        try {
          const body = await (fnError as { context?: { json: () => Promise<{ error?: string }> } }).context?.json?.()
          if (body?.error) {
            message = /duplicate|unique|already/i.test(body.error)
              ? 'That email is already registered. Please use another.'
              : body.error
          }
        } catch {
          // fall back to the generic message above
        }
        setError(message)
        return
      }

      await supabase.from('audit_log').insert({
        admin_id: staff?.id,
        action: 'REGISTER_ADMIN',
        target_type: 'admin',
        target_id: data?.admin?.id,
        details: { name: name.trim(), email: email.trim(), role },
      })

      navigate({ name: 'adminRegisterConfirm', adminName: name.trim(), email: email.trim(), role })
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (staff?.role !== 'administrator') {
    return (
      <div>
        <AdminNav active="adminRegister" />
        <Banner tone="error">Only administrators can register new admins.</Banner>
      </div>
    )
  }

  if (!codeVerified) {
    return (
      <Card className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-1">Registering a new admin?</h1>
        <p className="text-ink/60 mb-6 text-sm">Enter the admin registration code to continue.</p>
        {codeError && <Banner tone="error">{codeError}</Banner>}
        <form onSubmit={handleCodeSubmit}>
          <Field label="Registration code" htmlFor="reg-code">
            <TextInput
              id="reg-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
            />
          </Field>
          <Button type="submit" disabled={!code.trim()} className="w-full">
            Continue
          </Button>
        </form>
      </Card>
    )
  }

  return (
    <Card className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-6">New admin details</h1>
      {error && <Banner tone="error">{error}</Banner>}
      <form onSubmit={handleSubmit}>
        <Field label="Name" htmlFor="new-admin-name">
          <TextInput id="new-admin-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Contact email" htmlFor="new-admin-email">
          <TextInput id="new-admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Role" htmlFor="new-admin-role">
          <Select id="new-admin-role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
            <option value="volunteer">Volunteer</option>
            <option value="administrator">Administrator</option>
          </Select>
        </Field>
        <p className="text-xs text-ink/60 mb-4">
          We'll email them a link to choose their own password.
        </p>
        <Button type="submit" disabled={loading || !canSubmit} className="w-full">
          {loading ? 'Sending invite…' : 'Send invite'}
        </Button>
      </form>
    </Card>
  )
}
