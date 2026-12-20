import { useState } from 'react'
import { invalidateAll } from '../../lib/cache'
import { supabase } from '../../lib/supabase'
import { TextArea, TextButton } from '../ui'

const MAX_NOTE_LENGTH = 1000

/**
 * Shows a loan's note (borrow_records.notes) with an inline editor. Used in
 * the Books list (current loan) and a member's borrow history (every loan).
 */
export default function LoanNoteEditor({
  borrowRecordId,
  note: noteFromServer,
  onSaved,
}: {
  borrowRecordId: string
  note: string | null
  onSaved?: () => void
}) {
  // Show the saved text straight away rather than waiting for the refresh.
  const [justSaved, setJustSaved] = useState<{ from: string | null; to: string | null } | null>(null)
  const note = justSaved && justSaved.from === noteFromServer ? justSaved.to : noteFromServer
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(note ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setError(null)
    setSaving(true)
    const trimmed = draft.trim()
    const { error: updateError } = await supabase
      .from('borrow_records')
      .update({ notes: trimmed || null })
      .eq('id', borrowRecordId)
    setSaving(false)
    if (updateError) {
      setError("Couldn't save the note. Please try again.")
      return
    }
    setJustSaved({ from: noteFromServer, to: trimmed || null })
    setEditing(false)
    // Notes show on both the member's and the book's pages.
    invalidateAll()
    onSaved?.()
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        {note ? (
          <span className="whitespace-pre-wrap">{note}</span>
        ) : null}
        <TextButton
          onClick={() => {
            setDraft(note ?? '')
            setEditing(true)
          }}
          className="shrink-0"
        >
          {note ? 'Edit' : '+ Add note'}
        </TextButton>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <TextArea
        rows={3}
        maxLength={MAX_NOTE_LENGTH}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        autoFocus
        className="text-sm"
      />
      {error && <p className="text-sm text-berry-600">{error}</p>}
      <div className="flex gap-3">
        <TextButton onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </TextButton>
        <button
          type="button"
          onClick={() => {
            setEditing(false)
            setError(null)
          }}
          className="text-sm font-semibold text-ink/60 hover:underline"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
