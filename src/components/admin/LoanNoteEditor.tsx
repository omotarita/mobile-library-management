import { useState } from 'react'
import { invalidateAll } from '../../lib/cache'
import { supabase } from '../../lib/supabase'
import { TextArea } from '../ui'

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
        <button
          type="button"
          onClick={() => {
            setDraft(note ?? '')
            setEditing(true)
          }}
          className={`shrink-0 font-semibold hover:underline ${note ? 'text-teal-600 text-xs' : 'text-ink/40'}`}
        >
          {note ? 'Edit' : '+ Add note'}
        </button>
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
      {error && <p className="text-xs text-berry-600">{error}</p>}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="text-teal-600 font-semibold hover:underline disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false)
            setError(null)
          }}
          className="text-ink/50 hover:underline"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
