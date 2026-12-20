-- Link paid Premium One-on-One requests to the existing live-session calendar.
alter table public.lms_live_sessions
  add column if not exists premium_request_id uuid
  references public.premium_session_requests(id) on delete set null;

create unique index if not exists lms_live_sessions_premium_request_uidx
  on public.lms_live_sessions(premium_request_id)
  where premium_request_id is not null;

drop policy if exists "Admins schedule paid premium sessions" on public.lms_live_sessions;
create policy "Admins schedule paid premium sessions"
on public.lms_live_sessions for insert to authenticated
with check (
  public.is_admin()
  and premium_request_id is not null
  and exists (
    select 1
    from public.premium_session_requests r
    where r.id = lms_live_sessions.premium_request_id
      and r.learner_id = lms_live_sessions.student_id
      and r.course_id = lms_live_sessions.course_id
      and r.assigned_tutor_id = lms_live_sessions.tutor_id
      and r.payment_status = 'paid'
      and r.proposed_fee is not null
      and r.proposed_fee > 0
      and r.status <> 'cancelled'
  )
);
