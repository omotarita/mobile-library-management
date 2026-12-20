import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { useRouter } from '../../router'
import type { AdminRole } from '../../types'
import { Banner, Button, Card, Field, PageHeader, Select, TextInput } from '../ui'


export default function AdminRegistration() {
  const { staff } = useAuth()
  const { navigate, goBack } = useRouter()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AdminRole>('volunteer')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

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

      navigate({ name: 'staffInviteConfirm', adminName: name.trim(), email: email.trim(), role })
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (staff?.role !== 'administrator') {
    return (
      <div>
        <PageHeader title="Invite" back={{ label: 'More', onClick: () => goBack({ name: 'more' }) }} />
        <Banner tone="error">Only administrators can invite volunteers and admins.</Banner>
      </div>
    )
  }

  return (
    <div>
    <PageHeader
      title="Invite a volunteer or admin"
      subtitle="They'll get an email with a link to choose their password."
      back={{ label: 'More', onClick: () => goBack({ name: 'more' }) }}
    />
    <Card className="p-4! sm:p-6!">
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
        <Button type="submit" disabled={loading || !canSubmit} className="w-full">
          {loading ? 'Sending invite…' : 'Send invite'}
        </Button>
      </form>
    </Card>
    </div>
  )
}
