import { useEffect, useState } from 'react'
import { Award, Download, ShieldCheck } from 'lucide-react'
import { insertRow, queryTable } from '@/lib/lms'

type Session={access_token:string;user:{id:string}}
type Course={id:string;title:string}
type Module={id:string;course_id:string}
type Enrollment={id:string;student_id:string;course_id:string;status:string}
type Lesson={id:string;module_id:string;is_published:boolean}
type Progress={student_id:string;lesson_id:string}
type Quiz={id:string;module_id:string;is_published:boolean}
type Attempt={student_id:string;quiz_id:string;passed:boolean}
type Assignment={id:string;module_id:string;is_published:boolean}
type Submission={student_id:string;assignment_id:string;graded_at:string|null;score:number|null}
type Profile={id:string;full_name:string}
type Certificate={id:string;course_id:string;student_id:string;certificate_number:string;issued_at:string}

export function LmsCertificates({session,isAdmin,courses,modules,enrollments}:{session:Session;isAdmin:boolean;courses:Course[];modules:Module[];enrollments:Enrollment[]}) {
 const [lessons,setLessons]=useState<Lesson[]>([]),[progress,setProgress]=useState<Progress[]>([])
 const [quizzes,setQuizzes]=useState<Quiz[]>([]),[attempts,setAttempts]=useState<Attempt[]>([])
 const [assignments,setAssignments]=useState<Assignment[]>([]),[submissions,setSubmissions]=useState<Submission[]>([])
 const [profiles,setProfiles]=useState<Profile[]>([]),[certificates,setCertificates]=useState<Certificate[]>([])
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){
  const [l,p,q,a,as,s,pr,cert]=await Promise.all([
   queryTable<Lesson[]>('lessons',session,'select=id,module_id,is_published'),
   queryTable<Progress[]>('lesson_progress',session,'select=student_id,lesson_id'),
   queryTable<Quiz[]>('quizzes',session,'select=id,module_id,is_published'),
   queryTable<Attempt[]>('quiz_attempts',session,'select=student_id,quiz_id,passed'),
   queryTable<Assignment[]>('lms_assignments',session,'select=id,module_id,is_published'),
   queryTable<Submission[]>('lms_assignment_submissions',session,'select=student_id,assignment_id,graded_at,score'),
   queryTable<Profile[]>('profiles',session,'select=id,full_name'),
   queryTable<Certificate[]>('lms_course_certificates',session,'select=id,course_id,student_id,certificate_number,issued_at&order=issued_at.desc')
  ])
  setLessons(l);setProgress(p);setQuizzes(q);setAttempts(a);setAssignments(as);setSubmissions(s);setProfiles(pr);setCertificates(cert)
 }
 useEffect(()=>{let live=true;load().catch(e=>{if(live)setError(e instanceof Error?e.message:'Could not load certificates.')});return()=>{live=false}},[session.user.id,isAdmin,enrollments.map(e=>e.id+e.status).join('|')])
 const activeEnrollments=enrollments.filter(e=>e.status==='active'&&(isAdmin||e.student_id===session.user.id))
 const rows=activeEnrollments.map(e=>{
  const courseModules=modules.filter(m=>m.course_id===e.course_id).map(m=>m.id)
  const courseLessons=lessons.filter(l=>courseModules.includes(l.module_id)&&l.is_published)
  const courseQuizzes=quizzes.filter(q=>courseModules.includes(q.module_id)&&q.is_published)
  const courseAssignments=assignments.filter(a=>courseModules.includes(a.module_id)&&a.is_published)
  const doneLessons=courseLessons.filter(l=>progress.some(p=>p.student_id===e.student_id&&p.lesson_id===l.id)).length
  const passedQuizzes=courseQuizzes.filter(q=>attempts.some(a=>a.student_id===e.student_id&&a.quiz_id===q.id&&a.passed)).length
  const gradedAssignments=courseAssignments.filter(a=>submissions.some(s=>s.student_id===e.student_id&&s.assignment_id===a.id&&s.graded_at!==null)).length
  const eligible=courseLessons.length>0&&doneLessons===courseLessons.length&&gradedAssignments===courseAssignments.length
  return {key:e.id,studentId:e.student_id,courseId:e.course_id,courseTitle:courses.find(c=>c.id===e.course_id)?.title||'Course',lessonsDone:doneLessons,lessonsTotal:courseLessons.length,quizzesPassed:passedQuizzes,quizzesTotal:courseQuizzes.length,assignmentsGraded:gradedAssignments,assignmentsTotal:courseAssignments.length,eligible,certificate:certificates.find(c=>c.student_id===e.student_id&&c.course_id===e.course_id)||null}
 })
 const names=new Map(profiles.map(p=>[p.id,p.full_name]))
 const myCertificates=certificates.filter(c=>c.student_id===session.user.id)
 async function issue(row:typeof rows[number]){
  if(!row.eligible||row.certificate)return
  setBusy(true);setError('');setNotice('')
  try{await insertRow('lms_course_certificates',session,{course_id:row.courseId,student_id:row.studentId,issued_by:session.user.id});await load();setNotice('Certificate issued successfully.')}
  catch(e){setError(e instanceof Error?e.message:'Could not issue certificate.')}
  finally{setBusy(false)}
 }
 function printCertificate(){window.print()}
 return <section className="lms-panel lms-certificates">
  <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin?'Certification management':'Your achievements'}</span><h3>{isAdmin?'Course certificates':'My certificates'}</h3></div><Award className="lms-learning-heading-icon"/></div>
  {error&&<div className="lms-alert lms-alert-error" role="alert">{error}</div>}{notice&&<div className="lms-alert lms-alert-success" role="status">{notice}</div>}
  {isAdmin?<div className="lms-certificate-eligibility">{rows.length===0?<p className="lms-muted">No active student enrolments found.</p>:rows.map(row=><article key={row.key}><div><strong>{names.get(row.studentId)||'Student'} · {row.courseTitle}</strong><small>Lessons {row.lessonsDone}/{row.lessonsTotal} · Quizzes passed {row.quizzesPassed}/{row.quizzesTotal} · Assignments graded {row.assignmentsGraded}/{row.assignmentsTotal}</small></div>{row.certificate?<span className="lms-grade-pass">Issued · {row.certificate.certificate_number}</span>:<button className="lms-primary-button" disabled={!row.eligible||busy} onClick={()=>issue(row)}>{row.eligible?'Issue certificate':'Requirements incomplete'}</button>}</article>)}</div>:myCertificates.length===0?<p className="lms-muted">Your certificates will appear here when you complete an enrolled course and the academy issues your certificate.</p>:myCertificates.map(cert=><article className="lms-certificate-card" key={cert.id}><div className="lms-certificate-print"><span>ADEK STUDIO ACADEMY</span><Award size={36}/><h2>Certificate of Completion</h2><p>This is proudly presented to</p><h3>{profiles.find(p=>p.id===cert.student_id)?.full_name||'Student'}</h3><p>for successfully completing the course</p><h3>{courses.find(c=>c.id===cert.course_id)?.title||'Course'}</h3><small>Certificate No: {cert.certificate_number} · Issued: {new Date(cert.issued_at).toLocaleDateString()}</small><div className="lms-director-signature"><span className="lms-signature-script">ADEKUNLE EMMANUEL</span><span className="lms-signature-rule"/><strong>ADEKUNLE EMMANUEL</strong><small>Director, ADEK Studio Academy</small></div><strong>AUTHORIZED CERTIFICATION</strong></div><button className="lms-primary-button" onClick={printCertificate}><Download size={15}/> Download / Print certificate</button></article>)}
  {isAdmin&&<p className="lms-fineprint"><ShieldCheck size={13}/> Certificates can be issued after all published lessons are completed and all published assignments have been graded. Quiz results are displayed for reference but do not determine certificate eligibility.</p>}
 </section>
}
