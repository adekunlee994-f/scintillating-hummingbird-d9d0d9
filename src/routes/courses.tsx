import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, Clock3 } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'
import { courses } from '@/data/academy'

export const Route = createFileRoute('/courses')({
  head: () => ({ meta: [
    { title: "Digital Skills & Technology Courses | ADEK Studio Academy" },
    { name: 'description', content: "Explore practical courses in web development, cybersecurity, digital marketing, AI, video editing, data analysis and more at ADEK Studio Academy." }
  ] }),
  component: CoursesPage
})

const courseVisuals: Record<string, { image: string; alt: string; focus?: string }> = {
  'web-development': { image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1100&q=85', alt: 'Developer working on code across computer screens' },
  '3d-animation': { image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1100&q=85', alt: 'Abstract three-dimensional digital artwork' },
  'digital-marketing': { image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1100&q=85', alt: 'Marketing analytics dashboard on a laptop' },
  'cybersecurity': { image: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1100&q=85', alt: 'Cybersecurity technology and digital network visualisation' },
  'video-editing': { image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1100&q=85', alt: 'Professional video production and editing workstation' },
  'ai-automation-content-creation': { image: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1100&q=85', alt: 'Artificial intelligence concept visualisation' },
  'artificial-intelligence-machine-learning': { image: 'https://images.unsplash.com/photo-1676299081847-824916de030a?auto=format&fit=crop&w=1100&q=85', alt: 'Machine learning and artificial intelligence visualisation' },
  'generative-ai': { image: 'https://images.unsplash.com/photo-1686191128892-3b3e3c1f1c20?auto=format&fit=crop&w=1100&q=85', alt: 'Creative generative digital artwork' },
  'graphic-design': { image: 'https://images.unsplash.com/photo-1545235617-9465d2a55698?auto=format&fit=crop&w=1100&q=85', alt: 'Graphic design workspace with creative tools' },
  'frontend-engineering': { image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=85', alt: 'Frontend developer writing software code' },
  'data-analysis': { image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1100&q=85', alt: 'Data analytics charts and business dashboard' },
  'virtual-assistant': { image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1100&q=85', alt: 'Organised modern professional workspace' },
  'branding': { image: 'https://images.unsplash.com/photo-1634942536790-253f6f4b2b5b?auto=format&fit=crop&w=1100&q=85', alt: 'Brand identity and visual design presentation' },
  'project-management': { image: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1100&q=85', alt: 'Team collaborating on a project plan' }
}

function CoursesPage() {
  return <SiteShell><main id="top" className="courses-page">
    <section className="page-hero courses-hero">
      <div className="breadcrumbs"><Link to="/">Home</Link> / Courses</div>
      <span className="eyebrow" style={{color:'#A9CBFF'}}>Explore your options</span>
      <h1>Find a skill path that <span className="serif">fits your goals.</span></h1>
      <p>Explore practical learning paths across technology, creative production, business growth and emerging AI skills. Ask us about course fit, prerequisites and current cohort dates.</p>
      <div className="courses-hero-meta"><span>14 learning paths</span><i/> <span>Practical, guided training</span><i/> <span>Onsite and online options</span></div>
    </section>
    <section className="section courses-catalogue">
      <div className="section-intro"><div><span className="eyebrow">Our learning paths</span><h2>Choose what you want to <span className="serif">build.</span></h2></div><p>Explore a course, see what you will learn and find the training format that works for you.</p></div>
      <div className="course-grid courses-image-grid">
        {courses.map((course,i) => {
          const visual = courseVisuals[course.slug]
          return <article className="course-card course-image-card" key={course.slug}>
            <Link className="course-image-link" to="/course/$courseId" params={{courseId:course.slug}} search={{format:"Onsite"}} aria-label={`View ${course.title} course details`}>
              <div className="course-image-wrap">
                {visual && <img src={visual.image} alt={visual.alt} loading="lazy" decoding="async" />}
                <span className="course-image-number">{String(i+1).padStart(2,'0')}</span>
                <span className="course-image-arrow"><ArrowUpRight size={19}/></span>
              </div>
            </Link>
            <div className="course-image-content">
              <span className="course-tag">{course.category}</span>
              <h3>{course.title}</h3>
              <p>{course.summary}</p>
              <div className="course-image-meta"><span><Clock3 size={14}/>{course.duration.split('·')[0].trim()}</span><span>Onsite & online</span></div>
              <div className="course-card-bottom"><span className="course-image-note">Explore this learning path</span><Link className="arrow-link" to="/course/$courseId" params={{courseId:course.slug}} search={{format:"Onsite"}}>View course <ArrowRight size={15}/></Link></div>
            </div>
          </article>
        })}
      </div>
    </section>
    <section className="cta-panel"><div><span className="eyebrow">Need help choosing?</span><h2>Let’s find the right starting point for you.</h2></div><Link className="button button-dark" to="/contact">Speak with us <ArrowRight size={16}/></Link></section>
  </main></SiteShell>
}
