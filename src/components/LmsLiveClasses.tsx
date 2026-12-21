import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, Video, ExternalLink, Clock, UserRound, Plus } from 'lucide-react'
import { insertRow, queryTable, updateRow } from '@/lib/lms'

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string; email?: string } }
type Course = { id: string; title: string }
type Enrollment = { id: string; student_id: string; course_id: string; status: string; payment_status: string }
type Profile = { id: string; full_name: string; phone: string | null }
type LiveSession = { id: string; course_id: string; tutor_id: string; student_id: string; topic: string; meeting_url: string; scheduled_at: string; duration_minutes: number; status: 'scheduled' | 'completed' | 'cancelled'; created_at: string }

export function LmsLiveClasses({ session, isAdmin, isTutor, enrollments, courses }: { session: Session; isAdmin: boolean; isTutor: boolean; enrollments: Enrollment[]; courses: Course[] }) {
  const [sessions, setSessions] = useState<LiveSession[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [courseId, setCourseId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [topic, setTopic] = useState('')
  const [meetingUrl, setMeetingUrl] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('60')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const manageableCourses = isAdmin || isTutor ? courses : []
  const activeEnrollments = useMemo(() => enrollments.filter((item) => item.status === 'active' && (!courseId || item.course_id === courseId)), [enrollments, courseId])
  const studentProfiles = profiles.filter((profile) => activeEnrollments.some((item) => item.student_id === profile.id))
  const mySessions = sessions.filter((item) => (isAdmin || isTutor) ? true : item.student_id === session.user.id)
  const completedSessions = mySessions.filter((item) => item.status === 'completed')
  const upcomingSessions = mySessions.filter((item) => item.status === 'scheduled')
  const completedMinutes = completedSessions.reduce((total, item) => total + item.duration_minutes, 0)

  async function loadSessions() {
    const rows = await queryTable<LiveSession[]>('lms_live_sessions', session, 'select=id,course_id,tutor_id,student_id,topic,meeting_url,scheduled_at,duration_minutes,status,created_at&order=scheduled_at.asc')
    setSessions(rows)
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      queryTable<LiveSession[]>('lms_live_sessions', session, 'select=id,course_id,tutor_id,student_id,topic,meeting_url,scheduled_at,duration_minutes,status,created_at&order=scheduled_at.asc'),
      isAdmin || isTutor ? queryTable<Profile[]>('profiles', session, 'select=id,full_name,phone') : Promise.resolve([] as Profile[]),
    ]).then(([rows, people]) => {
      if (!mounted) return
      setSessions(rows)
      setProfiles(people)
      if (!courseId && manageableCourses[0]) setCourseId(manageableCourses[0].id)
    }).catch((e) => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load live classes.') })
    return () => { mounted = false }
  }, [session.user.id, isAdmin, isTutor, courses.map((item) => item.id).join('|'), enrollments.map((item) => item.id + item.status).join('|')])

  async function scheduleSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!courseId || !studentId || !topic.trim() || !meetingUrl.trim() || !scheduledAt) { setError('Please complete the course, student, class topic, Google Meet or Jitsi Meet link, date and time, and duration fields.'); return }
    if (!Number.isInteger(Number(duration)) || Number(duration) < 15 || Number(duration) > 480 || Number(duration) % 15 !== 0) { setError('Choose a duration between 15 minutes and 8 hours, in 15-minute increments.'); return }
    let parsed: URL
    try { parsed = new URL(meetingUrl.trim()) } catch { setError('Enter a valid Google Meet or Jitsi Meet URL.'); return }
    if (parsed.protocol !== 'https:' || !['meet.google.com', 'meet.jit.si'].includes(parsed.hostname)) {
      setError('Use an HTTPS Google Meet (meet.google.com) or Jitsi Meet (meet.jit.si) link.')
      return
    }
    if (new Date(scheduledAt).getTime() <= Date.now()) { setError('Choose a future date and time.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await insertRow('lms_live_sessions', session, {
        course_id: courseId,
        tutor_id: session.user.id,
        student_id: studentId,
        topic: topic.trim(),
        meeting_url: parsed.toString(),
        scheduled_at: new Date(scheduledAt).toISOString(),
        duration_minutes: Number(duration),
        status: 'scheduled',
      })
      setStudentId(''); setTopic(''); setMeetingUrl(''); setScheduledAt(''); setDuration('60')
      await loadSessions()
      setNotice('One-on-one class scheduled. The student can now see the session in their LMS.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not schedule this class.') }
    finally { setBusy(false) }
  }

  async function changeStatus(item: LiveSession, status: LiveSession['status']) {
    setBusy(true); setError(''); setNotice('')
    try {
      await updateRow('lms_live_sessions', session, item.id, { status })
      await loadSessions()
      setNotice('Live class status updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update the session.') }
    finally { setBusy(false) }
  }

  const courseName = (id: string) => courses.find((course) => course.id === id)?.title || 'Course'
  const personName = (id: string) => profiles.find((profile) => profile.id === id)?.full_name || (id === session.user.id ? 'You' : 'Student')
  const dateLabel = (value: string) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

  return <section className="lms-live-classes">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">Live learning</span><h3>One-on-one classes</h3></div><Video/></div>
    {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    {notice && <div className="lms-alert lms-alert-success" role="status">{notice}</div>}
    <div className="lms-stat-grid" aria-label="Live training progress">
      <div className="lms-stat"><Video/><strong>{completedSessions.length}</strong><span>Completed live classes</span></div>
      <div className="lms-stat"><CalendarDays/><strong>{upcomingSessions.length}</strong><span>Upcoming live classes</span></div>
      <div className="lms-stat"><Clock/><strong>{Math.floor(completedMinutes / 60)}h {completedMinutes % 60}m</strong><span>Live learning time completed</span></div>
    </div>
    <p className="lms-muted">Completed classes are saved in the student live-training record. Quizzes, assignments, tutor grading and the gradebook use the same course assessment system as recorded learning.</p>
    {(isAdmin || isTutor) && <form className="lms-content-form" onSubmit={scheduleSession} style={{marginBottom:'22px'}}>
      <h4><Plus size={16}/> Schedule a one-on-one class</h4>
      <p className="lms-muted">Create a meeting in Google Meet or Jitsi Meet, then paste its link below. The student will see the session in their dashboard.</p>
      <label>Course<select required value={courseId} onChange={(e) => { setCourseId(e.target.value); setStudentId('') }}><option value="">Choose course</option>{manageableCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
      <label>Student<select required value={studentId} onChange={(e) => setStudentId(e.target.value)}><option value="">Choose an active student</option>{studentProfiles.map((person) => <option key={person.id} value={person.id}>{person.full_name}{person.phone ? ' · ' + person.phone : ''}</option>)}</select></label>
      <label>Class topic<input required maxLength={160} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Private portfolio review"/></label>
      <label>Meeting link (Google Meet or Jitsi)<input required type="url" value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} placeholder="https://meet.jit.si/YourRoomName"/></label>
      <label>Date and time<input required type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}/></label>
      <label>Duration (minutes)<input type="number" min="15" max="480" step="15" required value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 180 for 3 hours"/><small>Choose any duration from 15 minutes up to 8 hours, in 15-minute increments.</small></label>
      <button type="submit" className="lms-primary-button" disabled={busy}>{busy ? 'Saving…' : 'Schedule class'}</button>
      {(!courseId || !studentId) && <p className="lms-muted">Select both a course and a student before scheduling. If the student list is empty, check that the learner has an active enrolment in this course.</p>}
      {studentProfiles.length === 0 && courseId && <p className="lms-muted">No active students are currently enrolled in this course.</p>}
    </form>}
    {sessions.length === 0 ? <p className="lms-muted">No one-on-one classes have been scheduled yet.</p> : <div className="lms-enrol-list">{sessions.map((item) => <article className="lms-enrol-row" key={item.id}>
      <div className="lms-course-icon"><Video/></div>
      <div className="lms-enrol-main"><strong>{item.topic}</strong><span>{courseName(item.course_id)} · {dateLabel(item.scheduled_at)} · {item.duration_minutes} minutes</span><small>{isAdmin || isTutor ? 'Student: ' + personName(item.student_id) : 'Tutor: ' + personName(item.tutor_id)}</small><span className={'lms-status status-' + item.status}>{item.status}</span></div>
      {item.status === 'scheduled' && <a className="lms-primary-button" href={item.meeting_url} target="_blank" rel="noreferrer"><Video size={15}/> Join class <ExternalLink size={13}/></a>}
      {(isAdmin || (isTutor && item.tutor_id === session.user.id)) && <div className="lms-admin-actions">{item.status === 'scheduled' && <button type="button" disabled={busy} onClick={() => changeStatus(item, 'completed')}>Mark completed</button>}{item.status === 'scheduled' && <button type="button" disabled={busy} onClick={() => changeStatus(item, 'cancelled')}>Cancel</button>}</div>}
    </article>)}</div>}
    <p className="lms-muted"><Clock size={14}/> Times are displayed in your device's local timezone. Students can only see sessions assigned to their account.</p>
  </section>
}
