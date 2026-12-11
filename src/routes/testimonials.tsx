import { createFileRoute, Link } from '@tanstack/react-router'
import { SiteShell } from '@/components/SiteShell'

export const Route = createFileRoute('/testimonials')({
  head: () => ({
    meta: [
      { title: 'Student Testimonials | ADEK Studio Academy' },
      { name: 'description', content: 'Watch learners share their experiences of practical training at ADEK Studio Academy.' },
    ],
  }),
  component: TestimonialsPage,
})

function TestimonialsPage() {
  return (
    <SiteShell>
      <main id="top">
        <section className="page-hero">
          <div className="breadcrumbs"><Link to="/">Home</Link> / Testimonials</div>
          <span className="eyebrow" style={{ color: '#A9CBFF' }}>Learner experiences</span>
          <h1>Real learners. <span className="serif">Real experiences.</span></h1>
          <p>Hear directly from students about their learning experiences at ADEK Studio Academy.</p>
        </section>
        <section className="section testimonials-section" aria-labelledby="testimonials-heading">
          <div className="section-intro">
            <div><span className="eyebrow">Student stories</span><h2 id="testimonials-heading">What our students are <span className="serif">saying.</span></h2></div>
          </div>
          <div className="testimonial-grid">
            <figure className="testimonial-card testimonial-video-card">
              <div className="testimonial-video-frame"><iframe src="https://www.youtube.com/embed/ucRWKYglzLo" title="Video testimonial from Elizabeth Fetuga" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
              <figcaption><strong>Elizabeth Fetuga</strong><span>AI Automation · Online</span></figcaption>
            </figure>
            <figure className="testimonial-card testimonial-video-card">
              <div className="testimonial-video-frame"><iframe src="https://www.youtube.com/embed/HuXp5DzGjEU" title="Video testimonial from Fetuga Opeyemi" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
              <figcaption><strong>Fetuga Opeyemi</strong><span>Content Creation · Online</span></figcaption>
            </figure>
            <figure className="testimonial-card testimonial-video-card">
              <div className="testimonial-video-frame"><iframe src="https://www.youtube.com/embed/s0TNYDRjKFE" title="Video testimonial from Idowu Timileyin" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
              <figcaption><strong>Idowu Timileyin</strong><span>Digital Marketing · Online</span></figcaption>
            </figure>
          </div>
          <div className="cta-panel"><div><span className="eyebrow">Your learning journey</span><h2>Ready to build practical skills?</h2></div><Link className="button button-dark" to="/courses">Explore courses</Link></div>
        </section>
      </main>
    </SiteShell>
  )
}
