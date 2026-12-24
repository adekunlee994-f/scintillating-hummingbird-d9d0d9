-- Allow tutors to publish course modules to all active learners or a selected cohort.
alter table public.course_modules
  add column if not exists is_all_students boolean not null default true;

create table if not exists public.course_module_students (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  unique (module_id, student_id)
);

alter table public.course_module_students enable row level security;

drop policy if exists "Tutors and admins manage module student audiences" on public.course_module_students;
create policy "Tutors and admins manage module student audiences"
on public.course_module_students
for all to authenticated
using (
  exists (
    select 1 from public.course_modules m
    where m.id = course_module_students.module_id
      and public.can_manage_course(m.course_id)
  )
)
with check (
  exists (
    select 1 from public.course_modules m
    where m.id = course_module_students.module_id
      and public.can_manage_course(m.course_id)
  )
);

drop policy if exists "Students read their module audience assignments" on public.course_module_students;
create policy "Students read their module audience assignments"
on public.course_module_students
for select to authenticated
using (student_id = auth.uid());

drop policy if exists "Read enrolled course modules" on public.course_modules;
create policy "Read enrolled course modules"
on public.course_modules
for select to authenticated
using (
  public.can_manage_course(course_id)
  or (
    exists (
      select 1 from public.enrollments e
      where e.course_id = course_modules.course_id
        and e.student_id = auth.uid()
        and e.status = 'active'
    )
    and (
      is_all_students
      or exists (
        select 1 from public.course_module_students cms
        where cms.module_id = course_modules.id
          and cms.student_id = auth.uid()
      )
    )
  )
);

drop policy if exists "Read enrolled published lessons" on public.lessons;
create policy "Read enrolled published lessons"
on public.lessons
for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.course_modules m
    where m.id = lessons.module_id
      and public.is_course_tutor(m.course_id)
  )
  or (
    lessons.is_published
    and exists (
      select 1 from public.course_modules m
      join public.enrollments e on e.course_id = m.course_id
      where m.id = lessons.module_id
        and e.student_id = auth.uid()
        and e.status = 'active'
        and (
          m.is_all_students
          or exists (
            select 1 from public.course_module_students cms
            where cms.module_id = m.id
              and cms.student_id = auth.uid()
          )
        )
    )
  )
);

-- Optional lesson-level audience overrides for private recordings and resources.
alter table public.lessons
  add column if not exists audience_mode text not null default 'inherit'
  check (audience_mode in ('inherit', 'all', 'selected'));

create table if not exists public.lesson_students (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  unique (lesson_id, student_id)
);
alter table public.lesson_students enable row level security;

drop policy if exists "Tutors and admins manage lesson audiences" on public.lesson_students;
create policy "Tutors and admins manage lesson audiences"
on public.lesson_students for all to authenticated
using (
  exists (
    select 1 from public.lessons l
    join public.course_modules m on m.id = l.module_id
    where l.id = lesson_students.lesson_id
      and public.can_manage_course(m.course_id)
  )
)
with check (
  exists (
    select 1 from public.lessons l
    join public.course_modules m on m.id = l.module_id
    where l.id = lesson_students.lesson_id
      and public.can_manage_course(m.course_id)
  )
);

drop policy if exists "Students read their lesson audience assignments" on public.lesson_students;
create policy "Students read their lesson audience assignments"
on public.lesson_students for select to authenticated
using (student_id = auth.uid());

drop policy if exists "Read enrolled published lessons" on public.lessons;
create policy "Read enrolled published lessons"
on public.lessons for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.course_modules m
    where m.id = lessons.module_id and public.is_course_tutor(m.course_id)
  )
  or (
    lessons.is_published
    and exists (
      select 1 from public.course_modules m
      join public.enrollments e on e.course_id = m.course_id
      where m.id = lessons.module_id
        and e.student_id = auth.uid()
        and e.status = 'active'
        and (
          (lessons.audience_mode = 'inherit' and (
            m.is_all_students or exists (
              select 1 from public.course_module_students cms
              where cms.module_id = m.id and cms.student_id = auth.uid()
            )
          ))
          or lessons.audience_mode = 'all'
          or (lessons.audience_mode = 'selected' and exists (
            select 1 from public.lesson_students ls
            where ls.lesson_id = lessons.id and ls.student_id = auth.uid()
          ))
        )
    )
  )
);
