import { useEffect, useState } from 'react'
import { callLmsRpc, queryTable, sendTutorApprovalEmail } from '@/lib/lms'

type AdminSession = { access_token:string; refresh_token:string; expires_at?:number; user:{id:string;email?:string;user_metadata?:{full_name?:string}} }
type Application = { id:string; user_id:string; full_name:string; email:string; phone:string; whatsapp:string|null; location:string; professional_title:string; specialisation:string; years_experience:string; current_employment:string|null; linkedin_url:string|null; portfolio_url:string|null; social_links:string|null; courses:string[]; has_taught_before:boolean; teaching_experience:string|null; teaching_formats:string[]; tools_and_software:string; projects_and_expertise:string; qualifications:string|null; availability_days:string[]; availability_hours:string|null; status:string; admin_notes:string|null; created_at:string }

export function TutorApplicationsAdmin({session}:{session:AdminSession}) {
 const [rows,setRows]=useState<Application[]>([]),[notes,setNotes]=useState<Record<string,string>>({}),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){try{setRows(await queryTable<Application[]>('tutor_applications',session,'select=*&order=created_at.desc'))}catch(e){setError(e instanceof Error?e.message:'Could not load tutor applications.')}}
 useEffect(()=>{void load()},[session.access_token])
 async function sendApprovalEmail(id:string){
  setBusy(id+'email');setError('');setNotice('')
  try{await sendTutorApprovalEmail(session,id);setNotice('Tutor approval saved and congratulations email sent successfully.')}
  catch(e){setError('Tutor approval is saved, but the congratulations email could not be sent: '+(e instanceof Error?e.message:'Unknown email error')+'. You can retry using the email button.')}
  finally{setBusy('')}
 }
 async function decide(id:string,decision:'approved'|'rejected'|'more_information'|'suspended'){
  setBusy(id+decision);setError('');setNotice('')
  try{await callLmsRpc('review_tutor_application',session,{p_application_id:id,p_decision:decision,p_admin_notes:notes[id]||null});await load();if(decision==='approved'){await sendApprovalEmail(id)}else{setNotice(decision==='rejected'?'Application rejected.':'Application status updated.')}}
  catch(e){setError(e instanceof Error?e.message:'Could not update this application.')}
  finally{setBusy('')}
 }
 const pending=rows.filter(x=>x.status==='pending')
 return <section className="lms-panel">
  <div className="lms-section-heading"><div><span className="lms-eyebrow">Tutor recruitment</span><h3>Tutor applications</h3></div><span className="lms-status status-pending">{pending.length} pending</span></div>
  {error&&<div className="lms-alert lms-alert-error">{error}</div>}{notice&&<div className="lms-alert lms-alert-success">{notice}</div>}
  {!rows.length?<p className="lms-muted">No tutor applications have been submitted yet.</p>:<div className="lms-tutor-app-list">{rows.map(a=><article className="lms-tutor-app" key={a.id}>
   <div className="lms-section-heading"><div><h4>{a.full_name}</h4><p className="lms-muted">{a.email} · {a.phone} · {a.location}</p></div><span className={'lms-status status-'+a.status}>{a.status.replace('_',' ')}</span></div>
   <div className="lms-tutor-app-grid"><p><strong>Professional title</strong>{a.professional_title}</p><p><strong>Specialisation</strong>{a.specialisation}</p><p><strong>Experience</strong>{a.years_experience}</p><p><strong>Current employment</strong>{a.current_employment||'Not provided'}</p><p><strong>Courses requested</strong>{a.courses.join(', ')||'None selected'}</p><p><strong>Teaching formats</strong>{a.teaching_formats.join(', ')||'Not specified'}</p><p><strong>Availability</strong>{[...(a.availability_days||[]),a.availability_hours].filter(Boolean).join(' · ')||'Not specified'}</p><p><strong>Previously taught</strong>{a.has_taught_before?'Yes':'No'}</p></div>
   <details><summary>Review full application</summary><p><strong>Teaching experience</strong><br/>{a.teaching_experience||'Not provided'}</p><p><strong>Tools and software</strong><br/>{a.tools_and_software}</p><p><strong>Projects and expertise</strong><br/>{a.projects_and_expertise}</p><p><strong>Qualifications</strong><br/>{a.qualifications||'Not provided'}</p><p><strong>Portfolio</strong><br/>{a.portfolio_url?<a href={a.portfolio_url} target="_blank" rel="noreferrer">{a.portfolio_url}</a>:'Not provided'}</p><p><strong>LinkedIn</strong><br/>{a.linkedin_url?<a href={a.linkedin_url} target="_blank" rel="noreferrer">{a.linkedin_url}</a>:'Not provided'}</p><p><strong>Other links</strong><br/>{a.social_links||'Not provided'}</p></details>
   <label className="lms-tutor-admin-note">Administrator notes<textarea value={notes[a.id]??a.admin_notes??''} onChange={e=>setNotes(v=>({...v,[a.id]:e.target.value}))} placeholder="Assessment notes or feedback"/></label>
   <div className="lms-admin-actions"><button disabled={!!busy||a.status==='approved'} onClick={()=>decide(a.id,'approved')}>{busy===a.id+'approved'?'Approving…':'Approve tutor'}</button><button disabled={!!busy||a.status==='rejected'} onClick={()=>decide(a.id,'rejected')}>Reject</button><button disabled={!!busy} onClick={()=>decide(a.id,'more_information')}>Request information</button>{a.status==='approved'&&<><button disabled={!!busy} onClick={()=>sendApprovalEmail(a.id)}>{busy===a.id+'email'?'Sending…':'Resend congratulations email'}</button><button disabled={!!busy} onClick={()=>decide(a.id,'suspended')}>Suspend tutor</button></>}</div>
  </article>)}</div>}
 </section>
}
