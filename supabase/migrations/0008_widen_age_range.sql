-- Widen the supported age range from 4-11 to 2-18, for members' ages and
-- for books' min_age / max_age.

alter table members drop constraint members_age_check;
alter table members add constraint members_age_check check (age between 2 and 18);

alter table books drop constraint books_min_age_check;
alter table books add constraint books_min_age_check check (min_age between 2 and 18);

alter table books drop constraint books_max_age_check;
alter table books add constraint books_max_age_check check (max_age between 2 and 18);
