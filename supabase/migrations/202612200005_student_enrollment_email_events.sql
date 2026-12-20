-- Track student enrolment emails to prevent duplicate notifications.
create table if not exists public.lms_enrollment_email_events (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  event_type text not null check (event_type in ('payment_confirmed','account_activated')),
  sent_at timestamptz not null default now(),
  unique (enrollment_id,event_type)
);
alter table public.lms_enrollment_email_events enable row level security;
revoke all on public.lms_enrollment_email_events from anon, authenticated;
grant select,insert on public.lms_enrollment_email_events to service_role;
