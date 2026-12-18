import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'
import { courses } from '@/data/academy'

export const Route = createFileRoute('/courses')({
  head: () => ({ meta: [
    { title: "Digital Skills & Technology Courses | ADEK Studio Academy" },
    { name: 'description', content: "Explore practical courses in web development, cybersecurity, digital marketing, AI, video editing, data analysis and more at ADEK Studio Academy." }
  ] }),
  component: CoursesPage
})

function CoursesPage() {
  return <SiteShell><main id="top">
    <section className="page-hero">
      <div className="breadcrumbs"><Link to="/">Home</Link> / Courses</div>
      <span className="eyebrow" style={{color:'#A9CBFF'}}>Explore your options</span>
      <h1>Find a skill path that <span className="serif">fits your goals.</span></h1>
      <p>Explore practical learning paths across technology, creative production, business growth and emerging AI skills. Ask us about course fit, prerequisites and current cohort dates.</p>
    </section>
    <section className="section">
      <div className="section-intro"><div><span className="eyebrow">Our learning paths</span><h2>Choose what you want to <span className="serif">build.</span></h2></div><p>Explore a course, see what you will learn and find the training format that works for you.</p></div>
      <div className="course-grid">{courses.map((course,i)=><article className="course-card" key={course.slug}>
        <div className="course-card-top"><span className="course-number">{String(i+1).padStart(2,'0')}</span><span className="course-tag">{course.category}</span></div>
        <h3>{course.title}</h3><p>{course.summary}</p>
        <div className="course-card-bottom"><div><div className="fee-lines"><span>Onsite and online options available</span></div><small style={{display:'block',color:'var(--muted)',fontSize:'.68rem'}}>{course.duration}</small></div><Link className="arrow-link" to="/course/$courseId" params={{courseId:course.slug}} search={{format:"Onsite"}}>Details ↗</Link></div>
      </article>)}</div>
    </section>
    <section className="cta-panel"><div><span className="eyebrow">Prefer private instruction?</span><h2>Explore premium one-on-one classes for ₦165,000.</h2><p>Choose any course and learn online with dedicated tutor attention.</p></div><Link className="button button-dark" to="/premium-one-on-one">See how it works <ArrowRight size={16}/></Link></section>
  </main></SiteShell>
}
