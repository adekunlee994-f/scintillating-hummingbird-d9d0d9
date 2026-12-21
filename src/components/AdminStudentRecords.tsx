import { useEffect, useMemo, useState } from 'react'
import { Award, BookOpen, ClipboardCheck, PlayCircle, Save, Search, Video } from 'lucide-react'
import { queryTable, signedLmsFileUrl, updateRow } from '@/lib/lms'

type Session={access_token:string;user:{id:string}}
type Student={id:string;full_name:string;phone:string|null}
type Course={id:string;title:string}
type Enrollment={id:string;student_id:string;course_id:string;status:string;payment_status:string;delivery_mode:string;enrolled_at:string}
type Module={id:string;course_id:string;title:string}
type Lesson={id:string;module_id:string;title:string;is_published:boolean}
type Progress={id:string;student_id:string;lesson_id:string;completed_at:string}
type Quiz={id:string;module_id:string;title:string}
type Attempt={id:string;quiz_id:string;student_id:string;score:number;correct_count:number;total_questions:number;passed:boolean;submitted_at:string}
type Assignment={id:string;module_id:string;title:string;max_score:number}
type Submission={id:string;assignment_id:string;student_id:string;text_response:string;file_path:string|null;score:number|null;feedback:string;submitted_at:string;graded_at:string|null}
type LiveSession={id:string;course_id:string;student_id:string;tutor_id:string;topic:string;meeting_url:string;recording_url:string|null;scheduled_at:string;duration_minutes:number;status:string}

export function AdminStudentRecords({session}:{session:Session}) {
 const [students,setStudents]=useState<Student[]>([]),[courses,setCourses]=useState<Course[]>([]),[enrolments,setEnrolments]=useState<Enrollment[]>([])
 const [modules,setModules]=useState<Module[]>([]),[lessons,setLessons]=useState<Lesson[]>([]),[progress,setProgress]=useState<Progress[]>([])
 const [quizzes,setQuizzes]=useState<Quiz[]>([]),[attempts,setAttempts]=useState<Attempt[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]),[submissions,setSubmissions]=useState<Submission[]>([]),[live,setLive]=useState<LiveSession[]>([])
 const [selected,setSelected]=useState(''),[search,setSearch]=useState(''),[recordingEdits,setRecordingEdits]=useState<Record<string,string>>({}),[submissionUrls,setSubmissionUrls]=useState<Record<string,string>>({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 useEffect(()=>{let mounted=true
  Promise.all([
   queryTable<Student[]>('profiles',session,'select=id,full_name,phone'),
   queryTable<Course[]>('courses',session,'select=id,title&order=title.asc'),
   queryTable<Enrollment[]>('enrollments',session,'select=id,student_id,course_id,status,payment_status,delivery_mode,enrolled_at&order=enrolled_at.desc'),
   queryTable<Module[]>('course_modules',session,'select=id,course_id,title'),
   queryTable<Lesson[]>('lessons',session,'select=id,module_id,title,is_published'),
   queryTable<Progress[]>('lesson_progress',session,'select=id,student_id,lesson_id,completed_at'),
   queryTable<Quiz[]>('quizzes',session,'select=id,module_id,title'),
   queryTable<Attempt[]>('quiz_attempts',session,'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&order=submitted_at.desc'),
   queryTable<Assignment[]>('lms_assignments',session,'select=id,module_id,title,max_score'),
   queryTable<Submission[]>('lms_assignment_submissions',session,'select=id,assignment_id,student_id,text_response,file_path,score,feedback,submitted_at,graded_at&order=submitted_at.desc'),
   queryTable<LiveSession[]>('lms_live_sessions',session,'select=id,course_id,student_id,tutor_id,topic,meeting_url,recording_url,scheduled_at,duration_minutes,status&order=scheduled_at.desc')
  ]).then(([p,c,e,m,l,pr,q,a,as,ss,ls])=>{if(!mounted)return;setStudents(p);setCourses(c);setEnrolments(e);setModules(m);setLessons(l);setProgress(pr);setQuizzes(q);setAttempts(a);setAssignments(as);setSubmissions(ss);setLive(ls);setRecordingEdits(Object.fromEntries(ls.map(x=>[x.id,x.recording_url||''])))})
  .catch(e=>{if(mounted)setError(e instanceof Error?e.message:'Could not load student academic records. Check administrator access policies.')})
  return()=>{mounted=false}
 },[session.user.id])
 const filtered=useMemo(()=>students.filter(s=>[s.full_name,s.phone||'',s.id].some(v=>v.toLowerCase().includes(search.toLowerCase().trim()))),[students,search])
 const student=students.find(s=>s.id===selected)
 const studentEnrollments=enrolments.filter(e=>e.student_id===selected)
 const studentAttempts=attempts.filter(a=>a.student_id===selected)
 const studentSubmissions=submissions.filter(s=>s.student_id===selected)
 const studentLive=live.filter(s=>s.student_id===selected)
 const studentProgress=progress.filter(p=>p.student_id===selected)
 const courseForModule=(id:string)=>courses.find(c=>c.id===modules.find(m=>m.id===id)?.course_id)?.title||'Course'
 const quizFor=(id:string)=>quizzes.find(q=>q.id===id)
 const assignmentFor=(id:string)=>assignments.find(a=>a.id===id)
 const lessonFor=(id:string)=>lessons.find(l=>l.id===id)
 async function saveRecording(item:LiveSession){setBusy(item.id);setError('');setNotice('');try{await updateRow('lms_live_sessions',session,item.id,{recording_url:recordingEdits[item.id]?.trim()||null});setLive(rows=>rows.map(x=>x.id===item.id?{...x,recording_url:recordingEdits[item.id]?.trim()||null}:x));setNotice('Recording link saved for this session.')}catch(e){setError(e instanceof Error?e.message:'Could not save recording link.')}finally{setBusy('')}}
 useEffect(()=>{let alive=true;const rows=submissions.filter(s=>s.student_id===selected&&s.file_path);Promise.all(rows.map(async s=>{try{return [s.id,await signedLmsFileUrl(session,s.file_path!)] as const}catch{return [s.id,''] as const}})).then(items=>{if(alive)setSubmissionUrls(Object.fromEntries(items.filter(x=>x[1])))});return()=>{alive=false}},[selected,submissions,session.access_token])
 return <section className="lms-panel">
  <div className="lms-section-heading"><div><span className="lms-eyebrow">Administrator only</span><h3>Student academic records</h3></div><Award/></div>
  <p className="lms-muted">Review each learner’s enrolments, lesson progress, quiz attempts, assignment submissions, grades and live-session recordings.</p>
  {error&&<div className="lms-alert lms-alert-error" role="alert">{error}</div>}{notice&&<div className="lms-alert lms-alert-success" role="status">{notice}</div>}
  <label style={{display:'block',maxWidth:560}}> <Search size={15}/> Find a student<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, phone or student ID"/></label>
  <div className="lms-gradebook-filters"><label>Student<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose a student ({filtered.length})</option>{filtered.map(s=><option key={s.id} value={s.id}>{s.full_name}{s.phone?' · '+s.phone:''}</option>)}</select></label></div>
  {!selected?<p className="lms-muted">Select a student to view their complete academic record.</p>:student&&<>
   <div className="lms-stat-grid"><div className="lms-stat"><BookOpen/><strong>{studentEnrollments.length}</strong><span>Enrolments</span></div><div className="lms-stat"><ClipboardCheck/><strong>{studentAttempts.length}</strong><span>Quiz attempts</span></div><div className="lms-stat"><Award/><strong>{studentSubmissions.length}</strong><span>Assignment submissions</span></div><div className="lms-stat"><Video/><strong>{studentLive.length}</strong><span>Live sessions</span></div></div>
   <h4>{student.full_name}</h4><p className="lms-muted">{student.phone||'No phone number on profile'} · Student ID: {student.id}</p>
   <div className="lms-gradebook-group"><h4>Enrolments</h4>{studentEnrollments.length?studentEnrollments.map(e=><p key={e.id}><b>{courses.find(c=>c.id===e.course_id)?.title||'Course'}</b> · {e.delivery_mode} · {e.status} · Payment: {e.payment_status} · Joined {new Date(e.enrolled_at).toLocaleDateString()}</p>):<p className="lms-muted">No enrolments recorded.</p>}</div>
   <div className="lms-gradebook-group"><h4>Lesson progress <span>{studentProgress.length} completions</span></h4>{studentEnrollments.map(e=>{const courseModules=modules.filter(m=>m.course_id===e.course_id);const courseLessons=lessons.filter(l=>courseModules.some(m=>m.id===l.module_id)&&l.is_published);const done=courseLessons.filter(l=>studentProgress.some(p=>p.lesson_id===l.id));return <div key={e.id}><b>{courses.find(c=>c.id===e.course_id)?.title}</b><p>{done.length} of {courseLessons.length} published lessons completed ({courseLessons.length?Math.round(done.length/courseLessons.length*100):0}%)</p>{courseLessons.map(l=><small key={l.id} style={{display:'block'}}>{studentProgress.some(p=>p.lesson_id===l.id)?'✓':'○'} {l.title} {studentProgress.find(p=>p.lesson_id===l.id)?'· '+new Date(studentProgress.find(p=>p.lesson_id===l.id)!.completed_at).toLocaleDateString():''}</small>)}</div>})}</div>
   <div className="lms-gradebook-group"><h4>Quiz attempts</h4>{studentAttempts.length?<div className="lms-gradebook-table-wrap"><table className="lms-gradebook-table"><thead><tr><th>Quiz</th><th>Course</th><th>Score</th><th>Correct</th><th>Outcome</th><th>Date</th></tr></thead><tbody>{studentAttempts.map(a=>{const q=quizFor(a.quiz_id);return <tr key={a.id}><td>{q?.title||'Quiz'}</td><td>{q?courseForModule(q.module_id):'—'}</td><td>{a.score}%</td><td>{a.correct_count}/{a.total_questions}</td><td>{a.passed?'Passed':'Not passed'}</td><td>{new Date(a.submitted_at).toLocaleString()}</td></tr>})}</tbody></table></div>:<p className="lms-muted">No quiz attempts yet.</p>}</div>
   <div className="lms-gradebook-group"><h4>Assignment submissions</h4>{studentSubmissions.length?studentSubmissions.map(s=>{const a=assignmentFor(s.assignment_id);return <article className="lms-enrol-row" key={s.id}><div className="lms-enrol-main"><b>{a?.title||'Assignment'} · {a?courseForModule(a.module_id):'Course'}</b><small>Submitted {new Date(s.submitted_at).toLocaleString()} · {s.score===null?'Awaiting grade':s.score+'/'+(a?.max_score||100)}</small>{s.text_response&&<p>{s.text_response}</p>}{s.feedback&&<p>Feedback: {s.feedback}</p>}{s.file_path&&<p>{submissionUrls[s.id]?<a href={submissionUrls[s.id]} target="_blank" rel="noreferrer">Open submitted file</a>:'Preparing secure file link…'}</p>}</div></article>}) : <p className="lms-muted">No assignment submissions yet.</p>}</div>
   <div className="lms-gradebook-group"><h4>Live classes and recordings</h4>{studentLive.length?studentLive.map(s=><article className="lms-enrol-row" key={s.id}><div className="lms-enrol-main"><b>{s.topic}</b><small>{courses.find(c=>c.id===s.course_id)?.title||'Course'} · {new Date(s.scheduled_at).toLocaleString()} · {s.duration_minutes} minutes · {s.status}</small><p><a href={s.meeting_url} target="_blank" rel="noreferrer">Open meeting link</a></p><label>Recording URL<input value={recordingEdits[s.id]||''} onChange={e=>setRecordingEdits(v=>({...v,[s.id]:e.target.value}))} placeholder="Paste recording link when available"/></label>{s.recording_url&&<p><a href={s.recording_url} target="_blank" rel="noreferrer"><PlayCircle size={15}/> Open recording</a></p>}<button type="button" className="lms-primary-button" disabled={busy===s.id} onClick={()=>saveRecording(s)}><Save size={15}/> {busy===s.id?'Saving…':'Save recording link'}</button></div></article>):<p className="lms-muted">No live sessions recorded for this student.</p>}</div>
  </>}
 </section>
}
