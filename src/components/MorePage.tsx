import { useAuth } from '../lib/auth'
import { useRouter } from '../router'
import { Button, Card, List, ListItem, PageHeader, Pill, SECONDARY_TEXT, SectionHeading } from './ui'

/** Your account, admin tools (administrators only) and signing out. */
export default function MorePage() {
  const { staff, logout } = useAuth()
  const { navigate } = useRouter()
  const isAdministrator = staff?.role === 'administrator'

  return (
    <div>
      <PageHeader title="More" />

      <Card className="flex items-center gap-3">
        <div
          className="h-12 w-12 shrink-0 rounded-full bg-coral-100 text-coral-700 flex items-center justify-center text-xl font-bold"
          aria-hidden="true"
        >
          {staff?.name.trim().charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold truncate">{staff?.name}</p>
          {staff?.email && <p className={`${SECONDARY_TEXT} truncate`}>{staff.email}</p>}
        </div>
        <Pill tone={isAdministrator ? 'coral' : 'teal'}>{isAdministrator ? 'Administrator' : 'Volunteer'}</Pill>
      </Card>

      {isAdministrator && (
        <>
          <SectionHeading>Admin</SectionHeading>
          <List>
            <ListItem onClick={() => navigate({ name: 'staffInvite' })}>
              <p className="font-semibold">Invite a volunteer or admin</p>
            </ListItem>
            <ListItem onClick={() => navigate({ name: 'settings' })}>
              <p className="font-semibold">Settings</p>
            </ListItem>
            <ListItem onClick={() => navigate({ name: 'activity' })}>
              <p className="font-semibold">Activity log</p>
            </ListItem>
          </List>
        </>
      )}

      <SectionHeading>Account</SectionHeading>
      <Button variant="ghost" onClick={() => void logout()} className="w-full">
        Sign out
      </Button>
    </div>
  )
}
