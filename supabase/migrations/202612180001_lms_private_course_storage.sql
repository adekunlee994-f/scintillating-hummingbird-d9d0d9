-- Private storage for ADEK Studio Academy course videos and learning resources.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lms-course-files',
  'lms-course-files',
  false,
  104857600,
  array['video/mp4','video/webm','video/quicktime','application/pdf','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/msword','image/jpeg','image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins upload LMS course files" on storage.objects;
create policy "Admins upload LMS course files"
on storage.objects for insert to authenticated
with check (bucket_id = 'lms-course-files' and public.is_admin());

drop policy if exists "Admins update LMS course files" on storage.objects;
create policy "Admins update LMS course files"
on storage.objects for update to authenticated
using (bucket_id = 'lms-course-files' and public.is_admin())
with check (bucket_id = 'lms-course-files' and public.is_admin());

drop policy if exists "Admins delete LMS course files" on storage.objects;
create policy "Admins delete LMS course files"
on storage.objects for delete to authenticated
using (bucket_id = 'lms-course-files' and public.is_admin());

drop policy if exists "Enrolled learners read LMS course files" on storage.objects;
create policy "Enrolled learners read LMS course files"
on storage.objects for select to authenticated
using (
  bucket_id = 'lms-course-files'
  and (
    public.is_admin()
    or exists (
      select 1
      from public.enrollments e
      where e.student_id = auth.uid()
        and e.status = 'active'
        and e.course_id::text = (storage.foldername(name))[1]
    )
  )
);
