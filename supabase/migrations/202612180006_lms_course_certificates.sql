-- Course completion certificates. Issuance is restricted to academy admins.
create table if not exists public.lms_course_certificates (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  certificate_number text not null unique default ('ADEK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  issued_at timestamptz not null default now(),
  issued_by uuid references auth.users(id),
  unique (course_id, student_id)
);
alter table public.lms_course_certificates enable row level security;
drop policy if exists "Admins manage LMS certificates" on public.lms_course_certificates;
create policy "Admins manage LMS certificates" on public.lms_course_certificates
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Students read own LMS certificates" on public.lms_course_certificates;
create policy "Students read own LMS certificates" on public.lms_course_certificates
for select to authenticated using (student_id = auth.uid());
grant select, insert, update, delete on public.lms_course_certificates to authenticated;
