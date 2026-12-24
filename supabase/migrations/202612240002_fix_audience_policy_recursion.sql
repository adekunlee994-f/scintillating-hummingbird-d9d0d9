-- Fix recursive RLS evaluation in module and lesson audience policies.
-- SECURITY DEFINER helpers read the audience tables without re-entering their RLS policies.

create or replace function public.student_has_module_access(p_module_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.course_modules m
    join public.enrollments e
      on e.course_id = m.course_id
     and e.student_id = auth.uid()
     and e.status = 'active'
    where m.id = p_module_id
      and (
        m.is_all_students
        or exists (
          select 1
          from public.course_module_students cms
          where cms.module_id = m.id
            and cms.student_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.student_has_lesson_access(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select exists (
    select 1
    from public.lessons l
    join public.course_modules m on m.id = l.module_id
    join public.enrollments e
      on e.course_id = m.course_id
     and e.student_id = auth.uid()
     and e.status = 'active'
    where l.id = p_lesson_id
      and l.is_published
      and (
        (l.audience_mode = 'inherit' and (
          m.is_all_students
          or exists (
            select 1
            from public.course_module_students cms
            where cms.module_id = m.id
              and cms.student_id = auth.uid()
          )
        ))
        or l.audience_mode = 'all'
        or (l.audience_mode = 'selected' and exists (
          select 1
          from public.lesson_students ls
          where ls.lesson_id = l.id
            and ls.student_id = auth.uid()
        ))
      )
  );
$$;

revoke all on function public.student_has_module_access(uuid) from public;
revoke all on function public.student_has_lesson_access(uuid) from public;
grant execute on function public.student_has_module_access(uuid) to authenticated;
grant execute on function public.student_has_lesson_access(uuid) to authenticated;

drop policy if exists "Read enrolled course modules" on public.course_modules;
create policy "Read enrolled course modules"
on public.course_modules
for select to authenticated
using (
  public.can_manage_course(course_id)
  or public.student_has_module_access(id)
);

drop policy if exists "Read enrolled published lessons" on public.lessons;
create policy "Read enrolled published lessons"
on public.lessons
for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.course_modules m
    where m.id = lessons.module_id
      and public.is_course_tutor(m.course_id)
  )
  or public.student_has_lesson_access(id)
);

-- Keep manager checks scoped to the parent course while avoiding audience-table
-- lookups from the course_modules/lessons SELECT policies.
drop policy if exists "Tutors and admins manage module student audiences" on public.course_module_students;
create policy "Tutors and admins manage module student audiences"
on public.course_module_students
for all to authenticated
using (
  exists (
    select 1
    from public.course_modules m
    where m.id = course_module_students.module_id
      and public.can_manage_course(m.course_id)
  )
)
with check (
  exists (
    select 1
    from public.course_modules m
    where m.id = course_module_students.module_id
      and public.can_manage_course(m.course_id)
  )
);

drop policy if exists "Tutors and admins manage lesson audiences" on public.lesson_students;
create policy "Tutors and admins manage lesson audiences"
on public.lesson_students
for all to authenticated
using (
  exists (
    select 1
    from public.lessons l
    join public.course_modules m on m.id = l.module_id
    where l.id = lesson_students.lesson_id
      and public.can_manage_course(m.course_id)
  )
)
with check (
  exists (
    select 1
    from public.lessons l
    join public.course_modules m on m.id = l.module_id
    where l.id = lesson_students.lesson_id
      and public.can_manage_course(m.course_id)
  )
);
