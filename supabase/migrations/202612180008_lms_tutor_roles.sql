-- Restricted tutor access to explicitly assigned courses.
-- Admin remains the only role with academy-wide control.

alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check
  check (role in ('student', 'tutor', 'admin'));

create table if not exists public.course_tutors (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  tutor_id uuid not null references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references auth.users(id) on delete set null,
  unique (course_id, tutor_id)
);
alter table public.course_tutors enable row level security;

create or replace function public.is_course_tutor(p_course_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.course_tutors ct
    where ct.course_id = p_course_id and ct.tutor_id = auth.uid()
  );
$$;

create or replace function public.can_manage_course(p_course_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or public.is_course_tutor(p_course_id);
$$;

drop policy if exists "Admins manage course tutor assignments" on public.course_tutors;
create policy "Admins manage course tutor assignments" on public.course_tutors
for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Tutors read own course assignments" on public.course_tutors;
create policy "Tutors read own course assignments" on public.course_tutors
for select to authenticated using (tutor_id = auth.uid());

drop policy if exists "Read published courses" on public.courses;
create policy "Read published courses" on public.courses
for select using (is_published or public.is_admin() or public.is_course_tutor(id));

drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses" on public.courses
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Read enrolled course modules" on public.course_modules;
create policy "Read enrolled course modules" on public.course_modules
for select to authenticated using (
  public.can_manage_course(course_id) or exists (
    select 1 from public.enrollments e
    where e.course_id = course_modules.course_id
      and e.student_id = auth.uid() and e.status = 'active'
  )
);
drop policy if exists "Admins manage course modules" on public.course_modules;
create policy "Admins manage course modules" on public.course_modules
for all to authenticated using (public.can_manage_course(course_id))
with check (public.can_manage_course(course_id));

drop policy if exists "Read enrolled published lessons" on public.lessons;
create policy "Read enrolled published lessons" on public.lessons
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.course_modules m
    where m.id = lessons.module_id and (
      public.is_course_tutor(m.course_id) or (
        lessons.is_published and exists (
          select 1 from public.enrollments e
          where e.course_id = m.course_id and e.student_id = auth.uid() and e.status = 'active'
        )
      )
    )
  )
);
drop policy if exists "Admins manage lessons" on public.lessons;
create policy "Admins manage lessons" on public.lessons
for all to authenticated using (
  public.is_admin() or exists (
    select 1 from public.course_modules m
    where m.id = lessons.module_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.course_modules m
    where m.id = lessons.module_id and public.is_course_tutor(m.course_id)
  )
);

drop policy if exists "Students read own enrollments" on public.enrollments;
create policy "Students read own enrollments" on public.enrollments
for select to authenticated using (
  student_id = auth.uid() or public.is_admin() or public.is_course_tutor(course_id)
);
drop policy if exists "Admins manage enrollments" on public.enrollments;
create policy "Admins manage enrollments" on public.enrollments
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Students read own profile" on public.profiles;
create policy "Students read own profile" on public.profiles
for select to authenticated using (
  id = auth.uid() or public.is_admin() or exists (
    select 1 from public.enrollments e
    where e.student_id = profiles.id and public.is_course_tutor(e.course_id)
  )
);

drop policy if exists "Students read own lesson progress" on public.lesson_progress;
create policy "Students read own lesson progress" on public.lesson_progress
for select to authenticated using (
  student_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.lessons l
    join public.course_modules m on m.id = l.module_id
    where l.id = lesson_progress.lesson_id and public.is_course_tutor(m.course_id)
  )
);
drop policy if exists "Admins manage lesson progress" on public.lesson_progress;
create policy "Admins manage lesson progress" on public.lesson_progress
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Quizzes and their questions are manageable only by the assigned course tutor or admin.
drop policy if exists "Read published quizzes for enrolled learners" on public.quizzes;
create policy "Read published quizzes for enrolled learners" on public.quizzes
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.course_modules m where m.id = quizzes.module_id
    and (public.is_course_tutor(m.course_id) or (
      quizzes.is_published and exists (
        select 1 from public.enrollments e
        where e.course_id = m.course_id and e.student_id = auth.uid() and e.status = 'active'
      )
    ))
  )
);
drop policy if exists "Admins manage quizzes" on public.quizzes;
create policy "Admins manage quizzes" on public.quizzes
for all to authenticated using (
  public.is_admin() or exists (
    select 1 from public.course_modules m where m.id = quizzes.module_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.course_modules m where m.id = quizzes.module_id and public.is_course_tutor(m.course_id)
  )
);

drop policy if exists "Read questions for published enrolled quizzes" on public.quiz_questions;
create policy "Read questions for published enrolled quizzes" on public.quiz_questions
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    where q.id = quiz_questions.quiz_id and (
      public.is_course_tutor(m.course_id) or (q.is_published and exists (
        select 1 from public.enrollments e where e.course_id = m.course_id
        and e.student_id = auth.uid() and e.status = 'active'
      ))
    )
  )
);
drop policy if exists "Admins manage quiz questions" on public.quiz_questions;
create policy "Admins manage quiz questions" on public.quiz_questions
for all to authenticated using (
  public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    where q.id = quiz_questions.quiz_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    where q.id = quiz_questions.quiz_id and public.is_course_tutor(m.course_id)
  )
);

drop policy if exists "Admins manage quiz answer keys" on public.quiz_answer_keys;
create policy "Admins manage quiz answer keys" on public.quiz_answer_keys
for all to authenticated using (
  public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    join public.quiz_questions qq on qq.quiz_id = q.id
    where qq.id = quiz_answer_keys.question_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    join public.quiz_questions qq on qq.quiz_id = q.id
    where qq.id = quiz_answer_keys.question_id and public.is_course_tutor(m.course_id)
  )
);

drop policy if exists "Students read own quiz attempts" on public.quiz_attempts;
create policy "Students read own quiz attempts" on public.quiz_attempts
for select to authenticated using (
  student_id = auth.uid() or public.is_admin() or exists (
    select 1 from public.quizzes q join public.course_modules m on m.id = q.module_id
    where q.id = quiz_attempts.quiz_id and public.is_course_tutor(m.course_id)
  )
);
drop policy if exists "Admins manage quiz attempts" on public.quiz_attempts;
create policy "Admins manage quiz attempts" on public.quiz_attempts
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage LMS assignments" on public.lms_assignments;
create policy "Admins manage LMS assignments" on public.lms_assignments
for all to authenticated using (
  public.is_admin() or exists (
    select 1 from public.course_modules m where m.id = lms_assignments.module_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.course_modules m where m.id = lms_assignments.module_id and public.is_course_tutor(m.course_id)
  )
);

drop policy if exists "Admins read all assignment submissions" on public.lms_assignment_submissions;
create policy "Admins read all assignment submissions" on public.lms_assignment_submissions
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.lms_assignments a
    join public.course_modules m on m.id = a.module_id
    where a.id = lms_assignment_submissions.assignment_id and public.is_course_tutor(m.course_id)
  )
);
drop policy if exists "Admins grade assignment submissions" on public.lms_assignment_submissions;
create policy "Admins grade assignment submissions" on public.lms_assignment_submissions
for update to authenticated using (
  public.is_admin() or exists (
    select 1 from public.lms_assignments a
    join public.course_modules m on m.id = a.module_id
    where a.id = lms_assignment_submissions.assignment_id and public.is_course_tutor(m.course_id)
  )
) with check (
  public.is_admin() or exists (
    select 1 from public.lms_assignments a
    join public.course_modules m on m.id = a.module_id
    where a.id = lms_assignment_submissions.assignment_id and public.is_course_tutor(m.course_id)
  )
);

grant select, insert, update, delete on public.course_tutors to authenticated;
grant execute on function public.is_course_tutor(uuid) to authenticated;
grant execute on function public.can_manage_course(uuid) to authenticated;

-- Tutors may upload, replace and remove files only inside courses assigned to them.
drop policy if exists "Assigned tutors upload course files" on storage.objects;
create policy "Assigned tutors upload course files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'lms-course-files'
  and public.is_course_tutor(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Assigned tutors update course files" on storage.objects;
create policy "Assigned tutors update course files"
on storage.objects for update to authenticated
using (
  bucket_id = 'lms-course-files'
  and public.is_course_tutor(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'lms-course-files'
  and public.is_course_tutor(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Assigned tutors delete course files" on storage.objects;
create policy "Assigned tutors delete course files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'lms-course-files'
  and public.is_course_tutor(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Assigned tutors read course files" on storage.objects;
create policy "Assigned tutors read course files"
on storage.objects for select to authenticated
using (
  bucket_id = 'lms-course-files'
  and public.is_course_tutor(((storage.foldername(name))[1])::uuid)
);
