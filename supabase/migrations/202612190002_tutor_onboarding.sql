-- Detailed tutor onboarding and final administrator clearance.
create table if not exists public.tutor_onboarding (
 id uuid primary key default gen_random_uuid(), tutor_id uuid not null unique references auth.users(id) on delete cascade,
 professional_bio text not null default '', qualifications_summary text not null default '', portfolio_url text, work_samples_url text, credential_file_path text,
 handbook_ack_at timestamptz, conduct_ack_at timestamptz, orientation_ack_at timestamptz,
 status text not null default 'in_progress' check(status in ('in_progress','submitted','needs_changes','cleared')),
 submitted_at timestamptz, admin_notes text, cleared_by uuid references auth.users(id) on delete set null, cleared_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.tutor_onboarding enable row level security;
drop policy if exists "Tutors read own onboarding" on public.tutor_onboarding;
create policy "Tutors read own onboarding" on public.tutor_onboarding for select to authenticated using(tutor_id=auth.uid() or public.is_admin());
drop policy if exists "Tutors create own onboarding" on public.tutor_onboarding;
create policy "Tutors create own onboarding" on public.tutor_onboarding for insert to authenticated with check(tutor_id=auth.uid() and status='in_progress');
drop policy if exists "Tutors update own onboarding" on public.tutor_onboarding;
create policy "Tutors update own onboarding" on public.tutor_onboarding for update to authenticated using(tutor_id=auth.uid() and status in('in_progress','needs_changes')) with check(tutor_id=auth.uid() and status in('in_progress','needs_changes'));
drop policy if exists "Admins manage tutor onboarding" on public.tutor_onboarding;
create policy "Admins manage tutor onboarding" on public.tutor_onboarding for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant select,insert,update on public.tutor_onboarding to authenticated;
create or replace function public.protect_tutor_onboarding_review_fields() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() and current_setting('app.tutor_onboarding_submit', true) is distinct from 'true' then
  if new.status in('submitted','cleared') or (new.status is distinct from old.status and new.status not in('in_progress','needs_changes')) then raise exception 'Only an administrator can change onboarding review status'; end if;
  new.admin_notes:=old.admin_notes; new.cleared_by:=old.cleared_by; new.cleared_at:=old.cleared_at; new.submitted_at:=old.submitted_at;
 end if;
 new.updated_at:=now(); return new;
end; $$;
drop trigger if exists tutor_onboarding_protect_review_fields on public.tutor_onboarding;
create trigger tutor_onboarding_protect_review_fields before update on public.tutor_onboarding for each row execute function public.protect_tutor_onboarding_review_fields();
create or replace function public.submit_tutor_onboarding() returns void language plpgsql security definer set search_path=public as $$
declare v public.tutor_onboarding%rowtype;
begin
 select * into v from public.tutor_onboarding where tutor_id=auth.uid() for update;
 if not found then raise exception 'Complete your onboarding profile first'; end if;
 if length(trim(v.professional_bio))<40 then raise exception 'Professional bio must contain at least 40 characters'; end if;
 if length(trim(v.qualifications_summary))<5 then raise exception 'Please provide your qualifications'; end if;
 if v.credential_file_path is null then raise exception 'Upload at least one qualification or certificate'; end if;
 if v.handbook_ack_at is null or v.conduct_ack_at is null or v.orientation_ack_at is null then raise exception 'Complete all handbook, conduct and orientation acknowledgements'; end if;
 perform set_config('app.tutor_onboarding_submit','true',true);
 update public.tutor_onboarding set status='submitted',submitted_at=now(),updated_at=now() where tutor_id=auth.uid();
end; $$;
grant execute on function public.submit_tutor_onboarding() to authenticated;
create or replace function public.review_tutor_onboarding(p_tutor_id uuid,p_decision text,p_admin_notes text default null) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Only an administrator can review tutor onboarding'; end if;
 if p_decision not in('cleared','needs_changes') then raise exception 'Invalid onboarding decision'; end if;
 update public.tutor_onboarding set status=p_decision,admin_notes=p_admin_notes,cleared_by=case when p_decision='cleared' then auth.uid() else null end,cleared_at=case when p_decision='cleared' then now() else null end,updated_at=now() where tutor_id=p_tutor_id and status='submitted';
 if not found then raise exception 'No submitted onboarding record found'; end if;
end; $$;
grant execute on function public.review_tutor_onboarding(uuid,text,text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('tutor-credentials','tutor-credentials',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists "Tutors upload own credentials" on storage.objects;
create policy "Tutors upload own credentials" on storage.objects for insert to authenticated with check(bucket_id='tutor-credentials' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.user_roles where user_id=auth.uid() and role='tutor'));
drop policy if exists "Tutors and admins read credentials" on storage.objects;
create policy "Tutors and admins read credentials" on storage.objects for select to authenticated using(bucket_id='tutor-credentials' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
create or replace function public.is_course_tutor(p_course_id uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.course_tutors ct join public.tutor_onboarding o on o.tutor_id=ct.tutor_id and o.status='cleared' where ct.course_id=p_course_id and ct.tutor_id=auth.uid());
$$;
grant execute on function public.is_course_tutor(uuid) to authenticated;
