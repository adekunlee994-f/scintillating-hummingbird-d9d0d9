-- Assignments, student submissions, grading and feedback for the LMS.
create table if not exists public.lms_assignments (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  instructions text not null default '',
  attachment_path text,
  due_at timestamptz,
  max_score integer not null default 100 check (max_score between 1 and 10000),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.lms_assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.lms_assignments(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  text_response text not null default '',
  file_path text,
  submitted_at timestamptz not null default now(),
  score numeric(8,2),
  feedback text not null default '',
  graded_at timestamptz,
  unique (assignment_id, student_id),
  constraint assignment_score_nonnegative check (score is null or score >= 0)
);

create index if not exists lms_assignments_module_idx on public.lms_assignments(module_id);
create index if not exists lms_assignment_submissions_assignment_idx on public.lms_assignment_submissions(assignment_id);
create index if not exists lms_assignment_submissions_student_idx on public.lms_assignment_submissions(student_id);

alter table public.lms_assignments enable row level security;
alter table public.lms_assignment_submissions enable row level security;

drop policy if exists "Admins manage LMS assignments" on public.lms_assignments;
create policy "Admins manage LMS assignments" on public.lms_assignments
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Enrolled learners read published assignments" on public.lms_assignments;
create policy "Enrolled learners read published assignments" on public.lms_assignments
for select to authenticated using (
  is_published and exists (
    select 1 from public.course_modules m
    join public.enrollments e on e.course_id = m.course_id
    where m.id = lms_assignments.module_id
      and e.student_id = auth.uid() and e.status = 'active'
  )
);

drop policy if exists "Admins read all assignment submissions" on public.lms_assignment_submissions;
create policy "Admins read all assignment submissions" on public.lms_assignment_submissions
for select to authenticated using (public.is_admin());

drop policy if exists "Students read own assignment submissions" on public.lms_assignment_submissions;
create policy "Students read own assignment submissions" on public.lms_assignment_submissions
for select to authenticated using (student_id = auth.uid());

drop policy if exists "Students submit own assignments" on public.lms_assignment_submissions;
create policy "Students submit own assignments" on public.lms_assignment_submissions
for insert to authenticated with check (
  student_id = auth.uid()
  and exists (
    select 1 from public.lms_assignments a
    join public.course_modules m on m.id = a.module_id
    join public.enrollments e on e.course_id = m.course_id
    where a.id = assignment_id and a.is_published
      and e.student_id = auth.uid() and e.status = 'active'
      and (a.due_at is null or a.due_at >= now())
  )
);

drop policy if exists "Students update own ungraded assignments" on public.lms_assignment_submissions;
create policy "Students update own ungraded assignments" on public.lms_assignment_submissions
for update to authenticated using (
  student_id = auth.uid() and score is null
) with check (
  student_id = auth.uid() and score is null
);

drop policy if exists "Admins grade assignment submissions" on public.lms_assignment_submissions;
create policy "Admins grade assignment submissions" on public.lms_assignment_submissions
for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.lms_assignments to authenticated;
grant select, insert, update on public.lms_assignment_submissions to authenticated;

-- Allow active enrolled learners to upload assignment work into their own course folder.
drop policy if exists "Enrolled learners upload assignment files" on storage.objects;
create policy "Enrolled learners upload assignment files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'lms-course-files'
  and exists (
    select 1 from public.enrollments e
    where e.student_id = auth.uid() and e.status = 'active'
      and e.course_id::text = (storage.foldername(name))[1]
  )
);
