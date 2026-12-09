import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, GraduationCap, Sparkles, Monitor, MapPin, Megaphone, Target, ChartNoAxesCombined } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'
import { faqs } from '@/data/academy'

export const Route = createFileRoute('/')({ head: () => ({ meta: [{ title: "ADEK Studio Academy | Digital Skills Training in Lagos & Online" }, { name: 'description', content: "Learn practical digital, technology, creative and AI skills with ADEK Studio Academy. Explore hands-on courses, mentorship and onsite training in Ikeja, Lagos or online." }] }),
  component: Home })
const heroImage = '/Smiling%20Student%20with%20Tech%20Icons.png'
const classImage = 'https://github.com/user-attachments/assets/e09626b7-16cf-495a-8cba-feaaf1b5ec39'

function Home() {
  return <SiteShell>
    <main id="top">
      <section className="hero">
        <div className="hero-copy"><span className="eyebrow" style={{color:'#A9CBFF'}}>ADEK Studio Academy · Lagos & Online</span>
          <h1>Build skills <span className="serif">that create income.</span></h1>
          <p className="hero-lead">Practical digital and technology training for people ready to grow, create, work and participate confidently in the digital economy.</p>
          <div className="hero-actions"><Link className="button" to="/courses">Explore our courses <ArrowRight size={17}/></Link><Link className="button-outline" to="/about">Get to know ADEK</Link></div>
        </div>
        <div className="hero-media"><img src={heroImage} alt="ADEK learner standing confidently with a tablet against a blue technology-themed background"/><div className="hero-stamp"><b>Learn. Create. Grow.</b><span>Build practical skills for income opportunities.</span></div></div>
      </section>
      <div className="trust-row"><span><i/> Practical learning</span><span><i/> Project-based training</span><span><i/> Mentorship & guidance</span><span><i/> Onsite and online options</span></div>
      <section className="section learning-choice-section">
        <div className="section-intro"><div><span className="eyebrow">Choose your learning format</span><h2>What would you like <span className="serif">to learn?</span></h2></div><p>Choose how you want to learn and explore the courses available in that format.</p></div>
        <div className="learning-choice-grid">
          <Link className="learning-choice-card learning-choice-online" to="/online-courses"><span className="learning-choice-icon"><Monitor size={30}/></span><span className="eyebrow">Flexible learning</span><h3>I want to learn <span className="serif">online.</span></h3><p>Explore courses you can take remotely, with guided lessons and practical assignments.</p><span className="learning-choice-link">Explore online courses <ArrowRight size={18}/></span></Link>
          <Link className="learning-choice-card learning-choice-onsite" to="/onsite-courses"><span className="learning-choice-icon"><MapPin size={30}/></span><span className="eyebrow">Learn in Ikeja, Lagos</span><h3>I want to learn <span className="serif">onsite.</span></h3><p>Explore in-person courses with practical, instructor-guided classroom learning.</p><span className="learning-choice-link">Explore onsite courses <ArrowRight size={18}/></span></Link>
        </div>
      </section>
      <section className="featured-course-section"><div className="featured-course-card"><div className="featured-course-main"><div className="featured-course-heading"><span className="featured-course-icon"><Megaphone size={25}/></span><div><span className="featured-course-kicker"><Sparkles size={15}/> Featured course</span><h2>Digital Marketing</h2></div></div><p className="featured-course-lead">Learn how to attract the right audience, create content that connects, run campaigns and turn attention into leads, customers and business growth.</p><div className="featured-course-stats"><div><strong>4</strong><span>Months</span></div><div><strong>32</strong><span>Classes</span></div><div><strong>128</strong><span>Learning hours</span></div></div><p className="featured-course-schedule">Twice weekly · 4 hours per class</p><div className="featured-course-actions"><Link className="featured-enroll-button" to="/register">Enrol now <ArrowRight size={18}/></Link><Link className="featured-all-courses" to="/courses">Check other courses <ArrowUpRight size={17}/></Link></div></div><div className="featured-course-details"><span className="eyebrow">What you will learn</span><ul className="featured-module-list">{['Marketing foundations, audience research and positioning','Content, social media and brand communication','Sales conversations, lead nurturing and retention','Websites, user experience, SEO and email marketing','Paid advertising, analytics and campaign reporting','Portfolio projects and a practical capstone'].map(x=><li key={x}>{x}</li>)}</ul><p>Build practical skills you can apply to a business, a freelance service or a marketing career.</p><Link className="featured-details-link" to="/course/$courseId" params={{courseId:'digital-marketing'}}>View course details <ArrowRight size={16}/></Link></div></div></section>
      <section className="section" style={{paddingTop:0}}><div className="section-intro"><div><span className="eyebrow">The ADEK approach</span><h2>A learning experience built around <span className="serif">progress.</span></h2></div></div><div className="approach-grid">
        {[{icon:<BookOpen/>,title:'Practical classes',copy:'Learn through exercises, assignments and course projects.'},{icon:<GraduationCap/>,title:'Guided development',copy:'Get support as you build confidence and improve your work.'},{icon:<BriefcaseBusiness/>,title:'Career awareness',copy:'Understand how skills connect to jobs, freelancing and business.'}].map(x=><article className="approach-card" key={x.title}><div className="approach-card-icon" style={{color:'var(--plum)'}}>{x.icon}<Sparkles size={18}/></div><h3>{x.title}</h3><p>{x.copy}</p></article>)}</div></section>
      <section id="testimonials" className="section testimonials-section" aria-labelledby="testimonials-heading">
        <div className="section-intro"><div><span className="eyebrow">Learner experiences</span><h2 id="testimonials-heading">What our students are <span className="serif">saying.</span></h2></div></div>
        <div className="testimonial-grid">
          <figure className="testimonial-card"><span className="testimonial-mark" aria-hidden="true">“</span><blockquote>I started my AI Automation training at ADEK Studio Academy with little knowledge of what AI automation involved or how to create AI-powered advertisements. From my very first online class, I felt welcomed and comfortable. I appreciate the tutor’s patience and professionalism, and the balance of theory with practical sessions that help me apply what I learn.</blockquote><figcaption><strong>Elizabeth Fetuga</strong><span>AI Automation · Online</span></figcaption></figure>
          <figure className="testimonial-card"><span className="testimonial-mark" aria-hidden="true">“</span><blockquote>I want to appreciate ADEK Studio Academy for teaching me Digital Marketing and helping me understand its concepts. The instructor breaks down the concepts in a simple way, making them easier to understand.</blockquote><figcaption><strong>Idowu Timileyin</strong><span>Digital Marketing · Online</span></figcaption></figure>
          <figure className="testimonial-card"><span className="testimonial-mark" aria-hidden="true">“</span><blockquote>I wanted to build another source of income alongside my regular salary. That motivation led me to explore creating content on YouTube and learning more about Content Creation.</blockquote><figcaption><strong>Fetuga Opeyemi</strong><span>Content Creation · Online</span></figcaption></figure>
        </div>
      </section>
      <section className="cta-panel"><div><span className="eyebrow">Take your next step</span><h2>Not sure which course is right for you?</h2></div><Link className="button button-dark" to="/contact">Talk to the academy <ArrowUpRight size={17}/></Link></section>
      <section className="section" style={{paddingTop:0}}><div className="section-intro"><div><span className="eyebrow">Frequently asked questions</span><h2>Before you <span className="serif">begin.</span></h2></div></div><div className="faq-list">{faqs.slice(0,5).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
      <section className="page-hero" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'2rem',flexWrap:'wrap'}}><div><span className="eyebrow" style={{color:'#A9CBFF'}}>Come learn with us</span><h2 style={{fontSize:'clamp(2.4rem,5vw,4.5rem)'}}>Your next chapter can start with a skill.</h2><p>Visit us at Tokunbo Ali, Toyin Street, Ikeja, Lagos, or ask about online learning.</p></div><Link className="button" to="/register">Start an enquiry <ArrowRight size={16}/></Link></section>
    </main>
  </SiteShell>
}
