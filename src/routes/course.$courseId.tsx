import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'
import { CurrencyPrice, CurrencyProvider, CurrencySelector } from '@/components/CurrencyPrice'
import { academy, courses } from '@/data/academy'

export const Route = createFileRoute('/course/$courseId')({
  validateSearch: (search: Record<string, unknown>) => ({
    format: search.format === 'Online' ? 'Online' as const : 'Onsite' as const,
  }),
  head: ({ params }) => {
    const course = courses.find((item) => item.slug === params.courseId)
    return {
      meta: [
        { title: course ? `${course.title} Course | ADEK Studio Academy` : 'Course Details | ADEK Studio Academy' },
        { name: 'description', content: course ? course.summary : 'Explore practical digital skills courses at ADEK Studio Academy in Lagos or online.' },
      ],
    }
  },
  component: CoursePage,
  notFoundComponent: () => <SiteShell><main className="section"><h1>Course not found</h1><Link to="/courses">Browse all courses</Link></main></SiteShell>,
})

function CoursePage() {
  const { courseId } = Route.useParams()
  const { format } = Route.useSearch()
  const course = courses.find((item) => item.slug === courseId)

  if (!course) {
    return <SiteShell><main className="section"><h1>Course not found</h1><Link to="/courses">Browse all courses</Link></main></SiteShell>
  }

  const selectedFee = course.price.split(' | ').find((fee) => fee.startsWith(format))
  const feeText = selectedFee?.replace(new RegExp(`^${format}\\s+`), '') || 'Contact the academy for the current fee'

  return (
    <SiteShell>
      <main id="top">
        <section className="page-hero">
          <div className="breadcrumbs"><Link to="/">Home</Link> / <Link to="/courses">Courses</Link> / {course.title}</div>
          <span className="eyebrow" style={{ color: '#A9CBFF' }}>{course.category}</span>
          <h1>{course.title.split(' ').slice(0, 2).join(' ')} <span className="serif">{course.title.split(' ').slice(2).join(' ')}</span></h1>
          <p>{course.summary}</p>
        </section>

        <section className="section course-detail-grid">
          <div>
            <div className="detail-section">
              <span className="eyebrow">What you will gain</span>
              <h2>Skills you can <span className="serif">demonstrate.</span></h2>
              <ul>{course.outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            <div className="detail-section">
              <span className="eyebrow">32-class learning roadmap</span>
              <h2>From beginner to <span className="serif">advanced.</span></h2>
              <p>Four months of structured learning, with two classes each week and eight major topics per month. The outline shows the progression from foundations to applied projects.</p>
              <div className="curriculum-months">
                {Array.from({ length: 4 }, (_, month) => (
                  <section className="curriculum-month" key={month}>
                    <h3>Month {month + 1} · {month === 0 ? 'Beginner foundations' : month === 1 ? 'Core skills' : month === 2 ? 'Intermediate practice' : 'Advanced application'}</h3>
                    <ol start={month * 8 + 1}>{course.modules.slice(month * 8, month * 8 + 8).map((item) => <li key={item}>{item}</li>)}</ol>
                  </section>
                ))}
              </div>
            </div>
            <div className="detail-section"><h2>Who this course is for</h2><p>{course.suitableFor}</p></div>
            <div className="detail-section"><h2>Learning format</h2><p>{format} learning. {course.format}</p></div>
          </div>

          <aside className="detail-card">
            <span className="eyebrow">Course information</span>
            <small>{format} course fee</small>
            <CurrencyProvider>
              <div className="course-currency-detail">
                <span>Display fee in</span>
                <CurrencySelector />
              </div>
              <div className="fee-lines fee-lines-detail">
                <CurrencyPrice feeText={feeText} />
              </div>
            </CurrencyProvider>
            <p>{course.duration}</p>
            <p>Course dates, class arrangements and payment instructions are confirmed by the academy before enrolment.</p>
            <Link className="button button-dark" to="/register">Enquire about this course <ArrowRight size={16} /></Link>
            <a className="arrow-link" href={academy.whatsapp} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: '1rem' }}>Ask a question on WhatsApp ↗</a>
          </aside>
        </section>

        <section className="cta-panel">
          <div><span className="eyebrow">Ready to get started?</span><h2>Ask us about the next {course.title} cohort.</h2></div>
          <Link className="button button-dark" to="/register">Make an enquiry</Link>
        </section>
      </main>
    </SiteShell>
  )
}
