import { useMemo, useState } from 'react'
import { invalidateAll } from '../lib/cache'
import { formatShortDate } from '../lib/format'
import { useActiveLoans, useBookList, type ActiveLoan, type BookSummary } from '../lib/queries'
import { useRouter, type BookFilter } from '../router'
import BookForm from './admin/BookForm'
import { Banner, Button, EmptyState, List, ListItem, PageHeader, Pill, SkeletonList, Tag, TextInput } from './ui'

const FILTERS: { value: BookFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'out', label: 'Out' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'removed', label: 'Lost / damaged' },
]

/** All books as a searchable list; tap one to see everything about it. */
export default function BooksPage({
  initialFilter = 'all',
  initialSearch = '',
}: {
  initialFilter?: BookFilter
  initialSearch?: string
}) {
  const { navigate, replaceRoute } = useRouter()
  const { data: books, error } = useBookList()
  const { data: activeLoans } = useActiveLoans()
  const [search, setSearch] = useState(initialSearch)
  const [filter, setFilter] = useState<BookFilter>(initialFilter)
  const [adding, setAdding] = useState(false)

  const loanByBook = useMemo(() => {
    const map: Record<string, ActiveLoan> = {}
    for (const loan of activeLoans ?? []) map[loan.book_id] = loan
    return map
  }, [activeLoans])

  // Remembered so Back returns to the same filter and search.
  function updateView(next: { filter?: BookFilter; search?: string }) {
    const view = { filter, search, ...next }
    if (next.filter !== undefined) setFilter(next.filter)
    if (next.search !== undefined) setSearch(next.search)
    replaceRoute({ name: 'books', ...view })
  }

  const now = new Date()
  const isBookOverdue = (b: BookSummary) => {
    const loan = loanByBook[b.id]
    return b.status === 'borrowed' && !!loan && new Date(loan.due_date) < now
  }

  function matchesFilter(b: BookSummary, f: BookFilter): boolean {
    switch (f) {
      case 'available':
        return b.status === 'available'
      case 'out':
        return b.status === 'borrowed'
      case 'overdue':
        return isBookOverdue(b)
      case 'removed':
        return b.status === 'lost' || b.status === 'damaged'
      default:
        return true
    }
  }

  const filtered = useMemo(() => {
    if (!books) return []
    const q = search.trim().toLowerCase()
    return books.filter(
      (b) =>
        matchesFilter(b, filter) &&
        (!q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.unique_code.toLowerCase().includes(q))
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books, loanByBook, search, filter])

  if (adding) {
    return (
      <div>
        <PageHeader title="Add a book" back={{ label: 'Books', onClick: () => setAdding(false) }} />
        <BookForm
          onDone={() => {
            setAdding(false)
            invalidateAll()
          }}
          onCancel={() => setAdding(false)}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Books"
        subtitle={books ? `${books.length} in the library` : undefined}
        action={
          <Button onClick={() => setAdding(true)} className="min-h-10! py-2! px-4!">
            + Add
          </Button>
        }
      />

      <TextInput
        type="search"
        aria-label="Search books"
        placeholder="Search by title, author or code"
        value={search}
        onChange={(e) => updateView({ search: e.target.value })}
        className="mb-3"
      />

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Filter books">
        {FILTERS.map((f) => {
          const count = books ? books.filter((b) => matchesFilter(b, f.value)).length : null
          const active = filter === f.value
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => updateView({ filter: f.value })}
              aria-pressed={active}
              className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                active ? 'bg-ink text-white border-ink' : 'bg-white text-ink/70 border-ink/15 hover:bg-cream-dark'
              }`}
            >
              {f.label}
              {count !== null && <span className={active ? 'text-white/70' : 'text-ink/40'}> {count}</span>}
            </button>
          )
        })}
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      {!books ? (
        !error && <SkeletonList rows={8} />
      ) : filtered.length === 0 ? (
        <EmptyState>No books match.</EmptyState>
      ) : (
        <List>
          {filtered.map((b) => {
            const loan = loanByBook[b.id]
            const overdue = isBookOverdue(b)
            return (
              <ListItem
                key={b.id}
                onClick={() => navigate({ name: 'book', bookId: b.id })}
                trailing={<BookStatusPill book={b} overdue={overdue} />}
              >
                <p className="font-semibold truncate">{b.title}</p>
                <p className="text-sm text-ink/50 truncate">
                  {b.author} · <Tag>{b.unique_code}</Tag>
                </p>
                {b.status === 'borrowed' && loan && (
                  <p className={`text-xs mt-0.5 ${overdue ? 'text-berry-600 font-semibold' : 'text-ink/50'}`}>
                    With {loan.member?.username ?? '—'} · due {formatShortDate(loan.due_date)}
                  </p>
                )}
              </ListItem>
            )
          })}
        </List>
      )}
    </div>
  )
}

export function BookStatusPill({ book, overdue }: { book: Pick<BookSummary, 'status'>; overdue?: boolean }) {
  if (overdue) return <Pill tone="berry">Overdue</Pill>
  switch (book.status) {
    case 'available':
      return <Pill tone="teal">Available</Pill>
    case 'borrowed':
      return <Pill tone="sun">Out</Pill>
    case 'lost':
      return <Pill tone="berry">Lost</Pill>
    case 'damaged':
      return <Pill tone="berry">Damaged</Pill>
  }
}
