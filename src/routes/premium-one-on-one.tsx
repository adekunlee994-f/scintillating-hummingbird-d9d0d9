import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CalendarCheck, CheckCircle2, ClipboardList, GraduationCap, MessageCircle, MonitorPlay, ShieldCheck, UserRound, Wallet } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'

export const Route = createFileRoute('/premium-one-on-one')({
  head: () => ({ meta: [
    { title: 'Premium One-on-One Classes | ADEK Studio Academy' },
    { name: 'description', content: 'Learn any ADEK Studio Academy course through dedicated one-on-one online tutoring for ₦165,000.' },
  ] }),
  component: PremiumOneOnOnePage,
})

const steps = [
  { icon: ClipboardList, number: '01', title: 'Choose your course', text: 'Select any course offered by ADEK Studio Academy and tell us what you want to achieve.' },
  { icon: MessageCircle, number: '02', title: 'Tell us your goals', text: 'Share your current experience, preferred learning times and the skills you want to develop.' },
  { icon: CalendarCheck, number: '03', title: 'Get matched and scheduled', text: 'The academy confirms tutor availability and agrees your one-on-one class schedule with you.' },
  { icon: GraduationCap, number: '04', title: 'Learn one-on-one', text: 'Attend private online sessions, practise between classes and receive guidance and feedback from your tutor.' },
]

function PremiumOneOnOnePage() {
  return <SiteShell>
    <main id="top" className="premium-one-page">
      <section className="premium-one-hero">
        <div className="breadcrumbs"><Link to="/">Home</Link> / <Link to="/online-courses">Online Courses</Link> / Premium One-on-One</div>
        <div className="premium-one-hero-grid">
          <div className="premium-one-copy">
            <span className="premium-one-kicker"><span/> PREMIUM PRIVATE TRAINING</span>
            <h1>Your goals.<br/><span>One tutor. One-on-one.</span></h1>
            <p>Get focused, personal online training in the course you choose. Learn directly with a dedicated tutor, ask questions freely and build practical skills with individual guidance.</p>
            <div className="premium-one-actions">
              <Link className="premium-one-cta" to="/register">Enquire and reserve your place <ArrowRight size={18}/></Link>
              <a className="premium-one-secondary" href="https://wa.me/2348105935721?text=Hello%20ADEK%20Studio%20Academy%2C%20I%20am%20interested%20in%20Premium%20One-on-One%20Classes.">Ask us on WhatsApp</a>
            </div>
            <div className="premium-one-trust"><span><ShieldCheck size={16}/> Dedicated tutor</span><span><MonitorPlay size={16}/> Online sessions</span><span><UserRound size={16}/> Individual attention</span></div>
          </div>
          <aside className="premium-one-price-card">
            <span className="premium-one-price-label">ONE PREMIUM FEE</span>
            <div className="premium-one-price">₦165,000</div>
            <p>For any one course of your choice.</p>
            <div className="premium-one-price-rule"/>
            <ul><li><CheckCircle2/> Private one-on-one training</li><li><CheckCircle2/> Tutor guidance and feedback</li><li><CheckCircle2/> Practical course activities</li><li><CheckCircle2/> Agreed online class schedule</li></ul>
            <small>Course selection and tutor availability are confirmed before enrolment.</small>
            <Link to="/register" className="premium-one-price-link">Get started <ArrowRight size={16}/></Link>
          </aside>
        </div>
        <div className="premium-one-orbit premium-one-orbit-a"/><div className="premium-one-orbit premium-one-orbit-b"/>
      </section>

      <section className="section premium-one-how">
        <div className="premium-one-section-head"><span className="eyebrow">A simple, guided process</span><h2>How one-on-one <span className="serif">training works.</span></h2><p>From choosing your course to your first private class, we guide you through each step.</p></div>
        <div className="premium-one-steps">{steps.map((step,i)=>{const Icon=step.icon;return <article className="premium-one-step" key={step.number}><div className="premium-one-step-top"><span className="premium-one-step-icon"><Icon size={23}/></span><span className="premium-one-step-number">{step.number}</span></div><h3>{step.title}</h3><p>{step.text}</p>{i<steps.length-1&&<span className="premium-one-step-connector"/>}</article>})}</div>
      </section>

      <section className="premium-one-value">
        <div className="premium-one-value-inner">
          <div><span className="eyebrow">The one-on-one difference</span><h2>More focus.<br/><span className="serif">More room to grow.</span></h2><p>Private training gives you dedicated tutor attention throughout your learning journey. Lessons can focus on your questions, practice needs and progress.</p></div>
          <div className="premium-one-benefits">
            <article><UserRound/><div><h3>Personal attention</h3><p>Your tutor works directly with you, not a shared group.</p></div></article>
            <article><MessageCircle/><div><h3>Ask as you learn</h3><p>Get explanations, guidance and feedback during your sessions.</p></div></article>
            <article><Wallet/><div><h3>One clear course fee</h3><p>₦165,000 for any one course of your choice.</p></div></article>
          </div>
        </div>
      </section>

      <section className="section premium-one-final">
        <div><span className="eyebrow">Ready to learn privately?</span><h2>Choose the skill. We’ll help plan <span className="serif">your next step.</span></h2><p>Submit an enquiry with your preferred course and availability. Our team will contact you to confirm the tutor and schedule before you proceed.</p></div>
        <div className="premium-one-final-actions"><Link className="premium-one-cta" to="/register">Enquire now · ₦165,000 <ArrowRight size={18}/></Link><Link className="premium-one-secondary dark" to="/courses">Browse all courses</Link></div>
      </section>
    </main>
  </SiteShell>
}
