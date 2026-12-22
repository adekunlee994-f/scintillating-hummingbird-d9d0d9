import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, BookOpen, CheckCircle2, Eye, EyeOff, GraduationCap, LogOut, ShieldCheck, UserRound, Users } from 'lucide-react'
import { courses as academyCourses } from '@/data/academy'
import { LmsLearningHub } from '@/components/LmsLearningHub'
import { AdminStudentRecords } from '@/components/AdminStudentRecords'
import { TutorApplicationsAdmin } from '@/components/TutorApplicationsAdmin'
import { TutorOnboarding } from '@/components/TutorOnboarding'
import { TutorTeachingWorkspace } from '@/components/TutorTeachingWorkspace'
import { PremiumOneOnOne } from '@/components/PremiumOneOnOne'
import { currentUser, getValidSession, insertRow, isLmsConfigured, queryTable, readSession, requestPasswordReset, updatePasswordFromRecovery, signIn, signOut, signUp, updateRow, sendStudentEnrollmentEmail } from '@/lib/lms'

export const Route = createFileRoute('/lms')({
  head: () => ({ meta: [{ title: 'Student Portal | ADEK Studio Academy' }, { name: 'description', content: 'Access your ADEK Studio Academy courses, enrolments and learning progress.' }] }),
  component: LmsPage,
})

type Session = NonNullable<ReturnType<typeof readSession>>
type Course = { id: string; slug: string; title: string; category: string; description: string; learning_modes: string[]; is_published: boolean }
type Profile = { id: string; full_name: string; phone: string | null; learning_format: string | null }
type Enrollment = { id: string; student_id: string; course_id: string; delivery_mode: string; status: string; payment_status: string; enrolled_at: string; activated_at: string | null; training_ends_at: string | null; courses?: { title: string; slug: string } }
type Role = { role: string }
type TutorApplicationStatus = { status: string; admin_notes: string | null }
type TutorAssignment = { course_id: string }
type Enquiry = { id: string; full_name: string; phone: string; email: string; course: string; learning_path: string; learning_format: string; experience_level: string; goals: string | null; source_page: string | null; created_at: string; status: 'new' | 'contacted' | 'registered' | 'rejected' }

function LmsPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [recoveryToken, setRecoveryToken] = useState('')
  const [learningFormat, setLearningFormat] = useState('online')
  const [signupLearningPath, setSignupLearningPath] = useState('standard')
  const [selectedLearningPath, setSelectedLearningPath] = useState('standard')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [isTutor, setIsTutor] = useState(false)
  const [tutorApplication, setTutorApplication] = useState<TutorApplicationStatus | null>(null)
  const [selectedCourse, setSelectedCourse] = useState('')
  const [selectedFormat, setSelectedFormat] = useState('online')
  const [manualStudentId, setManualStudentId] = useState('')
  const [manualCourseId, setManualCourseId] = useState('')
  const [manualFormat, setManualFormat] = useState('online')
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [enquirySearch, setEnquirySearch] = useState('')
  const [enquiryStatus, setEnquiryStatus] = useState('all')
  const [enquiryCourse, setEnquiryCourse] = useState('all')
  const [enquiryDateFrom, setEnquiryDateFrom] = useState('')
  const [enquiryDateTo, setEnquiryDateTo] = useState('')

  async function loadPortal(activeSession: Session) {
    const user = await currentUser(activeSession)
    const [profiles, roles, courseRows, enrollmentRows] = await Promise.all([
      queryTable<Profile[]>('profiles', activeSession, `select=*&id=eq.${user.id}&limit=1`),
      queryTable<Role[]>('user_roles', activeSession, `select=role&user_id=eq.${user.id}`),
      queryTable<Course[]>('courses', activeSession, 'select=id,slug,title,category,description,learning_modes,is_published&order=title.asc'),
      queryTable<Enrollment[]>('enrollments', activeSession, 'select=id,student_id,course_id,delivery_mode,status,payment_status,enrolled_at,activated_at,training_ends_at,courses(title,slug)&order=enrolled_at.desc'),
    ])
    const admin = roles.some((item) => item.role === 'admin')
    const tutor = roles.some((item) => item.role === 'tutor')
    const assignments = tutor
      ? await queryTable<TutorAssignment[]>('course_tutors', activeSession, `select=course_id&tutor_id=eq.${user.id}`)
      : []
    const tutorApplications = !admin
      ? await queryTable<TutorApplicationStatus[]>('tutor_applications', activeSession, `select=status,admin_notes&user_id=eq.${user.id}&limit=1`)
      : []
    const enquiryRows = admin ? await queryTable<Enquiry[]>('academy_registration_enquiries', activeSession, 'select=*&order=created_at.desc') : []
    const assignedCourseIds = new Set(assignments.map((assignment) => assignment.course_id))
    setEnquiries(enquiryRows)
    setProfile(profiles[0] || null)
    setIsAdmin(admin)
    setIsTutor(tutor)
    setTutorApplication(tutorApplications[0] || null)
    setCourses(admin ? courseRows : tutor ? courseRows.filter((course) => assignedCourseIds.has(course.id)) : courseRows)
    setEnrollments(admin ? enrollmentRows : tutor ? enrollmentRows.filter((item) => assignedCourseIds.has(item.course_id)) : enrollmentRows.filter((item) => item.student_id === user.id))
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const token = hash.get('access_token')
      if (hash.get('type') === 'recovery' && token) {
        setRecoveryToken(token)
        setMode('reset')
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
      }
    }
  }, [])

  useEffect(() => {
    let mounted = true
    getValidSession().then(async (active) => {
      if (!mounted) return
      setSession(active)
      if (active) {
        try { await loadPortal(active) } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your portal.') }
      }
    }).finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const active = mode === 'signup'
        ? await signUp(email, password, fullName, phone, learningFormat, signupLearningPath)
        : await signIn(email, password)
      if (!active.access_token) {
        setNotice('Your account has been created. Check your email to confirm your address, then return here to sign in.')
        setMode('login')
        return
      }
      setSession(active)
      await loadPortal(active)
      setNotice(mode === 'signup' ? 'Your student account is ready. You can now request course enrolment.' : 'Welcome back.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to continue.') }
    finally { setBusy(false) }
  }

  async function submitPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      if (recoveryToken) {
        if (password.length < 8) throw new Error('Choose a password with at least 8 characters.')
        await updatePasswordFromRecovery(recoveryToken, password)
        setRecoveryToken(''); setPassword(''); setMode('login')
        setNotice('Your password has been updated. Sign in with your new password.')
      } else {
        await requestPasswordReset(email.trim())
        setPassword('')
        setNotice('If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.')
        setMode('login')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not send the password reset email.') }
    finally { setBusy(false) }
  }

  async function requestEnrollment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !selectedCourse) return
    setBusy(true); setError(''); setNotice('')
    try {
      await insertRow('enrollments', session, { student_id: session.user.id, course_id: selectedCourse, delivery_mode: selectedFormat, learning_path: selectedLearningPath, status: 'pending', payment_status: 'unpaid' })
      await loadPortal(session)
      setNotice('Your enrolment request has been sent. The academy will confirm admission and payment details.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit your request.') }
    finally { setBusy(false) }
  }

  async function updateEnrollment(id: string, values: Record<string, unknown>) {
    if (!session) return
    const previous = enrollments.find((item) => item.id === id)
    setBusy(true); setError(''); setNotice('')
    try {
      await updateRow('enrollments', session, id, values)
      await loadPortal(session)
      const notifications: Array<'payment_confirmed' | 'account_activated'> = []
      if (values.payment_status === 'paid' && previous?.payment_status !== 'paid') notifications.push('payment_confirmed')
      if (values.status === 'active' && previous?.status !== 'active') notifications.push('account_activated')
      const emailErrors: string[] = []
      for (const eventType of notifications) {
        try { await sendStudentEnrollmentEmail(session, id, eventType) }
        catch (emailError) { emailErrors.push(emailError instanceof Error ? emailError.message : 'Email notification failed.') }
      }
      setNotice(emailErrors.length ? 'Enrolment updated, but a student email could not be sent: ' + emailErrors.join(' ') : notifications.length ? 'Enrolment updated and student notification email sent.' : 'Enrolment record updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update enrolment.') }
    finally { setBusy(false) }
  }

  async function updateEnquiryStatus(id: string, status: Enquiry['status']) {
    if (!session || !isAdmin) return
    setBusy(true); setError(''); setNotice('')
    try {
      await updateRow('academy_registration_enquiries', session, id, { status })
      setEnquiries((current) => current.map((item) => item.id === id ? { ...item, status } : item))
      setNotice('Registration enquiry status updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update enquiry status.') }
    finally { setBusy(false) }
  }

  function exportEnquiries() {
    const columns: (keyof Enquiry)[] = ['full_name','phone','email','course','learning_path','learning_format','experience_level','goals','status','source_page','created_at']
    const csvCell = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
    const csv = [columns.join(','), ...filteredEnquiries.map((row) => columns.map((key) => csvCell(row[key])).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'adek-studio-academy-registration-enquiries.csv'; anchor.click(); URL.revokeObjectURL(url)
  }

  async function addManualEnrollment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !manualStudentId || !manualCourseId) return
    setBusy(true); setError(''); setNotice('')
    try {
      const created = await insertRow<Array<{ id: string }>>('enrollments', session, { student_id: manualStudentId.trim(), course_id: manualCourseId, delivery_mode: manualFormat, status: 'active', payment_status: 'pending' })
      await loadPortal(session)
      setManualStudentId('')
      if (created[0]?.id) {
        try {
          await sendStudentEnrollmentEmail(session, created[0].id, 'account_activated')
          setNotice('Manual enrolment created and student welcome email sent. Confirm payment separately before marking it paid.')
        } catch (emailError) {
          setNotice('Manual enrolment created, but the welcome email could not be sent: ' + (emailError instanceof Error ? emailError.message : 'Email notification failed.'))
        }
      } else setNotice('Manual enrolment created. Confirm payment separately before marking it paid.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create manual enrolment.') }
    finally { setBusy(false) }
  }

  async function handleLogout() {
    setBusy(true)
    try { await signOut() } finally {
      setSession(null); setProfile(null); setCourses([]); setEnrollments([]); setIsAdmin(false); setIsTutor(false); setBusy(false); setNotice('You have signed out.')
    }
  }

  const courseById = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses])
  const activeCount = enrollments.filter((item) => item.status === 'active').length
  const enquiryCourses = [...new Set(enquiries.map((item) => item.course).filter(Boolean))].sort()
  const dateFilteredEnquiries = enquiries.filter((item) => {
    const submittedDate = item.created_at.slice(0, 10)
    return (!enquiryDateFrom || submittedDate >= enquiryDateFrom) && (!enquiryDateTo || submittedDate <= enquiryDateTo)
  })
  const enquiryCounts = { total: dateFilteredEnquiries.length, new: dateFilteredEnquiries.filter((item) => item.status === 'new').length, contacted: dateFilteredEnquiries.filter((item) => item.status === 'contacted').length, registered: dateFilteredEnquiries.filter((item) => item.status === 'registered').length, rejected: dateFilteredEnquiries.filter((item) => item.status === 'rejected').length }
  const enquiryConversionRate = enquiryCounts.total ? Math.round((enquiryCounts.registered / enquiryCounts.total) * 1000) / 10 : 0
  const filteredEnquiries = dateFilteredEnquiries.filter((item) => {
    const term = enquirySearch.trim().toLowerCase()
    const matchesSearch = !term || [item.full_name, item.phone, item.email, item.course].some((value) => value?.toLowerCase().includes(term))
    return matchesSearch && (enquiryStatus === 'all' || item.status === enquiryStatus) && (enquiryCourse === 'all' || item.course === enquiryCourse)
  })

  return <main className="lms-page">
    <header className="lms-header"><Link to="/" className="lms-brand"><span className="lms-brand-mark">A</span><span><strong>ADEK Studio Academy</strong><small>Learning portal</small></span></Link><Link to="/" className="lms-back"><ArrowLeft size={16}/> Main website</Link></header>
    <section className="lms-content">
      <div className="lms-heading"><span className="lms-eyebrow">ADEK Studio Academy · Student learning space</span><h1>Learn. Practise. <em>Progress.</em></h1><p>Access your learning, request enrolment and keep track of your training journey.</p></div>
      {!isLmsConfigured && <div className="lms-alert">The portal is waiting for the Supabase environment variables. Add the project URL and publishable key to the LMS preview deployment.</div>}
      {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
      {notice && <div className="lms-alert lms-alert-success" role="status">{notice}</div>}
      {loading ? <div className="lms-panel lms-loading">Loading your learning portal…</div> : !session ? <div className="lms-auth-layout">
        <div className="lms-auth-intro"><GraduationCap size={34}/><h2>Your next skill starts here.</h2><p>Create your student account to request a course, or sign in to continue learning.</p><ul><li><CheckCircle2 size={17}/> Online and onsite course options</li><li><CheckCircle2 size={17}/> Enrolment and payment status</li><li><CheckCircle2 size={17}/> Course lessons and progress</li></ul></div>
        <div className="lms-panel lms-auth-panel">{mode !== 'reset' && <div className="lms-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => {setMode('login');setError('');setNotice('')}}>Sign in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => {setMode('signup');setError('');setNotice('')}}>Create account</button></div>}
          {mode === 'reset' ? <><div className="lms-section-heading"><div><span className="lms-eyebrow">Account recovery</span><h3>Reset your password</h3></div></div><p className="lms-muted">Enter the email address linked to your student account. We’ll send you a secure password reset link.</p><form onSubmit={submitPasswordReset} className="lms-form">{recoveryToken ? <label>New password<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3rem" }} type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters"/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)} style={{ position: "absolute", right: "0.75rem", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", border: 0, padding: "0.35rem", cursor: "pointer", color: "inherit" }}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label> : <label>Email address<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></label>}<button className="lms-primary-button" disabled={busy || !isLmsConfigured}>{busy ? (recoveryToken ? 'Updating password…' : 'Sending reset link…') : (recoveryToken ? 'Update password' : 'Send reset link')}</button><button type="button" className="lms-auth-text-button" onClick={() => {setMode('login');setRecoveryToken('');setPassword('');setError('');setNotice('')}}>Back to sign in</button></form></> : <form onSubmit={submitAuth} className="lms-form">
            {mode === 'signup' && <><label>Full name<input required value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Your full name"/></label><label>Phone number<input value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="Your phone number"/></label><label>Choose your learning option<select value={signupLearningPath === 'premium_one_on_one' ? 'premium_one_on_one' : learningFormat} onChange={(e) => { const choice = e.target.value; if (choice === 'premium_one_on_one') { setSignupLearningPath('premium_one_on_one'); setLearningFormat('online') } else { setSignupLearningPath('standard'); setLearningFormat(choice) } }}><option value="onsite">Onsite</option><option value="online">Online</option><option value="premium_one_on_one">Premium One-on-One</option></select></label>{signupLearningPath === 'premium_one_on_one' && <p className="lms-muted">Private online training. The academy will confirm your course, tutor availability and fee before payment.</p>}</>}
            <label>Email address<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></label>
            <label>Password<div style={{ position: "relative", display: "flex", alignItems: "center" }}><input style={{ width: "100%", paddingRight: "3rem" }} type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="At least 8 characters"/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)} style={{ position: "absolute", right: "0.75rem", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", border: 0, padding: "0.35rem", cursor: "pointer", color: "inherit" }}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></label>
            <button className="lms-primary-button" disabled={busy || !isLmsConfigured}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create student account' : 'Sign in to portal'}</button>
            {mode === 'login' && <button type="button" className="lms-auth-text-button" onClick={() => {setMode('reset');setError('');setNotice('')}}>Forgot password?</button>}
          </form>}<p className="lms-fineprint">Your account is protected by Supabase authentication. Never share your password or verification code.</p>
        </div>
      </div> : <div className="lms-dashboard">
        <div className="lms-welcome"><div><span className="lms-eyebrow">{isAdmin ? 'Academy administration' : isTutor ? 'Tutor workspace' : 'Student dashboard'}</span><h2>Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}.</h2><p>{isAdmin ? 'Review enrolments and manage learner access.' : isTutor ? 'Manage learning for your assigned courses.' : 'Your learning journey is all in one place.'}</p></div><button className="lms-logout" onClick={handleLogout} disabled={busy}><LogOut size={16}/> Sign out</button></div>
        <div className="lms-stat-grid"><div className="lms-stat"><BookOpen/><strong>{enrollments.length}</strong><span>{isAdmin ? 'Enrolment records' : isTutor ? 'Assigned course enrolments' : 'My enrolments'}</span></div><div className="lms-stat"><CheckCircle2/><strong>{activeCount}</strong><span>Active enrolments</span></div><div className="lms-stat"><Users/><strong>{courses.length}</strong><span>Published courses</span></div></div>
        {isAdmin && <AdminStudentRecords session={session} />}
        {isAdmin && <TutorApplicationsAdmin session={session} />}
        {(isAdmin || isTutor) && <TutorOnboarding session={session} isAdmin={isAdmin} />}
        {isTutor && <TutorTeachingWorkspace session={session} courses={courses} />}
        {(isAdmin || !isTutor) && <PremiumOneOnOne session={session} isAdmin={isAdmin} courses={courses} />}
        {isAdmin && <section className="lms-panel">
          <div className="lms-section-heading"><div><span className="lms-eyebrow">Admissions</span><h3>Registration enquiries</h3></div><button className="lms-primary-button" type="button" onClick={exportEnquiries} disabled={filteredEnquiries.length === 0}>Export CSV</button></div>
          <div className="lms-stat-grid" aria-label="Admissions overview">
            <div className="lms-stat"><Users/><strong>{enquiryCounts.total}</strong><span>Total enquiries</span></div>
            <div className="lms-stat"><BookOpen/><strong>{enquiryCounts.new}</strong><span>New enquiries</span></div>
            <div className="lms-stat"><CheckCircle2/><strong>{enquiryCounts.contacted}</strong><span>Contacted</span></div>
            <div className="lms-stat"><GraduationCap/><strong>{enquiryCounts.registered}</strong><span>Registered</span></div>
            <div className="lms-stat"><CheckCircle2/><strong>{enquiryConversionRate}%</strong><span>Enquiry conversion rate</span></div>
          </div>
          <p className="lms-muted">Rejected enquiries: {enquiryCounts.rejected}</p>
          <div className="lms-gradebook-filters">
            <label>From date<input type="date" value={enquiryDateFrom} max={enquiryDateTo || undefined} onChange={(e) => setEnquiryDateFrom(e.target.value)}/></label>
            <label>To date<input type="date" value={enquiryDateTo} min={enquiryDateFrom || undefined} onChange={(e) => setEnquiryDateTo(e.target.value)}/></label>
            <label>Search applicants<input value={enquirySearch} onChange={(e) => setEnquirySearch(e.target.value)} placeholder="Name, phone, email or course"/></label>
            <label>Filter by status<select value={enquiryStatus} onChange={(e) => setEnquiryStatus(e.target.value)}><option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="registered">Registered</option><option value="rejected">Rejected</option></select></label>
            <label>Filter by course<select value={enquiryCourse} onChange={(e) => setEnquiryCourse(e.target.value)}><option value="all">All courses</option>{enquiryCourses.map((course) => <option key={course} value={course}>{course}</option>)}</select></label>
          </div>
          <p className="lms-muted">Showing {filteredEnquiries.length} of {dateFilteredEnquiries.length} enquiries in the selected date range ({enquiries.length} total overall).</p>
          {filteredEnquiries.length === 0 ? <p className="lms-muted">No registration enquiries match these filters.</p> : <div className="lms-gradebook-table-wrap"><table className="lms-gradebook-table"><thead><tr><th>Applicant</th><th>Course & format</th><th>Experience / goals</th><th>Submitted</th><th>Status</th></tr></thead><tbody>{filteredEnquiries.map((item) => <tr key={item.id}><td><strong>{item.full_name}</strong><br/><a href={'tel:' + item.phone}>{item.phone}</a><br/><a href={'mailto:' + item.email}>{item.email}</a></td><td>{item.course}<br/><small>{item.learning_path === 'premium_one_on_one' ? 'Premium One-on-One · ₦165,000' : 'Standard training'}</small><br/><small>{item.learning_format}</small></td><td>{item.experience_level}<br/><small>{item.goals || 'No additional goals provided'}</small></td><td>{new Date(item.created_at).toLocaleDateString()}</td><td><select aria-label={'Status for ' + item.full_name} value={item.status} disabled={busy} onChange={(e) => updateEnquiryStatus(item.id, e.target.value as Enquiry['status'])}><option value="new">New</option><option value="contacted">Contacted</option><option value="registered">Registered</option><option value="rejected">Rejected</option></select></td></tr>)}</tbody></table></div>}
        </section>}
        {!isAdmin && !isTutor && <section className="lms-panel lms-tutor-invite"><div className="lms-section-heading"><div><span className="lms-eyebrow">Teach with ADEK</span><h3>Interested in becoming a tutor?</h3></div><GraduationCap/></div>{tutorApplication ? <><p>Your tutor application status: <strong>{tutorApplication.status.replace('_',' ')}</strong>. {tutorApplication.status==='more_information' ? 'Please contact the academy for the next steps.' : 'The academy will contact you when there is an update.'}</p>{tutorApplication.admin_notes && <p className="lms-muted">Academy feedback: {tutorApplication.admin_notes}</p>}</> : <><p>Share your professional experience and apply to teach the skills you know. You can use your existing student account—there is no need to register again.</p><Link className="lms-primary-button lms-tutor-apply-link" to="/tutor-apply">Become a Tutor</Link></>}</section>}
        {!isAdmin && !isTutor && <section className="lms-panel"><div className="lms-section-heading"><div><span className="lms-eyebrow">Find your next course</span><h3>Request enrolment</h3></div></div><form className="lms-enrol-form" onSubmit={requestEnrollment}><label>Choose a course<select required value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}><option value="">Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label><label>Choose your learning option<select value={selectedLearningPath === 'premium_one_on_one' ? 'premium_one_on_one' : selectedFormat} onChange={(e) => { const choice = e.target.value; if (choice === 'premium_one_on_one') { setSelectedLearningPath('premium_one_on_one'); setSelectedFormat('online') } else { setSelectedLearningPath('standard'); setSelectedFormat(choice) } }}><option value="onsite">Onsite</option><option value="online">Online</option><option value="premium_one_on_one">Premium One-on-One</option></select></label>{selectedLearningPath === 'premium_one_on_one' && <p className="lms-muted">Private online training. The academy will confirm tutor availability and the applicable fee before payment.</p>}<button className="lms-primary-button" disabled={busy || !selectedCourse}>Send enrolment request</button></form>{courses.length === 0 && <p className="lms-muted">No courses have been published in the LMS yet. The academy administrator will add them shortly.</p>}</section>}
        <section className="lms-panel"><div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin ? 'Learner management' : 'Your training'}</span><h3>{isAdmin ? 'Enrolment requests' : 'My courses'}</h3></div></div>{enrollments.length === 0 ? <p className="lms-muted">No enrolments yet. Choose a course above to get started.</p> : <div className="lms-enrol-list">{enrollments.map((item) => {const course = item.courses || courseById.get(item.course_id);return <article className="lms-enrol-row" key={item.id}><div className="lms-course-icon"><BookOpen/></div><div className="lms-enrol-main"><strong>{course?.title || 'Course enrolment'}</strong><span>{item.delivery_mode} learning · {item.learning_path === 'premium_one_on_one' ? 'Premium One-on-One' : 'Standard training'} · Requested {new Date(item.enrolled_at).toLocaleDateString()}</span>{isAdmin && <small>Student ID: {item.student_id}</small>}</div><div className="lms-statuses"><span className={`lms-status status-${item.status}`}>{item.status}</span><span className={`lms-status status-${item.payment_status}`}>{item.payment_status}</span></div>{!isAdmin && item.status === 'active' && item.training_ends_at && <div className="lms-training-countdown" style={{display:"flex",flexDirection:"column",gap:"3px",minWidth:"112px",padding:"10px 14px",borderRadius:"10px",background:"#eef4ff",border:"1px solid #cbdaf5",textAlign:"center"}}><strong style={{fontSize:"1.5rem",lineHeight:1.2,color:"#123b78"}}>{Math.max(0, Math.ceil((new Date(item.training_ends_at).getTime() - Date.now()) / 86400000))}</strong><span style={{fontSize:".78rem",fontWeight:700,color:"#243b60"}}>days remaining</span><small style={{fontSize:".7rem",color:"#52627a"}}>Ends {new Date(item.training_ends_at).toLocaleDateString()}</small></div>}{isAdmin && item.status === 'active' && item.training_ends_at && <small className="lms-training-admin-date">Training ends {new Date(item.training_ends_at).toLocaleDateString()}</small>}{isAdmin && <div className="lms-admin-actions">{item.status !== 'active' && <button disabled={busy} onClick={() => updateEnrollment(item.id,{status:'active'})}>Activate</button>}{item.payment_status !== 'paid' && <button disabled={busy} onClick={() => updateEnrollment(item.id,{payment_status:'paid'})}>Mark paid</button>}</div>}</article>})}</div>}</section>
        {isAdmin && <section className="lms-panel"><div className="lms-section-heading"><div><span className="lms-eyebrow">Assisted admission</span><h3>Manually enrol a student</h3></div><ShieldCheck/></div><p className="lms-muted">Use the student's Supabase user ID. This is intended for admissions staff creating an enrolment after verifying the learner's account.</p><form className="lms-enrol-form lms-manual-form" onSubmit={addManualEnrollment}><label>Student user ID<input required value={manualStudentId} onChange={(e) => setManualStudentId(e.target.value)} placeholder="Paste the student's UUID"/></label><label>Course<select required value={manualCourseId} onChange={(e) => setManualCourseId(e.target.value)}><option value="">Select a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label><label>Learning format<select value={manualFormat} onChange={(e) => setManualFormat(e.target.value)}><option value="online">Online</option><option value="onsite">Onsite</option></select></label><button className="lms-primary-button" disabled={busy}>Create manual enrolment</button></form></section>}
        {(isAdmin || (isTutor && tutorApplication?.status === 'approved') || (!isTutor && activeCount > 0)) && <LmsLearningHub session={session} isAdmin={isAdmin} isTutor={isTutor} enrollments={enrollments} courses={courses} />}
        <section className="lms-course-catalogue"><div className="lms-section-heading"><div><span className="lms-eyebrow">Course catalogue</span><h3>Available learning paths</h3></div></div><div className="lms-course-grid">{courses.map((course) => {const details = academyCourses.find((item) => item.slug === course.slug);return <article className="lms-course-card" key={course.id}><span>{course.category}</span><h4>{course.title}</h4><p>{course.description || details?.summary || 'Practical, guided learning at ADEK Studio Academy.'}</p><small>{details?.duration || 'Course details available from the academy'}</small></article>})}</div></section>
      </div>}
      <footer className="lms-footer"><span>© {new Date().getFullYear()} ADEK Studio Academy</span><span><UserRound size={14}/> Secure student access</span></footer>
    </section>
  </main>
}
