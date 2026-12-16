import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { Banner, Button, Card, Field, Spinner, TextInput } from '../ui'
import AdminNav from './AdminNav'

const MIN_BOOKS = 1
const MAX_BOOKS = 20

export default function Settings() {
  const { staff } = useAuth()
  const [saved, setSaved] = useState<number | null>(null)
  const [value, setValue] = useState('')
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (staff?.role !== 'administrator') return
    void (async () => {
      const { data, error } = await supabase
        .from('library_settings')
        .select('max_books_per_member')
        .maybeSingle()
      if (error || !data) {
        setMessage({ tone: 'error', text: 'Could not load settings.' })
        return
      }
      setSaved(data.max_books_per_member)
      setValue(String(data.max_books_per_member))
    })()
  }, [staff])

  if (staff?.role !== 'administrator') {
    return (
      <div>
        <AdminNav active="adminSettings" />
        <Banner tone="error">Only administrators can change settings.</Banner>
      </div>
    )
  }

  const parsed = Number(value)
  const valid = Number.isInteger(parsed) && parsed >= MIN_BOOKS && parsed <= MAX_BOOKS

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!valid || saved === null) return
    setMessage(null)
    setSaving(true)
    const { data, error } = await supabase
      .from('library_settings')
      .update({ max_books_per_member: parsed })
      .eq('id', true)
      .select('max_books_per_member')
    setSaving(false)

    if (error || !data || data.length === 0) {
      setMessage({ tone: 'error', text: 'Could not save. Only administrators can change settings.' })
      return
    }

    await supabase.from('audit_log').insert({
      admin_id: staff?.id,
      action: 'UPDATE_SETTINGS',
      target_type: 'settings',
      details: { max_books_per_member: { from: saved, to: parsed } },
    })
    setSaved(parsed)
    setMessage({ tone: 'info', text: 'Saved. The new limit applies to the next book borrowed.' })
  }

  return (
    <div>
      <AdminNav active="adminSettings" />
      <h1 className="text-2xl font-bold mb-4">Settings</h1>

      {saved === null && !message ? (
        <Spinner />
      ) : (
        <Card className="max-w-md">
          {message && <Banner tone={message.tone}>{message.text}</Banner>}
          <form onSubmit={handleSave}>
            <Field label="Maximum books a member can borrow at once" htmlFor="max-books">
              <TextInput
                id="max-books"
                type="number"
                inputMode="numeric"
                min={MIN_BOOKS}
                max={MAX_BOOKS}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              <p className="text-xs text-ink/50 mt-1">
                A whole number from {MIN_BOOKS} to {MAX_BOOKS}. Members already holding more than
                this keep their books but can't borrow more until they return some.
              </p>
            </Field>
            <Button
              type="submit"
              disabled={saving || !valid || saved === null || parsed === saved}
              className="w-full"
            >
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}
