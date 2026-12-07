import { useState, type FormEvent } from 'react'
import { courses, academy } from '@/data/academy'

export function RegistrationForm() {
  const [state, setState] = useState<'idle'|'sending'|'success'|'error'>('idle')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setState('sending')
    const form = event.currentTarget
    const data = new FormData(form)
    const body = new URLSearchParams(data as any).toString()
    const message = [
      'Hello ADEK Studio Academy, I would like to make a course registration enquiry.',
      '',
      `Full name: ${data.get('fullName') || ''}`,
      `Phone / WhatsApp: ${data.get('phone') || ''}`,
      `Email: ${data.get('email') || ''}`,
      `Course of interest: ${data.get('course') || ''}`,
      `Preferred learning format: ${data.get('format') || ''}`,
      `Experience level: ${data.get('experience') || ''}`,
      `What I would like to achieve: ${data.get('goals') || 'Not specified'}`,
    ].join('\n')
    try {
      const response = await fetch('/__forms.html', { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body })
      if (!response.ok) throw new Error('Submission failed')
      const continueToWhatsApp = () => { window.location.href = `${academy.whatsapp}?text=${encodeURIComponent(message)}` }
      const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
      fbq?.('track', 'Lead', { content_name: 'Academy registration enquiry', content_category: 'Registration', course: String(data.get('course') || ''), learning_format: String(data.get('format') || '') })
      const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
      if (gtag) {
        gtag('event', 'generate_lead', {
          event_category: 'conversion',
          event_label: 'Academy registration form',
          course: String(data.get('course') || ''),
          learning_format: String(data.get('format') || ''),
          event_callback: continueToWhatsApp,
          event_timeout: 1500,
        })
      } else continueToWhatsApp()
    } catch {
      setState('error')
    }
  }
  if (state === 'success') return <div className="form-feedback success" role="status"><span className="eyebrow">Enquiry received</span><h2>Thank you.</h2><p>Your details have been submitted. Continue on WhatsApp to send your enquiry to the academy.</p><a className="button button-dark" href={academy.whatsapp} target="_blank" rel="noreferrer">Continue on WhatsApp ↗</a></div>
  return <form name="academy-registration" method="POST" data-netlify="true" netlify-honeypot="bot-field" onSubmit={submit} className="admissions-form">
    <input type="hidden" name="form-name" value="academy-registration"/>
    <p hidden><label>Leave this empty <input name="bot-field"/></label></p>
    <div className="form-heading"><span className="eyebrow">Start here</span><h2>Tell us what you want to learn.</h2><p>Share a few details and we’ll help you with the current course guide and schedule.</p></div>
    <div className="form-grid">
      <label>Full name<input name="fullName" autoComplete="name" placeholder="Your full name" minLength={2} maxLength={100} required/></label>
      <label>Phone / WhatsApp<input name="phone" type="tel" autoComplete="tel" placeholder="+234..." minLength={7} maxLength={30} required/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required/></label>
      <label>Course of interest<select name="course" required defaultValue=""><option value="" disabled>Select a course</option>{courses.map(course=><option key={course.slug} value={course.title}>{course.title}</option>)}</select></label>
      <label>Preferred learning format<select name="format" required defaultValue=""><option value="" disabled>Choose one</option><option>Onsite</option><option>Online</option><option>Need guidance</option></select></label>
      <label>Experience level<select name="experience" required defaultValue=""><option value="" disabled>Choose one</option><option>Beginner</option><option>Some experience</option><option>Experienced</option></select></label>
      <label className="form-wide">What would you like to achieve?<textarea name="goals" rows={4} maxLength={1000} placeholder="Tell us briefly about your goals (optional)"/></label>
      <label className="consent form-wide"><input type="checkbox" name="privacyConsent" value="yes" required/><span>I agree that ADEK Studio Academy may use these details to respond to my enquiry and provide information about the course I selected. See the <a href="/privacy">privacy notice</a>.</span></label>
      {state==='error'&&<p className="form-error form-wide" role="alert">We couldn’t submit the form. Please try again or contact us on WhatsApp.</p>}
      <button className="button button-dark form-wide" type="submit" disabled={state==='sending'}>{state==='sending'?'Sending…':'Submit enquiry →'}</button>
    </div>
  </form>
}
