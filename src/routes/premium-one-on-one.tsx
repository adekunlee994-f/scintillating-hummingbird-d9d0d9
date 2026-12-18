import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, MonitorPlay, UserRound } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'

export const Route = createFileRoute('/premium-one-on-one')({
  head: () => ({
    meta: [
      { title: 'Premium One-on-One Training | ADEK Studio Academy' },
      { name: 'description', content: 'Get dedicated online one-on-one training in your chosen ADEK Studio Academy course, with a learning plan shaped around your goals and pace.' },
    ],
  }),
  component: PremiumOneOnOnePage,
})

function PremiumOneOnOnePage() {
  return (
    <SiteShell>
      <main id="top">
        <section className="page-hero">
          <div className="breadcrumbs"><Link to="/">Home</Link> / Premium One-on-One Training</div>
          <span className="eyebrow" style={{ color: '#A9CBFF' }}>A more personal way to learn</span>
          <h1>Learn with dedicated <span className="serif">one-on-one attention.</span></h1>
          <p>Prefer not to join an onsite class or a regular online group? Choose premium one-on-one online training and learn directly with a tutor, with sessions arranged around your course and learning goals.</p>
          <div className="hero-actions">
            <Link className="button" to="/register">Enquire about one-on-one training <ArrowRight size={17} /></Link>
            <Link className="button-outline" to="/online-courses">Compare online courses</Link>
          </div>
        </section>

        <section className="section">
          <div className="section-intro">
            <div><span className="eyebrow">Choose your learning experience</span><h2>Your course. Your pace. <span className="serif">Your tutor.</span></h2></div>
            <p>Premium one-on-one training is a separate, higher-priced option for learners who want individual instruction rather than a shared group timetable.</p>
          </div>
          <div className="training-options">
            <article className="training-card">
              <UserRound size={34} />
              <span className="eyebrow">Dedicated instruction</span>
              <h2>Focused support, built around you.</h2>
              <p>Work directly with a tutor during private online sessions. The learning plan and session arrangements are discussed with the academy before enrolment.</p>
              <ul>
                <li>Individual tutor attention</li>
                <li>Learning pace aligned with your needs</li>
                <li>Course-specific practical work and feedback</li>
                <li>Private session scheduling</li>
              </ul>
            </article>
            <article className="training-card">
              <MonitorPlay size={34} />
              <span className="eyebrow">Online convenience</span>
              <h2>Learn remotely, without a group class.</h2>
              <p>Take your training online from wherever you are. This option is designed for learners who prefer private instruction over the standard online group format.</p>
              <ul>
                <li>No need to attend the onsite classroom</li>
                <li>No shared group lesson timetable</li>
                <li>Assignments and progress reviewed with your tutor</li>
                <li>Premium fee confirmed before you commit</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="section split-section" style={{ paddingTop: 0 }}>
          <div className="split-copy">
            <span className="eyebrow">Available across our courses</span>
            <h2>Choose the skill you want to <span className="serif">master.</span></h2>
            <p>Premium one-on-one training can be requested for any ADEK Studio Academy training course, subject to tutor availability and confirmation by the academy.</p>
            <ul className="check-list">
              <li><CheckCircle2 size={17} /> Select your preferred course</li>
              <li><CheckCircle2 size={17} /> Tell us your goals and availability</li>
              <li><CheckCircle2 size={17} /> Receive the private-training fee and proposed schedule</li>
              <li><CheckCircle2 size={17} /> Confirm your place after agreeing the details</li>
            </ul>
            <Link className="arrow-link" to="/courses">Browse all courses →</Link>
          </div>
          <aside className="detail-card">
            <span className="eyebrow">Premium training enquiry</span>
            <h2>Let’s plan your learning.</h2>
            <p>One-on-one training is priced separately from group online and onsite programmes. Contact the academy for a course-specific quote, tutor availability and session schedule.</p>
            <Link className="button button-dark" to="/register">Request a one-on-one quote <ArrowRight size={16} /></Link>
          </aside>
        </section>

        <section className="cta-panel">
          <div><span className="eyebrow">Not sure which format suits you?</span><h2>We can help you choose the right way to learn.</h2></div>
          <Link className="button button-dark" to="/contact">Talk to the academy <ArrowRight size={16} /></Link>
        </section>
      </main>
    </SiteShell>
  )
}
