import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, CheckCircle2, CirclePlay, FileText, Plus, Video, Pencil, Trash2, Upload, Users, CalendarDays, ClipboardCheck, Award, ChartNoAxesCombined, GraduationCap } from 'lucide-react'
import { deleteLmsFile, deleteRow, insertRow, queryTable, signedLmsFileUrl, updateRow, uploadLmsFile } from '@/lib/lms'
import { LmsQuizCenter } from '@/components/LmsQuizCenter'
import { LmsAssignmentCenter } from '@/components/LmsAssignmentCenter'
import { LmsGradebook } from '@/components/LmsGradebook'
import { LmsCertificates } from '@/components/LmsCertificates'
import { LmsLiveClasses } from '@/components/LmsLiveClasses'

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } }
type Course = { id: string; slug: string; title: string; category: string }
type Enrollment = { id: string; student_id: string; course_id: string; status: string; payment_status: string }
type Module = { id: string; course_id: string; title: string; description: string; sort_order: number; is_all_students: boolean }
type Lesson = { id: string; module_id: string; title: string; content: string; video_url: string | null; resource_url: string | null; duration_minutes: number | null; sort_order: number; is_published: boolean }
type Progress = { id: string; student_id: string; lesson_id: string; completed_at: string }
type Profile = { id: string; full_name: string; phone: string | null }

function videoEmbed(url: string) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname.includes('youtu.be')) return 'https://www.youtube-nocookie.com/embed/' + parsed.pathname.slice(1)
    if (parsed.hostname.includes('youtube.com')) {
      const id = parsed.searchParams.get('v') || parsed.pathname.split('/').filter(Boolean).pop()
      return id ? 'https://www.youtube-nocookie.com/embed/' + id : null
    }
    if (parsed.hostname.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop()
      return id ? 'https://player.vimeo.com/video/' + id : null
    }
  } catch { return null }
  return null
}

export function LmsLearningHub({ session, isAdmin, isTutor = false, enrollments, courses }: { session: Session; isAdmin: boolean; isTutor?: boolean; enrollments: Enrollment[]; courses: Course[] }) {
  const [modules, setModules] = useState<Module[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [progress, setProgress] = useState<Progress[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [selectedCourse, setSelectedCourse] = useState('')
  const [selectedLesson, setSelectedLesson] = useState('')
  const [moduleTitle, setModuleTitle] = useState('')
  const [moduleDescription, setModuleDescription] = useState('')
  const [moduleAllStudents, setModuleAllStudents] = useState(true)
  const [moduleStudentIds, setModuleStudentIds] = useState<string[]>([])
  const [lessonModule, setLessonModule] = useState('')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [lessonAudienceMode, setLessonAudienceMode] = useState<'inherit' | 'all' | 'selected'>('inherit')
  const [lessonStudentIds, setLessonStudentIds] = useState<string[]>([])
  const [videoUrl, setVideoUrl] = useState('')
  const [resourceUrl, setResourceUrl] = useState('')
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [resourceFile, setResourceFile] = useState<File | null>(null)
  const [duration, setDuration] = useState('')
  const [editingModule, setEditingModule] = useState('')
  const [editingLesson, setEditingLesson] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editContent, setEditContent] = useState('')
  const [editVideo, setEditVideo] = useState('')
  const [editResource, setEditResource] = useState('')
  const [editDuration, setEditDuration] = useState('')
  const [resolvedVideo, setResolvedVideo] = useState('')
  const [resolvedResource, setResolvedResource] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeLmsTab, setActiveLmsTab] = useState<'learning' | 'live-classes' | 'quizzes' | 'assignments' | 'grades' | 'certificates'>('learning')

  const activeCourseIds = useMemo(() => new Set(enrollments.filter((item) => item.status === 'active').map((item) => item.course_id)), [enrollments])
  const availableCourses = isAdmin || isTutor ? courses : courses.filter((course) => activeCourseIds.has(course.id))
  const selectedCourseModules = modules.filter((item) => item.course_id === selectedCourse)
  const currentLesson = lessons.find((item) => item.id === selectedLesson) || null
  const completedIds = useMemo(() => new Set(progress.filter((item) => item.student_id === session.user.id).map((item) => item.lesson_id)), [progress, session.user.id])
  const studentCourseStats = availableCourses.map((course) => {
    const courseModuleIds = new Set(modules.filter((item) => item.course_id === course.id).map((item) => item.id))
    const publishedLessons = lessons.filter((lesson) => courseModuleIds.has(lesson.module_id) && lesson.is_published)
    const completed = publishedLessons.filter((lesson) => completedIds.has(lesson.id)).length
    return {
      id: course.id,
      title: course.title,
      completed,
      total: publishedLessons.length,
      percent: publishedLessons.length ? Math.round(completed / publishedLessons.length * 100) : 0,
    }
  })
  const dashboardLessonTotal = studentCourseStats.reduce((sum, item) => sum + item.total, 0)
  const dashboardCompletedTotal = studentCourseStats.reduce((sum, item) => sum + item.completed, 0)
  const dashboardAverage = studentCourseStats.length
    ? Math.round(studentCourseStats.reduce((sum, item) => sum + item.percent, 0) / studentCourseStats.length)
    : 0
  const selectedPublishedLessons = lessons.filter((lesson) => selectedCourseModules.some((module) => module.id === lesson.module_id) && lesson.is_published)
  const courseCompleted = selectedPublishedLessons.filter((lesson) => completedIds.has(lesson.id)).length
  const coursePercent = selectedPublishedLessons.length ? Math.round(courseCompleted / selectedPublishedLessons.length * 100) : 0

  async function loadContent() {
    const [moduleRows, lessonRows, progressRows, profileRows] = await Promise.all([
      queryTable<Module[]>('course_modules', session, 'select=id,course_id,title,description,sort_order,is_all_students&order=sort_order.asc'),
      queryTable<Lesson[]>('lessons', session, 'select=id,module_id,title,content,video_url,resource_url,duration_minutes,sort_order,is_published&order=sort_order.asc'),
      queryTable<Progress[]>('lesson_progress', session, isAdmin ? 'select=id,student_id,lesson_id,completed_at' : 'select=id,student_id,lesson_id,completed_at&student_id=eq.' + session.user.id),
      isAdmin || isTutor ? queryTable<Profile[]>('profiles', session, 'select=id,full_name,phone') : Promise.resolve([] as Profile[]),
    ])
    setModules(moduleRows); setLessons(lessonRows); setProgress(progressRows); setProfiles(profileRows)
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      queryTable<Module[]>('course_modules', session, 'select=id,course_id,title,description,sort_order,is_all_students&order=sort_order.asc'),
      queryTable<Lesson[]>('lessons', session, 'select=id,module_id,title,content,video_url,resource_url,duration_minutes,sort_order,is_published&order=sort_order.asc'),
      queryTable<Progress[]>('lesson_progress', session, isAdmin ? 'select=id,student_id,lesson_id,completed_at' : 'select=id,student_id,lesson_id,completed_at&student_id=eq.' + session.user.id),
      isAdmin || isTutor ? queryTable<Profile[]>('profiles', session, 'select=id,full_name,phone') : Promise.resolve([] as Profile[]),
    ]).then(([moduleRows, lessonRows, progressRows, profileRows]) => {
      if (!mounted) return
      setModules(moduleRows); setLessons(lessonRows); setProgress(progressRows); setProfiles(profileRows)
      if (!selectedCourse && availableCourses[0]) setSelectedCourse(availableCourses[0].id)
    }).catch((e) => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load course lessons.') })
    return () => { mounted = false }
  }, [session.user.id, isAdmin, enrollments.map((item) => item.id + item.status).join('|'), courses.map((item) => item.id).join('|')])

  useEffect(() => {
    let active = true
    async function resolveFiles() {
      setResolvedVideo(''); setResolvedResource('')
      if (!currentLesson) return
      try {
        const [video, resource] = await Promise.all([
          currentLesson.video_url?.startsWith('storage://') ? signedLmsFileUrl(session, currentLesson.video_url) : Promise.resolve(currentLesson.video_url || ''),
          currentLesson.resource_url?.startsWith('storage://') ? signedLmsFileUrl(session, currentLesson.resource_url) : Promise.resolve(currentLesson.resource_url || ''),
        ])
        if (active) { setResolvedVideo(video); setResolvedResource(resource) }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Could not open course file.') }
    }
    resolveFiles()
    return () => { active = false }
  }, [selectedLesson, currentLesson?.video_url, currentLesson?.resource_url])

  async function addModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedCourse || !moduleTitle.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (!moduleAllStudents && moduleStudentIds.length === 0) throw new Error('Select at least one student, or choose All active students.')
      const order = modules.filter((item) => item.course_id === selectedCourse).reduce((max, item) => Math.max(max, item.sort_order), 0) + 1
      const createdModule = await insertRow<{ id: string }[]>('course_modules', session, { course_id: selectedCourse, title: moduleTitle.trim(), description: moduleDescription.trim(), sort_order: order, is_all_students: moduleAllStudents })
      if (!moduleAllStudents) {
        for (const studentId of moduleStudentIds) await insertRow('course_module_students', session, { module_id: createdModule[0].id, student_id: studentId })
      }
      setModuleTitle(''); setModuleDescription(''); setModuleAllStudents(true); setModuleStudentIds([]); await loadContent(); setNotice('Course module created.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the module.') }
    finally { setBusy(false) }
  }

  async function addLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lessonModule || !lessonTitle.trim()) return
    if (lessonAudienceMode === 'selected' && lessonStudentIds.length === 0) { setError('Select at least one student for this lesson, or choose another audience option.'); return }
    setBusy(true); setError(''); setNotice('')
    let uploadedVideo = ''; let uploadedResource = ''
    try {
      const parentModule = modules.find((item) => item.id === lessonModule)
      if (!parentModule) throw new Error('Choose a valid module.')
      if (videoFile) uploadedVideo = await uploadLmsFile(session, videoFile, parentModule.course_id, lessonModule)
      if (resourceFile) uploadedResource = await uploadLmsFile(session, resourceFile, parentModule.course_id, lessonModule)
      const order = lessons.filter((item) => item.module_id === lessonModule).reduce((max, item) => Math.max(max, item.sort_order), 0) + 1
      const createdLessons = await insertRow<{ id: string }[]>('lessons', session, { module_id: lessonModule, title: lessonTitle.trim(), content: lessonContent.trim(), video_url: uploadedVideo || videoUrl.trim() || null, resource_url: uploadedResource || resourceUrl.trim() || null, duration_minutes: duration ? Number(duration) : null, sort_order: order, is_published: false, audience_mode: lessonAudienceMode })
      if (lessonAudienceMode === 'selected') {
        for (const studentId of lessonStudentIds) await insertRow('lesson_students', session, { lesson_id: createdLessons[0].id, student_id: studentId })
      }
      setLessonTitle(''); setLessonContent(''); setVideoUrl(''); setResourceUrl(''); setVideoFile(null); setResourceFile(null); setDuration(''); setLessonAudienceMode('inherit'); setLessonStudentIds([])
      await loadContent(); setNotice('Lesson saved as a draft.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the lesson.') }
    finally { setBusy(false) }
  }

  async function togglePublish(lesson: Lesson) {
    setBusy(true); setError(''); setNotice('')
    try { await updateRow('lessons', session, lesson.id, { is_published: !lesson.is_published }); await loadContent(); setNotice(lesson.is_published ? 'Lesson moved back to draft.' : 'Lesson published for enrolled students.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update lesson publication.') }
    finally { setBusy(false) }
  }

  async function removeLesson(lesson: Lesson) {
    if (!window.confirm('Delete this lesson and its completion records?')) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (lesson.video_url?.startsWith('storage://')) await deleteLmsFile(session, lesson.video_url)
      if (lesson.resource_url?.startsWith('storage://')) await deleteLmsFile(session, lesson.resource_url)
      await fetchLessonDelete(lesson.id)
      setSelectedLesson(''); await loadContent(); setNotice('Lesson deleted.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not delete lesson.') }
    finally { setBusy(false) }
  }

  async function fetchLessonDelete(id: string) {
    await deleteRow('lessons', session, id)
  }

  async function removeModule(module: Module) {
    if (!window.confirm('Delete this module and all its lessons?')) return
    setBusy(true); setError(''); setNotice('')
    try {
      const children = lessons.filter((lesson) => lesson.module_id === module.id)
      await deleteRow('course_modules', session, module.id)
      setModules((current) => current.filter((item) => item.id !== module.id))
      setLessons((current) => current.filter((item) => item.module_id !== module.id))
      if (selectedLesson && children.some((lesson) => lesson.id === selectedLesson)) setSelectedLesson('')
      setEditingModule('')
      await loadContent()
      for (const lesson of children) {
        if (lesson.video_url?.startsWith('storage://')) await deleteLmsFile(session, lesson.video_url)
        if (lesson.resource_url?.startsWith('storage://')) await deleteLmsFile(session, lesson.resource_url)
      }
      setNotice('Module and its lessons deleted successfully.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not delete module.') }
    finally { setBusy(false) }
  }

  function startEditModule(module: Module) {
    setEditingModule(module.id); setEditTitle(module.title); setEditDescription(module.description)
  }
  async function saveModuleEdit(module: Module) {
    setBusy(true); setError('')
    try { await updateRow('course_modules', session, module.id, { title: editTitle.trim(), description: editDescription.trim() }); setEditingModule(''); await loadContent(); setNotice('Module updated.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update module.') }
    finally { setBusy(false) }
  }
  function startEditLesson(lesson: Lesson) {
    setEditingLesson(lesson.id); setEditTitle(lesson.title); setEditContent(lesson.content); setEditVideo(lesson.video_url || ''); setEditResource(lesson.resource_url || ''); setEditDuration(lesson.duration_minutes?.toString() || '')
  }
  async function saveLessonEdit(lesson: Lesson) {
    setBusy(true); setError('')
    try { await updateRow('lessons', session, lesson.id, { title: editTitle.trim(), content: editContent.trim(), video_url: editVideo.trim() || null, resource_url: editResource.trim() || null, duration_minutes: editDuration ? Number(editDuration) : null }); setEditingLesson(''); await loadContent(); setNotice('Lesson updated.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update lesson.') }
    finally { setBusy(false) }
  }

  async function markComplete(lesson: Lesson) {
    if (completedIds.has(lesson.id)) return
    setBusy(true); setError(''); setNotice('')
    try { await insertRow('lesson_progress', session, { student_id: session.user.id, lesson_id: lesson.id }); await loadContent(); setNotice('Lesson marked as complete.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save lesson progress.') }
    finally { setBusy(false) }
  }

  const courseTitle = courses.find((item) => item.id === selectedCourse)?.title || 'Course'
  const embedUrl = resolvedVideo ? videoEmbed(resolvedVideo) : null
  const activeCourseEnrollments = enrollments.filter((item) => item.course_id === selectedCourse && item.status === 'active')
  const progressByStudent = activeCourseEnrollments.map((enrollment) => {
    const student = profiles.find((item) => item.id === enrollment.student_id)
    const done = progress.filter((item) => item.student_id === enrollment.student_id && selectedPublishedLessons.some((lesson) => lesson.id === item.lesson_id)).length
    return { id: enrollment.student_id, name: student?.full_name || 'Learner', done, total: selectedPublishedLessons.length, percent: selectedPublishedLessons.length ? Math.round(done / selectedPublishedLessons.length * 100) : 0 }
  })

  return <section className="lms-panel lms-learning-hub">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin ? 'Course delivery' : isTutor ? 'Tutor workspace' : 'Your classroom'}</span><h3>{isAdmin ? 'Manage course content' : isTutor ? 'Manage your assigned courses' : 'My learning space'}</h3></div><BookOpen className="lms-learning-heading-icon"/></div>
    {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    {notice && <div className="lms-alert lms-alert-success" role="status">{notice}</div>}
    <nav className="lms-workspace-nav" aria-label={isAdmin ? 'Academy workspace sections' : isTutor ? 'Tutor workspace sections' : 'Student learning sections'}>
      <div className="lms-workspace-nav-heading" aria-live="polite">
        <span>{isAdmin ? 'ACADEMY WORKSPACE' : isTutor ? 'TEACHING WORKSPACE' : 'LEARNING WORKSPACE'}</span>
        <small>{isAdmin ? 'Manage delivery and assessment' : isTutor ? 'Teach, assess and support learners' : 'Continue your training'}</small>
      </div>
      <div className="lms-workspace-nav-items">
        {([
          { key: 'learning', label: isAdmin ? 'Course Content' : isTutor ? 'Teaching' : 'My Courses', icon: BookOpen },
          { key: 'live-classes', label: 'Live Classes', icon: CalendarDays },
          { key: 'quizzes', label: isAdmin || isTutor ? 'Quizzes' : 'Quizzes', icon: ClipboardCheck },
          { key: 'assignments', label: 'Assignments', icon: GraduationCap },
          { key: 'grades', label: isAdmin || isTutor ? 'Gradebook' : 'My Grades', icon: ChartNoAxesCombined },
          ...(!isTutor ? [{ key: 'certificates', label: 'Certificates', icon: Award }] : []),
        ] as const).map(({key, label, icon: Icon}) => <button className={activeLmsTab === key ? 'lms-workspace-tab active' : 'lms-workspace-tab'} key={key} type="button" aria-current={activeLmsTab === key ? 'page' : undefined} onClick={() => setActiveLmsTab(key)}>
          <Icon size={17} aria-hidden="true"/><span>{label}</span>
        </button>)}
      </div>
    </nav>
    {activeLmsTab === 'learning' && (availableCourses.length === 0 ? <p className="lms-muted">{isAdmin ? 'No published courses are available to manage.' : isTutor ? 'No assigned courses are available yet. Ask the academy administrator to confirm your course assignment and onboarding clearance.' : 'Your lessons will appear here after the academy activates your enrolment.'}</p> : <>
      {!isAdmin && !isTutor && <section className="lms-student-overview" aria-label="Learning overview">
        <div className="lms-student-overview-heading">
          <div><span className="lms-eyebrow">Your learning at a glance</span><h4>Learning overview</h4></div>
          <span className="lms-student-overview-average">{dashboardAverage}% <small>average progress</small></span>
        </div>
        <div className="lms-student-overview-stats">
          <div><strong>{studentCourseStats.length}</strong><span>Active courses</span></div>
          <div><strong>{dashboardCompletedTotal}</strong><span>Lessons completed</span></div>
          <div><strong>{dashboardLessonTotal}</strong><span>Published lessons</span></div>
        </div>
        <div className="lms-student-course-progress">
          {studentCourseStats.map((item) => <article key={item.id}>
            <div><strong>{item.title}</strong><span>{item.completed} of {item.total} lessons · {item.percent}%</span></div>
            <div className="lms-progress-track"><span style={{ width: item.percent + '%' }}/></div>
            {item.total === 0 && <small>Lessons will appear here when your instructor publishes them.</small>}
          </article>)}
        </div>
      </section>}
      <label className="lms-course-picker">{isAdmin ? 'Choose a course to manage' : isTutor ? 'Choose an assigned course' : 'Choose an active course'}
        <select value={selectedCourse} onChange={(e) => { setSelectedCourse(e.target.value); setSelectedLesson(''); setLessonModule('') }}>
          {availableCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
        </select>
      </label>
      {!isAdmin && !isTutor && <div className="lms-progress-card"><div><strong>Your course progress</strong><span>{courseCompleted} of {selectedPublishedLessons.length} lessons completed</span></div><b>{coursePercent}%</b><div className="lms-progress-track"><span style={{ width: coursePercent + '%' }}/></div></div>}
      {(isAdmin || isTutor) && <div className="lms-content-admin-grid">
        <form className="lms-content-form" onSubmit={addModule}>
          <h4><Plus size={16}/> Add course module</h4>
          <label>Module title<input required value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} placeholder="e.g. Introduction and fundamentals"/></label>
          <label>Description<textarea value={moduleDescription} onChange={(e) => setModuleDescription(e.target.value)} rows={2} placeholder="What students will learn in this module"/></label>
          <fieldset className="lms-audience-fieldset"><legend>Who can access this module?</legend>
            <label className="lms-checkbox-label"><input type="checkbox" checked={moduleAllStudents} onChange={(e) => { setModuleAllStudents(e.target.checked); if (e.target.checked) setModuleStudentIds([]) }}/> All active students enrolled in this course</label>
            <label className="lms-checkbox-label"><input type="checkbox" checked={!moduleAllStudents} onChange={(e) => setModuleAllStudents(!e.target.checked)}/> Select specific students</label>
            {!moduleAllStudents && <><select multiple size={Math.min(6, Math.max(3, activeCourseEnrollments.length))} value={moduleStudentIds} onChange={(e) => setModuleStudentIds(Array.from(e.target.selectedOptions, (option) => option.value))} aria-label="Select students for this module">{activeCourseEnrollments.map((enrollment) => { const person = profiles.find((profile) => profile.id === enrollment.student_id); return <option key={enrollment.student_id} value={enrollment.student_id}>{person?.full_name || 'Learner'} · {enrollment.student_id.slice(0, 8)}</option> })}</select><small>Hold Ctrl (Windows) or Command (Mac) to select multiple students. {moduleStudentIds.length} selected.</small><button type="button" className="lms-secondary-button" onClick={() => setModuleStudentIds(activeCourseEnrollments.map((item) => item.student_id))}>Select all active students</button><button type="button" className="lms-secondary-button" onClick={() => setModuleStudentIds([])}>Clear selection</button></>}
          </fieldset>
          <button className="lms-primary-button" disabled={busy || !selectedCourse}>Create module</button>
        </form>
        <form className="lms-content-form" onSubmit={addLesson}>
          <h4><Plus size={16}/> Add lesson</h4>
          <label>Module<select required value={lessonModule} onChange={(e) => setLessonModule(e.target.value)}><option value="">Select module</option>{selectedCourseModules.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Lesson title<input required value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="e.g. Understanding the basics"/></label>
          <label>Lesson notes / description<textarea value={lessonContent} onChange={(e) => setLessonContent(e.target.value)} rows={3} placeholder="Add lesson text, instructions or notes"/></label>
          <label>Who can access this lesson?<select value={lessonAudienceMode} onChange={(e) => setLessonAudienceMode(e.target.value as 'inherit' | 'all' | 'selected')}><option value="inherit">Use module audience</option><option value="all">All active students in this course</option><option value="selected">Selected students only</option></select></label>
          {lessonAudienceMode === 'selected' && <><select multiple size={Math.min(6, Math.max(3, activeCourseEnrollments.length))} value={lessonStudentIds} onChange={(e) => setLessonStudentIds(Array.from(e.target.selectedOptions, (option) => option.value))} aria-label="Select students for this lesson">{activeCourseEnrollments.map((enrollment) => { const person = profiles.find((profile) => profile.id === enrollment.student_id); return <option key={enrollment.student_id} value={enrollment.student_id}>{person?.full_name || 'Learner'} · {enrollment.student_id.slice(0, 8)}</option> })}</select><small>Hold Ctrl (Windows) or Command (Mac) to select multiple students. {lessonStudentIds.length} selected.</small><button type="button" className="lms-secondary-button" onClick={() => setLessonStudentIds(activeCourseEnrollments.map((item) => item.student_id))}>Select all active students</button><button type="button" className="lms-secondary-button" onClick={() => setLessonStudentIds([])}>Clear selection</button></>}
          <label>Video URL (optional)<input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="YouTube, Vimeo or MP4 link"/></label>
          <label>Upload video (optional)<input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => setVideoFile(e.target.files?.[0] || null)}/></label>
          <label>Resource URL (optional)<input type="url" value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} placeholder="PDF or learning material link"/></label>
          <label>Upload PDF / document (optional)<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,image/png,image/jpeg" onChange={(e) => setResourceFile(e.target.files?.[0] || null)}/></label>
          <label>Duration (minutes)<input type="number" min="0" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 20"/></label>
          <button className="lms-primary-button" disabled={busy || !lessonModule}><Upload size={15}/> {busy ? 'Saving…' : 'Save lesson as draft'}</button>
        </form>
      </div>}
      <div className="lms-learning-layout">
        <div className="lms-module-list">
          <div className="lms-learning-list-heading"><strong>{courseTitle}</strong><span>{selectedCourseModules.length} modules</span></div>
          {selectedCourseModules.length === 0 ? <p className="lms-muted">No modules have been added to this course yet.</p> : selectedCourseModules.map((module) => <div className="lms-module" key={module.id}>
            {editingModule === module.id ? <div className="lms-inline-edit"><input value={editTitle} onChange={(e) => setEditTitle(e.target.value)}/><textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)}/><button onClick={() => saveModuleEdit(module)} disabled={busy}>Save</button><button onClick={() => setEditingModule('')}>Cancel</button></div> : <div className="lms-module-title"><strong>{module.title}</strong>{module.description && <small>{module.description}</small>}{(isAdmin || isTutor) && <div className="lms-manage-actions"><button onClick={() => startEditModule(module)} aria-label="Edit module"><Pencil size={13}/> Edit</button><button onClick={() => removeModule(module)} aria-label="Delete module"><Trash2 size={13}/> Delete</button></div>}</div>}
            {lessons.filter((lesson) => lesson.module_id === module.id && (isAdmin || lesson.is_published)).length === 0 ? <p className="lms-muted lms-empty-lesson">No {isAdmin ? 'lessons' : 'published lessons'} in this module yet.</p> : lessons.filter((lesson) => lesson.module_id === module.id && (isAdmin || lesson.is_published)).map((lesson) => <div className="lms-lesson-row" key={lesson.id}>
              <button className={'lms-lesson-select ' + (selectedLesson === lesson.id ? 'selected' : '')} onClick={() => { setSelectedLesson(lesson.id); setEditingLesson('') }}>
                {completedIds.has(lesson.id) ? <CheckCircle2 size={16}/> : <CirclePlay size={16}/>}
                <span>{lesson.title}<small>{lesson.duration_minutes ? lesson.duration_minutes + ' min' : 'Lesson'}{isAdmin && !lesson.is_published ? ' · Draft' : ''}{isAdmin ? ' · ' + progress.filter((item) => item.lesson_id === lesson.id).length + ' completions' : ''}</small></span>
              </button>
              {isAdmin && <div className="lms-manage-actions"><button onClick={() => startEditLesson(lesson)} aria-label="Edit lesson"><Pencil size={13}/></button><button onClick={() => removeLesson(lesson)} aria-label="Delete lesson"><Trash2 size={13}/></button><button className="lms-publish-button" disabled={busy} onClick={() => togglePublish(lesson)}>{lesson.is_published ? 'Unpublish' : 'Publish'}</button></div>}
            </div>)}
          </div>)}
        </div>
        <div className="lms-lesson-viewer">
          {editingLesson && currentLesson?.id === editingLesson ? <div className="lms-inline-edit"><h4>Edit lesson</h4><label>Title<input value={editTitle} onChange={(e) => setEditTitle(e.target.value)}/></label><label>Notes<textarea value={editContent} onChange={(e) => setEditContent(e.target.value)}/></label><label>Video URL / stored file<input value={editVideo} onChange={(e) => setEditVideo(e.target.value)}/></label><label>Resource URL / stored file<input value={editResource} onChange={(e) => setEditResource(e.target.value)}/></label><label>Duration (minutes)<input type="number" min="0" value={editDuration} onChange={(e) => setEditDuration(e.target.value)}/></label><button className="lms-primary-button" onClick={() => saveLessonEdit(currentLesson)} disabled={busy}>Save changes</button><button onClick={() => setEditingLesson('')}>Cancel</button></div> : !currentLesson || (!isAdmin && !currentLesson.is_published) ? <div className="lms-lesson-placeholder"><Video size={28}/><strong>Select a lesson</strong><span>Lesson content and learning resources will appear here.</span></div> : <>
            <div className="lms-lesson-viewer-heading"><span className="lms-eyebrow">Lesson content</span><h4>{currentLesson.title}</h4>{currentLesson.duration_minutes ? <small>{currentLesson.duration_minutes} minutes</small> : null}</div>
            {embedUrl && <div className="lms-video-frame"><iframe src={embedUrl} title={currentLesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy"/></div>}
            {resolvedVideo && !embedUrl && (currentLesson.video_url?.startsWith('storage://') || /\.(mp4|webm|mov)(\?|$)/i.test(resolvedVideo)) ? <video className="lms-uploaded-video" controls preload="metadata" src={resolvedVideo}/> : resolvedVideo && !embedUrl ? <a className="lms-resource-link" href={resolvedVideo} target="_blank" rel="noreferrer"><Video size={16}/> Open lesson video</a> : null}
            {currentLesson.content && <div className="lms-lesson-notes">{currentLesson.content}</div>}
            {resolvedResource && <a className="lms-resource-link" href={resolvedResource} target="_blank" rel="noreferrer"><FileText size={16}/> Open lesson resource</a>}
            {!isAdmin && <button className="lms-primary-button lms-complete-button" disabled={busy || completedIds.has(currentLesson.id)} onClick={() => markComplete(currentLesson)}>{completedIds.has(currentLesson.id) ? 'Lesson completed' : 'Mark lesson as complete'}</button>}
          </>}
        </div>
      </div>
      {isAdmin && <section className="lms-progress-monitor"><div className="lms-learning-list-heading"><strong><Users size={16}/> Learner progress · {courseTitle}</strong><span>{activeCourseEnrollments.length} active learners</span></div>{progressByStudent.length ? progressByStudent.map((item) => <div className="lms-student-progress" key={item.id}><div><strong>{item.name}</strong><small>{item.done} / {item.total} lessons completed</small></div><b>{item.percent}%</b><div className="lms-progress-track"><span style={{ width: item.percent + '%' }}/></div></div>) : <p className="lms-muted">No active learners are enrolled in this course yet.</p>}</section>}
    </>)}
    {activeLmsTab === 'live-classes' && <LmsLiveClasses session={session} isAdmin={isAdmin} isTutor={isTutor} enrollments={enrollments} courses={availableCourses}/>}
    {activeLmsTab === 'quizzes' && selectedCourse && <LmsQuizCenter session={session} isAdmin={isAdmin} isTutor={isTutor} modules={modules} selectedCourse={selectedCourse}/>}
    {activeLmsTab === 'assignments' && selectedCourse && <LmsAssignmentCenter session={session} isAdmin={isAdmin} isTutor={isTutor} modules={modules} selectedCourse={selectedCourse}/>}
    {activeLmsTab === 'grades' && <LmsGradebook session={session} isAdmin={isAdmin} isTutor={isTutor} courses={availableCourses} modules={modules}/>}
    {!isTutor && activeLmsTab === 'certificates' && <LmsCertificates session={session} isAdmin={isAdmin} courses={availableCourses} modules={modules} enrollments={enrollments}/>}
  </section>
}
