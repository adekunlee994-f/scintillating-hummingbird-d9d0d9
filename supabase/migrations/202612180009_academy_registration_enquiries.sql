-- Store public academy registration enquiries outside Netlify Forms.
create table if not exists public.academy_registration_enquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text not null,
  course text not null,
  learning_format text not null,
  experience_level text not null,
  goals text,
  privacy_consent boolean not null default false,
  source_page text,
  created_at timestamptz not null default now()
);

alter table public.academy_registration_enquiries enable row level security;

drop policy if exists "Public can submit academy enquiries" on public.academy_registration_enquiries;
create policy "Public can submit academy enquiries"
on public.academy_registration_enquiries
for insert
to anon, authenticated
with check (
  privacy_consent = true
  and length(trim(full_name)) > 1
  and length(trim(phone)) > 5
  and length(trim(email)) > 3
  and length(trim(course)) > 1
);

drop policy if exists "Admins can read academy enquiries" on public.academy_registration_enquiries;
create policy "Admins can read academy enquiries"
on public.academy_registration_enquiries
for select
to authenticated
using (
  exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.role = 'admin'
  )
);

grant insert on public.academy_registration_enquiries to anon, authenticated;
grant select on public.academy_registration_enquiries to authenticated;
