import { useEffect, useMemo, useState } from 'react'
import { Award, BookOpenCheck, ClipboardList } from 'lucide-react'
import { queryTable } from '@/lib/lms'

type Session={access_token:string;user:{id:string}}
type Course={id:string;title:string}
type Module={id:string;course_id:string;title:string}
type Quiz={id:string;module_id:string;title:string;pass_mark:number}
type QuizAttempt={id:string;quiz_id:string;student_id:string;score:number;correct_count:number;total_questions:number;passed:boolean;submitted_at:string}
type Assignment={id:string;module_id:string;title:string;max_score:number;due_at:string|null}
type Submission={id:string;assignment_id:string;student_id:string;score:number|null;feedback:string;submitted_at:string;graded_at:string|null}
type Profile={id:string;full_name:string}

export function LmsGradebook({session,isAdmin,isTutor=false,courses,modules}:{session:Session;isAdmin:boolean;isTutor?:boolean;courses:Course[];modules:Module[]}) {
 const canReviewLearners=isAdmin||isTutor
 const [quizzes,setQuizzes]=useState<Quiz[]>([]),[quizAttempts,setQuizAttempts]=useState<QuizAttempt[]>([])
 const [assignments,setAssignments]=useState<Assignment[]>([]),[submissions,setSubmissions]=useState<Submission[]>([])
 const [profiles,setProfiles]=useState<Profile[]>([]),[error,setError]=useState(''),[courseFilter,setCourseFilter]=useState('all'),[studentFilter,setStudentFilter]=useState('all')
 useEffect(()=>{let live=true;Promise.all([
  queryTable<Quiz[]>( 'quizzes',session,'select=id,module_id,title,pass_mark'),
  queryTable<QuizAttempt[]>('quiz_attempts',session,'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&order=submitted_at.desc'),
  queryTable<Assignment[]>('lms_assignments',session,'select=id,module_id,title,max_score,due_at'),
  queryTable<Submission[]>('lms_assignment_submissions',session,'select=id,assignment_id,student_id,score,feedback,submitted_at,graded_at&order=submitted_at.desc'),
  canReviewLearners?queryTable<Profile[]>('profiles',session,'select=id,full_name'):Promise.resolve([] as Profile[]),
 ]).then(([q,qa,a,s,p])=>{if(live){setQuizzes(q);setQuizAttempts(qa);setAssignments(a);setSubmissions(s);setProfiles(p)}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Could not load gradebook results.')});return()=>{live=false}},[session.user.id,isAdmin])
 const moduleMap=new Map(modules.map(m=>[m.id,m]))
 const quizMap=new Map(quizzes.map(q=>[q.id,q]))
 const assignmentMap=new Map(assignments.map(a=>[a.id,a]))
 const studentIds=Array.from(new Set([...quizAttempts.map(a=>a.student_id),...submissions.map(s=>s.student_id)]))
 const students=studentIds.map(id=>({id,name:profiles.find(p=>p.id===id)?.full_name||profiles.find(p=>p.id===id)?.email||('Student '+id.slice(0,8))}))
 const relevantQuizAttempts=quizAttempts.filter(a=>canReviewLearners||a.student_id===session.user.id)
 const relevantSubmissions=submissions.filter(s=>canReviewLearners||s.student_id===session.user.id)
 const matchesCourse=(moduleId:string)=>{const courseId=moduleMap.get(moduleId)?.course_id;return courseFilter==='all'||courseId===courseFilter}
 const visibleQuizAttempts=relevantQuizAttempts.filter(a=>{const q=quizMap.get(a.quiz_id);return Boolean(q&&matchesCourse(q.module_id)&&(studentFilter==='all'||a.student_id===studentFilter))})
 const visibleSubmissions=relevantSubmissions.filter(s=>{const a=assignmentMap.get(s.assignment_id);return Boolean(a&&matchesCourse(a.module_id)&&(studentFilter==='all'||s.student_id===studentFilter))})
 const gradedAssignments=visibleSubmissions.filter(s=>s.score!==null)
 const scoreValues=[...visibleQuizAttempts.map(a=>a.score),...gradedAssignments.map(s=>{const a=assignmentMap.get(s.assignment_id)!;return a.max_score?Number(s.score)/a.max_score*100:0})]
 const average=scoreValues.length?Math.round(scoreValues.reduce((sum,n)=>sum+n,0)/scoreValues.length):0
 const outstanding=visibleSubmissions.filter(s=>s.score===null).length
 const studentName=(id:string)=>students.find(s=>s.id===id)?.name||('Student '+id.slice(0,8))
 return <section className="lms-panel lms-gradebook">
  <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin?'Academy-wide academic results':isTutor?'Assigned learners’ academic results':'Your academic results'}</span><h3>Gradebook</h3></div><Award className="lms-learning-heading-icon"/></div>
  {error&&<div className="lms-alert lms-alert-error" role="alert">{error}</div>}
  <div className="lms-gradebook-filters"><label>Course<select value={courseFilter} onChange={e=>setCourseFilter(e.target.value)}><option value="all">All courses</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
   {canReviewLearners&&<label>Student<select value={studentFilter} onChange={e=>setStudentFilter(e.target.value)}><option value="all">All students</option>{students.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
  </div>
  <div className="lms-gradebook-summary"><div><BookOpenCheck/><strong>{visibleQuizAttempts.length+visibleSubmissions.length}</strong><span>Total submissions / attempts</span></div><div><Award/><strong>{gradedAssignments.length+visibleQuizAttempts.length}</strong><span>Graded results</span></div><div><ClipboardList/><strong>{outstanding}</strong><span>Awaiting assignment grades</span></div><div><strong>{average}%</strong><span>Average score</span></div></div>
  <div className="lms-gradebook-group"><h4>Quiz results <span>{visibleQuizAttempts.length}</span></h4>
   {!visibleQuizAttempts.length?<p className="lms-muted">No quiz attempts found for this selection.</p>:<div className="lms-gradebook-table-wrap"><table className="lms-gradebook-table"><thead><tr>{canReviewLearners&&<th>Student</th>}<th>Quiz</th><th>Course</th><th>Score</th><th>Correct</th><th>Result</th><th>Date</th></tr></thead><tbody>{visibleQuizAttempts.map(a=>{const q=quizMap.get(a.quiz_id)!;const m=moduleMap.get(q.module_id);return <tr key={a.id}>{canReviewLearners&&<td>{studentName(a.student_id)}</td>}<td>{q.title}</td><td>{courses.find(c=>c.id===m?.course_id)?.title||'—'}</td><td><b>{a.score}%</b></td><td>{a.correct_count}/{a.total_questions}</td><td><span className={a.passed?'lms-grade-pass':'lms-grade-fail'}>{a.passed?'Passed':'Not passed'}</span></td><td>{new Date(a.submitted_at).toLocaleDateString()}</td></tr>})}</tbody></table></div>}
  </div>
  <div className="lms-gradebook-group"><h4>Assignment results <span>{visibleSubmissions.length}</span></h4>
   {!visibleSubmissions.length?<p className="lms-muted">No assignment submissions found for this selection.</p>:<div className="lms-gradebook-table-wrap"><table className="lms-gradebook-table"><thead><tr>{canReviewLearners&&<th>Student</th>}<th>Assignment</th><th>Course</th><th>Grade</th><th>Feedback</th><th>Submitted</th><th>Status</th></tr></thead><tbody>{visibleSubmissions.map(s=>{const a=assignmentMap.get(s.assignment_id)!;const m=moduleMap.get(a.module_id);return <tr key={s.id}>{canReviewLearners&&<td>{studentName(s.student_id)}</td>}<td>{a.title}</td><td>{courses.find(c=>c.id===m?.course_id)?.title||'—'}</td><td>{s.score===null?'—':<b>{s.score}/{a.max_score} ({Math.round(Number(s.score)/a.max_score*100)}%)</b>}</td><td className="lms-grade-feedback">{s.feedback||'—'}</td><td>{new Date(s.submitted_at).toLocaleDateString()}</td><td><span className={s.score===null?'lms-grade-pending':'lms-grade-pass'}>{s.score===null?'Awaiting grade':'Graded'}</span></td></tr>})}</tbody></table></div>}
  </div>
 </section>
}
