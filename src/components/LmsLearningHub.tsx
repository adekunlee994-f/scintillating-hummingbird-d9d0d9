import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, CheckCircle2, CirclePlay, FileText, Plus, Video } from 'lucide-react'
import { insertRow, queryTable, updateRow } from '@/lib/lms'

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } }
type Course = { id: string; slug: string; title: string; category: string }
type Enrollment = { id: string; student_id: string; course_id: string; status: string; payment_status: string }
type Module = { id: string; course_id: string; title: string; description: string; sort_order: number }
type Lesson = { id: string; module_id: string; title: string; content: string; video_url: string | null; resource_url: string | null; duration_minutes: number | null; sort_order: number; is_published: boolean }
type Progress = { id: string; student_id: string; lesson_id: string; completed_at: string }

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

export function LmsLearningHub({ session, isAdmin, enrollments, courses }: { session: Session; isAdmin: boolean; enrollments: Enrollment[]; courses: Course[] }) {
  const [modules, setModules] = useState<Module[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [progress, setProgress] = useState<Progress[]>([])
  const [selectedCourse, setSelectedCourse] = useState('')
  const [selectedLesson, setSelectedLesson] = useState('')
  const [moduleTitle, setModuleTitle] = useState('')
  const [moduleDescription, setModuleDescription] = useState('')
  const [lessonModule, setLessonModule] = useState('')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonContent, setLessonContent] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [resourceUrl, setResourceUrl] = useState('')
  const [duration, setDuration] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const activeCourseIds = useMemo(() => new Set(enrollments.filter((item) => item.status === 'active').map((item) => item.course_id)), [enrollments])
  const availableCourses = isAdmin ? courses : courses.filter((course) => activeCourseIds.has(course.id))
  const selectedCourseModules = modules.filter((item) => item.course_id === selectedCourse)
  const currentLesson = lessons.find((item) => item.id === selectedLesson) || null
  const completedIds = useMemo(() => new Set(progress.map((item) => item.lesson_id)), [progress])

  async function loadContent() {
    const results = await Promise.all([
      queryTable<Module[]>('course_modules', session, 'select=id,course_id,title,description,sort_order&order=sort_order.asc'),
      queryTable<Lesson[]>('lessons', session, 'select=id,module_id,title,content,video_url,resource_url,duration_minutes,sort_order,is_published&order=sort_order.asc'),
      queryTable<Progress[]>('lesson_progress', session, isAdmin ? 'select=id,student_id,lesson_id,completed_at' : 'select=id,student_id,lesson_id,completed_at&student_id=eq.' + session.user.id),
    ])
    setModules(results[0]); setLessons(results[1]); setProgress(results[2])
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      queryTable<Module[]>('course_modules', session, 'select=id,course_id,title,description,sort_order&order=sort_order.asc'),
      queryTable<Lesson[]>('lessons', session, 'select=id,module_id,title,content,video_url,resource_url,duration_minutes,sort_order,is_published&order=sort_order.asc'),
      queryTable<Progress[]>('lesson_progress', session, isAdmin ? 'select=id,student_id,lesson_id,completed_at' : 'select=id,student_id,lesson_id,completed_at&student_id=eq.' + session.user.id),
    ]).then(([moduleRows, lessonRows, progressRows]) => {
      if (!mounted) return
      setModules(moduleRows); setLessons(lessonRows); setProgress(progressRows)
      if (!selectedCourse && availableCourses[0]) setSelectedCourse(availableCourses[0].id)
    }).catch((e) => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load course lessons.') })
    return () => { mounted = false }
  }, [session.user.id, isAdmin, enrollments.map((item) => item.id + item.status).join('|'), courses.map((item) => item.id).join('|')])

  async function addModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedCourse || !moduleTitle.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      const order = modules.filter((item) => item.course_id === selectedCourse).reduce((max, item) => Math.max(max, item.sort_order), 0) + 1
      await insertRow('course_modules', session, { course_id: selectedCourse, title: moduleTitle.trim(), description: moduleDescription.trim(), sort_order: order })
      setModuleTitle(''); setModuleDescription(''); await loadContent(); setNotice('Course module created.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the module.') }
    finally { setBusy(false) }
  }

  async function addLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lessonModule || !lessonTitle.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      const order = lessons.filter((item) => item.module_id === lessonModule).reduce((max, item) => Math.max(max, item.sort_order), 0) + 1
      await insertRow('lessons', session, { module_id: lessonModule, title: lessonTitle.trim(), content: lessonContent.trim(), video_url: videoUrl.trim() || null, resource_url: resourceUrl.trim() || null, duration_minutes: duration ? Number(duration) : null, sort_order: order, is_published: false })
      setLessonTitle(''); setLessonContent(''); setVideoUrl(''); setResourceUrl(''); setDuration('')
      await loadContent(); setNotice('Lesson created as a draft. Publish it when it is ready for students.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create the lesson.') }
    finally { setBusy(false) }
  }

  async function togglePublish(lesson: Lesson) {
    setBusy(true); setError(''); setNotice('')
    try {
      await updateRow('lessons', session, lesson.id, { is_published: !lesson.is_published })
      await loadContent(); setNotice(lesson.is_published ? 'Lesson moved back to draft.' : 'Lesson published for enrolled students.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update lesson publication.') }
    finally { setBusy(false) }
  }

  async function markComplete(lesson: Lesson) {
    if (completedIds.has(lesson.id)) return
    setBusy(true); setError(''); setNotice('')
    try {
      await insertRow('lesson_progress', session, { student_id: session.user.id, lesson_id: lesson.id })
      const rows = await queryTable<Progress[]>('lesson_progress', session, 'select=id,student_id,lesson_id,completed_at&student_id=eq.' + session.user.id)
      setProgress(rows); setNotice('Lesson marked as complete.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save lesson progress.') }
    finally { setBusy(false) }
  }

  const courseTitle = courses.find((item) => item.id === selectedCourse)?.title || 'Course'
  const embedUrl = currentLesson?.video_url ? videoEmbed(currentLesson.video_url) : null

  return <section className="lms-panel lms-learning-hub">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin ? 'Course delivery' : 'Your classroom'}</span><h3>{isAdmin ? 'Manage course content' : 'My learning space'}</h3></div><BookOpen className="lms-learning-heading-icon"/></div>
    {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    {notice && <div className="lms-alert lms-alert-success" role="status">{notice}</div>}
    {availableCourses.length === 0 ? <p className="lms-muted">{isAdmin ? 'No published courses are available to manage.' : 'Your lessons will appear here after the academy activates your enrolment.'}</p> : <>
      <label className="lms-course-picker">{isAdmin ? 'Choose a course to manage' : 'Choose an active course'}
        <select value={selectedCourse} onChange={(e) => { setSelectedCourse(e.target.value); setSelectedLesson(''); setLessonModule('') }}>
          {availableCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
        </select>
      </label>
      {isAdmin && <div className="lms-content-admin-grid">
        <form className="lms-content-form" onSubmit={addModule}>
          <h4><Plus size={16}/> Add course module</h4>
          <label>Module title<input required value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} placeholder="e.g. Introduction and fundamentals"/></label>
          <label>Description<textarea value={moduleDescription} onChange={(e) => setModuleDescription(e.target.value)} rows={2} placeholder="What students will learn in this module"/></label>
          <button className="lms-primary-button" disabled={busy || !selectedCourse}>Create module</button>
        </form>
        <form className="lms-content-form" onSubmit={addLesson}>
          <h4><Plus size={16}/> Add lesson</h4>
          <label>Module<select required value={lessonModule} onChange={(e) => setLessonModule(e.target.value)}><option value="">Select module</option>{selectedCourseModules.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Lesson title<input required value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder="e.g. Understanding the basics"/></label>
          <label>Lesson notes / description<textarea value={lessonContent} onChange={(e) => setLessonContent(e.target.value)} rows={3} placeholder="Add lesson text, instructions or notes"/></label>
          <label>Video URL<input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="YouTube, Vimeo or MP4 link"/></label>
          <label>Resource URL<input type="url" value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} placeholder="PDF, slides or downloadable material"/></label>
          <label>Duration (minutes)<input type="number" min="0" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 20"/></label>
          <button className="lms-primary-button" disabled={busy || !lessonModule}>Save lesson as draft</button>
        </form>
      </div>}
      <div className="lms-learning-layout">
        <div className="lms-module-list">
          <div className="lms-learning-list-heading"><strong>{courseTitle}</strong><span>{selectedCourseModules.length} modules</span></div>
          {selectedCourseModules.length === 0 ? <p className="lms-muted">No modules have been added to this course yet.</p> : selectedCourseModules.map((module) => {
            const moduleLessons = lessons.filter((lesson) => lesson.module_id === module.id && (isAdmin || lesson.is_published))
            return <div className="lms-module" key={module.id}>
              <div className="lms-module-title"><strong>{module.title}</strong>{module.description && <small>{module.description}</small>}</div>
              {moduleLessons.length === 0 ? <p className="lms-muted lms-empty-lesson">No {isAdmin ? 'lessons' : 'published lessons'} in this module yet.</p> : moduleLessons.map((lesson) => <div className="lms-lesson-row" key={lesson.id}>
                <button className={'lms-lesson-select ' + (selectedLesson === lesson.id ? 'selected' : '')} onClick={() => setSelectedLesson(lesson.id)}>
                  {completedIds.has(lesson.id) ? <CheckCircle2 size={16}/> : <CirclePlay size={16}/>}
                  <span>{lesson.title}<small>{lesson.duration_minutes ? lesson.duration_minutes + ' min' : 'Lesson'}{isAdmin && !lesson.is_published ? ' · Draft' : ''}{isAdmin ? ' · ' + progress.filter((item) => item.lesson_id === lesson.id).length + ' completions' : ''}</small></span>
                </button>
                {isAdmin && <button className="lms-publish-button" disabled={busy} onClick={() => togglePublish(lesson)}>{lesson.is_published ? 'Unpublish' : 'Publish'}</button>}
              </div>)}
            </div>
          })}
        </div>
        <div className="lms-lesson-viewer">
          {!currentLesson || (!isAdmin && !currentLesson.is_published) ? <div className="lms-lesson-placeholder"><Video size={28}/><strong>Select a lesson</strong><span>Lesson content and learning resources will appear here.</span></div> : <>
            <div className="lms-lesson-viewer-heading"><span className="lms-eyebrow">Lesson content</span><h4>{currentLesson.title}</h4>{currentLesson.duration_minutes ? <small>{currentLesson.duration_minutes} minutes</small> : null}</div>
            {embedUrl && <div className="lms-video-frame"><iframe src={embedUrl} title={currentLesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy"/></div>}
            {currentLesson.video_url && !embedUrl && <a className="lms-resource-link" href={currentLesson.video_url} target="_blank" rel="noreferrer"><Video size={16}/> Open lesson video</a>}
            {currentLesson.content && <div className="lms-lesson-notes">{currentLesson.content}</div>}
            {currentLesson.resource_url && <a className="lms-resource-link" href={currentLesson.resource_url} target="_blank" rel="noreferrer"><FileText size={16}/> Open lesson resource</a>}
            {!isAdmin && <button className="lms-primary-button lms-complete-button" disabled={busy || completedIds.has(currentLesson.id)} onClick={() => markComplete(currentLesson)}>{completedIds.has(currentLesson.id) ? 'Lesson completed' : 'Mark lesson as complete'}</button>}
          </>}
        </div>
      </div>
    </>}
  </section>
}
