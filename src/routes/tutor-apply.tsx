import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { SiteShell } from '@/components/SiteShell'
import { getValidSession, insertRow, readSession, currentUser } from '@/lib/lms'
import { courses } from '@/data/academy'

export const Route = createFileRoute('/tutor-apply')({ head: () => ({ meta: [{ title: 'Tutor Application | ADEK Studio Academy' }, { name: 'description', content: 'Apply to teach at ADEK Studio Academy.' }] }), component: TutorApplyPage })

const field = 'tutor-form-field'
function TutorApplyPage() {
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [success,setSuccess]=useState(false)
  const [values,setValues]=useState({full_name:'',email:'',phone:'',whatsapp:'',location:'',professional_title:'',specialisation:'',years_experience:'',current_employment:'',linkedin_url:'',portfolio_url:'',social_links:'',teaching_experience:'',tools_and_software:'',projects_and_expertise:'',qualifications:'',availability_hours:''})
  const [selected,setSelected]=useState<string[]>([]), [formats,setFormats]=useState<string[]>([]), [days,setDays]=useState<string[]>([])
  const [taught,setTaught]=useState('no'), [declaration,setDeclaration]=useState(false)
  const set=(key:string,value:string)=>setValues(v=>({...v,[key]:value}))
  const toggle=(list:string[],value:string,update:(v:string[])=>void)=>update(list.includes(value)?list.filter(x=>x!==value):[...list,value])
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');setSuccess(false)
    try{
      const session=await getValidSession()
      if(!session) throw new Error('Please sign in to your ADEK student account before submitting a tutor application.')
      const user=await currentUser(session)
      const role=await (async()=>{const r=await fetch((import.meta.env.VITE_SUPABASE_URL as string)+'/rest/v1/user_roles?select=role&user_id=eq.'+user.id,{headers:{apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,Authorization:'Bearer '+session.access_token}});if(!r.ok)throw new Error('Could not verify your account role.');return r.json()})()
      if(role[0]?.role==='admin') throw new Error('Administrator accounts do not need a tutor application.')
      if(role[0]?.role==='tutor') throw new Error('Your account is already registered as a tutor.')
      await insertRow('tutor_applications',session,{...values,user_id:user.id,has_taught_before:taught==='yes',courses:selected,teaching_formats:formats,availability_days:days,status:'pending'})
      setSuccess(true)
    }catch(err){setError(err instanceof Error?err.message:'Your application could not be submitted.')}
    finally{setBusy(false)}
  }
  return <SiteShell><main id="top"><section className="page-hero"><div className="breadcrumbs"><Link to="/">Home</Link> / Tutor application</div><span className="eyebrow" style={{color:'#A9CBFF'}}>Teach with ADEK</span><h1>Share your expertise. <span className="serif">Shape future talent.</span></h1><p>Apply to become a tutor at ADEK Studio Academy. Applications are reviewed by our administration team before tutor access is granted.</p></section>
  <section className="section tutor-application-layout"><aside className="tutor-application-aside"><span className="eyebrow">Before you apply</span><h2>Bring your experience into the <span className="serif">classroom.</span></h2><p>Complete the application with accurate details. You may be asked to provide a portfolio, demonstrate your skills or deliver a short teaching assessment.</p><p><strong>Already have an account?</strong><br/>Sign in to the <Link to="/lms">student portal</Link> first, then return here. Your application will be linked to your existing account.</p></aside>
  {success?<div className="form-feedback success"><h2>Application received.</h2><p>Thank you. Your tutor application has been submitted for review. You will retain student access until an administrator approves your application.</p><Link className="button button-dark" to="/lms">Return to student portal</Link></div>:<form className="admissions-form tutor-application-form" onSubmit={submit}>
  <div className="form-heading"><h2>Tutor application</h2><p>All required fields must be completed. You must be signed in with your existing ADEK account.</p></div>
  {error&&<p className="form-error" role="alert">{error}</p>}
  <h3>1. Personal information</h3><div className="form-grid">
  <label>Full legal name<input className={field} required value={values.full_name} onChange={e=>set('full_name',e.target.value)}/></label><label>Email address<input type="email" required value={values.email} onChange={e=>set('email',e.target.value)}/></label><label>Phone number<input required value={values.phone} onChange={e=>set('phone',e.target.value)}/></label><label>WhatsApp number<input value={values.whatsapp} onChange={e=>set('whatsapp',e.target.value)}/></label><label className="form-wide">Residential address / location<input required value={values.location} onChange={e=>set('location',e.target.value)}/></label></div>
  <h3>2. Professional background</h3><div className="form-grid"><label>Professional title<input required value={values.professional_title} onChange={e=>set('professional_title',e.target.value)} placeholder="e.g. Digital Marketing Specialist"/></label><label>Area of specialisation<input required value={values.specialisation} onChange={e=>set('specialisation',e.target.value)}/></label><label>Years of experience<select required value={values.years_experience} onChange={e=>set('years_experience',e.target.value)}><option value="">Select experience</option>{['Less than 1 year','1–2 years','3–5 years','6–10 years','More than 10 years'].map(x=><option key={x}>{x}</option>)}</select></label><label>Current employment<input value={values.current_employment} onChange={e=>set('current_employment',e.target.value)}/></label><label>LinkedIn profile<input type="url" value={values.linkedin_url} onChange={e=>set('linkedin_url',e.target.value)} placeholder="https://"/></label><label>Portfolio / website<input type="url" value={values.portfolio_url} onChange={e=>set('portfolio_url',e.target.value)} placeholder="https://"/></label><label className="form-wide">Other professional or social links<textarea value={values.social_links} onChange={e=>set('social_links',e.target.value)}/></label></div>
  <h3>3. Courses you wish to teach</h3><div className="tutor-choice-grid">{courses.map(c=><label key={c.slug}><input type="checkbox" checked={selected.includes(c.title)} onChange={()=>toggle(selected,c.title,setSelected)}/>{c.title}</label>)}</div>
  <h3>4. Teaching experience</h3><div className="form-grid"><label>Have you taught before?<select value={taught} onChange={e=>setTaught(e.target.value)}><option value="no">No</option><option value="yes">Yes</option></select></label><label>Preferred teaching formats</label><div className="tutor-choice-grid form-wide">{['Online','Onsite','Group classes','Premium one-on-one'].map(x=><label key={x}><input type="checkbox" checked={formats.includes(x)} onChange={()=>toggle(formats,x,setFormats)}/>{x}</label>)}</div><label className="form-wide">Describe your teaching experience<textarea value={values.teaching_experience} onChange={e=>set('teaching_experience',e.target.value)}/></label></div>
  <h3>5. Skills and evidence</h3><div className="form-grid"><label className="form-wide">Tools and software you use<textarea required value={values.tools_and_software} onChange={e=>set('tools_and_software',e.target.value)}/></label><label className="form-wide">Projects and expertise<textarea required value={values.projects_and_expertise} onChange={e=>set('projects_and_expertise',e.target.value)}/></label><label className="form-wide">Qualifications and certificates<textarea value={values.qualifications} onChange={e=>set('qualifications',e.target.value)}/></label></div>
  <h3>6. Availability</h3><div className="tutor-choice-grid">{['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(x=><label key={x}><input type="checkbox" checked={days.includes(x)} onChange={()=>toggle(days,x,setDays)}/>{x}</label>)}</div><label className="tutor-full-field">Preferred working hours<input value={values.availability_hours} onChange={e=>set('availability_hours',e.target.value)} placeholder="e.g. Weekdays, 9am–5pm"/></label>
  <h3>7. Declaration</h3><label className="consent"><input type="checkbox" checked={declaration} onChange={e=>setDeclaration(e.target.checked)} required/>I confirm that the information provided is accurate and agree to ADEK Studio Academy's tutor policies and professional conduct requirements. I understand that applying does not guarantee approval.</label>
  <button className="button button-dark" disabled={busy||selected.length===0||!declaration}>{busy?'Submitting application…':'Submit tutor application'}</button>
  </form>}</section></main></SiteShell>
}
