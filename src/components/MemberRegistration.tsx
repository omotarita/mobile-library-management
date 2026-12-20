import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { invalidateAll } from '../lib/cache'
import { sendWelcomeEmail } from '../lib/email'
import { supabase } from '../lib/supabase'
import {
  USERNAME_PATTERN,
  isUsernameTaken,
  normaliseUsername,
  suggestUsername,
} from '../lib/username-generator'
import { useRouter } from '../router'
import { Banner, Button, Card, Field, PageHeader, Select, TextInput } from './ui'

const AGE_OPTIONS = Array.from({ length: 17 }, (_, i) => i + 2) // 2–18

export default function MemberRegistration() {
  const { navigate, goBack } = useRouter()
  const { staff } = useAuth()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameEdited, setUsernameEdited] = useState(false)
  const [age, setAge] = useState('')
  const [school, setSchool] = useState('')
  const [trustedAdultName, setTrustedAdultName] = useState('')
  const [trustedAdultEmail, setTrustedAdultEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Suggest a username from the child's name until the volunteer edits it.
  useEffect(() => {
    if (usernameEdited) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const suggestion = await suggestUsername(name)
        if (active) setUsername(suggestion)
      } catch {
        // Leave the field as it is; the volunteer can type one.
      }
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [name, usernameEdited])

  const usernameValid = USERNAME_PATTERN.test(normaliseUsername(username))
  const canSubmit = name.trim() && age && school.trim() && trustedAdultName.trim() && usernameValid

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!canSubmit) return
    setLoading(true)
    try {
      const finalUsername = normaliseUsername(username)
      if (await isUsernameTaken(finalUsername)) {
        setError(`The username "${finalUsername}" is already taken. Please choose another.`)
        return
      }

      const adultEmail = trustedAdultEmail.trim()
      const { data: inserted, error: insertError } = await supabase.from('members').insert({
        username: finalUsername,
        name: name.trim(),
        age: Number(age),
        school: school.trim(),
        trusted_adult_name: trustedAdultName.trim(),
        trusted_adult_email: adultEmail || null,
        registered_by: staff?.id ?? null,
      }).select('id').single()
      if (insertError || !inserted) {
        if (insertError.code === '23505') {
          setError('That username was just taken. Please choose another.')
          return
        }
        throw insertError ?? new Error('Insert returned no row')
      }

      if (staff) {
        await supabase.from('audit_log').insert({
          admin_id: staff.id,
          action: 'REGISTER_MEMBER',
          target_type: 'member',
          target_id: inserted.id,
          details: { username: finalUsername },
        })
      }

      if (adultEmail) {
        await sendWelcomeEmail({
          trustedAdultEmail: adultEmail,
          memberName: name.trim(),
          memberUsername: finalUsername,
        })
      }

      invalidateAll()
      navigate({
        name: 'registerMemberConfirm',
        memberId: inserted.id,
        username: finalUsername,
        memberName: name.trim(),
        adultEmailed: Boolean(adultEmail),
      })
    } catch {
      setError('Something went wrong registering this member. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
    <PageHeader
      title="New member"
      subtitle="A trusted adult needs to be here to give their details."
      back={{ label: 'Members', onClick: () => goBack({ name: 'home' }) }}
    />
    <Card className="p-4! sm:p-6!">
      {error && <Banner tone="error">{error}</Banner>}
      <form onSubmit={handleSubmit}>
        <Field label="Child's name" htmlFor="reg-name">
          <TextInput id="reg-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Username" htmlFor="reg-username">
          <TextInput
            id="reg-username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              setUsernameEdited(true)
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <p className="text-xs text-ink/50 mt-1">
            Suggested from the name — change it if you like. Letters and numbers only (2–20
            characters).
          </p>
          {username && !usernameValid && (
            <p className="text-xs text-berry-600 mt-1">
              Use 2–20 letters, numbers, hyphens or underscores.
            </p>
          )}
        </Field>
        <Field label="Age" htmlFor="reg-age">
          <Select id="reg-age" value={age} onChange={(e) => setAge(e.target.value)}>
            <option value="">Select age</option>
            {AGE_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="School" htmlFor="reg-school">
          <TextInput id="reg-school" value={school} onChange={(e) => setSchool(e.target.value)} />
        </Field>
        <Field label="Trusted adult's name" htmlFor="reg-adult-name">
          <TextInput
            id="reg-adult-name"
            value={trustedAdultName}
            onChange={(e) => setTrustedAdultName(e.target.value)}
          />
        </Field>
        <Field label="Trusted adult's email (optional)" htmlFor="reg-adult-email">
          <TextInput
            id="reg-adult-email"
            type="email"
            value={trustedAdultEmail}
            onChange={(e) => setTrustedAdultEmail(e.target.value)}
          />
          <p className="text-xs text-ink/50 mt-1">
            Without an email, they won't get borrow, return or overdue messages.
          </p>
        </Field>
        <Button type="submit" disabled={!canSubmit || loading} className="w-full">
          {loading ? 'Signing up…' : 'Sign up'}
        </Button>
      </form>
    </Card>
    </div>
  )
}
