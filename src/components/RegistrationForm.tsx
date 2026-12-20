import { useState, type FormEvent } from 'react'
import { courses, academy } from '@/data/academy'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export function RegistrationForm() {
  const [state, setState] = useState<'idle'|'sending'|'success'|'error'>('idle')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setState('sending')
    const form = event.currentTarget
    const data = new FormData(form)

    // Keep the existing honeypot field to deter basic automated submissions.
    if (String(data.get('bot-field') || '').trim()) {
      setState('success')
      return
    }

    if (!supabaseUrl || !supabaseKey) {
      setState('error')
      return
    }

    const enquiry = {
      full_name: String(data.get('fullName') || '').trim(),
      phone: String(data.get('phone') || '').trim(),
      email: String(data.get('email') || '').trim(),
      course: String(data.get('course') || ''),
      learning_path: String(data.get('learningPath') || 'standard'),
      learning_format: String(data.get('format') || ''),
      experience_level: String(data.get('experience') || ''),
      goals: String(data.get('goals') || '').trim() || null,
      privacy_consent: data.get('privacyConsent') === 'yes',
      source_page: typeof window !== 'undefined' ? window.location.href : null,
    }

    const message = [
      'Hello ADEK Studio Academy, I would like to make a course registration enquiry.',
      '',
      `Full name: ${enquiry.full_name}`,
      `Phone / WhatsApp: ${enquiry.phone}`,
      `Email: ${enquiry.email}`,
      `Course of interest: ${enquiry.course}`,
      `Learning path: ${enquiry.learning_path === 'premium_one_on_one' ? 'Premium One-on-One (₦165,000)' : 'Standard training'}`,
      `Preferred learning format: ${enquiry.learning_format}`,
      `Experience level: ${enquiry.experience_level}`,
      `What I would like to achieve: ${enquiry.goals || 'Not specified'}`,
    ].join('\n')

    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/academy_registration_enquiries`, {
        method: 'POST',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(enquiry),
      })
      if (!response.ok) {
        const details = await response.json().catch(() => ({}))
        throw new Error(details.message || 'Submission failed')
      }

      setState('success')
      const continueToWhatsApp = () => {
        window.location.href = `${academy.whatsapp}?text=${encodeURIComponent(message)}`
      }
      const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
      fbq?.('track', 'Lead', {
        content_name: 'Academy registration enquiry',
        content_category: 'Registration',
        course: enquiry.course,
        learning_path: enquiry.learning_path,
        learning_format: enquiry.learning_format,
      })
      const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
      if (gtag) {
        gtag('event', 'generate_lead', {
          event_category: 'conversion',
          event_label: 'Academy registration form',
          course: enquiry.course,
          learning_format: enquiry.learning_format,
          event_callback: continueToWhatsApp,
          event_timeout: 1500,
        })
      } else continueToWhatsApp()
    } catch {
      setState('error')
    }
  }

  if (state === 'success') return <div className="form-feedback success" role="status"><span className="eyebrow">Enquiry received</span><h2>Thank you.</h2><p>Your details have been submitted. Continue on WhatsApp to send your enquiry to the academy.</p><a className="button button-dark" href={academy.whatsapp} target="_blank" rel="noreferrer">Continue on WhatsApp ↗</a></div>

  return <form name="academy-registration" method="POST" onSubmit={submit} className="admissions-form">
    <p hidden><label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off"/></label></p>
    <div className="form-heading"><span className="eyebrow">Start here</span><h2>Tell us what you want to learn.</h2><p>Share a few details and we’ll help you with the current course guide and schedule.</p></div>
    <div className="form-grid">
      <label>Full name<input name="fullName" autoComplete="name" placeholder="Your full name" required/></label>
      <label>Phone / WhatsApp<input name="phone" type="tel" autoComplete="tel" placeholder="+234..." required/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></label>
      <label>Course of interest<select name="course" required defaultValue=""><option value="" disabled>Select a course</option>{courses.map(course=><option key={course.slug} value={course.title}>{course.title}</option>)}</select></label>
      <label>Learning path<select name="learningPath" required defaultValue="standard"><option value="standard">Standard training</option><option value="premium_one_on_one">Premium One-on-One — ₦165,000 (private online training)</option></select></label>
      <label>Preferred learning format<select name="format" required defaultValue=""><option value="" disabled>Choose one</option><option>Onsite</option><option>Online</option><option>Need guidance</option></select></label>
      <label>Experience level<select name="experience" required defaultValue=""><option value="" disabled>Choose one</option><option>Beginner</option><option>Some experience</option><option>Experienced</option></select></label>
      <label className="form-wide">What would you like to achieve?<textarea name="goals" rows={4} placeholder="Tell us briefly about your goals (optional)"/></label>
      <label className="consent form-wide"><input type="checkbox" name="privacyConsent" value="yes" required/><span>I agree that ADEK Studio Academy may use these details to respond to my enquiry and provide information about the course I selected. See the <a href="/privacy">privacy notice</a>.</span></label>
      {state==='error'&&<p className="form-error form-wide" role="alert">We couldn’t submit the form. Please try again or contact us on WhatsApp.</p>}
      <button className="button button-dark form-wide" type="submit" disabled={state==='sending'}>{state==='sending'?'Sending…':'Submit enquiry →'}</button>
    </div>
  </form>
}
