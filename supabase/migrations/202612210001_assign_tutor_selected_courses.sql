-- Ensure approved tutors are mapped to the courses they selected in their application.
-- Final course access remains gated by public.is_course_tutor(), which also requires
-- tutor_onboarding.status = 'cleared'.

create or replace function public.review_tutor_application(
  p_application_id uuid,
  p_decision text,
  p_admin_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_courses text[];
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can review tutor applications';
  end if;
  if p_decision not in ('approved','rejected','more_information','suspended') then
    raise exception 'Invalid application decision';
  end if;

  select user_id, courses
    into v_user_id, v_courses
  from public.tutor_applications
  where id = p_application_id
  for update;

  if v_user_id is null then
    raise exception 'Tutor application not found';
  end if;

  update public.tutor_applications
    set status = p_decision,
        admin_notes = p_admin_notes,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
  where id = p_application_id;

  if p_decision = 'approved' then
    insert into public.user_roles(user_id, role)
    values (v_user_id, 'tutor')
    on conflict (user_id) do update set role = 'tutor';

    -- Match the course titles selected in the application to academy course records.
    insert into public.course_tutors(course_id, tutor_id, assigned_by)
    select c.id, v_user_id, auth.uid()
    from public.courses c
    join unnest(coalesce(v_courses, '{}'::text[])) as selected_course(course_name)
      on lower(btrim(c.title)) = lower(btrim(selected_course.course_name))
    on conflict (course_id, tutor_id) do nothing;

  elsif p_decision in ('rejected','suspended') then
    update public.user_roles
      set role = 'student'
    where user_id = v_user_id and role = 'tutor';
    delete from public.course_tutors where tutor_id = v_user_id;
  end if;
end;
$$;

grant execute on function public.review_tutor_application(uuid,text,text) to authenticated;

-- Backfill course assignments for tutors who were approved before this migration.
insert into public.course_tutors(course_id, tutor_id, assigned_by)
select c.id, a.user_id, a.reviewed_by
from public.tutor_applications a
join lateral unnest(coalesce(a.courses, '{}'::text[])) selected_course(course_name) on true
join public.courses c on lower(btrim(c.title)) = lower(btrim(selected_course.course_name))
where a.status = 'approved'
on conflict (course_id, tutor_id) do nothing;
