import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, BookOpen, Megaphone, ShieldCheck } from 'lucide-react'
import { SiteShell } from '@/components/SiteShell'

const selarProductUrl = 'https://selar.com/171501y351'

export const Route = createFileRoute('/marketplace')({
  head: () => ({
    meta: [
      { title: 'The Customer Acquisition Playbook | ADEK Studio Academy' },
      { name: 'description', content: 'Get The Customer Acquisition Playbook, a practical guide to customer acquisition and Meta Ads, from ADEK Studio Academy.' },
    ],
  }),
  component: MarketplacePage,
})

function MarketplacePage() {
  return (
    <SiteShell>
      <main id="top">
        <section className="marketplace-heading">
          <div>
            <span className="eyebrow">ADEK Marketplace</span>
            <h1>Books &amp; learning resources</h1>
            <p>Practical guides created to help you build skills and grow with confidence.</p>
          </div>
        </section>
        <section className="marketplace-listing">
          <nav className="marketplace-breadcrumb">Home <span>›</span> Marketplace <span>›</span> Books</nav>
          <div className="marketplace-product">
            <div className="marketplace-media">
              <img className="book-cover-image" src="/file_00000000f94c81f4b8a2c360c2370e6b.png" alt="The Customer Acquisition Playbook book cover" loading="lazy" />
            </div>
            <div className="marketplace-copy">
              <span className="eyebrow">Featured publication · Available now</span>
              <h2>The Customer Acquisition <span className="serif">Playbook</span></h2>
              <p>A practical guide for entrepreneurs, business owners, marketers and freelancers who want to understand customer acquisition and use Meta Ads more deliberately to attract and convert customers.</p>
              <div className="product-meta">
                <span><BookOpen size={14} /> Digital eBook</span>
                <span><Megaphone size={14} /> Customer acquisition &amp; Meta Ads</span>
                <span><ShieldCheck size={14} /> Practical learning guide</span>
              </div>
              <p><strong>Ready to get started?</strong> Purchase the eBook securely through Selar.</p>
              <a className="button" href={selarProductUrl} target="_blank" rel="noopener noreferrer">
                Get the eBook on Selar <ArrowRight size={17} />
              </a>
              <p style={{ fontSize: '.78rem' }}>Secure checkout and digital delivery are handled by Selar.</p>
            </div>
          </div>
        </section>
        <section className="cta-panel">
          <div>
            <span className="eyebrow">More resources are on the way</span>
            <h2>Keep learning with ADEK insights.</h2>
          </div>
          <Link className="button button-dark" to="/blog">Explore the blog <ArrowUpRight size={17} /></Link>
        </section>
      </main>
    </SiteShell>
  )
}
