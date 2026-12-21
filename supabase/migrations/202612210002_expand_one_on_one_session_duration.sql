-- Allow longer one-on-one sessions. UI accepts 15-minute increments up to 8 hours.
alter table public.lms_live_sessions
  drop constraint if exists lms_live_sessions_duration_minutes_check;

alter table public.lms_live_sessions
  add constraint lms_live_sessions_duration_minutes_check
  check (duration_minutes between 15 and 480);
