-- Tutor applications with administrator-controlled approval.
create table if not exists public.tutor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text not null,
  whatsapp text,
  location text,
  professional_title text,
  specialisation text not null,
  years_experience text not null,
  current_employment text,
  linkedin_url text,
  portfolio_url text,
  social_links text,
  courses text[] not null default '{}',
  has_taught_before boolean not null default false,
  teaching_experience text,
  teaching_formats text[] not null default '{}',
  tools_and_software text,
  projects_and_expertise text,
  qualifications text,
  availability_days text[] not null default '{}',
  availability_hours text,
  assessment_notes text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','more_information','suspended')),
  admin_notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tutor_applications enable row level security;
drop policy if exists "Applicants create own tutor application" on public.tutor_applications;
create policy "Applicants create own tutor application" on public.tutor_applications
for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "Applicants read own tutor application" on public.tutor_applications;
create policy "Applicants read own tutor application" on public.tutor_applications
for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Admins manage tutor applications" on public.tutor_applications;
create policy "Admins manage tutor applications" on public.tutor_applications
for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert on public.tutor_applications to authenticated;
grant update on public.tutor_applications to authenticated;

create or replace function public.review_tutor_application(p_application_id uuid, p_decision text, p_admin_notes text default null)
returns void language plpgsql security definer set search_path = public
as $$
declare v_user_id uuid;
begin
  if not public.is_admin() then raise exception 'Only an administrator can review tutor applications'; end if;
  if p_decision not in ('approved','rejected','more_information','suspended') then raise exception 'Invalid application decision'; end if;
  select user_id into v_user_id from public.tutor_applications where id = p_application_id for update;
  if v_user_id is null then raise exception 'Tutor application not found'; end if;
  update public.tutor_applications
    set status = p_decision, admin_notes = p_admin_notes, reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
    where id = p_application_id;
  if p_decision = 'approved' then
    insert into public.user_roles(user_id, role) values (v_user_id, 'tutor')
    on conflict (user_id) do update set role = 'tutor';
  elsif p_decision in ('rejected','suspended') then
    update public.user_roles set role = 'student' where user_id = v_user_id and role = 'tutor';
  end if;
end;
$$;
grant execute on function public.review_tutor_application(uuid,text,text) to authenticated;
