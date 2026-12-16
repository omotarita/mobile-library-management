-- 1. A settings table (a single row) holding the max books a member may have
--    out at once. Any signed-in staff can read it; only an active administrator
--    can change it.
create table library_settings (
  id boolean primary key default true check (id),
  max_books_per_member integer not null default 3 check (max_books_per_member between 1 and 20)
);
insert into library_settings (id) values (true);

alter table library_settings enable row level security;

create policy "staff can read settings" on library_settings
  for select to authenticated using (true);

create policy "administrators can change settings" on library_settings
  for update to authenticated
  using (exists (
    select 1 from admins
    where auth_user_id = auth.uid() and role = 'administrator' and status = 'active'
  ))
  with check (exists (
    select 1 from admins
    where auth_user_id = auth.uid() and role = 'administrator' and status = 'active'
  ));

-- 2. New audit entries: age-restriction overrides and settings changes.
--    (RESTORE_BOOK is repeated from 0005 so it's present either way.)
alter table audit_log drop constraint if exists audit_log_action_check;
alter table audit_log add constraint audit_log_action_check check (action in (
  'BORROW', 'RETURN', 'REGISTER_MEMBER', 'ADD_BOOK', 'EDIT_BOOK',
  'MARK_LOST', 'MARK_DAMAGED', 'RESTORE_BOOK', 'OVERRIDE_BORROW_BLOCK',
  'OVERRIDE_AGE_RESTRICTION', 'REGISTER_ADMIN', 'UPDATE_SETTINGS'
));
alter table audit_log drop constraint if exists audit_log_target_type_check;
alter table audit_log add constraint audit_log_target_type_check
  check (target_type in ('book', 'member', 'admin', 'settings'));

-- 3. borrow_book: the limit now comes from library_settings, and a staff
--    member can allow a book outside the member's age range (p_age_override).
drop function if exists borrow_book(text, uuid, uuid, boolean);

create or replace function borrow_book(
  p_unique_code text,
  p_member_id uuid,
  p_admin_id uuid,
  p_override boolean default false,
  p_age_override boolean default false
)
returns borrow_records
language plpgsql
as $$
declare
  v_book books;
  v_member members;
  v_active_count integer;
  v_overdue_count integer;
  v_max_books integer;
  v_age_mismatch boolean;
  v_due_date timestamptz;
  v_record borrow_records;
begin
  select * into v_member from members where id = p_member_id;
  if not found then
    raise exception 'MEMBER_NOT_FOUND';
  end if;

  select * into v_book from books where unique_code_lower = lower(p_unique_code);
  if not found then
    raise exception 'BOOK_NOT_FOUND';
  end if;

  if v_book.status <> 'available' then
    raise exception 'BOOK_UNAVAILABLE';
  end if;

  v_age_mismatch := v_member.age < v_book.min_age or v_member.age > v_book.max_age;
  if v_age_mismatch and not p_age_override then
    raise exception 'AGE_NOT_APPROPRIATE';
  end if;

  select coalesce(max(max_books_per_member), 3) into v_max_books from library_settings;

  select count(*) into v_active_count
  from borrow_records
  where member_id = p_member_id and returned_at is null;

  if v_active_count >= v_max_books then
    raise exception 'MAX_BOOKS_REACHED';
  end if;

  select count(*) into v_overdue_count
  from borrow_records
  where member_id = p_member_id and returned_at is null and due_date < now();

  if v_overdue_count > 0 and not p_override then
    raise exception 'OVERDUE_BLOCK';
  end if;

  -- Atomic guard: only proceeds if the book is still 'available' at the
  -- moment of write, even if another request read it as available earlier.
  update books
  set status = 'borrowed'
  where id = v_book.id and status = 'available';

  if not found then
    raise exception 'BOOK_UNAVAILABLE';
  end if;

  v_due_date := now() + interval '7 days';

  insert into borrow_records (
    book_id, member_id, borrowed_at, due_date, processed_by, override_used
  ) values (
    v_book.id, p_member_id, now(), v_due_date, p_admin_id,
    (v_overdue_count > 0 and p_override) or (v_age_mismatch and p_age_override)
  )
  returning * into v_record;

  insert into audit_log (admin_id, action, target_type, target_id, details)
  values (
    p_admin_id, 'BORROW', 'book', v_book.id,
    jsonb_build_object('member_id', p_member_id, 'borrow_record_id', v_record.id)
  );

  if v_overdue_count > 0 and p_override then
    insert into audit_log (admin_id, action, target_type, target_id, details)
    values (
      p_admin_id, 'OVERRIDE_BORROW_BLOCK', 'member', p_member_id,
      jsonb_build_object('borrow_record_id', v_record.id)
    );
  end if;

  if v_age_mismatch and p_age_override then
    insert into audit_log (admin_id, action, target_type, target_id, details)
    values (
      p_admin_id, 'OVERRIDE_AGE_RESTRICTION', 'book', v_book.id,
      jsonb_build_object(
        'member_id', p_member_id, 'member_age', v_member.age,
        'min_age', v_book.min_age, 'max_age', v_book.max_age,
        'borrow_record_id', v_record.id
      )
    );
  end if;

  return v_record;
end;
$$;

revoke execute on function borrow_book(text, uuid, uuid, boolean, boolean) from public;
grant execute on function borrow_book(text, uuid, uuid, boolean, boolean) to authenticated;
