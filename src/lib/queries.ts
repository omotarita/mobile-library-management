import { useCached } from './cache'
import { supabase } from './supabase'
import type { Book, BorrowRecordWithBook, Member } from '../types'

// Each query asks only for the fields its screen shows, and screens share
// queries where they can (e.g. Members and Books both use the active loans),
// so moving between tabs downloads as little as possible.

async function run<T>(query: PromiseLike<{ data: unknown; error: unknown }>, failure: string): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(failure)
  return data as T
}

/** What the Members list needs about each child. */
export type MemberSummary = Pick<Member, 'id' | 'name' | 'username' | 'age' | 'school'>

export function useMemberList() {
  return useCached('members', () =>
    run<MemberSummary[]>(
      supabase.from('members').select('id, name, username, age, school').order('name', { ascending: true }),
      'Could not load members. Please check your connection and try again.'
    )
  )
}

/** What the Books list needs about each book. */
export type BookSummary = Pick<Book, 'id' | 'title' | 'author' | 'unique_code' | 'status'>

export function useBookList() {
  return useCached('books', () =>
    run<BookSummary[]>(
      supabase.from('books').select('id, title, author, unique_code, status').order('title', { ascending: true }),
      'Could not load books. Please check your connection and try again.'
    )
  )
}

/** Books out right now, shared by the Members and Books lists. */
export interface ActiveLoan {
  member_id: string
  book_id: string
  due_date: string
  member: { username: string } | null
}

export function useActiveLoans() {
  return useCached('activeLoans', () =>
    run<ActiveLoan[]>(
      supabase.from('borrow_records').select('member_id, book_id, due_date, member:members(username)').is('returned_at', null),
      'Could not load borrowed books. Please check your connection and try again.'
    )
  )
}

export function useMaxBooks() {
  const { data } = useCached('settings', () =>
    run<{ max_books_per_member: number } | null>(
      supabase.from('library_settings').select('max_books_per_member').maybeSingle(),
      'Could not load settings.'
    )
  )
  return data?.max_books_per_member ?? 3
}

const MEMBER_FIELDS = 'id, name, username, age, school, trusted_adult_name, trusted_adult_email, created_at'
const MEMBER_LOAN_FIELDS =
  'id, borrowed_at, due_date, returned_at, notes, book:books(title, author, unique_code), lender:admins!borrow_records_processed_by_fkey(name)'

export function useMemberDetail(memberId: string) {
  return useCached(`member:${memberId}`, async () => {
    const [member, loans] = await Promise.all([
      run<Member | null>(
        supabase.from('members').select(MEMBER_FIELDS).eq('id', memberId).maybeSingle(),
        'Could not load this member. Please check your connection and try again.'
      ),
      run<BorrowRecordWithBook[]>(
        supabase.from('borrow_records').select(MEMBER_LOAN_FIELDS).eq('member_id', memberId).order('borrowed_at', { ascending: false }),
        'Could not load this member. Please check your connection and try again.'
      ),
    ])
    if (!member) throw new Error('This member could not be found.')
    return { member, loans }
  })
}

export interface BookLoan {
  id: string
  borrowed_at: string
  due_date: string
  returned_at: string | null
  notes: string | null
  member: { id: string; username: string; name: string } | null
  lender: { name: string } | null
}

const BOOK_LOAN_FIELDS =
  'id, borrowed_at, due_date, returned_at, notes, member:members(id, username, name), lender:admins!borrow_records_processed_by_fkey(name)'

export function useBookDetail(bookId: string) {
  return useCached(`book:${bookId}`, async () => {
    const [book, loans] = await Promise.all([
      // The whole row: the edit form needs every field.
      run<Book | null>(
        supabase.from('books').select('*').eq('id', bookId).maybeSingle(),
        'Could not load this book. Please check your connection and try again.'
      ),
      run<BookLoan[]>(
        supabase.from('borrow_records').select(BOOK_LOAN_FIELDS).eq('book_id', bookId).order('borrowed_at', { ascending: false }),
        'Could not load this book. Please check your connection and try again.'
      ),
    ])
    if (!book) throw new Error('This book could not be found.')
    return { book, loans }
  })
}
