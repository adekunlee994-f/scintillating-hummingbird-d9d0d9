import { createFileRoute, Link } from '@tanstack/react-router'
import { SiteShell } from '@/components/SiteShell'
import { Target, Compass, Lightbulb, Wrench, ShieldCheck, TrendingUp, Compass as GuidanceIcon, Users } from 'lucide-react'

export const Route = createFileRoute('/about')({ head: () => ({ meta: [{ title: "About ADEK Studio Academy | Our Mission & Approach" }, { name: 'description', content: "Discover ADEK Studio Academy's mission, founder and practical approach to digital skills education, career development and technology training." }] }),
  component: AboutPage })

function AboutPage() {
  return (
    <SiteShell>
      <main id="top">
        <section className="page-hero">
          <div className="breadcrumbs"><Link to="/">Home</Link> / About</div>
          <span className="eyebrow" style={{ color: '#A9CBFF' }}>Who we are</span>
          <h1>Education should lead to <span className="serif">capability.</span></h1>
          <p>ADEK Studio Academy exists to help people develop useful digital skills through practical learning, guided projects and professional direction.</p>
        </section>

        <section className="section purpose-section">
          <div className="purpose-copy">
            <span className="eyebrow">Our purpose</span>
            <h2>Learn with direction. <span className="serif">Grow with confidence.</span></h2>
            <p>We believe people should be able to make informed choices about what they learn and how those skills can support their goals. Our approach combines clear instruction with practice, feedback and opportunities to build evidence of progress.</p>
            <p>Whether a learner is exploring a first digital skill, strengthening a business or preparing for a new professional direction, the aim is to make learning relevant and actionable.</p>
          </div>
        </section>

        <section className="section">
          <div className="section-intro founder-section-heading">
            <div><span className="eyebrow">Founder & CEO</span><h2>Meet Adekunle <span className="serif">Emmanuel.</span></h2></div>
          </div>
          <div className="founder-profile">
            <figure style={{ margin: 0, position: 'relative' }}>
              <img src="https://github.com/user-attachments/assets/4486707c-3300-403c-b488-67696c45a48a" alt="Adekunle Emmanuel, Founder and CEO of ADEK Studio Academy" style={{ display: 'block', width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', objectPosition: 'center 22%', borderRadius: '18px' }} loading="lazy" />
              <figcaption style={{ paddingTop: '14px', color: 'var(--muted)', fontSize: '0.92rem' }}>Adekunle Emmanuel · Founder &amp; CEO</figcaption>
            </figure>
            <div className="content-narrow" style={{ maxWidth: 'none', margin: 0 }}>
            <p><strong>Adekunle Emmanuel is a registered nurse, technology entrepreneur and the founder of ADEK Studio Academy.</strong> He established the academy in 2023, and it became fully operational in 2024.</p>
            <p>His professional journey began in healthcare, where he practised as a registered nurse for approximately two years. His growing curiosity about technology and its potential to transform industries and create opportunities gradually drew him towards the digital world. In 2023, he made a deliberate transition into technology, pursuing his interest in innovation, creativity and problem-solving.</p>
            <p>Since then, he has developed experience across several areas, including video editing, motion graphics design, digital marketing, 3D creative production, AI automation for content creation and AI model training.</p>
            <p>His ambition has always extended beyond personal professional growth. He became increasingly concerned about the gap between acquiring knowledge and being able to apply that knowledge meaningfully. Completing a course or obtaining a certificate does not automatically prepare someone for employment, entrepreneurship or real-world problem-solving.</p>
            <p>This conviction inspired him to establish ADEK Studio Academy. Through the academy, he is committed to developing more than technically knowledgeable students. His goal is to help people become practically competent, professionally prepared and capable of turning their skills into meaningful opportunities.</p>
            <p>He believes technology education should empower people to build projects, solve real problems, create businesses, generate income and contribute to the development of their communities. His broader vision is to see more Nigerians and Africans develop globally competitive skills, create innovative solutions and participate confidently in the global digital economy.</p>
            <p>His leadership philosophy is built around integrity, discipline, practical learning, opportunity creation and excellence. Through ADEK Studio Academy, he is working towards a future where education is measured not merely by what people know, but by what they can create, solve and accomplish with what they have learned.</p>
            </div>
          </div>
        </section>

        <section className="dark-band">
          <article className="mission-vision-card"><div className="mission-vision-icon"><Target size={27}/></div><span className="eyebrow">Our mission</span><h2>Make practical digital education <span className="serif">accessible and meaningful.</span></h2><p>To create learning experiences that help students develop relevant skills for employment, entrepreneurship, freelancing and participation in the modern digital economy.</p></article>
          <article className="mission-vision-card"><div className="mission-vision-icon"><Compass size={27}/></div><span className="eyebrow">Our vision</span><h2>Help shape the future of <span className="serif">skills education.</span></h2><p>To grow into a leading digital skills academy recognised for practical, current and learner-centred education.</p></article>
        </section>

        <section className="section">
          <div className="section-intro">
            <div><span className="eyebrow">What guides us</span><h2>How we think about <span className="serif">learning.</span></h2></div>

          </div>
          <div className="learning-approach-grid about-learning-grid">
            {[{icon:<Lightbulb/>,number:'01',title:'Relevance',tag:'Learn what matters',copy:'Teach skills that connect to real tools, practical tasks and meaningful opportunities.'},{icon:<Wrench/>,number:'02',title:'Practice',tag:'Learn by doing',copy:'Make room for learners to try, make mistakes, receive feedback and improve.'},{icon:<ShieldCheck/>,number:'03',title:'Integrity',tag:'Honest guidance',copy:'Communicate clearly and honestly about fees, outcomes, expectations and opportunities.'},{icon:<TrendingUp/>,number:'04',title:'Growth',tag:'Keep improving',copy:'Encourage curiosity, continuous learning and the professional discipline to keep developing.'},{icon:<GuidanceIcon/>,number:'05',title:'Guidance',tag:'Know your next step',copy:'Help learners understand their options and make informed decisions about their learning journey.'},{icon:<Users/>,number:'06',title:'Community',tag:'Grow together',copy:'Create a supportive environment where people can share ideas, learn together and progress.'}].map(item=><article className="learning-approach-card" key={item.number}><div className="learning-approach-card-top"><span className="learning-approach-icon">{item.icon}</span><span className="learning-approach-number">{item.number}</span></div><span className="learning-approach-tag">{item.tag}</span><h3>{item.title}</h3><p>{item.copy}</p><span className="learning-approach-accent" aria-hidden="true"/></article>)}
          </div>
        </section>

        <section className="cta-panel"><div><span className="eyebrow">Learn with ADEK</span><h2>Explore a course and take your next step.</h2></div><Link className="button button-dark" to="/courses">Explore courses →</Link></section>
      </main>
    </SiteShell>
  )
}
