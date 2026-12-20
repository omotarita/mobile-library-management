-- Free-text notes on a loan (one borrow of one book by one member), e.g.
-- "returned with a torn cover". Kept on the borrow record, so it stays
-- visible in the member's history after the book is returned.
alter table borrow_records
  add column notes text check (char_length(notes) <= 1000);
