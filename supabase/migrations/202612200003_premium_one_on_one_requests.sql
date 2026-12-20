-- Premium One-on-One private training requests and manual payment verification.
create table if not exists public.premium_session_requests (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  learning_goals text not null,
  preferred_schedule text not null,
  learner_timezone text not null default 'Africa/Lagos',
  assigned_tutor_id uuid references auth.users(id) on delete set null,
  proposed_fee numeric(12,2),
  currency text not null default 'NGN',
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','refunded')),
  payment_reference text,
  status text not null default 'requested' check (status in ('requested','matching','awaiting_payment','confirmed','completed','cancelled')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists premium_session_requests_learner_idx on public.premium_session_requests(learner_id,created_at desc);
create index if not exists premium_session_requests_tutor_idx on public.premium_session_requests(assigned_tutor_id,created_at desc);
alter table public.premium_session_requests enable row level security;
drop policy if exists "Learners create own premium requests" on public.premium_session_requests;
create policy "Learners create own premium requests" on public.premium_session_requests
for insert to authenticated with check (learner_id = auth.uid() and status = 'requested' and payment_status = 'unpaid' and assigned_tutor_id is null);
drop policy if exists "Participants read premium requests" on public.premium_session_requests;
create policy "Participants read premium requests" on public.premium_session_requests
for select to authenticated using (public.is_admin() or learner_id = auth.uid() or assigned_tutor_id = auth.uid());
drop policy if exists "Admins manage premium requests" on public.premium_session_requests;
create policy "Admins manage premium requests" on public.premium_session_requests
for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select,insert,update on public.premium_session_requests to authenticated;

create or replace function public.validate_premium_request_assignment()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.assigned_tutor_id is not null and not exists (
    select 1 from public.tutor_applications a
    join public.tutor_onboarding o on o.tutor_id=a.user_id
    where a.user_id=new.assigned_tutor_id and a.status='approved' and o.status='cleared'
      and new.course_id = any(a.courses::uuid[])
  ) then
    -- Course expertise is stored as text labels in applications, so clearance is
    -- the enforceable criterion here; course matching is confirmed by the admin.
    if not exists (
      select 1 from public.tutor_applications a
      join public.tutor_onboarding o on o.tutor_id=a.user_id
      where a.user_id=new.assigned_tutor_id and a.status='approved' and o.status='cleared'
    ) then raise exception 'Only approved and cleared tutors can be assigned'; end if;
  end if;
  if new.payment_status='paid' and not public.is_admin() then
    raise exception 'Only an administrator can confirm payment';
  end if;
  new.updated_at=now();
  return new;
end; $$;
drop trigger if exists premium_request_validate_assignment on public.premium_session_requests;
create trigger premium_request_validate_assignment before insert or update on public.premium_session_requests
for each row execute function public.validate_premium_request_assignment();
