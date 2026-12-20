-- Capture the selected learning path for public registration enquiries.
alter table public.academy_registration_enquiries
  add column if not exists learning_path text not null default 'standard'
  check (learning_path in ('standard', 'premium_one_on_one'));
