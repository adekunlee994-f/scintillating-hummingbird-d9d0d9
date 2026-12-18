-- One-to-one live class scheduling using tutor-created Google Meet links.
create table if not exists public.lms_live_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  tutor_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  meeting_url text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 240),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint lms_live_sessions_different_users check (tutor_id <> student_id)
);

create index if not exists lms_live_sessions_student_schedule_idx
  on public.lms_live_sessions (student_id, scheduled_at);
create index if not exists lms_live_sessions_tutor_schedule_idx
  on public.lms_live_sessions (tutor_id, scheduled_at);

alter table public.lms_live_sessions enable row level security;

drop policy if exists "Participants read their live sessions" on public.lms_live_sessions;
create policy "Participants read their live sessions"
on public.lms_live_sessions for select to authenticated
using (public.is_admin() or tutor_id = auth.uid() or student_id = auth.uid());

drop policy if exists "Tutors schedule live sessions for active learners" on public.lms_live_sessions;
create policy "Tutors schedule live sessions for active learners"
on public.lms_live_sessions for insert to authenticated
with check (
  tutor_id = auth.uid()
  and public.can_manage_course(course_id)
  and exists (
    select 1 from public.enrollments e
    where e.course_id = lms_live_sessions.course_id
      and e.student_id = lms_live_sessions.student_id
      and e.status = 'active'
  )
);

drop policy if exists "Tutors update their live sessions" on public.lms_live_sessions;
create policy "Tutors update their live sessions"
on public.lms_live_sessions for update to authenticated
using (public.is_admin() or (tutor_id = auth.uid() and public.is_course_tutor(course_id)))
with check (public.is_admin() or (tutor_id = auth.uid() and public.is_course_tutor(course_id)));

drop policy if exists "Tutors delete their live sessions" on public.lms_live_sessions;
create policy "Tutors delete their live sessions"
on public.lms_live_sessions for delete to authenticated
using (public.is_admin() or (tutor_id = auth.uid() and public.is_course_tutor(course_id)));

grant select, insert, update, delete on public.lms_live_sessions to authenticated;
