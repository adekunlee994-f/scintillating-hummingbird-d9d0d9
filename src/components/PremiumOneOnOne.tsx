import { useEffect, useState, type FormEvent } from 'react'
import { BadgeCheck, CalendarClock, CreditCard, UserRound } from 'lucide-react'
import { insertRow, queryTable, updateRow } from '@/lib/lms'

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string } }
type Course = { id: string; title: string }
type Request = { id: string; learner_id: string; course_id: string; learning_goals: string; preferred_schedule: string; learner_timezone: string; assigned_tutor_id: string | null; proposed_fee: number | null; currency: string; payment_status: string; payment_reference: string | null; status: string; admin_notes: string | null; created_at: string }
type Person = { id: string; full_name: string; phone: string | null }
type Tutor = { tutor_id: string; profile?: Person }

export function PremiumOneOnOne({ session, isAdmin, courses }: { session: Session; isAdmin: boolean; courses: Course[] }) {
  const [requests,setRequests]=useState<Request[]>([])
  const [people,setPeople]=useState<Person[]>([])
  const [tutors,setTutors]=useState<Tutor[]>([])
  const [courseId,setCourseId]=useState('')
  const [goals,setGoals]=useState('')
  const [schedule,setSchedule]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [schedulingId,setSchedulingId]=useState('')
  const [meetingTopic,setMeetingTopic]=useState('')
  const [meetingUrl,setMeetingUrl]=useState('')
  const [meetingAt,setMeetingAt]=useState('')
  const [meetingDuration,setMeetingDuration]=useState('60')

  async function load() {
    const rows=await queryTable<Request[]>('premium_session_requests',session,'select=*&order=created_at.desc')
    setRequests(rows)
    if(isAdmin) {
      const [profiles,cleared]=await Promise.all([
        queryTable<Person[]>('profiles',session,'select=id,full_name,phone'),
        queryTable<{tutor_id:string}[]>('tutor_onboarding',session,'select=tutor_id&status=eq.cleared')
      ])
      const approved=await queryTable<{user_id:string}[]>('tutor_applications',session,'select=user_id&status=eq.approved')
      const eligible=cleared.filter(x=>approved.some(a=>a.user_id===x.tutor_id))
      setPeople(profiles)
      setTutors(eligible.map(x=>({tutor_id:x.tutor_id,profile:profiles.find(p=>p.id===x.tutor_id)})))
    }
  }
  useEffect(()=>{let alive=true;load().catch(e=>{if(alive)setError(e instanceof Error?e.message:'Could not load private training requests.')});return()=>{alive=false}},[session.user.id,isAdmin])

  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(!courseId||!goals.trim()||!schedule.trim())return
    setBusy(true);setError('');setNotice('')
    try {
      await insertRow('premium_session_requests',session,{learner_id:session.user.id,course_id:courseId,learning_goals:goals.trim(),preferred_schedule:schedule.trim(),learner_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Africa/Lagos'})
      setGoals('');setSchedule('');await load();setNotice('Your Premium One-on-One request has been submitted. The academy will review it and contact you with tutor availability and the fee.')
    } catch(e){setError(e instanceof Error?e.message:'Could not submit your request. Apply the Premium One-on-One database migration first.')}
    finally{setBusy(false)}
  }
  async function update(item:Request,values:Partial<Request>) {
    setBusy(true);setError('');setNotice('')
    try{await updateRow('premium_session_requests',session,item.id,values as Record<string,unknown>);await load();setNotice('Private training request updated.')}
    catch(e){setError(e instanceof Error?e.message:'Could not update request.')}
    finally{setBusy(false)}
  }
  async function schedulePremiumSession(item:Request) {
    if(!item.assigned_tutor_id||item.payment_status!=='paid'||!item.proposed_fee) return
    let parsed:URL
    try { parsed=new URL(meetingUrl.trim()) } catch { setError('Enter a valid Google Meet or Jitsi Meet URL.'); return }
    if(parsed.protocol!=='https:'||!['meet.google.com','meet.jit.si'].includes(parsed.hostname)) { setError('Use an HTTPS Google Meet (meet.google.com) or Jitsi Meet (meet.jit.si) link.'); return }
    if(!meetingAt||new Date(meetingAt).getTime()<=Date.now()) { setError('Choose a future date and time.'); return }
    if(!Number.isInteger(Number(meetingDuration))||Number(meetingDuration)<15||Number(meetingDuration)>480||Number(meetingDuration)%15!==0){setError('Choose a duration between 15 minutes and 8 hours, in 15-minute increments.');return}
    setBusy(true);setError('');setNotice('')
    try {
      await insertRow('lms_live_sessions',session,{
        course_id:item.course_id,tutor_id:item.assigned_tutor_id,student_id:item.learner_id,
        topic:meetingTopic.trim()||'Premium One-on-One training',
        meeting_url:parsed.toString(),scheduled_at:new Date(meetingAt).toISOString(),
        duration_minutes:Number(meetingDuration),status:'scheduled',premium_request_id:item.id
      })
      await updateRow('premium_session_requests',session,item.id,{status:'confirmed'})
      setSchedulingId('');setMeetingTopic('');setMeetingUrl('');setMeetingAt('');setMeetingDuration('60')
      await load();setNotice('Premium One-on-One session scheduled. The learner and assigned tutor can now see the Google Meet session in their LMS.')
    } catch(e) { setError(e instanceof Error?e.message:'Could not schedule the private session.') }
    finally { setBusy(false) }
  }
  const person=(id:string)=>people.find(p=>p.id===id)?.full_name||'Learner'
  const course=(id:string)=>courses.find(c=>c.id===id)?.title||'Course'
  const mine=isAdmin?requests:requests.filter(r=>r.learner_id===session.user.id)
  return <section className="lms-panel">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">Private training</span><h3>Premium One-on-One</h3></div><UserRound/></div>
    {!isAdmin&&<><p className="lms-muted">Request personalised online training with a dedicated, cleared tutor. The academy will confirm tutor availability, schedule and fee before payment.</p>
      <form className="lms-content-form" onSubmit={submit}>
        <label>Course<select required value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Choose a course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
        <label>What would you like to learn or achieve?<textarea required minLength={15} maxLength={2000} value={goals} onChange={e=>setGoals(e.target.value)} placeholder="Describe your goals and the areas where you need personal guidance."/></label>
        <label>Preferred days and times<input required maxLength={240} value={schedule} onChange={e=>setSchedule(e.target.value)} placeholder="e.g. Weekdays after 5pm; Saturdays morning"/></label>
        <button className="lms-primary-button" disabled={busy||!courseId}>{busy?'Submitting…':'Request Premium One-on-One'}</button>
      </form></>}
    {error&&<div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    {notice&&<div className="lms-alert lms-alert-success" role="status">{notice}</div>}
    <h4>{isAdmin?'Premium One-on-One requests':'My private training requests'}</h4>
    {mine.length===0?<p className="lms-muted">No private training requests yet.</p>:<div className="lms-enrol-list">{mine.map(item=><article className="lms-enrol-row" key={item.id}>
      <div className="lms-course-icon"><CalendarClock/></div><div className="lms-enrol-main"><strong>{course(item.course_id)}</strong><span>{isAdmin?'Learner: '+person(item.learner_id):'Your request'} · {new Date(item.created_at).toLocaleDateString()}</span><small>Goals: {item.learning_goals}</small><small>Preferred schedule: {item.preferred_schedule} ({item.learner_timezone})</small><span className={'lms-status status-'+item.status}>{item.status.replaceAll('_',' ')}</span><small>Payment: {item.payment_status}{item.proposed_fee!=null?' · '+item.currency+' '+Number(item.proposed_fee).toLocaleString():''}</small>{item.admin_notes&&<small>Academy note: {item.admin_notes}</small>}</div>
      {isAdmin&&<div className="lms-content-form" style={{minWidth:220}}>
        <label>Assign cleared tutor<select value={item.assigned_tutor_id||''} onChange={e=>update(item,{assigned_tutor_id:e.target.value||null,status:e.target.value?'matching':'requested'})}><option value="">Not assigned</option>{tutors.map(t=><option key={t.tutor_id} value={t.tutor_id}>{t.profile?.full_name||t.tutor_id}</option>)}</select></label>
        <label>Agreed fee (NGN)<input type="number" min="1" value={item.proposed_fee??''} onChange={e=>update(item,{proposed_fee:e.target.value===''?null:Number(e.target.value)})}/></label>
        <label>Request status<select value={item.status} onChange={e=>update(item,{status:e.target.value})}>{['requested','matching','awaiting_payment','confirmed','completed','cancelled'].map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></label>
        <label>Payment status<select value={item.payment_status} onChange={e=>update(item,{payment_status:e.target.value,status:e.target.value==='paid'?'confirmed':item.status})}>{['unpaid','pending','paid','refunded'].map(s=><option key={s} value={s}>{s}</option>)}</select></label>
        <label>Payment reference<input value={item.payment_reference||''} onChange={e=>update(item,{payment_reference:e.target.value||null})}/></label>
        <label>Admin notes<textarea value={item.admin_notes||''} onChange={e=>update(item,{admin_notes:e.target.value||null})}/></label>
        {item.payment_status==='paid'&&item.assigned_tutor_id&&<div className="lms-content-form">
          <button type="button" className="lms-primary-button" disabled={busy} onClick={()=>{setSchedulingId(schedulingId===item.id?'':item.id);setError('')}}>{schedulingId===item.id?'Close scheduler':'Schedule meeting session'}</button>
          {schedulingId===item.id&&<form onSubmit={e=>{e.preventDefault();schedulePremiumSession(item)}}>
            <label>Session topic<input value={meetingTopic} onChange={e=>setMeetingTopic(e.target.value)} placeholder="Premium One-on-One training"/></label>
            <label>Meeting URL (Google Meet or Jitsi)<input required type="url" value={meetingUrl} onChange={e=>setMeetingUrl(e.target.value)} placeholder="https://meet.jit.si/YourRoomName"/></label>
            <label>Date and time<input required type="datetime-local" value={meetingAt} onChange={e=>setMeetingAt(e.target.value)}/></label>
            <label>Duration (minutes)<input type="number" min="15" max="480" step="15" required value={meetingDuration} onChange={e=>setMeetingDuration(e.target.value)} placeholder="e.g. 180 for 3 hours"/><small>Choose any duration from 15 minutes up to 8 hours, in 15-minute increments.</small></label>
            <button className="lms-primary-button" disabled={busy}>{busy?'Scheduling…':'Confirm and schedule session'}</button>
          </form>}
        </div>}
      </div>}
    </article>)}</div>}
    {isAdmin&&<p className="lms-muted"><BadgeCheck size={14}/> Only tutors with approved applications and cleared onboarding appear in the assignment list. Payment is manually verified by an administrator. Once confirmed, schedule the actual meeting in One-on-One Classes.</p>}
  </section>
}
