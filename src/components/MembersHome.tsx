import { useMemo, useState } from 'react'
import { useActiveLoans, useMemberList } from '../lib/queries'
import { useRouter } from '../router'
import { Banner, Button, Card, EmptyState, List, ListItem, PageHeader, Pill, Skeleton, SkeletonList, Tag, TextInput } from './ui'

/**
 * Home screen once signed in: find the child who's visiting, then tap them to
 * lend or return books. Replaces the old username lookup, members table and
 * dashboard.
 */
export default function MembersHome({ initialSearch = '' }: { initialSearch?: string }) {
  const { navigate, replaceRoute } = useRouter()
  const { data: members, error: membersError } = useMemberList()
  const { data: activeLoans } = useActiveLoans()
  const [search, setSearch] = useState(initialSearch)
  const error = membersError

  const { outByMember, overdueMembers, overdueBooks } = useMemo(() => {
    const out: Record<string, number> = {}
    const overdue = new Set<string>()
    let overdueLoans = 0
    const now = new Date()
    for (const loan of activeLoans ?? []) {
      out[loan.member_id] = (out[loan.member_id] ?? 0) + 1
      if (new Date(loan.due_date) < now) {
        overdue.add(loan.member_id)
        overdueLoans++
      }
    }
    return { outByMember: out, overdueMembers: overdue, overdueBooks: overdueLoans }
  }, [activeLoans])

  function updateSearch(value: string) {
    setSearch(value)
    // Remembered so Back returns to the same search.
    replaceRoute({ name: 'home', search: value })
  }

  const filtered = useMemo(() => {
    if (!members) return []
    const q = search.trim().toLowerCase()
    if (!q) return members
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.school.toLowerCase().includes(q)
    )
  }, [members, search])

  const booksOut = Object.values(outByMember).reduce((a, b) => a + b, 0)
  const overdueCount = overdueBooks

  return (
    <div>
      <PageHeader title="Members" subtitle="Find who's visiting to lend or return their books." />

      {!activeLoans ? (
        <div className="grid grid-cols-2 gap-3 mb-4" aria-hidden="true">
          <Skeleton className="h-[88px] rounded-2xl" />
          <Skeleton className="h-[88px] rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <button type="button" onClick={() => navigate({ name: 'books', filter: 'out' })} className="text-left">
            <Card className="p-4! hover:shadow-md transition-shadow">
              <p className="text-3xl font-extrabold text-teal-600">{booksOut}</p>
              <p className="text-ink/60 text-sm">books out ›</p>
            </Card>
          </button>
          <button type="button" onClick={() => navigate({ name: 'books', filter: 'overdue' })} className="text-left">
            <Card className="p-4! hover:shadow-md transition-shadow">
              <p className={`text-3xl font-extrabold ${overdueCount > 0 ? 'text-berry-600' : 'text-teal-600'}`}>
                {overdueCount}
              </p>
              <p className="text-ink/60 text-sm">
                {overdueCount === 1 ? 'book' : 'books'} overdue ›
              </p>
            </Card>
          </button>
        </div>
      )}

      <TextInput
        type="search"
        aria-label="Search members"
        placeholder="Search by name, username or school"
        value={search}
        onChange={(e) => updateSearch(e.target.value)}
        className="mb-4"
      />

      {error && <Banner tone="error">{error}</Banner>}

      {!members ? (
        !error && <SkeletonList rows={8} />
      ) : filtered.length === 0 ? (
        <Card className="text-center">
          <p className="text-ink/70 mb-4">
            {search.trim() ? <>No one matches "{search.trim()}".</> : 'No members yet.'}
          </p>
          <Button onClick={() => navigate({ name: 'registerMember' })} className="w-full">
            Sign up a new member
          </Button>
        </Card>
      ) : (
        <>
          <List>
            {filtered.map((m) => (
              <ListItem
                key={m.id}
                onClick={() => navigate({ name: 'member', memberId: m.id })}
                trailing={
                  overdueMembers.has(m.id) ? (
                    <Pill tone="berry">Overdue</Pill>
                  ) : outByMember[m.id] ? (
                    <Pill tone="sun">
                      {outByMember[m.id]} {outByMember[m.id] === 1 ? 'book' : 'books'}
                    </Pill>
                  ) : null
                }
              >
                <p className="font-semibold truncate">{m.name}</p>
                <p className="text-sm text-ink/50 truncate">
                  <Tag>{m.username}</Tag> · age {m.age}
                </p>
              </ListItem>
            ))}
          </List>
          <EmptyState>
            {filtered.length} of {members.length} members
          </EmptyState>
        </>
      )}
    </div>
  )
}
