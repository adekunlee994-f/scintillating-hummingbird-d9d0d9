import { useEffect, useMemo, useState } from 'react'
import { BookOpen, CalendarDays, CheckCircle2, Clock3, Users } from 'lucide-react'
import { queryTable } from '@/lib/lms'

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } }
type Course = { id: string; title: string; slug: string }
type Enrollment = { id: string; course_id: string; student_id: string; status: string; payment_status: string; enrolled_at: string }
type Profile = { id: string; full_name: string; phone: string | null }
type LiveSession = { id: string; course_id: string; student_id: string; topic: string; scheduled_at: string; duration_minutes: number; status: 'scheduled' | 'completed' | 'cancelled' }

export function TutorTeachingWorkspace({ session, courses }: { session: Session; courses: Course[] }) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [classes, setClasses] = useState<LiveSession[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      queryTable<Enrollment[]>('enrollments', session, 'select=id,course_id,student_id,status,payment_status,enrolled_at&order=enrolled_at.desc'),
      queryTable<Profile[]>('profiles', session, 'select=id,full_name,phone'),
      queryTable<LiveSession[]>('lms_live_sessions', session, 'select=id,course_id,student_id,topic,scheduled_at,duration_minutes,status&order=scheduled_at.asc'),
    ]).then(([enrolRows, people, liveRows]) => {
      if (!active) return
      setEnrollments(enrolRows.filter((row) => row.status === 'active'))
      setProfiles(people)
      setClasses(liveRows)
    }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Could not load your teaching workspace.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [session.user.id, courses.map((course) => course.id).join('|')])

  const courseIds = useMemo(() => new Set(courses.map((course) => course.id)), [courses])
  const activeLearners = enrollments.filter((row) => courseIds.has(row.course_id))
  const learnerIds = new Set(activeLearners.map((row) => row.student_id))
  const now = Date.now()
  const upcoming = classes.filter((item) => courseIds.has(item.course_id) && item.status === 'scheduled' && new Date(item.scheduled_at).getTime() >= now)
  const completed = classes.filter((item) => courseIds.has(item.course_id) && item.status === 'completed')
  const nameFor = (id: string) => profiles.find((person) => person.id === id)?.full_name || 'Learner'
  const courseFor = (id: string) => courses.find((course) => course.id === id)?.title || 'Assigned course'

  return <section className="lms-panel" aria-label="Tutor teaching assignments">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">Tutor workspace</span><h3>My Teaching Assignments</h3></div><BookOpen/></div>
    <p className="lms-muted">A snapshot of the courses and active learners assigned to you, plus your scheduled teaching sessions.</p>
    {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    <div className="lms-stat-grid">
      <div className="lms-stat"><BookOpen/><strong>{courses.length}</strong><span>Assigned courses</span></div>
      <div className="lms-stat"><Users/><strong>{learnerIds.size}</strong><span>Active learners</span></div>
      <div className="lms-stat"><CalendarDays/><strong>{upcoming.length}</strong><span>Upcoming sessions</span></div>
      <div className="lms-stat"><CheckCircle2/><strong>{completed.length}</strong><span>Completed sessions</span></div>
    </div>
    {loading ? <p className="lms-muted">Loading teaching assignments…</p> : courses.length === 0 ? <p className="lms-muted">No courses have been assigned to you yet. The academy administrator will add your teaching assignments.</p> : <div className="lms-enrol-list">
      {courses.map((course) => {
        const learners = activeLearners.filter((row) => row.course_id === course.id)
        const next = upcoming.filter((item) => item.course_id === course.id)
        return <article className="lms-enrol-row" key={course.id}>
          <div className="lms-course-icon"><BookOpen/></div>
          <div className="lms-enrol-main"><strong>{course.title}</strong><span>{learners.length} active learner{learners.length === 1 ? '' : 's'} · {next.length} upcoming session{next.length === 1 ? '' : 's'}</span>
            {learners.length > 0 && <small>{learners.slice(0, 4).map((row) => nameFor(row.student_id)).join(', ')}{learners.length > 4 ? ' +' + (learners.length - 4) + ' more' : ''}</small>}
          </div>
        </article>
      })}
    </div>}
    <div className="lms-section-heading" style={{marginTop:24}}><div><span className="lms-eyebrow">Your schedule</span><h3>Upcoming one-on-one sessions</h3></div><CalendarDays/></div>
    {upcoming.length === 0 ? <p className="lms-muted">No upcoming one-on-one sessions are scheduled.</p> : <div className="lms-enrol-list">{upcoming.map((item) => <article className="lms-enrol-row" key={item.id}><div className="lms-course-icon"><Clock3/></div><div className="lms-enrol-main"><strong>{item.topic}</strong><span>{courseFor(item.course_id)} · {new Date(item.scheduled_at).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</span><small>Learner: {nameFor(item.student_id)} · {item.duration_minutes} minutes</small></div><span className="lms-status status-scheduled">Scheduled</span></article>)}</div>}
    <p className="lms-muted">To schedule or manage a class, open the One-on-One Classes tab in My Learning Space. Session requests from learners are not yet part of the booking workflow.</p>
  </section>
}
