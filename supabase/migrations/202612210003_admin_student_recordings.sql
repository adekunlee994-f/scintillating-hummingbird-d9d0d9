-- Admin-managed recording links for one-on-one lesson sessions.
alter table public.lms_live_sessions
  add column if not exists recording_url text;

comment on column public.lms_live_sessions.recording_url is
  'Optional recording URL attached by an authorised academy administrator.';
