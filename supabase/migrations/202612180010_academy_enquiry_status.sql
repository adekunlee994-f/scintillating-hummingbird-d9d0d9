-- Add an admin-managed status to public registration enquiries.
alter table public.academy_registration_enquiries
  add column if not exists status text not null default 'new'
  check (status in ('new', 'contacted', 'registered', 'rejected'));

drop policy if exists "Admins can update academy enquiries" on public.academy_registration_enquiries;
create policy "Admins can update academy enquiries"
on public.academy_registration_enquiries
for update
to authenticated
using (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'admin'
  )
);

grant update on public.academy_registration_enquiries to authenticated;
