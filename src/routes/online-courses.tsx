import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'
import { courses } from '@/data/academy'

const format = 'Online'
const pageTitle = format === 'Online' ? 'Online Courses' : 'Onsite Courses'
const pageDescription = format === 'Online'
  ? 'Explore ADEK Studio Academy online courses, fees and practical learning options. Learn remotely with guided training and assignments.'
  : 'Explore ADEK Studio Academy onsite courses in Ikeja, Lagos, with practical classroom learning and guided training.'

export const Route = createFileRoute('/online-courses')({
  head: () => ({ meta: [{ title: `${pageTitle} | ADEK Studio Academy` }, { name: 'description', content: pageDescription }] }),
  component: CourseFormatPage,
})

function CourseFormatPage() {
  const availableCourses = courses.filter((course) => course.price.split(' | ').some((fee) => fee.startsWith(format)))
  return <SiteShell><main id="top">
    <section className="page-hero">
      <div className="breadcrumbs"><Link to="/">Home</Link> / {pageTitle}</div>
      <span className="eyebrow" style={{color:'#A9CBFF'}}>{format === 'Online' ? 'Learn from anywhere' : 'Learn in Ikeja, Lagos'}</span>
      <h1>{format === 'Online' ? <>Build skills <span className="serif">from anywhere.</span></> : <>Learn, practise and grow <span className="serif">in person.</span></>}</h1>
      <p>{format === 'Online'
        ? 'Choose a course and learn remotely through guided training and practical assignments. Contact the academy to confirm the next cohort, class schedule and online learning requirements.'
        : 'Join practical, instructor-guided classes at ADEK Studio Academy in Ikeja, Lagos. Choose your course and contact us to confirm the next cohort and class schedule.'}</p>
    </section>
    <section className="section">
      <div className="section-intro"><div><span className="eyebrow">{format} learning paths</span><h2>Choose what you want to <span className="serif">learn.</span></h2></div></div>
      <div className="course-grid">{availableCourses.map((course,i) => {
        const fee = course.price.split(' | ').find((item) => item.startsWith(format))
        return <article className="course-card" key={course.slug}>
          <div className="course-card-top"><span className="course-number">{String(i+1).padStart(2,'0')}</span><span className="course-tag">{course.category}</span></div>
          <h3>{course.title}</h3><p>{course.summary}</p>
          <div className="course-card-bottom"><div><div className="fee-lines"><span>{fee?.replace(format + ' ', '')}</span></div><small style={{display:'block',color:'var(--muted)',fontSize:'.68rem'}}>{course.duration}</small></div>
          <Link className="arrow-link" to="/course/$courseId" params={{courseId:course.slug}}>Details ↗</Link></div>
        </article>
      })}</div>
    </section>
    <section className="cta-panel"><div><span className="eyebrow">Need help choosing?</span><h2>Let’s find the right course for your goals.</h2></div><Link className="button button-dark" to="/contact">Speak with us <ArrowRight size={16}/></Link></section>
  </main></SiteShell>
}
