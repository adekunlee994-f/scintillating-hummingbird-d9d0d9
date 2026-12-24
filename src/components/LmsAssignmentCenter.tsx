import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ClipboardCheck, FileText, Send, Upload } from 'lucide-react'
import { insertRow, queryTable, signedLmsFileUrl, updateRow, uploadLmsFile } from '@/lib/lms'

type Session={access_token:string;user:{id:string}}
type Module={id:string;course_id:string;title:string}
type Assignment={id:string;module_id:string;title:string;instructions:string;attachment_path:string|null;due_at:string|null;max_score:number;is_published:boolean}
type Submission={id:string;assignment_id:string;student_id:string;text_response:string;file_path:string|null;submitted_at:string;score:number|null;feedback:string;graded_at:string|null}

export function LmsAssignmentCenter({session,isAdmin,isTutor=false,modules,selectedCourse}:{session:Session;isAdmin:boolean;isTutor?:boolean;modules:Module[];selectedCourse:string}) {
 const canReviewLearners=isAdmin||isTutor
 const [assignments,setAssignments]=useState<Assignment[]>([]),[submissions,setSubmissions]=useState<Submission[]>([])
 const [selected,setSelected]=useState(''),[moduleId,setModuleId]=useState(''),[title,setTitle]=useState(''),[instructions,setInstructions]=useState(''),[dueAt,setDueAt]=useState(''),[maxScore,setMaxScore]=useState('100'),[attachment,setAttachment]=useState<File|null>(null)
 const [responseText,setResponseText]=useState(''),[submissionFile,setSubmissionFile]=useState<File|null>(null),[grade,setGrade]=useState(''),[feedback,setFeedback]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [fileUrls,setFileUrls]=useState<Record<string,string>>({})
 const courseModules=useMemo(()=>modules.filter(m=>m.course_id===selectedCourse),[modules,selectedCourse])
 const courseAssignments=useMemo(()=>assignments.filter(a=>courseModules.some(m=>m.id===a.module_id)),[assignments,courseModules])
 const canManageAssignments=isAdmin||isTutor
 const visible=useMemo(()=>canManageAssignments?courseAssignments:courseAssignments.filter(a=>a.is_published),[canManageAssignments,courseAssignments])
 const active=visible.find(a=>a.id===selected)||null
 const mine=submissions.find(s=>s.assignment_id===selected&&s.student_id===session.user.id)||null
 const due=Boolean(active?.due_at&&new Date(active.due_at).getTime()<Date.now())
 const module=courseModules.find(m=>m.id===active?.module_id)
 const selectedSubs=submissions.filter(s=>s.assignment_id===selected)
 useEffect(()=>{setResponseText(mine?.text_response||'')},[selected,mine?.id,mine?.text_response])
 async function load(){
  const [a,s]=await Promise.all([
   queryTable<Assignment[]>('lms_assignments',session,'select=id,module_id,title,instructions,attachment_path,due_at,max_score,is_published&order=created_at.desc'),
   queryTable<Submission[]>('lms_assignment_submissions',session,'select=id,assignment_id,student_id,text_response,file_path,submitted_at,score,feedback,graded_at&order=submitted_at.desc')
  ]);setAssignments(a);setSubmissions(s)
 }
 useEffect(()=>{let live=true;Promise.all([
  queryTable<Assignment[]>('lms_assignments',session,'select=id,module_id,title,instructions,attachment_path,due_at,max_score,is_published&order=created_at.desc'),
  queryTable<Submission[]>('lms_assignment_submissions',session,'select=id,assignment_id,student_id,text_response,file_path,submitted_at,score,feedback,graded_at&order=submitted_at.desc')
 ]).then(([a,s])=>{if(live){setAssignments(a);setSubmissions(s);if(!selected&&a.length)setSelected(a[0].id)}}).catch(e=>{if(live)setError(e.message||'Could not load assignments.')});return()=>{live=false}},[session.user.id,canManageAssignments,selectedCourse])
 useEffect(()=>{if(!courseModules.length){setModuleId('');return}if(!courseModules.some(m=>m.id===moduleId))setModuleId(courseModules[0].id)},[courseModules,moduleId])
 useEffect(()=>{let live=true;const files=[...visible.filter(a=>a.attachment_path).map(a=>[a.id,a.attachment_path!]),...submissions.filter(s=>s.file_path&&(canReviewLearners||s.student_id===session.user.id)).map(s=>[s.id,s.file_path!])];Promise.all(files.map(async([id,path])=>{try{return [id,await signedLmsFileUrl(session,path)] as const}catch{return [id,''] as const}})).then(rows=>{if(live)setFileUrls(Object.fromEntries(rows.filter(x=>x[1])))});return()=>{live=false}},[visible,submissions,session.access_token,isAdmin,session.user.id])
 async function create(e:FormEvent){e.preventDefault();if(!moduleId||!title.trim())return;setBusy(true);setError('');setNotice('');try{const path=attachment?await uploadLmsFile(session,attachment,selectedCourse,moduleId):null;await insertRow('lms_assignments',session,{module_id:moduleId,title:title.trim(),instructions:instructions.trim(),attachment_path:path,due_at:dueAt?new Date(dueAt).toISOString():null,max_score:Number(maxScore),is_published:false});setTitle('');setInstructions('');setDueAt('');setMaxScore('100');setAttachment(null);await load();setNotice('Assignment created as a draft.')}catch(e){setError(e instanceof Error?e.message:'Could not create assignment.')}finally{setBusy(false)}}
 async function publish(a:Assignment){setBusy(true);setError('');try{await updateRow('lms_assignments',session,a.id,{is_published:!a.is_published});await load();setNotice(a.is_published?'Assignment unpublished.':'Assignment published.')}catch(e){setError(e instanceof Error?e.message:'Could not update assignment.')}finally{setBusy(false)}}
 async function submit(e:FormEvent){e.preventDefault();if(!active||(!responseText.trim()&&!submissionFile)){setError('Write a response or attach a file.');return}if(due&&!mine){setError('The deadline has passed.');return}setBusy(true);setError('');try{const path=submissionFile?await uploadLmsFile(session,submissionFile,selectedCourse,active.module_id):mine?.file_path||null;const values={text_response:responseText.trim(),file_path:path,submitted_at:new Date().toISOString()};if(mine)await updateRow('lms_assignment_submissions',session,mine.id,values);else await insertRow('lms_assignment_submissions',session,{assignment_id:active.id,student_id:session.user.id,...values});setSubmissionFile(null);await load();setNotice('Assignment submitted successfully.')}catch(e){setError(e instanceof Error?e.message:'Could not submit assignment.')}finally{setBusy(false)}}
 async function saveGrade(s:Submission){const score=Number(grade);if(grade.trim()===''||!Number.isFinite(score)||score<0||score>(active?.max_score||0)){setError('Enter a valid score within the maximum marks.');return}setBusy(true);setError('');try{await updateRow('lms_assignment_submissions',session,s.id,{score,feedback:feedback.trim(),graded_at:new Date().toISOString()});setGrade('');setFeedback('');await load();setNotice('Grade and feedback saved.')}catch(e){setError(e instanceof Error?e.message:'Could not save grade.')}finally{setBusy(false)}}
 return <section className="lms-panel lms-assignment-center">
  <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin?'Coursework management':isTutor?'Create and manage course assignments':'Your coursework'}</span><h3>Assignments</h3></div><ClipboardCheck className="lms-learning-heading-icon"/></div>
  {error&&<div className="lms-alert lms-alert-error" role="alert">{error}</div>}{notice&&<div className="lms-alert lms-alert-success" role="status">{notice}</div>}
  {!courseModules.length?<div className="lms-empty-state"><ClipboardCheck size={24}/><strong>{canManageAssignments?'No course modules yet':'Your assignments are being prepared'}</strong><p className="lms-muted">{canManageAssignments?'Add a module to this course before creating assignments.':'Your tutor will publish course modules and assignments here. Please check back soon.'}</p></div>:<>
   {canManageAssignments&&<form className="lms-content-form" onSubmit={create}><h4><Upload size={16}/> Create assignment</h4>
    <label>Module<select value={moduleId} onChange={e=>setModuleId(e.target.value)}>{courseModules.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
    <label>Assignment title<input required value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Instructions<textarea required rows={4} value={instructions} onChange={e=>setInstructions(e.target.value)}/></label>
    <label>Reference file (optional)<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg" onChange={e=>setAttachment(e.target.files?.[0]||null)}/></label>
    <label>Deadline (optional)<input type="datetime-local" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label>
    <label>Maximum marks<input type="number" min="1" max="10000" value={maxScore} onChange={e=>setMaxScore(e.target.value)}/></label>
    <button className="lms-primary-button" disabled={busy}>{busy?'Saving…':'Create assignment draft'}</button>
   </form>}
   <div className="lms-assignment-layout"><div className="lms-module-list"><div className="lms-learning-list-heading"><strong>Assignments</strong><span>{visible.length} available</span></div>
    {!visible.length?<p className="lms-muted">No {canManageAssignments?'assignments created':'published assignments'} for this course yet.</p>:visible.map(a=>{const mineRow=submissions.find(s=>s.assignment_id===a.id&&s.student_id===session.user.id);return <div className="lms-assignment-list-item" key={a.id}><button className={'lms-quiz-select '+(selected===a.id?'selected':'')} onClick={()=>{setSelected(a.id);setResponseText('');setSubmissionFile(null)}}><ClipboardCheck size={16}/><span><strong>{a.title}</strong><small>{courseModules.find(m=>m.id===a.module_id)?.title} · {a.max_score} marks{a.due_at?' · Due '+new Date(a.due_at).toLocaleString():''}</small></span></button>{canManageAssignments?<button className="lms-publish-button" disabled={busy} onClick={()=>publish(a)}>{a.is_published?'Unpublish':'Publish'}</button>:<small className="lms-quiz-last-score">{mineRow?(mineRow.score===null?'Submitted · Awaiting grade':'Graded · '+mineRow.score+'/'+a.max_score):'Not submitted'}</small>}</div>})}
   </div><div className="lms-lesson-viewer">{!active?<div className="lms-lesson-placeholder"><ClipboardCheck size={28}/><strong>Select an assignment</strong></div>:<>
    <span className="lms-eyebrow">{module?.title||'Course assignment'}</span><h4 className="lms-quiz-heading">{active.title}</h4><p className="lms-quiz-meta">{active.max_score} marks · {active.due_at?'Deadline: '+new Date(active.due_at).toLocaleString():'No deadline'} · {due?'Deadline passed':'Open for submissions'}</p>
    <div className="lms-assignment-instructions">{active.instructions}</div>{active.attachment_path&&fileUrls[active.id]&&<a className="lms-resource-link" href={fileUrls[active.id]} target="_blank" rel="noreferrer"><FileText size={16}/> Download assignment resource</a>}
    {canReviewLearners?<div className="lms-assignment-submissions"><strong>Student submissions ({selectedSubs.length})</strong>{!selectedSubs.length?<p className="lms-muted">No submissions yet.</p>:selectedSubs.map(s=><article key={s.id}><b>Student {s.student_id.slice(0,8)}…</b><small>{new Date(s.submitted_at).toLocaleString()}</small>{s.text_response&&<p>{s.text_response}</p>}{s.file_path&&fileUrls[s.id]&&<a className="lms-resource-link" href={fileUrls[s.id]} target="_blank" rel="noreferrer"><FileText size={15}/> Open submitted work</a>}<label>Score / {active.max_score}<input type="number" min="0" max={active.max_score} value={grade} onChange={e=>setGrade(e.target.value)}/></label><label>Feedback<textarea rows={2} value={feedback} onChange={e=>setFeedback(e.target.value)}/></label><button className="lms-primary-button" disabled={busy} onClick={()=>saveGrade(s)}>Save grade</button>{s.score!==null&&<p>Current grade: {s.score} · {s.feedback}</p>}</article>)}</div>:<><div className="lms-assignment-grade">{mine&&<><strong>{mine.score===null?'Submission received · Awaiting grading':'Your grade: '+mine.score+' / '+active.max_score}</strong>{mine.feedback&&<p>{mine.feedback}</p>}</>}{mine?.file_path&&fileUrls[mine.id]&&<a className="lms-resource-link" href={fileUrls[mine.id]} target="_blank" rel="noreferrer"><FileText size={15}/> View your submitted file</a>}</div><form className="lms-content-form" onSubmit={submit}><h4><Send size={16}/>{mine?'Update submission':'Submit your work'}</h4><label>Written response<textarea rows={5} value={responseText} onChange={e=>setResponseText(e.target.value)} placeholder="Write your answer or explain your work."/></label><label>Upload your work<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.zip,.txt" onChange={e=>setSubmissionFile(e.target.files?.[0]||null)}/></label><small>You can update your submission until it is graded or the deadline passes.</small><button className="lms-primary-button" disabled={busy||due&&!mine||Boolean(mine&&mine.score!==null)}>{busy?'Submitting…':mine?'Update submission':'Submit assignment'}</button></form></>}
   </>}</div></div>
  </>}
 </section>
}
