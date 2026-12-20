import { useAuth } from '../../lib/auth'
import { useCached } from '../../lib/cache'
import { formatDateTime } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { useRouter } from '../../router'
import { Banner, DetailList, EmptyState, PageHeader, SkeletonList } from '../ui'

interface ActivityRow {
  id: string
  action: string
  details: Record<string, unknown> | null
  created_at: string
  admin: { name: string } | null
}

const ACTION_LABELS: Record<string, string> = {
  BORROW: 'Lent a book',
  RETURN: 'Took a book back',
  REGISTER_MEMBER: 'Signed up a member',
  ADD_BOOK: 'Added a book',
  EDIT_BOOK: 'Edited a book',
  MARK_LOST: 'Marked a book lost',
  MARK_DAMAGED: 'Marked a book damaged',
  RESTORE_BOOK: 'Restored a book',
  OVERRIDE_BORROW_BLOCK: 'Allowed borrowing despite an overdue book',
  OVERRIDE_AGE_RESTRICTION: 'Lent a book outside the age range',
  REGISTER_ADMIN: 'Invited a volunteer or admin',
  UPDATE_SETTINGS: 'Changed settings',
}

// Internal ids mean nothing to people reading the log, so they're hidden.
function readableDetails(details: Record<string, unknown> | null): [string, string][] {
  if (!details) return []
  return Object.entries(details)
    .filter(([key]) => !key.endsWith('_id'))
    .map(([key, value]) => [
      key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value),
    ])
}

/** Recent activity, newest first; tap an entry to see its details. */
export default function ActivityLog() {
  const { staff } = useAuth()
  const { goBack } = useRouter()
  const isAdministrator = staff?.role === 'administrator'
  const back = { label: 'More', onClick: () => goBack({ name: 'more' }) }
  const { data: rows, error } = useCached('activity', async () => {
    if (!isAdministrator) return []
    const { data, error: queryError } = await supabase
      .from('audit_log')
      .select('id, action, details, created_at, admin:admins(name)')
      .order('created_at', { ascending: false })
      .limit(200)
    if (queryError) throw new Error('Could not load the activity log. Please check your connection and try again.')
    return (data as unknown as ActivityRow[]) ?? []
  })

  if (!isAdministrator) {
    return (
      <div>
        <PageHeader title="Activity log" back={back} />
        <Banner tone="error">Only administrators can view the activity log.</Banner>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Activity log" subtitle="The latest 200 actions" back={back} />
      {error && <Banner tone="error">{error}</Banner>}
      {!rows ? (
        !error && <SkeletonList rows={10} />
      ) : rows.length === 0 ? (
        <EmptyState>No activity yet.</EmptyState>
      ) : (
        <ul className="bg-white rounded-2xl border border-black/5 divide-y divide-black/5 overflow-hidden">
          {rows.map((row) => {
            const details = readableDetails(row.details)
            return (
              <li key={row.id}>
                <details className="group">
                  <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 py-3 flex items-center gap-3 hover:bg-cream">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{ACTION_LABELS[row.action] ?? row.action}</p>
                      <p className="text-xs text-ink/50">
                        {row.admin?.name ?? 'Someone'} · {formatDateTime(row.created_at)}
                      </p>
                    </div>
                    <span aria-hidden="true" className="text-ink/30 transition-transform group-open:rotate-90">›</span>
                  </summary>
                  <div className="px-4 pb-3">
                    {details.length > 0 ? (
                      <DetailList items={details} />
                    ) : (
                      <p className="text-xs text-ink/50">No further details.</p>
                    )}
                  </div>
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
