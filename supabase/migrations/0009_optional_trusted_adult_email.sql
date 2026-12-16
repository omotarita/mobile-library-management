-- A trusted adult's email is now optional. Members without one simply don't
-- get borrow/return/overdue emails.

alter table members alter column trusted_adult_email drop not null;
