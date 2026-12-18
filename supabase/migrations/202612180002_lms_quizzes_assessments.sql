-- Quizzes and assessments for ADEK Studio Academy LMS.
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  description text not null default '',
  pass_mark integer not null default 50 check (pass_mark between 0 and 100),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  question text not null,
  options jsonb not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint quiz_question_options_array check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2)
);

-- Answer keys are isolated from student-readable question content.
create table if not exists public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions(id) on delete cascade,
  correct_option integer not null check (correct_option >= 0)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  score integer not null check (score between 0 and 100),
  correct_count integer not null default 0,
  total_questions integer not null default 0,
  passed boolean not null default false,
  submitted_at timestamptz not null default now()
);

create index if not exists quizzes_module_id_idx on public.quizzes(module_id);
create index if not exists quiz_questions_quiz_id_idx on public.quiz_questions(quiz_id);
create index if not exists quiz_attempts_student_quiz_idx on public.quiz_attempts(student_id, quiz_id);

alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;

drop policy if exists "Read published quizzes for enrolled learners" on public.quizzes;
create policy "Read published quizzes for enrolled learners" on public.quizzes
for select to authenticated using (
  public.is_admin() or (
    is_published and exists (
      select 1 from public.course_modules m
      join public.enrollments e on e.course_id = m.course_id
      where m.id = quizzes.module_id and e.student_id = auth.uid() and e.status = 'active'
    )
  )
);
drop policy if exists "Admins manage quizzes" on public.quizzes;
create policy "Admins manage quizzes" on public.quizzes
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Read questions for published enrolled quizzes" on public.quiz_questions;
create policy "Read questions for published enrolled quizzes" on public.quiz_questions
for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.quizzes q
    join public.course_modules m on m.id = q.module_id
    join public.enrollments e on e.course_id = m.course_id
    where q.id = quiz_questions.quiz_id and q.is_published
      and e.student_id = auth.uid() and e.status = 'active'
  )
);
drop policy if exists "Admins manage quiz questions" on public.quiz_questions;
create policy "Admins manage quiz questions" on public.quiz_questions
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins manage quiz answer keys" on public.quiz_answer_keys;
create policy "Admins manage quiz answer keys" on public.quiz_answer_keys
for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Students read own quiz attempts" on public.quiz_attempts;
create policy "Students read own quiz attempts" on public.quiz_attempts
for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "Admins manage quiz attempts" on public.quiz_attempts;
create policy "Admins manage quiz attempts" on public.quiz_attempts
for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.quizzes, public.quiz_questions to authenticated;
grant select, insert, update, delete on public.quiz_answer_keys to authenticated;
grant select on public.quiz_attempts to authenticated;
grant insert, update, delete on public.quiz_attempts to authenticated;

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
  v_attempt_id uuid;
  v_quiz_module uuid;
  v_course_id uuid;
begin
  if v_student is null then
    raise exception 'You must be signed in to submit a quiz.';
  end if;

  select q.module_id, q.pass_mark into v_quiz_module, v_pass_mark
  from public.quizzes q where q.id = p_quiz_id and q.is_published;
  if v_quiz_module is null then
    raise exception 'This quiz is not available.';
  end if;

  select m.course_id into v_course_id from public.course_modules m where m.id = v_quiz_module;
  if not exists (
    select 1 from public.enrollments e
    where e.course_id = v_course_id and e.student_id = v_student and e.status = 'active'
  ) then
    raise exception 'You need an active enrolment to submit this quiz.';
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

  insert into public.quiz_attempts (quiz_id, student_id, answers, score, correct_count, total_questions, passed)
  values (p_quiz_id, v_student, coalesce(p_answers, '{}'::jsonb), v_score, v_correct, v_total, v_score >= v_pass_mark)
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
