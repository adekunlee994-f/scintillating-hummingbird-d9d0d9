-- Start each learner's training clock only when an administrator activates enrolment.
alter table public.enrollments
  add column if not exists activated_at timestamptz,
  add column if not exists training_ends_at timestamptz;

create or replace function public.set_enrollment_training_dates()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'active' then
      new.activated_at := now();
      new.training_ends_at := now() + interval '4 months';
    end if;
  elsif new.status = 'active' and old.status is distinct from 'active' then
    new.activated_at := now();
    new.training_ends_at := now() + interval '4 months';
  elsif new.status <> 'active' then
    new.activated_at := null;
    new.training_ends_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists set_enrollment_training_dates on public.enrollments;
create trigger set_enrollment_training_dates
before insert or update of status on public.enrollments
for each row execute function public.set_enrollment_training_dates();

grant select (activated_at, training_ends_at) on public.enrollments to authenticated;
