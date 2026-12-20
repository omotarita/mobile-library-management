import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-black/5 p-4 sm:p-6 ${className}`}>
      {children}
    </div>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'dangerGhost'
type ButtonSize = 'md' | 'sm'

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed'
  const sizes: Record<ButtonSize, string> = {
    md: 'min-h-12 px-5 py-3 text-base',
    sm: 'min-h-10 px-4 py-2 text-sm',
  }
  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-coral-500 text-white hover:bg-coral-600',
    secondary: 'bg-teal-500 text-white hover:bg-teal-600',
    danger: 'bg-berry-500 text-white hover:bg-berry-600',
    ghost: 'bg-transparent text-ink border border-ink/15 hover:bg-black/5',
    dangerGhost: 'bg-transparent text-berry-600 border border-ink/15 hover:bg-berry-500/10',
  }
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props} />
}

/** A link-style button for small actions: back, add a note, edit, forgot password. */
export function TextButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`text-sm font-semibold text-teal-600 hover:text-teal-700 hover:underline disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}

/** Secondary text: metadata under a title, hints, empty states. */
export const SECONDARY_TEXT = 'text-sm text-ink/60'

export function Label(props: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className="block text-sm font-semibold text-ink/80 mb-1" {...props} />
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-teal-400 min-h-12 ${className}`}
      {...props}
    />
  )
}

export function TextArea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-teal-400 ${className}`}
      {...props}
    />
  )
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-teal-400 min-h-12 ${className}`}
      {...props}
    />
  )
}

export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="mb-4">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  )
}

export function Banner({ tone, children }: { tone: 'error' | 'warning' | 'info'; children: ReactNode }) {
  const tones = {
    error: 'bg-berry-500/10 text-berry-600 border-berry-500/30',
    warning: 'bg-sun-100 text-ink border-sun-500/40',
    info: 'bg-teal-50 text-teal-600 border-teal-400/30',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm font-medium mb-4 ${tones[tone]}`} role="status">
      {children}
    </div>
  )
}

export function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="h-8 w-8 rounded-full border-4 border-teal-100 border-t-teal-500 animate-spin" />
    </div>
  )
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'danger',
  onConfirm,
  onCancel,
}: {
  title: string
  message: ReactNode
  confirmLabel?: string
  confirmVariant?: ButtonVariant
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <Card className="max-w-sm w-full">
        <h2 className="text-lg font-bold mb-2">{title}</h2>
        <p className="text-sm text-ink/60 mb-6">{message}</p>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} className="flex-1">
            {confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mobile-first building blocks: lists you tap into, sections that open to
// reveal detail, and compact labels — instead of wide tables.
// ---------------------------------------------------------------------------

export function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className={`h-5 w-5 shrink-0 text-ink/30 ${className}`}
    >
      <path
        fillRule="evenodd"
        d="M7.2 14.8a.75.75 0 0 1 0-1.06L10.94 10 7.2 6.26a.75.75 0 1 1 1.06-1.06l4.27 4.27a.75.75 0 0 1 0 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

/** Page title with an optional "‹ Back" link above and an action on the right. */
export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: ReactNode
  subtitle?: ReactNode
  back?: { label: string; onClick: () => void }
  action?: ReactNode
}) {
  return (
    <div className="mb-4">
      {back && (
        <TextButton onClick={back.onClick} className="mb-2 -ml-1 inline-flex items-center gap-1 py-1 hover:no-underline">
          <span aria-hidden="true">‹</span> {back.label}
        </TextButton>
      )}
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight break-words">{title}</h1>
          {subtitle && <p className={`${SECONDARY_TEXT} mt-1`}>{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  )
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-bold uppercase tracking-wide text-ink/50 mb-2 mt-6">{children}</h2>
}

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="bg-white rounded-2xl border border-black/5 divide-y divide-black/5 overflow-hidden">
      {children}
    </ul>
  )
}

/** A tappable list row that opens a detail screen. */
export function ListItem({
  onClick,
  children,
  trailing,
}: {
  onClick: () => void
  children: ReactNode
  trailing?: ReactNode
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="w-full flex items-center gap-3 px-4 py-3 min-h-16 text-left hover:bg-cream active:bg-cream-dark transition-colors"
      >
        <div className="flex-1 min-w-0">{children}</div>
        {trailing}
        <Chevron />
      </button>
    </li>
  )
}

export type PillTone = 'teal' | 'sun' | 'berry' | 'neutral' | 'coral'

export function Pill({ tone = 'neutral', children }: { tone?: PillTone; children: ReactNode }) {
  const tones: Record<PillTone, string> = {
    teal: 'bg-teal-100 text-teal-600',
    sun: 'bg-sun-100 text-ink',
    berry: 'bg-berry-500/15 text-berry-600',
    neutral: 'bg-cream-dark text-ink/70',
    coral: 'bg-coral-100 text-coral-700',
  }
  return (
    <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}

/** A section that shows a one-line summary and opens to reveal the details. */
export function Disclosure({
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  meta?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  return (
    <details className="group bg-white rounded-2xl border border-black/5 overflow-hidden" open={defaultOpen}>
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center gap-3 px-4 py-3 min-h-16 hover:bg-cream">
        <div className="flex-1 min-w-0">{title}</div>
        {meta}
        <Chevron className="transition-transform group-open:rotate-90" />
      </summary>
      <div className="px-4 pb-4 pt-3 border-t border-black/5">{children}</div>
    </details>
  )
}

/** Label/value rows, e.g. for a book's or member's details. */
export function DetailList({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="divide-y divide-black/5 text-sm">
      {items.map(([label, value], i) => (
        <div key={i} className="flex justify-between gap-4 py-2">
          <dt className="text-ink/60 shrink-0">{label}</dt>
          <dd className="font-semibold text-right min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className={`text-center ${SECONDARY_TEXT} py-8 px-4`}>{children}</p>
}

/** The small grey code/username tag used in lists. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block font-mono text-xs bg-cream-dark text-ink/70 rounded px-1.5 py-0.5 align-middle">
      {children}
    </span>
  )
}

/** A grey placeholder block shown while content loads. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-lg bg-ink/[0.07] motion-safe:animate-pulse ${className}`} />
}

/** Placeholder rows shaped like a List of ListItems. */
export function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="bg-white rounded-2xl border border-black/5 divide-y divide-black/5 overflow-hidden"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="px-4 py-3 min-h-16 flex items-center gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-3 w-3" />
        </div>
      ))}
    </div>
  )
}

/** Placeholder for a whole detail page (header plus a few cards). */
export function SkeletonPage() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-4 w-20 mb-4" />
      <Skeleton className="h-8 w-1/2 mb-2" />
      <Skeleton className="h-4 w-1/3 mb-6" />
      <div className="space-y-3">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-16 w-full rounded-2xl" />
      </div>
    </div>
  )
}
