import { useEffect, useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { ArrowUpRight, ChevronDown, Facebook, Menu, X } from 'lucide-react'
import { academy } from '@/data/academy'

const menuGroups = [
  { label:'Courses & Training', items:[{label:'Online courses',to:'/online-courses',description:'Learn from anywhere'},{label:'Onsite courses',to:'/onsite-courses',description:'Practical training in Ikeja'},{label:'Premium One-on-One',to:'/premium-one-on-one',description:'Private, tutor-led learning'},{label:'Training options',to:'/training',description:'Compare learning formats'}] },
  { label:'Explore ADEK', items:[{label:'ADEK Marketplace',to:'/marketplace',description:'Discover services and opportunities'},{label:'Blog & insights',to:'/blog',description:'Ideas, guides and industry updates'},{label:'Student testimonials',to:'/testimonials',description:'Hear from our learners'}] },
  { label:'Student & Tutor Hub', items:[{label:'Student portal',to:'/lms',description:'Access courses and your learning dashboard'},{label:'Teach with ADEK',to:'/tutor-apply',description:'Apply to become an academy tutor'}] },
]

export function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const location = useLocation({ select: (location) => location.href })
  useEffect(() => { setOpen(false); setActiveMenu(null) }, [location])
  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); setActiveMenu(null) } }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])
  useEffect(() => {
    const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
    gtag?.('event', 'page_view', { page_path: location, page_location: window.location.href })
    const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
    fbq?.('track', 'PageView')
    if (location.startsWith('/course/')) fbq?.('track', 'ViewContent', { content_category: 'Course', content_name: location.split('/').pop() || 'Course' })
  }, [location])
  function trackWhatsAppClick() {
    const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
    gtag?.('event', 'whatsapp_click', { event_category: 'engagement', event_label: 'ADEK WhatsApp' })
    const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
    fbq?.('track', 'Contact', { content_name: 'ADEK Studio Academy WhatsApp' })
  }
  return <>
    <a className="skip-link" href="#top">Skip to main content</a>
    <header className="site-header"><div className="nav-inner">
      <Link to="/" className="brand" onClick={() => {setOpen(false);setActiveMenu(null)}} aria-label="ADEK Studio Academy home"><img className="brand-logo" src="https://github.com/user-attachments/assets/51af9548-1fe7-43dc-b9d8-cad8c595321c" alt="ADEK Studio Academy logo"/></Link>
      <button className="menu-toggle" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-controls="primary-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      <nav id="primary-navigation" className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
        <Link className="nav-home-link" to="/" onClick={() => {setOpen(false);setActiveMenu(null)}} aria-current={location === '/' ? 'page' : undefined}>Home</Link>
        <Link to="/about" onClick={() => {setOpen(false);setActiveMenu(null)}}>About</Link>
        {menuGroups.map(group => <div className={activeMenu===group.label?'nav-dropdown is-expanded':'nav-dropdown'} key={group.label}>
          <button type="button" className="nav-dropdown-trigger" aria-expanded={activeMenu===group.label} onClick={() => setActiveMenu(activeMenu===group.label?null:group.label)}>{group.label}<ChevronDown size={16}/></button>
          <div className="nav-dropdown-panel">{group.items.map(item=><Link key={item.to} to={item.to} onClick={()=>{setOpen(false);setActiveMenu(null)}}><strong>{item.label}</strong><small>{item.description}</small></Link>)}</div>
        </div>)}
        <Link to="/contact" onClick={() => {setOpen(false);setActiveMenu(null)}}>Contact</Link>
        <Link className="nav-cta" to="/register" onClick={() => {setOpen(false);setActiveMenu(null)}}>Apply now <ArrowUpRight size={16}/></Link>
      </nav>
    </div></header>
    {children}
    <footer className="site-footer"><div className="footer-top">
      <div className="footer-brand"><Link to="/" className="brand"><img className="brand-logo" src="https://github.com/user-attachments/assets/51af9548-1fe7-43dc-b9d8-cad8c595321c" alt="ADEK Studio Academy logo"/></Link><span className="footer-brand-name">ADEK Studio Academy</span><p>Learn. Practice. Become market-ready.</p><a className="footer-whatsapp" href={academy.whatsapp} onClick={trackWhatsAppClick} target="_blank" rel="noreferrer">Chat with the academy ↗</a><a className="footer-social-link" href="https://web.facebook.com/profile.php?id=61591176184952&sk=directory_links" target="_blank" rel="noopener noreferrer" aria-label="ADEK Studio Academy on Facebook"><Facebook size={17} aria-hidden="true"/> <span>@adekstudioacademy</span></a></div>
      <div><h3>Explore</h3><Link to="/about">About the academy</Link><Link to="/online-courses">Online courses</Link><Link to="/onsite-courses">Onsite courses</Link><Link to="/premium-one-on-one">Premium one-on-one training</Link><Link to="/training">Training options</Link><Link to="/marketplace">ADEK Marketplace</Link><Link to="/blog">Blog & insights</Link><Link to="/testimonials">Testimonials</Link><Link to="/register">Registration</Link><Link to="/lms">Student portal</Link></div>
      <div><h3>Get in touch</h3><p>{academy.address}</p><a href={academy.whatsapp} target="_blank" rel="noreferrer">{academy.phone}</a><Link to="/contact">Contact details</Link></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} ADEK Studio Academy. All rights reserved.</span><Link to="/privacy">Privacy notice</Link><a href="#top">Back to top ↑</a></div></footer>
    <a className="floating-whatsapp" href={academy.whatsapp} onClick={trackWhatsAppClick} target="_blank" rel="noreferrer" aria-label="Chat with ADEK Studio Academy on WhatsApp">WhatsApp ↗</a>
  </>
}