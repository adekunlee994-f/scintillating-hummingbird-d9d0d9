-- Add configurable per-student quiz attempt limits (default: one attempt).
alter table public.quizzes
  add column if not exists max_attempts integer not null default 1
  check (max_attempts between 1 and 10);

create or replace function public.submit_lms_quiz(p_quiz_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid := auth.uid();
  v_total integer;
  v_correct integer;
  v_score integer;
  v_pass_mark integer;
  v_max_attempts integer;
  v_attempt_count integer;
  v_attempt_id uuid;
  v_quiz_module uuid;
  v_course_id uuid;
begin
  if v_student is null then
    raise exception 'You must be signed in to submit a quiz.';
  end if;

  -- Lock the quiz row so simultaneous submissions cannot exceed the limit.
  select q.module_id, q.pass_mark, q.max_attempts
    into v_quiz_module, v_pass_mark, v_max_attempts
  from public.quizzes q
  where q.id = p_quiz_id and q.is_published
  for update;

  if v_quiz_module is null then
    raise exception 'This quiz is not available.';
  end if;

  select m.course_id into v_course_id
  from public.course_modules m where m.id = v_quiz_module;

  if not exists (
    select 1 from public.enrollments e
    where e.course_id = v_course_id
      and e.student_id = v_student
      and e.status = 'active'
  ) then
    raise exception 'You need an active enrolment to submit this quiz.';
  end if;

  select count(*) into v_attempt_count
  from public.quiz_attempts a
  where a.quiz_id = p_quiz_id and a.student_id = v_student;

  if v_attempt_count >= v_max_attempts then
    raise exception 'You have used all allowed attempts for this assessment.';
  end if;

  select count(*) into v_total
  from public.quiz_questions qq where qq.quiz_id = p_quiz_id;

  if v_total = 0 then
    raise exception 'This quiz has no questions yet.';
  end if;

  select count(*) into v_correct
  from public.quiz_questions qq
  join public.quiz_answer_keys ak on ak.question_id = qq.id
  where qq.quiz_id = p_quiz_id
    and (p_answers ->> qq.id::text) ~ '^[0-9]+$'
    and (p_answers ->> qq.id::text)::integer = ak.correct_option
    and ak.correct_option < jsonb_array_length(qq.options);

  v_score := round((v_correct::numeric / v_total) * 100)::integer;

  insert into public.quiz_attempts
    (quiz_id, student_id, answers, score, correct_count, total_questions, passed)
  values
    (p_quiz_id, v_student, coalesce(p_answers, '{}'::jsonb), v_score,
     v_correct, v_total, v_score >= v_pass_mark)
  returning id into v_attempt_id;

  return jsonb_build_object(
    'attempt_id', v_attempt_id,
    'score', v_score,
    'correct_count', v_correct,
    'total_questions', v_total,
    'passed', v_score >= v_pass_mark,
    'pass_mark', v_pass_mark
  );
end;
$$;

revoke all on function public.submit_lms_quiz(uuid, jsonb) from public;
grant execute on function public.submit_lms_quiz(uuid, jsonb) to authenticated;
