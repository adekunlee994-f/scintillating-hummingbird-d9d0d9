-- Tighten student resubmission window and permit common text/archive assignment files.
drop policy if exists "Students update own ungraded assignments" on public.lms_assignment_submissions;
create policy "Students update own ungraded assignments" on public.lms_assignment_submissions
for update to authenticated using (
  student_id = auth.uid() and score is null
  and exists (
    select 1 from public.lms_assignments a
    where a.id = assignment_id and (a.due_at is null or a.due_at >= now())
  )
) with check (
  student_id = auth.uid() and score is null
  and exists (
    select 1 from public.lms_assignments a
    where a.id = assignment_id and (a.due_at is null or a.due_at >= now())
  )
);

update storage.buckets
set allowed_mime_types = array[
  'video/mp4','video/webm','video/quicktime','application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint','application/msword','image/jpeg','image/png',
  'text/plain','application/zip','application/x-zip-compressed'
]
where id = 'lms-course-files';
