-- Book codes are always 5 capital letters, without I or O (they read as 1
-- and 0 on a small sticker). Matches src/lib/book-code-generator.ts.
alter table books
  add constraint books_unique_code_format
  check (unique_code ~ '^[A-HJ-NP-Z]{5}$');
