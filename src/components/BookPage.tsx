import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { invalidateAll } from '../lib/cache'
import { formatDate, formatShortDate, isOverdue } from '../lib/format'
import { useBookDetail } from '../lib/queries'
import { supabase } from '../lib/supabase'
import { useRouter } from '../router'
import { BookStatusPill } from './BooksPage'
import BookForm from './admin/BookForm'
import LoanNoteEditor from './admin/LoanNoteEditor'
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  DetailList,
  Disclosure,
  PageHeader,
  Pill,
  SectionHeading,
  SkeletonPage,
  Tag,
} from './ui'

/** Everything about one book: who has it, its history, and admin actions. */
export default function BookPage({ bookId }: { bookId: string }) {
  const { staff } = useAuth()
  const { navigate, goBack } = useRouter()
  const isAdministrator = staff?.role === 'administrator'
  const { data, error: loadError } = useBookDetail(bookId)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [confirmStatus, setConfirmStatus] = useState<'lost' | 'damaged' | null>(null)
  const book = data?.book
  const loans = data?.loans

  const back = { label: 'Books', onClick: () => goBack({ name: 'books' }) }

  async function markStatus(status: 'lost' | 'damaged' | 'available') {
    if (!book) return
    const { error: updateError } = await supabase.from('books').update({ status }).eq('id', book.id)
    if (updateError) {
      setError('Could not update this book. Please try again.')
      return
    }
    // If the book was out on loan, close that loan too, so it doesn't stay
    // "borrowed" against the member after the book leaves circulation.
    if (status === 'lost' || status === 'damaged') {
      await supabase
        .from('borrow_records')
        .update({ returned_at: new Date().toISOString(), returned_by: staff?.id })
        .eq('book_id', book.id)
        .is('returned_at', null)
    }
    const action = status === 'lost' ? 'MARK_LOST' : status === 'damaged' ? 'MARK_DAMAGED' : 'RESTORE_BOOK'
    await supabase.from('audit_log').insert({
      admin_id: staff?.id,
      action,
      target_type: 'book',
      target_id: book.id,
      details: { unique_code: book.unique_code, title: book.title },
    })
    invalidateAll()
  }

  if (loadError) {
    return (
      <div>
        <PageHeader title="Book" back={back} />
        <Banner tone="error">{loadError}</Banner>
      </div>
    )
  }
  if (!book || !loans) return <SkeletonPage />

  if (editing) {
    return (
      <div>
        <PageHeader title="Edit book" back={{ label: book.title, onClick: () => setEditing(false) }} />
        <BookForm
          book={book}
          onDone={() => {
            setEditing(false)
            invalidateAll()
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    )
  }

  const current = loans.find((l) => !l.returned_at) ?? null
  const past = loans.filter((l) => l.returned_at)
  const overdue = current ? isOverdue(current) : false

  return (
    <div>
      <PageHeader
        back={back}
        title={book.title}
        subtitle={book.author}
        action={<BookStatusPill book={book} overdue={overdue} />}
      />

      {error && <Banner tone="error">{error}</Banner>}

      <Card className="p-4!">
        <DetailList
          items={[
            ['Code', <Tag key="c">{book.unique_code}</Tag>],
            ['Ages', `${book.min_age}–${book.max_age}`],
            ['Donor', book.donor ?? '—'],
            ['Added', formatDate(book.added_at)],
            ['Times borrowed', loans.length],
          ]}
        />
      </Card>

      {current && (
        <>
          <SectionHeading>Borrowed now</SectionHeading>
          <Card className="p-4!">
            {current.member && (
              <button
                type="button"
                onClick={() => navigate({ name: 'member', memberId: current.member!.id })}
                className="w-full flex items-center justify-between gap-3 text-left mb-2"
              >
                <span>
                  <span className="font-semibold">{current.member.name}</span>{' '}
                  <Tag>{current.member.username}</Tag>
                </span>
                <span className="text-sm font-semibold text-teal-600">Open ›</span>
              </button>
            )}
            <DetailList
              items={[
                ['Borrowed', formatShortDate(current.borrowed_at)],
                [
                  'Due',
                  <span key="d" className={overdue ? 'text-berry-600' : undefined}>
                    {formatShortDate(current.due_date)}
                    {overdue ? ' (overdue)' : ''}
                  </span>,
                ],
                ['Lent by', current.lender?.name ?? '—'],
              ]}
            />
            <div className="pt-3 text-sm">
              <LoanNoteEditor borrowRecordId={current.id} note={current.notes} />
            </div>
          </Card>
        </>
      )}

      <SectionHeading>History</SectionHeading>
      <Disclosure title={<span className="font-semibold">Past loans</span>} meta={<Pill>{past.length}</Pill>}>
        {past.length === 0 ? (
          <p className="text-sm text-ink/50">Not returned by anyone yet.</p>
        ) : (
          <ul className="divide-y divide-black/5 -my-2">
            {past.map((loan) => (
              <li key={loan.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {loan.member?.name ?? 'Unknown member'}{' '}
                  {loan.member && <Tag>{loan.member.username}</Tag>}
                </p>
                <p className="text-xs text-ink/50 mb-1">
                  {formatShortDate(loan.borrowed_at)} – {loan.returned_at ? formatShortDate(loan.returned_at) : '—'}
                  {loan.lender ? ` · lent by ${loan.lender.name}` : ''}
                </p>
                <LoanNoteEditor borrowRecordId={loan.id} note={loan.notes} />
              </li>
            ))}
          </ul>
        )}
      </Disclosure>

      {isAdministrator && (
        <>
          <SectionHeading>Manage</SectionHeading>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="ghost" onClick={() => setEditing(true)}>
              Edit details
            </Button>
            {book.status === 'lost' || book.status === 'damaged' ? (
              <Button variant="ghost" onClick={() => void markStatus('available')}>
                Restore to available
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setConfirmStatus('lost')} className="text-berry-600!">
                  Mark lost
                </Button>
                <Button variant="ghost" onClick={() => setConfirmStatus('damaged')} className="text-berry-600!">
                  Mark damaged
                </Button>
              </>
            )}
          </div>
        </>
      )}

      {confirmStatus && (
        <ConfirmDialog
          title={`Mark "${book.title}" as ${confirmStatus}?`}
          message={
            book.status === 'borrowed'
              ? "This removes it from circulation, closes the current borrower's loan, and stops overdue reminders for it. You can restore it later if this was a mistake."
              : 'This removes it from circulation and stops overdue reminders for it. You can restore it later if this was a mistake.'
          }
          confirmLabel={confirmStatus === 'lost' ? 'Mark lost' : 'Mark damaged'}
          onConfirm={() => {
            void markStatus(confirmStatus)
            setConfirmStatus(null)
          }}
          onCancel={() => setConfirmStatus(null)}
        />
      )}
    </div>
  )
}
