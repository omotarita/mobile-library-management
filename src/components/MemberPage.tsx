import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { invalidateAll } from '../lib/cache'
import { sendBorrowConfirmationEmail, sendReturnConfirmationEmail } from '../lib/email'
import { firstName, formatDate, formatShortDate, isOverdue } from '../lib/format'
import { useMaxBooks, useMemberDetail } from '../lib/queries'
import { supabase } from '../lib/supabase'
import { useRouter } from '../router'
import type { Book, BorrowRecordWithBook, Member } from '../types'
import LoanNoteEditor from './admin/LoanNoteEditor'
import {
  Banner,
  Button,
  Card,
  DetailList,
  Disclosure,
  Field,
  PageHeader,
  Pill,
  SectionHeading,
  SkeletonPage,
  Tag,
  TextArea,
  TextInput,
} from './ui'

const RPC_ERROR_MESSAGES: Record<string, string> = {
  MEMBER_NOT_FOUND: 'This member could not be found. Please try again.',
  BOOK_NOT_FOUND: "We couldn't find a book with that code. Please check and try again.",
  BOOK_UNAVAILABLE: 'That book just became unavailable — someone may have borrowed it. Try another book.',
  MAX_BOOKS_REACHED: 'This member already has the maximum number of books borrowed.',
  OVERDUE_BLOCK: 'This member has overdue books. Please return them first.',
}

/**
 * Everything about one member on one screen: the books they have (open one
 * to return it), borrowing a new book, their history and their details.
 * Replaces the separate borrow, return and member-detail screens.
 */
export default function MemberPage({ memberId }: { memberId: string }) {
  const { goBack } = useRouter()
  const { data, error: loadError } = useMemberDetail(memberId)
  const maxBooks = useMaxBooks()

  const back = { label: 'Members', onClick: () => goBack({ name: 'home' }) }

  if (loadError) {
    return (
      <div>
        <PageHeader title="Member" back={back} />
        <Banner tone="error">{loadError}</Banner>
      </div>
    )
  }
  if (!data) return <SkeletonPage />
  const { member, loans } = data

  const active = loans.filter((l) => !l.returned_at)
  const past = loans.filter((l) => l.returned_at)
  const name = firstName(member.name)

  return (
    <div>
      <PageHeader
        back={back}
        title={<>Hi {name}! 👋</>}
        subtitle={
          <>
            <Tag>{member.username}</Tag> · {loans.length} {loans.length === 1 ? 'book' : 'books'} borrowed so far
          </>
        }
      />

      {active.length > 0 && (
        <>
          <SectionHeading>
            Books {name} has ({active.length})
          </SectionHeading>
          <div className="space-y-3">
            {active.map((loan) => (
              <CurrentLoan key={loan.id} loan={loan} member={member} />
            ))}
          </div>
        </>
      )}

      <SectionHeading>Borrow a book</SectionHeading>
      <BorrowPanel member={member} active={active} totalBorrowed={loans.length} maxBooks={maxBooks} />

      <SectionHeading>More about {name}</SectionHeading>
      <div className="space-y-3">
        <Disclosure title={<span className="font-semibold">Borrowing history</span>} meta={<Pill>{past.length}</Pill>}>
          {past.length === 0 ? (
            <p className="text-sm text-ink/50">No returned books yet.</p>
          ) : (
            <ul className="divide-y divide-black/5 -my-2">
              {past.map((loan) => (
                <li key={loan.id} className="py-3">
                  <PastLoan loan={loan} />
                </li>
              ))}
            </ul>
          )}
        </Disclosure>

        <Disclosure title={<span className="font-semibold">Member details</span>}>
          <DetailList
            items={[
              ['Full name', member.name],
              ['Username', member.username],
              ['Age', member.age],
              ['School', member.school],
              ['Trusted adult', member.trusted_adult_name],
              ['Their email', member.trusted_adult_email ?? '—'],
              ['Member since', formatDate(member.created_at)],
            ]}
          />
        </Disclosure>
      </div>
    </div>
  )
}

/** A book the member has now: open it to see details, add a note, or return it. */
function CurrentLoan({ loan, member }: { loan: BorrowRecordWithBook; member: Member }) {
  const { staff } = useAuth()
  const { navigate } = useRouter()
  const [note, setNote] = useState(loan.notes ?? '')
  const [noteSaved, setNoteSaved] = useState(loan.notes ?? '')
  const [savingNote, setSavingNote] = useState(false)
  const [returning, setReturning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const overdue = isOverdue(loan)
  const noteChanged = note.trim() !== noteSaved

  async function saveNote() {
    setError(null)
    setSavingNote(true)
    const trimmed = note.trim()
    const { error: updateError } = await supabase
      .from('borrow_records')
      .update({ notes: trimmed || null })
      .eq('id', loan.id)
    setSavingNote(false)
    if (updateError) {
      setError("Couldn't save the note. Please try again.")
      return
    }
    setNoteSaved(trimmed)
    invalidateAll()
  }

  async function handleReturn() {
    if (!staff) return
    setError(null)
    setReturning(true)
    try {
      const { error: rpcError } = await supabase.rpc('return_book', {
        p_borrow_record_id: loan.id,
        p_admin_id: staff.id,
      })
      if (rpcError) throw rpcError

      // The return has happened; a failed note save isn't a failed return.
      if (noteChanged) {
        const trimmed = note.trim()
        await supabase.from('borrow_records').update({ notes: trimmed || null }).eq('id', loan.id)
      }

      await sendReturnConfirmationEmail({
        trustedAdultEmail: member.trusted_adult_email,
        memberName: member.name,
        memberUsername: member.username,
        bookTitle: loan.book.title,
        bookAuthor: loan.book.author,
      })

      invalidateAll()
      navigate({ name: 'returnConfirm', memberId: member.id, bookTitle: loan.book.title, bookAuthor: loan.book.author })
    } catch {
      setError('Something went wrong returning this book. Please try again.')
      setReturning(false)
    }
  }

  return (
    <Disclosure
      title={
        <>
          <p className="font-semibold truncate">{loan.book.title}</p>
          <p className={`text-sm ${overdue ? 'text-berry-600 font-semibold' : 'text-ink/50'}`}>
            {overdue ? 'Overdue — was due ' : 'Due '}
            {formatShortDate(loan.due_date)}
          </p>
        </>
      }
      meta={overdue ? <Pill tone="berry">Overdue</Pill> : undefined}
    >
      <DetailList
        items={[
          ['Author', loan.book.author],
          ['Code', <Tag key="c">{loan.book.unique_code}</Tag>],
          ['Borrowed', formatShortDate(loan.borrowed_at)],
          ['Lent by', loan.lender?.name ?? '—'],
        ]}
      />
      <Field label="Note" htmlFor={`note-${loan.id}`}>
        <TextArea
          id={`note-${loan.id}`}
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. returned with a torn page"
        />
      </Field>
      {error && <Banner tone="error">{error}</Banner>}
      <div className="flex gap-3">
        {noteChanged && (
          <Button variant="ghost" onClick={() => void saveNote()} disabled={savingNote || returning} className="flex-1">
            {savingNote ? 'Saving…' : 'Save note'}
          </Button>
        )}
        <Button variant="secondary" onClick={() => void handleReturn()} disabled={returning} className="flex-1">
          {returning ? 'Returning…' : 'Return this book'}
        </Button>
      </div>
    </Disclosure>
  )
}

/** A returned book in the member's history; opens to show dates and the note. */
function PastLoan({ loan }: { loan: BorrowRecordWithBook }) {
  return (
    <details className="group">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate">{loan.book.title}</p>
          <p className="text-xs text-ink/50">
            Returned {loan.returned_at ? formatShortDate(loan.returned_at) : '—'}
            {loan.notes ? ' · has a note' : ''}
          </p>
        </div>
        <span aria-hidden="true" className="text-ink/30 transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="mt-2 rounded-xl bg-cream px-3 py-2">
        <DetailList
          items={[
            ['Borrowed', formatShortDate(loan.borrowed_at)],
            ['Was due', formatShortDate(loan.due_date)],
            ['Lent by', loan.lender?.name ?? '—'],
          ]}
        />
        <div className="pt-2 text-sm">
          <LoanNoteEditor borrowRecordId={loan.id} note={loan.notes} />
        </div>
      </div>
    </details>
  )
}

/** Borrowing a new book, including the limit, overdue and age checks. */
function BorrowPanel({
  member,
  active,
  totalBorrowed,
  maxBooks,
}: {
  member: Member
  active: BorrowRecordWithBook[]
  totalBorrowed: number
  maxBooks: number
}) {
  const { staff } = useAuth()
  const { navigate } = useRouter()
  const [overrideEnabled, setOverrideEnabled] = useState(false)
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ageWarning, setAgeWarning] = useState<{ title: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const name = firstName(member.name)
  const maxBooksReached = active.length >= maxBooks
  const hasOverdue = active.some(isOverdue)
  const isOverdueBlocked = hasOverdue && !overrideEnabled

  function handleBorrow(e: FormEvent) {
    e.preventDefault()
    void borrow(false)
  }

  // ageOverride: the child chose to borrow a book outside their age range
  // anyway. The database logs this in the activity log.
  async function borrow(ageOverride: boolean) {
    setError(null)
    setAgeWarning(null)
    const trimmedCode = code.trim()
    if (!trimmedCode || !staff) return
    setSubmitting(true)
    try {
      // Pre-check for a friendly, title-specific message. borrow_book
      // re-checks everything atomically, so this is only for the UI.
      const { data: book } = await supabase
        .from('books')
        .select('title, author, status, min_age, max_age')
        .ilike('unique_code', trimmedCode)
        .maybeSingle<Pick<Book, 'title' | 'author' | 'status' | 'min_age' | 'max_age'>>()

      if (!book) {
        setError(RPC_ERROR_MESSAGES.BOOK_NOT_FOUND)
        return
      }
      if (book.status !== 'available') {
        setError(RPC_ERROR_MESSAGES.BOOK_UNAVAILABLE)
        return
      }
      if (!ageOverride && (member.age < book.min_age || member.age > book.max_age)) {
        setAgeWarning({ title: book.title })
        return
      }

      const { data: record, error: rpcError } = await supabase.rpc('borrow_book', {
        p_unique_code: trimmedCode,
        p_member_id: member.id,
        p_admin_id: staff.id,
        p_override: overrideEnabled,
        p_age_override: ageOverride,
      })

      if (rpcError) {
        if (rpcError.message === 'AGE_NOT_APPROPRIATE') {
          setAgeWarning({ title: book.title })
          return
        }
        setError(RPC_ERROR_MESSAGES[rpcError.message] ?? 'Something went wrong. Please try again.')
        return
      }

      const { id: recordId, due_date: dueDateIso } = record as { id: string; due_date: string }

      // The borrow has happened; a failed note save shouldn't undo or block it.
      let noteFailed = false
      const trimmedNote = note.trim()
      if (trimmedNote) {
        const { error: noteError } = await supabase
          .from('borrow_records')
          .update({ notes: trimmedNote })
          .eq('id', recordId)
        noteFailed = Boolean(noteError)
      }

      await sendBorrowConfirmationEmail({
        trustedAdultEmail: member.trusted_adult_email,
        memberName: member.name,
        memberUsername: member.username,
        bookTitle: book.title,
        bookAuthor: book.author,
        dueDateIso,
      })

      invalidateAll()
      navigate({
        name: 'borrowConfirm',
        memberId: member.id,
        memberUsername: member.username,
        bookTitle: book.title,
        bookAuthor: book.author,
        dueDateIso,
        totalBorrowed: totalBorrowed + 1,
        adultEmailed: Boolean(member.trusted_adult_email),
        noteFailed,
      })
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (maxBooksReached) {
    return (
      <Banner tone="warning">
        {name} has {active.length} books — the most allowed at once. Return one to borrow another.
      </Banner>
    )
  }

  if (isOverdueBlocked) {
    return (
      <Card className="p-4!">
        <Banner tone="warning">{name} has an overdue book. Please return it first.</Banner>
        <Button variant="ghost" onClick={() => setOverrideEnabled(true)} className="w-full">
          Allow borrowing anyway
        </Button>
      </Card>
    )
  }

  return (
    <Card className="p-4!">
      {error && <Banner tone="error">{error}</Banner>}
      {ageWarning && (
        <Banner tone="error">
          "{ageWarning.title}" isn't age-appropriate for you.{' '}
          <button
            type="button"
            onClick={() => void borrow(true)}
            disabled={submitting}
            className="underline font-semibold hover:no-underline disabled:opacity-50"
          >
            Are you sure you're OK reading it?
          </button>
        </Banner>
      )}
      <form onSubmit={handleBorrow}>
        <Field label="Book code" htmlFor="book-code">
          <TextInput
            id="book-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="The code on the sticker, e.g. KMTRB"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono tracking-wider"
          />
        </Field>
        {showNote ? (
          <Field label="Note (optional)" htmlFor="borrow-note">
            <TextArea
              id="borrow-note"
              rows={2}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. cover already a bit worn"
              autoFocus
            />
          </Field>
        ) : (
          <button
            type="button"
            onClick={() => setShowNote(true)}
            className="mb-4 text-sm font-semibold text-teal-600 hover:underline"
          >
            + Add a note
          </button>
        )}
        {overrideEnabled && (
          <p className="text-xs text-berry-600 mb-3">Borrowing allowed despite an overdue book.</p>
        )}
        <Button type="submit" disabled={submitting || !code.trim()} className="w-full">
          {submitting ? 'Borrowing…' : 'Borrow this book'}
        </Button>
      </form>
    </Card>
  )
}
