-- ADEK Studio Academy LMS foundation
-- Apply this migration in the Supabase SQL Editor or with the Supabase CLI.
-- Never place a service_role/secret key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  learning_format text check (learning_format in ('online', 'onsite')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Role assignments are intentionally separate from profiles. Do not grant
-- authenticated users write access to this table; promote admins manually
-- from the SQL Editor after verifying their account.
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('student', 'admin')) default 'student',
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null default 'General',
  description text not null default '',
  learning_modes text[] not null default array['online','onsite']::text[],
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_learning_modes_check
    check (learning_modes <@ array['online','onsite']::text[] and cardinality(learning_modes) > 0)
);

create table if not exists public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(course_id, sort_order)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  content text not null default '',
  video_url text,
  resource_url text,
  duration_minutes integer check (duration_minutes is null or duration_minutes >= 0),
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(module_id, sort_order)
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  delivery_mode text not null check (delivery_mode in ('online','onsite')),
  status text not null default 'pending'
    check (status in ('pending','active','rejected','completed','cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','pending','paid','refunded')),
  enrolled_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, course_id, delivery_mode)
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique(student_id, lesson_id)
);

create index if not exists enrollments_student_id_idx on public.enrollments(student_id);
create index if not exists enrollments_course_id_idx on public.enrollments(course_id);
create index if not exists lessons_module_id_idx on public.lessons(module_id);
create index if not exists course_modules_course_id_idx on public.course_modules(course_id);
create index if not exists lesson_progress_student_id_idx on public.lesson_progress(student_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;

-- Profiles: each student can view and edit only their own profile.
drop policy if exists "Students read own profile" on public.profiles;
create policy "Students read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "Students update own profile" on public.profiles;
create policy "Students update own profile" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Roles are readable only by their owner and administrators. There are no
-- authenticated insert/update/delete policies by design.
drop policy if exists "Read own role or admin roles" on public.user_roles;
create policy "Read own role or admin roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Published courses are visible to visitors; only admins can manage catalogue.
drop policy if exists "Read published courses" on public.courses;
create policy "Read published courses" on public.courses
  for select using (is_published or public.is_admin());
drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses" on public.courses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Module and lesson content is available to active students enrolled in the
-- relevant course, and to admins. Unpublished lessons remain admin-only.
drop policy if exists "Read enrolled course modules" on public.course_modules;
create policy "Read enrolled course modules" on public.course_modules
  for select to authenticated using (
    public.is_admin() or exists (
      select 1 from public.enrollments e
      where e.course_id = course_modules.course_id
        and e.student_id = auth.uid() and e.status = 'active'
    )
  );
drop policy if exists "Admins manage course modules" on public.course_modules;
create policy "Admins manage course modules" on public.course_modules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Read enrolled published lessons" on public.lessons;
create policy "Read enrolled published lessons" on public.lessons
  for select to authenticated using (
    public.is_admin() or (
      is_published and exists (
        select 1
        from public.course_modules m
        join public.enrollments e on e.course_id = m.course_id
        where m.id = lessons.module_id
          and e.student_id = auth.uid() and e.status = 'active'
      )
    )
  );
drop policy if exists "Admins manage lessons" on public.lessons;
create policy "Admins manage lessons" on public.lessons
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Students may request enrolment, but cannot activate themselves or mark
-- payments as paid. Admins manage enrolment/payment states.
drop policy if exists "Students read own enrollments" on public.enrollments;
create policy "Students read own enrollments" on public.enrollments
  for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "Students request enrolment" on public.enrollments;
create policy "Students request enrolment" on public.enrollments
  for insert to authenticated with check (
    student_id = auth.uid()
    and status = 'pending'
    and payment_status in ('unpaid','pending')
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.is_published
        and delivery_mode = any(c.learning_modes)
    )
  );
drop policy if exists "Admins manage enrollments" on public.enrollments;
create policy "Admins manage enrollments" on public.enrollments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Students can view and record only their own progress for lessons in active
-- courses. Admins can review/manage all progress.
drop policy if exists "Students read own lesson progress" on public.lesson_progress;
create policy "Students read own lesson progress" on public.lesson_progress
  for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "Students record own lesson progress" on public.lesson_progress;
create policy "Students record own lesson progress" on public.lesson_progress
  for insert to authenticated with check (
    student_id = auth.uid() and exists (
      select 1
      from public.lessons l
      join public.course_modules m on m.id = l.module_id
      join public.enrollments e on e.course_id = m.course_id
      where l.id = lesson_id and e.student_id = auth.uid() and e.status = 'active'
    )
  );
drop policy if exists "Students remove own lesson progress" on public.lesson_progress;
create policy "Students remove own lesson progress" on public.lesson_progress
  for delete to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "Admins manage lesson progress" on public.lesson_progress;
create policy "Admins manage lesson progress" on public.lesson_progress
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select, insert, update, delete on public.course_modules, public.lessons to authenticated;
grant select, insert, update, delete on public.enrollments to authenticated;
grant select, insert, delete on public.lesson_progress to authenticated;
