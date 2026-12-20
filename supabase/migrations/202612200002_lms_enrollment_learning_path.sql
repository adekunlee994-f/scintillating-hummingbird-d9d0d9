-- Store the chosen learning path on each LMS enrolment request.
alter table public.enrollments
  add column if not exists learning_path text not null default 'standard';

alter table public.enrollments
  drop constraint if exists enrollments_learning_path_check;

alter table public.enrollments
  add constraint enrollments_learning_path_check
  check (learning_path in ('standard', 'premium_one_on_one'));

-- Permit a learner to request the same course in a different learning path.
alter table public.enrollments
  drop constraint if exists enrollments_student_id_course_id_delivery_mode_key;

alter table public.enrollments
  add constraint enrollments_student_course_delivery_path_key
  unique (student_id, course_id, delivery_mode, learning_path);
